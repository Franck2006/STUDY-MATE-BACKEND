import { BadRequestException, Injectable } from '@nestjs/common';
import { GeminiService, GEMINI_MODEL } from '../gemini/gemini.service';
import { OLLAMA_MODELS, OllamaModelKey } from '../ollama/ollama.models';
import { OllamaService } from '../ollama/ollama.service';
import { GenerateAiDto } from './dto/generate-ai.dto';
import { ProcessAudioDto } from './dto/process-audio.dto';

@Injectable()
export class AiModelService {
  constructor(
    private readonly geminiService: GeminiService,
    private readonly ollamaService: OllamaService,
  ) {}

  getAvailableModels() {
    return {
      gemini: [{ key: 'gemini', model: GEMINI_MODEL }],
      ollama: Object.entries(OLLAMA_MODELS).map(([key, model]) => ({
        key,
        model,
      })),
    };
  }

  async generate(dto: GenerateAiDto, systemPrompt?: string, format?: 'json') {
    if (dto.provider === 'gemini') {
      return {
        provider: dto.provider,
        model: GEMINI_MODEL,
        text: await this.geminiService.generateText(dto.prompt, systemPrompt),
      };
    }

    const modelKey: OllamaModelKey = dto.model ?? 'qwen';
    return {
      provider: dto.provider,
      model: OLLAMA_MODELS[modelKey],
      text: await this.ollamaService.generateText(
        dto.prompt,
        modelKey,
        systemPrompt,
        format,
      ),
    };
  }

  async processAudio(
    dto: ProcessAudioDto,
    audio: Buffer,
    mimeType: string,
    fileExtension: string,
  ) {
    if (dto.provider === 'gemini') {
      if (dto.model) {
        throw new BadRequestException(
          'The model field is only supported for Ollama',
        );
      }

      return {
        provider: dto.provider,
        model: GEMINI_MODEL,
        text: await this.geminiService.transcribeAudio(
          audio,
          mimeType,
          dto.prompt,
        ),
      };
    }

    const modelKey: OllamaModelKey = dto.model ?? 'lfm3_audio';
    if (modelKey !== 'lfm3_audio') {
      throw new BadRequestException(
        'Audio processing requires the lfm3_audio Ollama model',
      );
    }

    return {
      provider: dto.provider,
      model: OLLAMA_MODELS[modelKey],
      text: await this.ollamaService.transcribeAudio(
        audio,
        mimeType,
        fileExtension,
        dto.prompt,
      ),
    };
  }
}
