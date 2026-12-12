# Day 15: Pulsework RAG

A Node.js and Express API for uploading TXT documents, indexing their text with
Gemini embeddings in Pinecone, and answering questions from the indexed
content.

## Features

- Accepts TXT uploads up to 10 MB at `POST /api/documents/upload` using the
  `document` multipart form field.
- Splits documents into overlapping chunks and stores Gemini embeddings in
  Pinecone.
- Answers questions from the top matching chunks at
  `POST /api/documents/ask`.

## Setup

1. Install Node.js, then install dependencies:

   ```sh
   npm install
   ```

2. Create a `.env` file using `.env.example` and set your Gemini and Pinecone
   credentials and Pinecone index name.
3. Start the API:

   ```sh
   npm start
   ```

The server listens on port `5000` by default; set `PORT` to use another port.

## API examples

Upload a TXT file:

```sh
curl -X POST http://localhost:5000/api/documents/upload \
  -F "document=@notes.txt"
```

Ask a question:

```sh
curl -X POST http://localhost:5000/api/documents/ask \
  -H "Content-Type: application/json" \
  -d "{\"question\":\"What does the document say?\"}"
```

## Configuration

See `.env.example` for the required environment variable names. Do not commit
`.env` or API credentials.
