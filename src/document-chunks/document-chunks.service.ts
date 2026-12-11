import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type DocumentChunkClient = Pick<Prisma.TransactionClient, 'documentChunk'>;

const EXTRACTED_FILES_DIRECTORY = resolve(
  process.cwd(),
  'storage/extracted-files',
);
const MAX_CHAT_DOCUMENT_CONTEXT_CHARACTERS = 24_000;

@Injectable()
export class DocumentChunksService {
  constructor(private readonly prisma: PrismaService) {}

  createDocumentChunk(
    chatId: string,
    fileId: string,
    textFilePath: string,
    client: DocumentChunkClient = this.prisma,
  ) {
    return client.documentChunk.create({
      data: { chatId, fileId, textFilePath },
    });
  }

  async updateDocumentChunk(
    documentChunkId: bigint,
    textFilePath: string,
    client: DocumentChunkClient = this.prisma,
  ) {
    const existingChunk = await client.documentChunk.findUnique({
      where: { id: documentChunkId },
      select: { id: true },
    });
    if (!existingChunk) {
      throw new NotFoundException('Document chunk not found');
    }

    return client.documentChunk.update({
      where: { id: documentChunkId },
      data: { textFilePath },
    });
  }

  async deleteDocumentChunk(
    documentChunkId: bigint,
    client: DocumentChunkClient = this.prisma,
  ) {
    const existingChunk = await client.documentChunk.findUnique({
      where: { id: documentChunkId },
      select: { id: true },
    });
    if (!existingChunk) {
      throw new NotFoundException('Document chunk not found');
    }

    return client.documentChunk.delete({
      where: { id: documentChunkId },
    });
  }

  async getRelevantChatDocumentChunks(chatId: string, query: string) {
    const storedChunks = await this.prisma.documentChunk.findMany({
      where: { chatId },
      orderBy: { id: 'asc' },
      take: 200,
      select: {
        textFilePath: true,
        file: { select: { fileName: true } },
      },
    });

    const chunks = await Promise.all(
      storedChunks.map(async (chunk) => ({
        fileName: chunk.file.fileName,
        text: await this.readExtractedText(chunk.textFilePath),
      })),
    );
    const searchTerms = this.getSearchTerms(query);
    const rankedChunks = chunks
      .map((chunk, index) => ({
        ...chunk,
        index,
        score: searchTerms.reduce(
          (score, term) =>
            score + (chunk.text.toLocaleLowerCase().includes(term) ? 1 : 0),
          0,
        ),
      }))
      .sort(
        (left, right) => right.score - left.score || left.index - right.index,
      );

    const selectedChunks: Array<{ fileName: string; text: string }> = [];
    let remainingCharacters = MAX_CHAT_DOCUMENT_CONTEXT_CHARACTERS;
    for (const chunk of rankedChunks) {
      if (remainingCharacters <= 0) {
        break;
      }

      const text = chunk.text.slice(0, remainingCharacters).trim();
      if (text) {
        selectedChunks.push({ fileName: chunk.fileName, text });
        remainingCharacters -= text.length;
      }
    }

    return selectedChunks;
  }

  getChatDocumentChunks(chatId: string) {
    return this.getRelevantChatDocumentChunks(chatId, '');
  }

  private async readExtractedText(textFilePath: string): Promise<string> {
    const resolvedPath = resolve(process.cwd(), textFilePath);
    if (!resolvedPath.startsWith(`${EXTRACTED_FILES_DIRECTORY}${sep}`)) {
      throw new ServiceUnavailableException(
        'Stored document text has an invalid path',
      );
    }

    try {
      return await readFile(resolvedPath, 'utf8');
    } catch (error) {
      throw new ServiceUnavailableException(
        'Stored document text could not be read',
        { cause: error },
      );
    }
  }

  private getSearchTerms(query: string): string[] {
    return [
      ...new Set(
        query
          .toLocaleLowerCase()
          .split(/[^\p{L}\p{N}]+/u)
          .filter((term) => term.length > 2),
      ),
    ];
  }
}
