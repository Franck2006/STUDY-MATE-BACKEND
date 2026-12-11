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
import { GenerateMcqsDto } from './dto/generate-mcqs.dto';
import { McqsService } from './mcqs.service';

@Controller('mcqs')
@UseGuards(AuthGuard)
export class McqsController {
  constructor(private readonly mcqsService: McqsService) {}

  @Post('generate-mcqs/:chatId')
  generateMcqs(
    @CurrentUser() user: AuthenticatedUser,
    @Param('chatId', new ParseUUIDPipe()) chatId: string,
    @Body() dto: GenerateMcqsDto,
  ) {
    return this.mcqsService.generateMcqs(user.id, chatId, dto);
  }

  @Get('get-chat-mcqs/:chatId')
  getChatMcqs(
    @CurrentUser() user: AuthenticatedUser,
    @Param('chatId', new ParseUUIDPipe()) chatId: string,
  ) {
    return this.mcqsService.getChatMcqs(user.id, chatId);
  }
}
