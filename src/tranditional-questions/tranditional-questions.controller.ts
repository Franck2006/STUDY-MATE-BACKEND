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
import { GenerateTraditionalQuestionsDto } from './dto/generate-traditional-questions.dto';
import { TranditionalQuestionsService } from './tranditional-questions.service';

@Controller('traditional-questions')
@UseGuards(AuthGuard)
export class TranditionalQuestionsController {
  constructor(
    private readonly tranditionalQuestionsService: TranditionalQuestionsService,
  ) {}

  @Post('generate-traditional-questions/:chatId')
  generateTraditionalQuestions(
    @CurrentUser() user: AuthenticatedUser,
    @Param('chatId', new ParseUUIDPipe()) chatId: string,
    @Body() dto: GenerateTraditionalQuestionsDto,
  ) {
    console.log(user);
    console.log(chatId);
    console.log(dto);
    return this.tranditionalQuestionsService.generateTraditionalQuestions(
      user.id,
      chatId,
      dto,
    );
  }

  @Get('get-chat-traditional-questions/:chatId')
  getChatTraditionalQuestions(
    @CurrentUser() user: AuthenticatedUser,
    @Param('chatId', new ParseUUIDPipe()) chatId: string,
  ) {
    return this.tranditionalQuestionsService.getChatTraditionalQuestions(
      user.id,
      chatId,
    );
  }
}
