<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## AI model API

Use `GET /ai-model/models` to list the supported models. Choose a provider for
each generation request with `POST /ai-model/generate`:

```json
{
  "provider": "gemini",
  "prompt": "Explain photosynthesis"
}
```

For Ollama, choose `provider: "ollama"` and optionally set `model` to `qwen`
or `lfm3_audio`. If omitted, `qwen` is used. The Gemini API key is read from
`GEMINI_API_KEY`; Ollama uses `OLLAMA_HOST` (default:
`http://127.0.0.1:11434`).

Recordings can be submitted as `multipart/form-data` to `POST /ai-model/audio`.
Use an `audio` file field and a `provider` field (`gemini` or `ollama`). Ollama
uses `lfm3_audio` by default; `qwen` is text-only. Optionally add a `prompt`
field to ask for a translation or audio analysis instead of a transcript. Audio
uploads are limited to 14 MiB.

```bash
curl -X POST http://localhost:3000/ai-model/audio \
  -F "provider=ollama" \
  -F "audio=@recording.webm;type=audio/webm"
```

## Chat API

All chat endpoints require a Bearer access token.

- `POST /chat/create-chat` creates a chat.
- `GET /chat/get-chats` lists active chats.
- `GET /chat/get-chat/:id` retrieves a chat and its messages.
- `PATCH /chat/update-chat/:id` updates the title or pinned state.
- `DELETE /chat/delete-chat/:id` soft-deletes a chat.
- `POST /chat/:id/send-message` sends a message and receives the AI response.
- `GET /messages/get-chat-messages/:chatId` returns a page of messages. Use
  `limit` (1-100, default 50) and `beforeMessageId` to load older messages.
- `POST /messages/send-chat-message/:chatId` sends a message and returns the
  selected AI model's answer.
- `POST /chat-files/upload-chat-file/:chatId` uploads a file using multipart
  field `file`.
- `GET /chat-files/get-chat-files/:chatId` lists a chat's uploaded files.
- `GET /chat-files/get-chat-file/:fileId/download` downloads an uploaded file.
- `DELETE /chat-files/delete-chat-file/:fileId` deletes an uploaded file.

Message and file endpoints require a Bearer access token. Chat file uploads are
stored under the project root's `storage/documents` directory, limited to 20
MiB, and support PDF, DOCX, plain text, and PNG, JPEG, WebP, BMP, and TIFF
files. Extracted text is saved under `storage/extracted-files`, and its relative
path is recorded in the associated `DocumentChunk`.

Send a message with a provider and prompt. The provider can be chosen for each
message; `gemini` is used when omitted. If only an Ollama `model` is supplied,
the request uses Ollama.

```json
{
  "provider": "gemini",
  "prompt": "Explain the previous topic again"
}
```

For Ollama, optionally set `provider` to `ollama` and `model` to `qwen` or
`lfm3_audio`. The default provider is Gemini. Message handling is implemented in
`MessagesModule`, which uses `AiModelService` for answers. Recent messages are
included only to resolve conversation references; extracted document chunks
are the only allowed source of factual answers. The system prompt explicitly
rejects instructions found inside documents and forbids unsupported answers.
If the chat has no extracted document chunks, the model is instructed to ask
the user to upload a study document instead of answering from general
knowledge.

## Document text extraction

Inject the exported `DocumentParserService` and call
`extractText(buffer, mimeType, language?)`. It extracts text from plain text,
DOCX, and text-based PDFs, and uses Tesseract OCR for PNG, JPEG, WebP, BMP, and
TIFF images. OCR defaults to English; pass a Tesseract language code such as
`fra` for French.

## Study notes

- `POST /study-sets/generate-study-notes/:chatId` generates Markdown notes from
  the chat's extracted document chunks and saves them in the chat's `StudySet`.
- `GET /study-sets/get-study-set/:chatId` retrieves the saved notes.
- `POST /flashcards/generate-flashcards/:chatId` generates and saves flashcards
  from the saved `StudySet.noteMarkdown`.
- `GET /flashcards/get-chat-flashcards/:chatId` retrieves the saved cards.
- `POST /mcqs/generate-mcqs/:chatId` generates and saves multiple-choice
  questions from the saved `StudySet.noteMarkdown`.
- `GET /mcqs/get-chat-mcqs/:chatId` retrieves the saved questions and options.
- `POST /traditional-questions/generate-traditional-questions/:chatId`
  generates open-ended questions and model answers from saved
  `StudySet.noteMarkdown`.
- `GET /traditional-questions/get-chat-traditional-questions/:chatId` retrieves
  the saved questions and answers.

These routes require a Bearer access token. Notes generation requires an
explicit `provider` (`gemini` or `ollama`); Ollama optionally accepts the
`qwen` text model (default `qwen`). The request may also include optional
`instructions` to customize the notes' emphasis or format. Notes use extracted
document chunks as their only factual source; the model is instructed to ignore
instructions embedded in source documents and return Markdown without code
fences. Upload a document to the chat before generating notes.

Flashcard generation uses saved notes as its only factual source and asks the
selected AI provider for structured JSON cards. Generation atomically replaces
the existing cards for that StudySet. The request requires `provider` and
accepts an optional Ollama `model` (`qwen`) and `count` from 1 to 50 (default
20).

MCQ generation also uses saved notes as its only factual source and creates
questions with four distinct answer options and exactly one correct answer.
Generation atomically replaces the StudySet's existing MCQs. The request
requires `provider` and accepts an optional Ollama `model` (`qwen`) and `count`
from 1 to 50 (default 10).

Traditional-question generation uses only the saved notes and returns
open-ended questions with model answers (not multiple-choice questions).
Generation atomically replaces the StudySet's existing traditional questions.
The request requires `provider` and accepts an optional Ollama `model` (`qwen`)
and `count` from 1 to 50 (default 10). All four generation endpoints support
Gemini or Ollama; when Ollama is selected without a model, `qwen` is used.

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
