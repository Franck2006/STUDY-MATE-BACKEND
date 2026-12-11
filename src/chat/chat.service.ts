import { Injectable, NotFoundException } from '@nestjs/common';
import { MessagesService } from '../messages/messages.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateChatDto } from './dto/create-chat.dto';
import { SendChatMessageDto } from '../messages/dto/send-chat-message.dto';
import { UpdateChatDto } from './dto/update-chat.dto';

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly messagesService: MessagesService,
  ) {}

  async createChat(userId: string, dto: CreateChatDto) {
    return this.prisma.chat.create({
      data: {
        userId,
        title: dto.title?.trim() || 'New Study Chat',
      },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  }

  async listChats(userId: string) {
    return this.prisma.chat.findMany({
      where: { userId, isDeleted: false },
      orderBy: [{ isPinned: 'desc' }, { updatedAt: 'desc' }],
      select: {
        id: true,
        title: true,
        isPinned: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { messages: true } },
      },
    });
  }

  async getChat(userId: string, chatId: string) {
    const chat = await this.findOwnedChat(userId, chatId);
    return this.prisma.chat.findUnique({
      where: { id: chat.id },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            role: true,
            inputType: true,
            content: true,
            audioUrl: true,
            createdAt: true,
          },
        },
      },
    });
  }

  async updateChat(userId: string, chatId: string, dto: UpdateChatDto) {
    await this.findOwnedChat(userId, chatId);

    return this.prisma.chat.update({
      where: { id: chatId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.isPinned !== undefined ? { isPinned: dto.isPinned } : {}),
      },
    });
  }

  async deleteChat(userId: string, chatId: string) {
    await this.findOwnedChat(userId, chatId);
    await this.prisma.chat.update({
      where: { id: chatId },
      data: { isDeleted: true },
    });
    return { deleted: true };
  }

  async sendMessage(userId: string, chatId: string, dto: SendChatMessageDto) {
    await this.findOwnedChat(userId, chatId);
    const refreshedChat = await this.prisma.chat.findUniqueOrThrow({
      where: { id: chatId },
      select: { title: true },
    });
    const result = await this.messagesService.generateChatAnswer(
      userId,
      chatId,
      dto,
    );
    await this.prisma.chat.update({
      where: { id: chatId },
      data: {
        ...(refreshedChat.title === 'New Study Chat'
          ? { title: this.createTitle(dto.prompt) }
          : {}),
      },
    });

    return {
      ...result,
    };
  }

  private async findOwnedChat(userId: string, chatId: string) {
    const chat = await this.prisma.chat.findFirst({
      where: { id: chatId, userId, isDeleted: false },
    });
    if (!chat) {
      throw new NotFoundException('Chat not found');
    }
    return chat;
  }

  private createTitle(prompt: string): string {
    const normalized = prompt.trim().replace(/\s+/g, ' ');
    return normalized.length <= 60
      ? normalized
      : `${normalized.slice(0, 57).trim()}...`;
  }
}
