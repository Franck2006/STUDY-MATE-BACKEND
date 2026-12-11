import { Module } from '@nestjs/common';
import { AiModelModule } from '../ai-model/ai-model.module';
import { AuthModule } from '../auth/auth.module';
import { QuestionOptionsModule } from '../question-options/question-options.module';
import { McqsService } from './mcqs.service';
import { McqsController } from './mcqs.controller';

@Module({
  imports: [AiModelModule, AuthModule, QuestionOptionsModule],
  controllers: [McqsController],
  providers: [McqsService],
})
export class McqsModule {}
