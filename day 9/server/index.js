import 'dotenv/config'
import express from 'express'
import { GoogleGenAI } from '@google/genai'
import { rateLimit } from 'express-rate-limit'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const app = express()
const port = Number(process.env.PORT || 3001)
const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash'
const client = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  : null
const serverDirectory = path.dirname(fileURLToPath(import.meta.url))
const clientDirectory = path.resolve(serverDirectory, '../dist')

app.use(express.json({ limit: '512kb' }))

app.post(
  '/api/ai/chat',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_request, response) => {
      response.status(429).json({
        error: 'You have reached the chat limit. Please try again in a few minutes.',
      })
    },
  }),
  async (request, response) => {
    const { messages } = request.body ?? {}
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 20) {
      return response.status(400).json({
        error: 'Send between 1 and 20 messages to start a conversation.',
      })
    }

    const validMessages = messages.every((message) =>
      message
      && (message.role === 'user' || message.role === 'assistant')
      && typeof message.content === 'string'
      && message.content.trim().length > 0
      && message.content.length <= (message.role === 'user' ? 4000 : 20000),
    )
    if (!validMessages || messages[messages.length - 1].role !== 'user') {
      return response.status(400).json({
        error: 'User messages must have a valid role and contain 1 to 4,000 characters.',
      })
    }

    if (!client) {
      return response.status(503).json({
        error: 'The AI service is not configured. Add GEMINI_API_KEY to the backend environment.',
      })
    }

    try {
      const result = await client.models.generateContent({
        model,
        contents: messages.map(({ role, content }) => ({
          role: role === 'assistant' ? 'model' : 'user',
          parts: [{ text: content.trim() }],
        })),
      })
      const reply = result.text?.trim()
      if (!reply) {
        console.error('Gemini returned an empty chat response.')
        return response.status(502).json({
          error: 'The AI service returned an empty response. Please try again.',
        })
      }
      return response.json({ reply })
    } catch (error) {
      console.error('Gemini chat request failed:', error)
      return response.status(502).json({
        error: 'The AI service could not complete your request. Please try again.',
      })
    }
  },
)

if (existsSync(clientDirectory)) {
  app.use(express.static(clientDirectory))
  app.get(/.*/, (_request, response) => {
    response.sendFile(path.join(clientDirectory, 'index.html'))
  })
}

app.use((error, _request, response, next) => {
  if (!error) return next()
  if (error instanceof SyntaxError && 'body' in error) {
    return response.status(400).json({ error: 'Request body must contain valid JSON.' })
  }
  console.error('Express request failed:', error)
  return response.status(500).json({ error: 'An unexpected server error occurred.' })
})

app.listen(port, () => {
  console.log(`Aster API listening on http://localhost:${port}`)
})
