import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { GeminiModule } from './gemini/gemini.module';
import { OllamaModule } from './ollama/ollama.module';
import { AiModelModule } from './ai-model/ai-model.module';
import { ConfigModule } from '@nestjs/config';
import { DocumentParserModule } from './document-parser/document-parser.module';
import { ChatModule } from './chat/chat.module';
import { AuthModule } from './auth/auth.module';
import { MessagesModule } from './messages/messages.module';
import { ChatFilesModule } from './chat-files/chat-files.module';
import { DocumentChunksModule } from './document-chunks/document-chunks.module';
import { StudySetsModule } from './study-sets/study-sets.module';
import { NotesModule } from './notes/notes.module';
import { FlashcardsModule } from './flashcards/flashcards.module';
import { McqsModule } from './mcqs/mcqs.module';
import { TranditionalQuestionsModule } from './tranditional-questions/tranditional-questions.module';
import { QuestionOptionsModule } from './question-options/question-options.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    GeminiModule,
    OllamaModule,
    AiModelModule,
    DocumentParserModule,
    ChatModule,
    MessagesModule,
    ChatFilesModule,
    DocumentChunksModule,
    StudySetsModule,
    NotesModule,
    FlashcardsModule,
    McqsModule,
    TranditionalQuestionsModule,
    QuestionOptionsModule,
  ],
})
export class AppModule {}
