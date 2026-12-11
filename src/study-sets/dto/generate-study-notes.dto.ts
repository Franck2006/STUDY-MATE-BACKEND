import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { AI_MODEL_PROVIDERS } from '../../ai-model/dto/generate-ai.dto';
import type { AiModelProvider } from '../../ai-model/dto/generate-ai.dto';
import { OLLAMA_TEXT_MODELS } from '../../ollama/ollama.models';
import type { OllamaTextModelKey } from '../../ollama/ollama.models';

export class GenerateStudyNotesDto {
  @IsIn(AI_MODEL_PROVIDERS)
  provider!: AiModelProvider;

  @IsOptional()
  @IsIn(OLLAMA_TEXT_MODELS)
  model?: OllamaTextModelKey;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  instructions?: string;
}
