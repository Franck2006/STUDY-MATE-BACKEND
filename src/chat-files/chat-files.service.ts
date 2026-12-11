import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { basename, relative, resolve, sep } from 'node:path';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { DocumentChunksService } from '../document-chunks/document-chunks.service';
import { DocumentParserService } from '../document-parser/document-parser.service';
import { PrismaService } from '../prisma/prisma.service';
import { CHAT_FILE_TYPES } from './chat-file.constants';

const CHAT_FILES_DIRECTORY = resolve(process.cwd(), 'storage/documents');
const EXTRACTED_FILES_DIRECTORY = resolve(
  process.cwd(),
  'storage/extracted-files',
);
const CHAT_FILE_URL_PREFIX = '/chat-files/get-chat-file/';
const EXTRACTED_TEXT_CHUNK_SIZE = 4_000;

function isSupportedChatFileType(
  mimeType: string,
): mimeType is keyof typeof CHAT_FILE_TYPES {
  return Object.hasOwn(CHAT_FILE_TYPES, mimeType);
}

export interface UploadedChatFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
}

export interface DownloadableChatFile {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}

@Injectable()
export class ChatFilesService {
  private readonly logger = new Logger(ChatFilesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly documentParserService: DocumentParserService,
    private readonly documentChunksService: DocumentChunksService,
  ) {}

  async uploadChatFile(userId: string, chatId: string, file: UploadedChatFile) {
    if (file.buffer.length === 0) {
      throw new BadRequestException('The uploaded file is empty');
    }

    const chat = await this.prisma.chat.findFirst({
      where: { id: chatId, userId, isDeleted: false },
      select: { id: true },
    });
    if (!chat) {
      throw new NotFoundException('Chat not found');
    }

    const extension = isSupportedChatFileType(file.mimetype)
      ? CHAT_FILE_TYPES[file.mimetype]
      : undefined;
    if (!extension || !this.matchesFileType(file.buffer, file.mimetype)) {
      throw new BadRequestException('Unsupported or invalid file type');
    }

    const fileName = this.getSafeFileName(file.originalname);
    const fileId = randomUUID();
    const storageName = `${fileId}.${extension}`;
    const storagePath = resolve(CHAT_FILES_DIRECTORY, storageName);
    const storageUrl = `${CHAT_FILE_URL_PREFIX}${fileId}/download`;

    const extractedText = await this.documentParserService.extractText(
      file.buffer,
      file.mimetype,
    );
    if (!extractedText) {
      throw new BadRequestException(
        'No text could be extracted from the uploaded file',
      );
    }
    const extractedFiles = this.splitExtractedText(extractedText).map(
      (text, index) => {
        const path = resolve(
          EXTRACTED_FILES_DIRECTORY,
          `${fileId}-${index + 1}.txt`,
        );
        return { text, path, relativePath: relative(process.cwd(), path) };
      },
    );

    try {
      await Promise.all([
        mkdir(CHAT_FILES_DIRECTORY, { recursive: true }),
        mkdir(EXTRACTED_FILES_DIRECTORY, { recursive: true }),
      ]);
      await writeFile(storagePath, file.buffer, { flag: 'wx' });
      await Promise.all(
        extractedFiles.map(({ path, text }) =>
          writeFile(path, text, { encoding: 'utf8', flag: 'wx' }),
        ),
      );

      return await this.prisma.$transaction(async (transaction) => {
        const chatFile = await transaction.chatFile.create({
          data: {
            id: fileId,
            chatId,
            fileName,
            storageUrl,
            mimeType: file.mimetype,
          },
        });
        for (const extractedFile of extractedFiles) {
          await this.documentChunksService.createDocumentChunk(
            chatId,
            fileId,
            extractedFile.relativePath,
            transaction,
          );
        }
        return chatFile;
      });
    } catch (error) {
      try {
        await this.cleanupFiles([
          storagePath,
          ...extractedFiles.map(({ path }) => path),
        ]);
      } catch (cleanupError) {
        throw new AggregateError(
          [error, cleanupError],
          'Chat file upload failed and stored files could not be fully cleaned up',
        );
      }
      throw error;
    }
  }

  async listChatFiles(userId: string, chatId: string) {
    await this.findOwnedChat(userId, chatId);
    return this.prisma.chatFile.findMany({
      where: { chatId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        chatId: true,
        fileName: true,
        storageUrl: true,
        mimeType: true,
        createdAt: true,
      },
    });
  }

  async getChatFileForDownload(
    userId: string,
    fileId: string,
  ): Promise<DownloadableChatFile> {
    const chatFile = await this.prisma.chatFile.findFirst({
      where: {
        id: fileId,
        chat: { userId, isDeleted: false },
      },
      select: { id: true, fileName: true, mimeType: true },
    });
    if (!chatFile) {
      throw new NotFoundException('Chat file not found');
    }

    let buffer: Buffer;
    try {
      buffer = await readFile(
        resolve(
          CHAT_FILES_DIRECTORY,
          `${chatFile.id}.${this.getExtension(chatFile.mimeType)}`,
        ),
      );
    } catch (error) {
      if (this.isMissingFileError(error)) {
        throw new NotFoundException('Stored chat file was not found', {
          cause: error,
        });
      }
      throw error;
    }

    return {
      buffer,
      fileName: chatFile.fileName,
      mimeType: chatFile.mimeType ?? 'application/octet-stream',
    };
  }

