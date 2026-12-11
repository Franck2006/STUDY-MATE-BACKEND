import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/auth.types';
import { ChatService } from './chat.service';
import { CreateChatDto } from './dto/create-chat.dto';
import { SendChatMessageDto } from '../messages/dto/send-chat-message.dto';
import { UpdateChatDto } from './dto/update-chat.dto';

@Controller('chat')
@UseGuards(AuthGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('create-chat')
  createChat(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateChatDto,
  ) {
    return this.chatService.createChat(user.id, dto);
  }

  @Get('get-chats')
  getChats(@CurrentUser() user: AuthenticatedUser) {
    return this.chatService.listChats(user.id);
  }

  @Get('get-chat/:id')
  getChatById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') chatId: string,
  ) {
    return this.chatService.getChat(user.id, chatId);
  }

  @Patch('update-chat/:id')
  updateChat(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') chatId: string,
    @Body() dto: UpdateChatDto,
  ) {
    return this.chatService.updateChat(user.id, chatId, dto);
  }

  @Delete('delete-chat/:id')
  deleteChat(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') chatId: string,
  ) {
    return this.chatService.deleteChat(user.id, chatId);
  }

  @Post('send-message/:id')
  sendChatMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') chatId: string,
    @Body() dto: SendChatMessageDto,
  ) {
    return this.chatService.sendMessage(user.id, chatId, dto);
  }
}
