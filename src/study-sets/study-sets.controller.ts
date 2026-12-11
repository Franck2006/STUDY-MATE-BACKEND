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
import { GenerateStudyNotesDto } from './dto/generate-study-notes.dto';
import { StudySetsService } from './study-sets.service';

@Controller('study-sets')
@UseGuards(AuthGuard)
export class StudySetsController {
  constructor(private readonly studySetsService: StudySetsService) {}

  @Post('generate-study-notes/:chatId')
  generateStudyNotes(
    @CurrentUser() user: AuthenticatedUser,
    @Param('chatId', new ParseUUIDPipe()) chatId: string,
    @Body() dto: GenerateStudyNotesDto,
  ) {
    return this.studySetsService.generateStudyNotes(user.id, chatId, dto);
  }

  @Get('get-study-set/:chatId')
  getStudySet(
    @CurrentUser() user: AuthenticatedUser,
    @Param('chatId', new ParseUUIDPipe()) chatId: string,
  ) {
    return this.studySetsService.getStudySet(user.id, chatId);
  }
}
