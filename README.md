# ArgueAI

ArgueAI researches a question, runs configured AI personalities in a live adversarial conversation, and produces a balanced evidence audit with source links. Every turn can be regenerated in the browser. The app streams progress and does not persist questions, documents, or reports.

## Run locally

Requirements: Node.js 22.9 or newer. The ArgueAI owner configures provider API keys on the server.

1. Copy `.env.example` to `.env`, set at least one provider key, and optionally set `APP_ACCESS_TOKEN`.
2. Run `npm start` and open `http://localhost:3000`.

Visitors submit a topic and optional documents. The server uses every configured provider as a distinct personality: Gemini is the Advocate, Claude is the Skeptic, xAI is the Provocateur, and OpenAI is the Auditor. If only one provider is configured, that provider runs two turns as the Advocate and Skeptic. Visitors never enter provider keys. The server sends the configured provider key only to that provider. Provider keys are read from environment variables and are never returned to the browser or logged.

When `APP_ACCESS_TOKEN` is configured, enter that access code in the app before starting a debate. Leave it unset for local development. Uploaded PDF, DOCX, TXT, and CSV files are extracted in memory and are not written to disk. The app forwards relevant document text to the selected provider, so review that provider's data policy before uploading sensitive documents.

Create provider keys in the provider's console. Keep server keys secret and never include them in support requests.

## Deploy on Render

1. Push this project to a Git repository and create a Render Blueprint from it, or create a Node web service with the settings below.
2. Set at least one provider key (`GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `XAI_API_KEY`, or `OPENAI_API_KEY`) in Render.
3. Set `APP_ACCESS_TOKEN` to a long, unique secret before exposing the service publicly. This protects the debate endpoint with a shared access code.
4. Deploy. The included `render.yaml` configures the Node web service and `/health` check. Render provides the `PORT` environment variable.

Manual service settings:

- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`
- Health check path: `/health`

## Configuration

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | At least one provider key | — | Server-side Gemini key |
| `ANTHROPIC_API_KEY` | At least one provider key | — | Server-side Claude key |
| `XAI_API_KEY` | At least one provider key | — | Server-side xAI key |
| `OPENAI_API_KEY` | At least one provider key | — | Server-side OpenAI key |
| `GEMINI_MODEL` | No | `gemini-4-hydrogen` | Server default Gemini model |
| `ANTHROPIC_MODEL` | No | `claude-sonnet-5-5` | Server default Claude model |
| `XAI_MODEL` | No | `grok-4.7` | Server default xAI model |
| `OPENAI_MODEL` | No | `gpt-5.4-mini` | Server default OpenAI model |
| `APP_ACCESS_TOKEN` | Recommended in production | — | Shared code required to run debates when configured |
| `PORT` | No | `3000` | HTTP port; set automatically by Render |

Each debate uses one research call (with the provider's web-search tool), one sequential conversation turn per configured personality, and one evidence-auditor call. Regenerating a turn sends only that turn's conversation context and evidence, not the user's API key. Requests use stateless API options where supported. ArgueAI does not persist uploaded documents, questions, or reports. Provider, model, and network errors are surfaced in the interface.

Uploads are limited to five documents, 5 MB per file, 10 MB combined, and 50,000 extracted text characters. Scanned PDFs require OCR and are not supported.
