import { Module } from '@nestjs/common';
import { AiModelModule } from '../ai-model/ai-model.module';
import { AuthModule } from '../auth/auth.module';
import { FlashcardsService } from './flashcards.service';
import { FlashcardsController } from './flashcards.controller';

@Module({
  imports: [AiModelModule, AuthModule],
  controllers: [FlashcardsController],
  providers: [FlashcardsService],
})
export class FlashcardsModule {}
