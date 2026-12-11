import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/auth.types';
import { GenerateFlashcardsDto } from './dto/generate-flashcards.dto';
import { FlashcardsService } from './flashcards.service';

@Controller('flashcards')
@UseGuards(AuthGuard)
export class FlashcardsController {
  constructor(private readonly flashcardsService: FlashcardsService) {}

  @Post('generate-flashcards/:chatId')
  generateFlashcards(
    @CurrentUser() user: AuthenticatedUser,
    @Param('chatId', new ParseUUIDPipe()) chatId: string,
    @Body() dto: GenerateFlashcardsDto,
  ) {
    return this.flashcardsService.generateFlashcards(user.id, chatId, dto);
  }

  @Get('get-chat-flashcards/:chatId')
  getChatFlashcards(
    @CurrentUser() user: AuthenticatedUser,
    @Param('chatId', new ParseUUIDPipe()) chatId: string,
  ) {
    return this.flashcardsService.getChatFlashcards(user.id, chatId);
  }
}
