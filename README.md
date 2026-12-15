# ArgueAI

ArgueAI is a browser-based, kawaii courtroom visual novel for exploring a topic through an AI multi-agent debate. Six mascot personas argue FOR and AGAINST while a human judge controls the pace and decides when the case is over. Live evidence links, the transcript, and the final ruling appear in the courtroom.

Created by **Gaayatri and Gouri** for a fifth-semester Agentic AI project about multi-agent debate systems. The project was made with tools including Gemini, Gemini Notebook, GitHub Copilot in VS Code, and NVIDIA APIs. The mascots are fictional; any resemblance to real people or events is coincidental. ArgueAI is an educational demonstration, not legal or professional advice.

Project repository: [github.com/gaayatri007/MultiArgueAI](https://github.com/gaayatri007/MultiArgueAI)

## What it does

- Researches a submitted topic with public news and scholarly search services, then prepares a source-grounded evidence brief.
- Runs six distinct mascot personas in NVIDIA NIM mode (or the optional six-key xAI alignment mode), split between Team Pro and Team Con.
- Gives each speaker a focused 75–150-word argument, shown with a typewriter effect and optional voice blips.
- Keeps the debate going until the judge ends it. The judge can pause between turns, enable autoplay, call a mascot, or use the gavel to continue, ask the Owl for an evidence ruling, enter a human verdict, regenerate testimony, or quote and respond.
- Shows the full transcript in the hearing record. AI requests use a rolling context of the latest 12 turns so longer hearings do not send an ever-growing prompt.
- Opens cited sources in a full-screen evidence view. Some publishers block embedded previews; the original source link remains available.

The full transcript lives in browser memory for the active hearing and is not saved across a page reload. AI provider quotas, network availability, and provider context limits still apply.

## Run locally

Requirements: Node.js 22.9 or newer.

1. Copy `.env.example` to `.env`.
2. For the six-mascot NVIDIA setup, add your NVIDIA API key to `SPEAKER_API_KEY` and set `NVIDIA_MODEL` to a model ID available in your NVIDIA API Catalog account. An optional `APP_ACCESS_TOKEN` protects the debate endpoints with a shared access code.
3. Install dependencies with `npm install`.
4. Start the server with `npm start`.
5. Open [http://localhost:3000/gemininotebook/](http://localhost:3000/gemininotebook/).

Keep `.env` private. API keys belong on the server, not in the browser or a commit. Do not paste keys into chats or support requests.

## AI providers and evidence search

NVIDIA NIM is the recommended setup for the six mascot agents: one `SPEAKER_API_KEY` powers their turns. `NVIDIA_API_KEY` remains a supported legacy name. `NVIDIA_MODEL` selects the model; `NVIDIA_SPEAKER_MODEL` and `NVIDIA_CITATION_MODEL` can optionally select separate models for speakers and evidence work.

Other supported providers are Gemini, Mistral, Anthropic, xAI, and OpenAI. Their keys and optional model overrides are listed in `.env.example`. The `CITATION_API_KEY` variable is a Mistral key alias, with `MISTRAL_API_KEY` retained as a legacy name. A separate citation key is not required for public web search.

When NVIDIA is not configured, other provider combinations can run the standard debate personas. To run the six mascot alignments through xAI instead, configure all six keys (`EpKEY`, `EnKEY`, `LpKEY`, `LnKEY`, `NpKEY`, and `NnKEY`); if any alignment key is set, all six are required. The mapping and persona definitions are in [xai-alignments.js](./xai-alignments.js).

The app fetches public news and research results from Google News RSS and OpenAlex. Gemini's optional Search grounding behavior is controlled by `GEMINI_WEB_SEARCH`: `auto` (default) retries without grounding if unavailable, `on` requires it, and `off` disables that Gemini grounding request. Search and AI providers receive the topic or context needed for their requests; review their data policies before submitting sensitive information.

## Privacy and limits

- Provider API keys are read server-side and are not returned to the browser.
- Uploaded PDF, DOCX, TXT, and CSV files are extracted in memory. The app does not save hearings or uploaded documents to a database.
- Topics are sent to public search services. Relevant uploaded document text is included in AI provider requests.
- Upload limits: five documents, 5 MB per file, 10 MB combined, and 50,000 extracted text characters. Scanned PDFs require OCR and are not supported.
- AI output and source links can be incomplete or incorrect. Verify important claims independently.

## Deploy on Render

The included [render.yaml](./render.yaml) configures the Node web service and `/health` check. Push the repository to GitHub, create a Render Blueprint from it, and set the required provider variables in Render's environment settings. Set a long, unique `APP_ACCESS_TOKEN` before making a deployment public.

Manual service settings:

- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`
- Health check path: `/health`

## Configuration reference

| Variable | Purpose |
| --- | --- |
| `SPEAKER_API_KEY` | Preferred NVIDIA NIM key for mascot turns; `NVIDIA_API_KEY` is a legacy alias. |
| `NVIDIA_MODEL` | NVIDIA model ID; required with an NVIDIA key unless `NVIDIA_SPEAKER_MODEL` is set. |
| `NVIDIA_SPEAKER_MODEL` | Optional separate model ID for speaker turns. |
| `NVIDIA_CITATION_MODEL` | Optional NVIDIA model ID for evidence briefs and Owl audits. |
| `CITATION_API_KEY` | Optional Mistral key alias; `MISTRAL_API_KEY` is a legacy alias. |
| `MISTRAL_MODEL` | Mistral model override. |
| `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `XAI_API_KEY`, `OPENAI_API_KEY` | Optional server-side provider keys. |
| `EpKEY`, `EnKEY`, `LpKEY`, `LnKEY`, `NpKEY`, `NnKEY` | Optional six-key xAI mascot alignment mode; configure all six together. |
| `GEMINI_WEB_SEARCH` | Gemini grounding mode: `auto`, `on`, or `off`. |
| `GEMINI_MODEL`, `ANTHROPIC_MODEL`, `XAI_MODEL`, `OPENAI_MODEL` | Optional model overrides for those providers. |
| `APP_ACCESS_TOKEN` | Optional shared access code required by debate endpoints when configured. |
| `PORT` | HTTP port; defaults to `3000` and is provided by Render in deployment. |
