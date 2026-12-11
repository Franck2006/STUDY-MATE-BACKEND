import { Global, Module } from '@nestjs/common';
import { DocumentChunksService } from './document-chunks.service';

@Global()
@Module({
  providers: [DocumentChunksService],
  exports: [DocumentChunksService],
})
export class DocumentChunksModule {}
