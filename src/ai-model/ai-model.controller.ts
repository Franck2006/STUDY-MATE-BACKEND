import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AiModelService } from './ai-model.service';
import {
  AUDIO_MIME_TYPES,
  MAX_AUDIO_FILE_SIZE,
} from './audio-upload.constants';
import { GenerateAiDto } from './dto/generate-ai.dto';
import { ProcessAudioDto } from './dto/process-audio.dto';
import { buildSystemPromptWithCommonLanguageRules } from './prompts/common-language.prompt';

interface UploadedAudio {
  buffer: Buffer;
  mimetype: string;
}

function isSupportedAudioType(
  mimeType: string,
): mimeType is keyof typeof AUDIO_MIME_TYPES {
  return Object.hasOwn(AUDIO_MIME_TYPES, mimeType);
}

@Controller('ai-model')
export class AiModelController {
  constructor(private readonly aiModelService: AiModelService) {}

  @Get('models')
  getAvailableModels() {
    return this.aiModelService.getAvailableModels();
  }

  @Post('generate')
  generate(@Body() dto: GenerateAiDto) {
    return this.aiModelService.generate(
      dto,
      buildSystemPromptWithCommonLanguageRules(),
    );
  }

  @Post('audio')
  @UseInterceptors(
    FileInterceptor('audio', {
      limits: { fileSize: MAX_AUDIO_FILE_SIZE, files: 1 },
    }),
  )
  processAudio(
    @Body() dto: ProcessAudioDto,
    @UploadedFile() file?: UploadedAudio,
  ) {
    if (!file) {
      throw new BadRequestException('An audio file is required');
    }

    const mimeType = file.mimetype.split(';', 1)[0].toLowerCase();
    if (!isSupportedAudioType(mimeType)) {
      throw new BadRequestException('Unsupported audio file type');
    }

    return this.aiModelService.processAudio(
      dto,
      file.buffer,
      mimeType,
      AUDIO_MIME_TYPES[mimeType],
    );
  }
}
