import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/auth.types';
import { ListChatMessagesDto } from './dto/list-chat-messages.dto';
import { SendChatMessageDto } from './dto/send-chat-message.dto';
import { MessagesService } from './messages.service';

@Controller('messages')
@UseGuards(AuthGuard)
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Get('get-chat-messages/:chatId')
  getChatMessages(
    @CurrentUser() user: AuthenticatedUser,
    @Param('chatId', new ParseUUIDPipe()) chatId: string,
    @Query() query: ListChatMessagesDto,
  ) {
    return this.messagesService.listChatMessages(
      user.id,
      chatId,
      query.limit,
      query.beforeMessageId,
    );
  }

  @Post('send-chat-message/:chatId')
  sendChatMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('chatId', new ParseUUIDPipe()) chatId: string,
    @Body() dto: SendChatMessageDto,
  ) {
    return this.messagesService.generateChatAnswer(user.id, chatId, dto);
  }
}
