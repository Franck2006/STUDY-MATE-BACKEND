# Study Mate Backend

Study Mate is a NestJS REST API for authenticated study chats. It stores chat
history and uploaded documents, extracts document text, and uses Gemini or
Ollama to answer questions and create notes, flashcards, MCQs, and traditional
questions.

## Contents

- [Requirements and setup](#requirements-and-setup)
- [Configuration](#configuration)
- [Run and validate](#run-and-validate)
- [API conventions](#api-conventions)
- [Authentication](#authentication)
- [AI provider and audio APIs](#ai-provider-and-audio-apis)
- [Chats, messages, and files](#chats-messages-and-files)
- [Notes and study material generation](#notes-and-study-material-generation)
- [Document extraction flow](#document-extraction-flow)
- [Database model and known limitations](#database-model-and-known-limitations)

## Requirements and setup

- Node.js compatible with the project's dependencies
- PostgreSQL
- A Gemini API key, an Ollama server, or both

Install dependencies:

```bash
npm install
```

## Configuration

Create a local `.env` file in the project root. Do not commit it:

```dotenv
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/replace-with-db-name?schema=public"
AUTH_ACCESS_TOKEN_SECRET="replace-with-a-random-secret-at-least-32-bytes-long"
GEMINI_API_KEY="replace-with-your-gemini-api-key"
OLLAMA_HOST="replace-with-your-ollama-local-url"
PORT="replace-with-your-backend-port"
CORS_ORIGINS="replace-with-your-frontend-local-url"
```

`DATABASE_URL` and `AUTH_ACCESS_TOKEN_SECRET` are required for normal operation.
The authentication secret must be at least 32 bytes. `GEMINI_API_KEY` is
required when using Gemini. `OLLAMA_HOST` defaults to
`http://127.0.0.1:11434`; `PORT` defaults to `3000`. `CORS_ORIGINS` is a
comma-separated allowlist; configure it to match the frontend origin(s).

The Prisma schema is in `prisma/schema.prisma`, and the Prisma 7 CLI reads
`prisma7.config.ts`. For a new local database, apply the schema and generate the
client:

```bash
npx prisma db push
npx prisma generate
```

`db push` synchronizes the schema without creating migration history. Use it
only where that workflow is appropriate; see
[Database model and known limitations](#database-model-and-known-limitations)
before using this as a production deployment strategy.

## Run and validate

```bash
npm run start:dev
npm run build
npx eslint "src/**/*.ts"
```

The API listens on `http://localhost:3000` unless `PORT` is set. There is no
global `/api` prefix in the current bootstrap; paths below are relative to the
server origin.

## API conventions

- Protected routes require `Authorization: Bearer <accessToken>`.
- JSON request bodies use `Content-Type: application/json`.
- File upload routes use `multipart/form-data`.
- UUID route parameters are validated where the controller uses
  `ParseUUIDPipe`.
- Request DTOs are validated and unknown properties are rejected.
- NestJS errors use the standard shape, for example:

  ```json
  {
    "statusCode": 400,
    "message": "Validation failed",
    "error": "Bad Request"
  }
  ```

The exact `message` can be a string or an array of validation messages.

## Authentication

### Register

`POST /auth/register` (also available as `POST /auth/signup`)

```json
{
  "first_name": "Amina",
  "last_name": "Diallo",
  "email": "amina@example.com",
  "password": "a-long-password"
}
```

Passwords must be 12-128 characters. On success, registration creates a
session and returns:

```json
{
  "accessToken": "<access-token>",
  "refreshToken": "<refresh-token>",
  "tokenType": "Bearer",
  "expiresIn": 900,
  "user": {
    "id": "<user-uuid>",
    "email": "amina@example.com",
    "first_name": "Amina",
    "last_name": "Diallo"
  }
}
```

The access token lasts 15 minutes. Refresh tokens last 30 days and rotate on
each refresh.

### Login and refresh

- `POST /auth/login` accepts `{"email":"amina@example.com","password":"a-long-password"}` and returns the same token response as registration.
- `POST /auth/refresh` accepts `{"refreshToken":"<refresh-token>"}` and returns a new access token and rotated refresh token.
- `POST /auth/logout` requires a Bearer access token, revokes its session, and returns `{"loggedOut":true}`.
- `GET /auth/me` and `GET /auth/get-current-user` require a Bearer access token and return the current user, including profile and account timestamps.

Example authenticated response:

```json
{
  "id": "<user-uuid>",
  "email": "amina@example.com",
  "first_name": "Amina",
  "last_name": "Diallo",
  "profile_image": null,
  "is_active": true,
  "created_at": "<timestamp>",
  "updated_at": "<timestamp>"
}
```

### Profile image

`POST /auth/update-profile-image` requires a Bearer token and a multipart file
field named `image`. The maximum upload size is 5 MiB. Valid JPEG, PNG, and
WebP images are accepted. The response is the updated public user record,
including the `profile_image` path.

## AI provider and audio APIs

These general-purpose routes are public in the current API.

### Available models

`GET /ai-model/models`

The response lists the configured Gemini model and Ollama model keys. Current
models include `gemini-2.5-flash`, Ollama `qwen2.5:1.5b` (`qwen`), and
`lfm3-audio:2b` (`lfm3_audio`).

Response:

```json
{
  "gemini": [{ "key": "gemini", "model": "gemini-2.5-flash" }],
  "ollama": [
    { "key": "qwen", "model": "qwen2.5:1.5b" },
    { "key": "lfm3_audio", "model": "lfm3-audio:2b" }
  ]
}
```

### Generate text

`POST /ai-model/generate`

```json
{
  "provider": "ollama",
  "model": "qwen",
  "prompt": "Explain the difference between mitosis and meiosis."
}
```

For Gemini, send `"provider": "gemini"` and omit `model`. For Ollama, `model`
is optional and defaults to `qwen`.

Response:

```json
{
  "provider": "ollama",
  "model": "qwen2.5:1.5b",
  "text": "..."
}
```

### Transcribe or analyze audio

`POST /ai-model/audio` accepts multipart fields `provider`, optional `model`,
optional `prompt`, and one file field named `audio`. The maximum audio size is
14 MiB. Supported MIME types include WAV, WebM, MP3, MP4/M4A, OGG, Opus, AAC,
and FLAC.

```bash
curl -X POST http://localhost:3000/ai-model/audio \
  -F "provider=ollama" \
  -F "audio=@recording.webm;type=audio/webm"
```

Ollama audio processing uses `lfm3_audio`; Gemini does not accept a `model`
field. The default prompt asks for a transcript. To request translation or
another audio task, include a `prompt` field. Response:

```json
{
  "provider": "ollama",
  "model": "lfm3-audio:2b",
  "text": "Transcribed words appear here."
}
```

Ollama-backed structured generation (flashcards, MCQs, and traditional
questions) requests JSON output from Ollama and accepts a response wrapped in a
Markdown JSON code fence as a fallback.

## Chats, messages, and files

All routes in this section require a Bearer access token and enforce chat
ownership.

### Chats

| Method and path                | Purpose                                              |
| ------------------------------ | ---------------------------------------------------- |
| `POST /chat/create-chat`       | Create a chat                                        |
| `GET /chat/get-chats`          | List active chats                                    |
| `GET /chat/get-chat/:id`       | Get a chat and its messages                          |
| `PATCH /chat/update-chat/:id`  | Change its title and/or pinned state                 |
| `DELETE /chat/delete-chat/:id` | Soft-delete a chat                                   |
| `POST /chat/send-message/:id`  | Send a grounded chat message (alias described below) |

Create request (title is optional; the default is `New Study Chat`):

```json
{
  "title": "Biology revision"
}
```

The response contains the chat record and its initially empty `messages` array.
For example:

```json
{
  "id": "<chat-uuid>",
  "userId": "<user-uuid>",
  "title": "Biology revision",
  "isPinned": false,
  "isDeleted": false,
  "createdAt": "<timestamp>",
  "updatedAt": "<timestamp>",
  "conversationSummary": null,
  "summarizedMessageCount": 0,
  "messages": []
}
```

Update accepts either or both fields:

```json
{
  "title": "Cell biology",
  "isPinned": true
}
```

`GET /chat/get-chats` takes no body and returns an array ordered with pinned
chats first and recently updated chats next. Each item includes
`_count.messages`, for example:

```json
[
  {
    "id": "<chat-uuid>",
    "title": "Biology revision",
    "isPinned": true,
    "createdAt": "<timestamp>",
    "updatedAt": "<timestamp>",
    "_count": { "messages": 4 }
  }
]
```

`GET /chat/get-chat/:id` takes no body and returns the chat plus its messages
ordered oldest-to-newest. `PATCH /chat/update-chat/:id` returns the updated chat
record. `DELETE /chat/delete-chat/:id` returns `{"deleted":true}`; it marks the
chat deleted instead of physically removing it.

### Send a document-grounded message

Both `POST /messages/send-chat-message/:chatId` and
`POST /chat/send-message/:id` call the same message-generation flow. The
provider is optional for chat messages and defaults to Gemini; if `model` is
provided without `provider`, Ollama is selected. Ollama supports `qwen` and
`lfm3_audio` in the request DTO, though text generation should use `qwen`.

```json
{
  "provider": "gemini",
  "prompt": "Summarize the difference between the two processes."
}
```

The assistant uses attached extracted document text as its only source of
subject-matter facts. Recent messages and the conversation summary help resolve
references but are not evidence. If there are no document chunks, it asks the
user to upload a study document. Both the user prompt and assistant response
are persisted. Responses follow the language of the user's message: for
example, a Swahili message receives a Swahili answer even when its source
document is in French. For generation, the model follows any natural-language
instructions supplied with the request; when the request contains only
settings, it uses the dominant language of the source notes or document chunks.

Response:

```json
{
  "chatId": "<chat-uuid>",
  "provider": "gemini",
  "model": "gemini-2.5-flash",
  "userMessage": {
    "id": "<message-uuid>",
    "chatId": "<chat-uuid>",
    "role": "user",
    "inputType": "text",
    "content": "Summarize the difference between the two processes.",
    "audioUrl": null,
    "createdAt": "<timestamp>"
  },
  "assistantMessage": {
    "id": "<message-uuid>",
    "chatId": "<chat-uuid>",
    "role": "assistant",
    "inputType": "text",
    "content": "...",
    "audioUrl": null,
    "createdAt": "<timestamp>"
  }
}
```

### Message history

`GET /messages/get-chat-messages/:chatId` accepts optional query parameters:

- `limit`: 1-100; defaults to 50.
- `beforeMessageId`: UUID cursor for fetching an older page.

Response:

```json
{
  "messages": [
    {
      "id": "<message-uuid>",
      "chatId": "<chat-uuid>",
      "role": "user",
      "inputType": "text",
      "content": "Explain this topic.",
      "audioUrl": null,
      "createdAt": "<timestamp>"
    }
  ],
  "nextCursor": "<message-uuid-or-null>"
}
```

Messages are returned oldest-to-newest within each page. Pass `nextCursor` as
`beforeMessageId` to request the preceding page.

### Upload and manage study files

| Method and path                                  | Purpose                               |
| ------------------------------------------------ | ------------------------------------- |
| `POST /chat-files/upload-chat-file/:chatId`      | Upload, extract, and index a document |
| `GET /chat-files/get-chat-files/:chatId`         | List a chat's files                   |
| `GET /chat-files/get-chat-file/:fileId/download` | Download a file                       |
| `DELETE /chat-files/delete-chat-file/:fileId`    | Delete a file and its extracted text  |

Upload uses multipart field `file`, is limited to 20 MiB, and accepts PDF,
DOCX, plain text, BMP, JPEG, PNG, TIFF, and WebP. The server verifies the
uploaded bytes against the declared type. On success, the response is the
`ChatFile` record:

```json
{
  "id": "<file-uuid>",
  "chatId": "<chat-uuid>",
  "fileName": "biology-notes.pdf",
  "storageUrl": "/chat-files/get-chat-file/<file-uuid>/download",
  "mimeType": "application/pdf",
  "createdAt": "<timestamp>"
}
```

The download endpoint returns the file bytes rather than JSON. Delete returns
`{"deleted":true}`. Uploaded originals are stored in `storage/documents`;
extracted text chunks are stored in `storage/extracted-files`.
`GET /chat-files/get-chat-files/:chatId` returns a JSON array with the same
metadata fields as the upload response.

## Notes and study material generation

All endpoints in this section require a Bearer access token and an existing
active chat. A document must be uploaded before generating notes. The notes
endpoint uses extracted document chunks as its source; flashcards, MCQs, and
traditional questions use only the saved `StudySet.noteMarkdown`.

Each generation request must explicitly choose a provider: `gemini` or
`ollama`. Gemini's model is fixed. For Ollama, `model` is optional and defaults
to the supported text model `qwen`. The optional `count` is 1-50. Generation
replaces the previously saved items of that type for the StudySet. Chat replies
follow the language of the user's message. Generation follows the language of
any natural-language instructions; when there are none, it follows the
dominant language of the source notes. The shared prompt is composed into the
system prompts used by messages, document-grounded notes, flashcards, MCQs, and
traditional questions; the general text-generation endpoint also uses it.

### Generate and retrieve notes

- `POST /study-sets/generate-study-notes/:chatId`
- `GET /study-sets/get-study-set/:chatId`

Request:

```json
{
  "provider": "gemini",
  "instructions": "Emphasize definitions and processes."
}
```

Response:

```json
{
  "id": "<study-set-uuid>",
  "chatId": "<chat-uuid>",
  "noteMarkdown": "# Biology revision\n\n...",
  "updatedAt": "<timestamp>",
  "provider": "gemini",
  "model": "gemini-2.5-flash"
}
```

`instructions` is optional and can adjust emphasis or format; it cannot change
the requirement that notes remain grounded in the uploaded documents.
`GET /study-sets/get-study-set/:chatId` takes no body and returns:

```json
{
  "id": "<study-set-uuid>",
  "chatId": "<chat-uuid>",
  "noteMarkdown": "# Biology revision\n\n...",
  "updatedAt": "<timestamp>"
}
```

### Generate and retrieve flashcards

- `POST /flashcards/generate-flashcards/:chatId`
- `GET /flashcards/get-chat-flashcards/:chatId`

Request:

```json
{
  "provider": "ollama",
  "model": "qwen",
  "count": 20
}
```

Response:

```json
{
  "chatId": "<chat-uuid>",
  "studySetId": "<study-set-uuid>",
  "provider": "ollama",
  "model": "qwen2.5:1.5b",
  "flashcards": [
    {
      "id": "<flashcard-uuid>",
      "front": "What is ...?",
      "back": "...",
      "hint": null,
      "position": 0
    }
  ]
}
```

`GET /flashcards/get-chat-flashcards/:chatId` takes no body and returns
`chatId`, `studySetId`, and the ordered `flashcards` array, without provider and
model metadata.

### Generate and retrieve MCQs

- `POST /mcqs/generate-mcqs/:chatId`
- `GET /mcqs/get-chat-mcqs/:chatId`

Request:

```json
{
  "provider": "gemini",
  "count": 10
}
```

Each generated question is required to have four distinct options and exactly
one correct answer. Response:

```json
{
  "chatId": "<chat-uuid>",
  "studySetId": "<study-set-uuid>",
  "provider": "gemini",
  "model": "gemini-2.5-flash",
  "mcqs": [
    {
      "id": "<mcq-uuid>",
      "question": "Which statement matches the notes?",
      "explanation": "The notes state that ...",
      "position": 0,
      "options": [
        {
          "id": "<option-uuid>",
          "mcqId": "<mcq-uuid>",
          "text": "An answer choice",
          "isTrue": true
        }
      ]
    }
  ]
}
```

The abbreviated example shows one option for readability; the actual response
contains all four. `GET /mcqs/get-chat-mcqs/:chatId` returns the MCQs and their
options without the provider/model metadata. Each option contains `id`, `text`,
and `isTrue` in this retrieval response.

### Generate and retrieve traditional questions

- `POST /traditional-questions/generate-traditional-questions/:chatId`
- `GET /traditional-questions/get-chat-traditional-questions/:chatId`

Traditional questions are open-ended, not multiple-choice. Each includes a
model answer.

Request:

```json
{
  "provider": "ollama",
  "model": "qwen",
  "count": 10
}
```

Response:

```json
{
  "chatId": "<chat-uuid>",
  "studySetId": "<study-set-uuid>",
  "provider": "ollama",
  "model": "qwen2.5:1.5b",
  "traditionalQuestions": [
    {
      "id": "<traditional-question-uuid>",
      "question": "Explain ...",
      "answer": "...",
      "position": 0
    }
  ]
}
```

`GET /traditional-questions/get-chat-traditional-questions/:chatId` takes no
body and returns `chatId`, `studySetId`, and the ordered
`traditionalQuestions` array, without provider and model metadata.

## Document extraction flow

There is no public document-parser route; parsing runs during chat-file upload.
The parser extracts text from plain text, DOCX, and text-based PDFs. PNG, JPEG,
WebP, BMP, and TIFF images use Tesseract OCR (English by default). For each
upload, the backend:

1. Stores the original document under `storage/documents`.
2. Extracts text and splits it into chunks of up to about 4,000 characters.
3. Writes those chunk files under `storage/extracted-files`.
4. Stores each chunk's relative file path with its chat and file IDs in
   `DocumentChunk`.

Chat answers select from at most 200 stored chunks and cap the assembled
document context at 24,000 characters. Ranking currently uses a simple
query-term match, not embeddings or a vector database.

## Database model and known limitations

The Prisma schema is the source of truth for PostgreSQL. At a high level:

```text
Users
  └── Chat
       ├── Message
       ├── ChatFile
       │    └── DocumentChunk (path to extracted text on disk)
       └── StudySet (one per chat)
            ├── Mcq
            │    └── QuestionOption
            ├── Flashcard
            └── TraditionalQuestion
```

### MCQ option integrity flaw

`QuestionOption.mcqId` is nullable and its relation to `Mcq` is optional. This
means the database permits an option with no parent question. With the current
optional relation behavior, deleting an MCQ can set an option's `mcqId` to
`NULL` instead of deleting the option. Such rows become orphaned and are not
returned with any MCQ.

The schema also does not store an option position, require a fixed number of
options, or enforce that exactly one option is correct. The generation API
checks for four distinct options and one correct answer and explicitly deletes
the old options before replacing MCQs, but those rules are not guaranteed for
records written outside that API. Because there is no position column, option
order is not a durable part of the data model; clients should not assume the
original generated order will be preserved.

Recommended database-level improvements are to make `mcqId` required, add
`onDelete: Cascade`, add a `position` column with a unique `(mcqId, position)`
constraint, and keep the exactly-one-correct rule enforced in the application
transaction (or with a carefully designed database trigger). A simple
row-level `CHECK` constraint cannot enforce a condition across all options for
one MCQ.

### Generated study material can become stale

Regenerating notes updates `StudySet.noteMarkdown`, but does not automatically
remove or regenerate its existing flashcards, MCQs, or traditional questions.
Those rows may therefore reflect an older version of the notes. Regenerate each
material type after changing the notes, or have the application track a notes
version and invalidate dependent material when that version changes.

### File storage and database consistency

The database stores paths and metadata, while the actual original and extracted
files live on the server filesystem. A database transaction cannot make
filesystem writes atomic with PostgreSQL writes. The upload handler attempts
to clean up files when database persistence fails, but backups and deployments
must preserve both PostgreSQL data and the `storage/` directory. Ephemeral
container filesystems will lose documents unless persistent storage is mounted.

### Migration history

The repository currently has a Prisma migrations path configured but no
migration SQL files. `prisma db push` is useful for initial/local schema
synchronization, but it does not provide a versioned, reviewable deployment
history. Before production schema changes, establish and commit migration
history, then apply reviewed migrations in deployment rather than relying on
an untracked schema push.
