import { Module } from '@nestjs/common';
import { AiModelModule } from '../ai-model/ai-model.module';
import { AuthModule } from '../auth/auth.module';
import { TranditionalQuestionsService } from './tranditional-questions.service';
import { TranditionalQuestionsController } from './tranditional-questions.controller';

@Module({
  imports: [AiModelModule, AuthModule],
  controllers: [TranditionalQuestionsController],
  providers: [TranditionalQuestionsService],
})
export class TranditionalQuestionsModule {}
