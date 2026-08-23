# Local AI version

This version removes the OpenAI API dependency. Chat generation and chat-title generation are handled by Ollama running on your computer. Supabase is still used for login and saving conversations/messages.

## Requirements

- Node.js 18+
- Ollama installed and running
- The `llama3.2` model (installed by `npm run setup:ai`)

Ollama serves its local API at `http://localhost:11434` by default and does not require authentication for local access.

## Run

1. Install Ollama: https://ollama.com/download
2. Open a terminal in this project.
3. Install dependencies:

```bash
npm install
```

4. Download the local model:

```bash
npm run setup:ai
```

5. Start the app:

```bash
npm run dev
```

6. Open the Vite URL shown in the terminal (normally http://localhost:5173).

The `npm run dev` command starts both the local AI server (port 3001) and Vite.

## Change model

Set `OLLAMA_MODEL` in your environment before starting the server. For example:

```text
OLLAMA_MODEL=gemma3
```

Then pull it with `ollama pull gemma3`.

## Important

The app still needs the Supabase project configured in `.env` because authentication and conversation storage are still hosted there. The OpenAI API key is no longer used by the app.
