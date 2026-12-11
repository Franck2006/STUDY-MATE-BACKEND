import { IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { OLLAMA_MODELS } from '../../ollama/ollama.models';
import type { OllamaModelKey } from '../../ollama/ollama.models';

export const AI_MODEL_PROVIDERS = ['gemini', 'ollama'] as const;
export type AiModelProvider = (typeof AI_MODEL_PROVIDERS)[number];

export class GenerateAiDto {
  @IsIn(AI_MODEL_PROVIDERS)
  provider!: AiModelProvider;

  @IsString()
  @MinLength(1)
  prompt!: string;

  @IsOptional()
  @IsIn(Object.keys(OLLAMA_MODELS))
  model?: OllamaModelKey;
}
