import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CHAT_FILE_TYPES, MAX_CHAT_FILE_SIZE } from './chat-file.constants';
import { ChatFilesService } from './chat-files.service';

@Controller('chat-files')
@UseGuards(AuthGuard)
export class ChatFilesController {
  constructor(private readonly chatFilesService: ChatFilesService) {}

  @Post('upload-chat-file/:chatId')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_CHAT_FILE_SIZE, files: 1 },
    }),
  )
  uploadChatFile(
    @CurrentUser() user: AuthenticatedUser,
    @Param('chatId', new ParseUUIDPipe()) chatId: string,
    @UploadedFile()
    file?: {
      buffer: Buffer;
      originalname: string;
      mimetype: string;
    },
  ) {
    if (!file) {
      throw new BadRequestException('A file is required');
    }

    const mimeType = file.mimetype.split(';', 1)[0].toLowerCase();
    if (!Object.hasOwn(CHAT_FILE_TYPES, mimeType)) {
      throw new BadRequestException('Unsupported chat file type');
    }

    return this.chatFilesService.uploadChatFile(user.id, chatId, {
      ...file,
      mimetype: mimeType,
    });
  }

  @Get('get-chat-files/:chatId')
  getChatFiles(
    @CurrentUser() user: AuthenticatedUser,
    @Param('chatId', new ParseUUIDPipe()) chatId: string,
  ) {
    return this.chatFilesService.listChatFiles(user.id, chatId);
  }

  @Get('get-chat-file/:fileId/download')
  async downloadChatFile(
    @CurrentUser() user: AuthenticatedUser,
    @Param('fileId', new ParseUUIDPipe()) fileId: string,
  ) {
    const file = await this.chatFilesService.getChatFileForDownload(
      user.id,
      fileId,
    );
    return new StreamableFile(file.buffer, {
      type: file.mimeType,
      disposition: `attachment; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
      length: file.buffer.length,
    });
  }

  @Delete('delete-chat-file/:fileId')
  deleteChatFile(
    @CurrentUser() user: AuthenticatedUser,
    @Param('fileId', new ParseUUIDPipe()) fileId: string,
  ) {
    return this.chatFilesService.deleteChatFile(user.id, fileId);
  }
}