  async deleteChatFile(userId: string, fileId: string) {
    const chatFile = await this.prisma.chatFile.findFirst({
      where: {
        id: fileId,
        chat: { userId, isDeleted: false },
      },
      select: {
        id: true,
        mimeType: true,
        chunks: { select: { id: true, textFilePath: true } },
      },
    });
    if (!chatFile) {
      throw new NotFoundException('Chat file not found');
    }

    const deletedChunks = await this.prisma.$transaction(
      async (transaction) => {
        const deletedChunks: Array<{ textFilePath: string }> = [];
        for (const chunk of chatFile.chunks) {
          deletedChunks.push(
            await this.documentChunksService.deleteDocumentChunk(
              chunk.id,
              transaction,
            ),
          );
        }
        await transaction.chatFile.delete({ where: { id: chatFile.id } });
        return deletedChunks;
      },
    );

    await this.cleanupFiles([
      resolve(
        CHAT_FILES_DIRECTORY,
        `${chatFile.id}.${this.getExtension(chatFile.mimeType)}`,
      ),
      ...deletedChunks.map((chunk) =>
        this.resolveExtractedFilePath(chunk.textFilePath),
      ),
      ...(deletedChunks.length === 0
        ? [resolve(EXTRACTED_FILES_DIRECTORY, `${chatFile.id}-1.txt`)]
        : []),
    ]);

    return { deleted: true };
  }

  private async findOwnedChat(userId: string, chatId: string) {
    const chat = await this.prisma.chat.findFirst({
      where: { id: chatId, userId, isDeleted: false },
      select: { id: true },
    });
    if (!chat) {
      throw new NotFoundException('Chat not found');
    }
    return chat;
  }

  private getSafeFileName(originalName: string): string {
    const safeName = Array.from(basename(originalName.replaceAll('\\', '/')))
      .filter((character) => {
        const codePoint = character.codePointAt(0) ?? 0;
        return codePoint >= 32 && codePoint !== 127;
      })
      .join('')
      .trim()
      .slice(0, 255);
    return safeName || 'uploaded-file';
  }

  private getExtension(mimeType: string | null): string {
    if (!mimeType || !isSupportedChatFileType(mimeType)) {
      throw new BadRequestException('Stored chat file has an invalid type');
    }
    return CHAT_FILE_TYPES[mimeType];
  }

  private resolveExtractedFilePath(textFilePath: string): string {
    const resolvedPath = resolve(process.cwd(), textFilePath);
    if (!resolvedPath.startsWith(`${EXTRACTED_FILES_DIRECTORY}${sep}`)) {
      throw new BadRequestException('Stored extracted-file path is invalid');
    }
    return resolvedPath;
  }

  private splitExtractedText(extractedText: string): string[] {
    const normalizedText = extractedText.replace(/\s+/g, ' ').trim();
    if (!normalizedText) {
      throw new BadRequestException(
        'No text could be extracted from the uploaded file',
      );
    }

    const chunks: string[] = [];
    let remainingText = normalizedText;
    while (remainingText.length > EXTRACTED_TEXT_CHUNK_SIZE) {
      let splitIndex = remainingText.lastIndexOf(
        ' ',
        EXTRACTED_TEXT_CHUNK_SIZE,
      );
      if (splitIndex <= 0) {
        splitIndex = EXTRACTED_TEXT_CHUNK_SIZE;
      }
      chunks.push(remainingText.slice(0, splitIndex).trim());
      remainingText = remainingText.slice(splitIndex).trim();
    }
    if (remainingText) {
      chunks.push(remainingText);
    }
    return chunks;
  }

  private matchesFileType(buffer: Buffer, mimeType: string): boolean {
    switch (mimeType) {
      case 'application/pdf':
        return buffer.subarray(0, 5).toString() === '%PDF-';
      case 'image/png':
        return buffer
          .subarray(0, 8)
          .equals(
            Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
          );
      case 'image/jpeg':
        return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
      case 'image/webp':
        return (
          buffer.subarray(0, 4).toString() === 'RIFF' &&
          buffer.subarray(8, 12).toString() === 'WEBP'
        );
      case 'image/bmp':
        return buffer.subarray(0, 2).toString() === 'BM';
      case 'image/tiff':
        return (
          buffer.subarray(0, 4).toString('hex') === '49492a00' ||
          buffer.subarray(0, 4).toString('hex') === '4d4d002a'
        );
      case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
        return buffer.subarray(0, 2).toString() === 'PK';
      case 'text/plain':
        return !buffer.includes(0);
      default:
        return false;
    }
  }

  private isMissingFileError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'ENOENT'
    );
  }

  private async cleanupFiles(filePaths: string[]): Promise<void> {
    const results = await Promise.allSettled(
      filePaths.map((filePath) => unlink(filePath)),
    );
    const cleanupErrors: unknown[] = [];
    for (const result of results) {
      if (
        result.status === 'rejected' &&
        !this.isMissingFileError(result.reason)
      ) {
        cleanupErrors.push(result.reason);
        this.logger.error('Could not remove a stored chat file', result.reason);
      }
    }
    if (cleanupErrors.length > 0) {
      throw new AggregateError(cleanupErrors, 'Stored-file cleanup failed');
    }
  }
}
