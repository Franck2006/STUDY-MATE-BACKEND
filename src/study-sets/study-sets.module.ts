import { Module } from '@nestjs/common';
import { AiModelModule } from '../ai-model/ai-model.module';
import { AuthModule } from '../auth/auth.module';
import { DocumentChunksModule } from '../document-chunks/document-chunks.module';
import { StudySetsController } from './study-sets.controller';
import { StudySetsService } from './study-sets.service';

@Module({
  imports: [AiModelModule, AuthModule, DocumentChunksModule],
  controllers: [StudySetsController],
  providers: [StudySetsService],
  exports: [StudySetsService],
})
export class StudySetsModule {}
