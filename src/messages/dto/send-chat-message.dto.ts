import { IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { AI_MODEL_PROVIDERS } from '../../ai-model/dto/generate-ai.dto';
import type { AiModelProvider } from '../../ai-model/dto/generate-ai.dto';
import { OLLAMA_MODELS } from '../../ollama/ollama.models';
import type { OllamaModelKey } from '../../ollama/ollama.models';

export class SendChatMessageDto {
  @IsOptional()
  @IsIn(AI_MODEL_PROVIDERS)
  provider?: AiModelProvider;

  @IsString()
  @MinLength(1)
  prompt!: string;

  @IsOptional()
  @IsIn(Object.keys(OLLAMA_MODELS))
  model?: OllamaModelKey;
}
