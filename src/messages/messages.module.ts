import { Module } from '@nestjs/common';
import { AiModelModule } from '../ai-model/ai-model.module';
import { AuthModule } from '../auth/auth.module';
import { DocumentChunksModule } from '../document-chunks/document-chunks.module';
import { MessagesService } from './messages.service';
import { MessagesController } from './messages.controller';

@Module({
  imports: [AuthModule, AiModelModule, DocumentChunksModule],
  controllers: [MessagesController],
  providers: [MessagesService],
  exports: [MessagesService],
})
export class MessagesModule {}
