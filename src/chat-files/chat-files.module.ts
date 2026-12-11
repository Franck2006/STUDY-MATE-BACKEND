import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DocumentChunksModule } from '../document-chunks/document-chunks.module';
import { DocumentParserModule } from '../document-parser/document-parser.module';
import { ChatFilesService } from './chat-files.service';
import { ChatFilesController } from './chat-files.controller';

@Module({
  imports: [AuthModule, DocumentChunksModule, DocumentParserModule],
  controllers: [ChatFilesController],
  providers: [ChatFilesService],
  exports: [ChatFilesService],
})
export class ChatFilesModule {}
