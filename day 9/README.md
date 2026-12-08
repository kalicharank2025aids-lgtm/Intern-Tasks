# Aster — AI Chat

A responsive, dark-first AI chat app built with React, Tailwind CSS, shadcn/ui, Express, and the Google Gemini API. Chat history and appearance are saved in the browser. The Gemini key is read only by the Express backend and is never included in the frontend bundle.

## Requirements

- Node.js 20.19+ or 22.12+
- A Google Gemini API key

## Run locally

1. Install dependencies:

   ```sh
   npm install
   ```

2. Create the backend environment file and add your key:

   ```sh
   cp .env.example .env
   ```

   Set `GEMINI_API_KEY` in `.env`. The optional `GEMINI_MODEL` defaults to `gemini-2.5-flash`.

3. Start the API and frontend in separate terminals:

   ```sh
   npm run server
   npm run dev
   ```

   Open the Vite URL printed in the frontend terminal. Vite proxies `/api` requests to Express on port `3001`.

The backend can also serve the production frontend after `npm run build` when started with `npm run server`.

## API

`POST /api/ai/chat`

```json
{
  "messages": [
    { "role": "user", "content": "Explain how rainbows form." }
  ]
}
```

Successful requests return `{ "reply": "..." }`. User messages are validated and limited to 4,000 characters, conversation history is limited to 20 messages, and the endpoint allows 20 requests per IP every 15 minutes.

## Checks

```sh
npm run lint
npm run build
```
