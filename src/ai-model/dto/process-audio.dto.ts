import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { OLLAMA_MODELS } from '../../ollama/ollama.models';
import type { OllamaModelKey } from '../../ollama/ollama.models';
import { AI_MODEL_PROVIDERS } from './generate-ai.dto';
import type { AiModelProvider } from './generate-ai.dto';

export class ProcessAudioDto {
  @IsIn(AI_MODEL_PROVIDERS)
  provider!: AiModelProvider;

  @IsOptional()
  @IsIn(Object.keys(OLLAMA_MODELS))
  model?: OllamaModelKey;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  prompt?: string;
}
