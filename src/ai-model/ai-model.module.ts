import { Global, Module } from '@nestjs/common';
import { GeminiModule } from '../gemini/gemini.module';
import { OllamaModule } from '../ollama/ollama.module';
import { AiModelService } from './ai-model.service';
import { AiModelController } from './ai-model.controller';

@Global()
@Module({
  imports: [GeminiModule, OllamaModule],
  controllers: [AiModelController],
  providers: [AiModelService],
  exports: [AiModelService],
})
export class AiModelModule {}
