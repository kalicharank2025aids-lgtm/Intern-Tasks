const { randomUUID } = require("node:crypto");
const express = require("express");
const multer = require("multer");
const gemini = require("../config/gemini");
const pinecone = require("../config/pinecone");

const router = express.Router();
const embeddingModel = "gemini-embedding-001";
const embeddingDimensions = 1536;
const chunkSize = 1000;
const chunkOverlap = 150;
const pineconeIndexName = process.env.PINECONE_INDEX;

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter(req, file, callback) {
        if (!file.originalname.toLowerCase().endsWith(".txt")) {
            const error = new Error("Only TXT files are supported.");
            error.status = 400;
            return callback(error);
        }
        callback(null, true);
    },
});

function splitIntoChunks(text) {
    const chunks = [];
    let start = 0;

    while (start < text.length) {
        const end = Math.min(start + chunkSize, text.length);
        const chunk = text.slice(start, end).trim();

        if (chunk) {
            chunks.push(chunk);
        }

        if (end === text.length) {
            break;
        }
        start = end - chunkOverlap;
    }

    return chunks;
}

async function createEmbedding(text, taskType) {
    const response = await gemini.models.embedContent({
        model: embeddingModel,
        contents: text,
        config: {
            taskType,
            outputDimensionality: embeddingDimensions,
        },
    });
    const values = response.embeddings?.[0]?.values;

    if (!values || values.length !== embeddingDimensions) {
        throw new Error("Gemini returned an invalid embedding.");
    }

    return values;
}

router.post("/upload", upload.single("document"), async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: "Upload a TXT file in the 'document' field." });
        }

        const text = req.file.buffer.toString("utf8").replace(/^\uFEFF/, "").trim();
        if (!text) {
            return res.status(400).json({ error: "The uploaded TXT file is empty." });
        }

        const chunks = splitIntoChunks(text);
        const documentId = randomUUID();
        const index = pinecone.index({ name: pineconeIndexName });

        for (let offset = 0; offset < chunks.length; offset += 100) {
            const batch = chunks.slice(offset, offset + 100);
            const vectors = await Promise.all(
                batch.map(async (chunk, batchIndex) => ({
                    id: `${documentId}-${offset + batchIndex}`,
                    values: await createEmbedding(chunk, "RETRIEVAL_DOCUMENT"),
                    metadata: {
                        text: chunk,
                        filename: req.file.originalname,
                        documentId,
                        chunkIndex: offset + batchIndex,
                    },
                })),
            );
            await index.upsert({ records: vectors });
        }

        return res.status(201).json({
            message: "Document uploaded and indexed successfully.",
            documentId,
            filename: req.file.originalname,
            chunksStored: chunks.length,
        });
    } catch (error) {
        return next(error);
    }
});

router.post("/ask", async (req, res, next) => {
    try {
        const question = typeof req.body?.question === "string" ? req.body.question.trim() : "";
        if (!question) {
            return res.status(400).json({ error: "A non-empty question is required." });
        }

        const queryVector = await createEmbedding(question, "RETRIEVAL_QUERY");
        const results = await pinecone.index({ name: pineconeIndexName }).query({
            vector: queryVector,
            topK: 3,
            includeMetadata: true,
        });
        const matches = results.matches || [];
        const context = matches
            .map((match) => match.metadata?.text)
            .filter((chunk) => typeof chunk === "string" && chunk.length > 0);

        if (context.length === 0) {
            return res.status(404).json({ error: "No relevant document content was found." });
        }

        const response = await gemini.models.generateContent({
            model: "gemini-2.5-flash",
            contents: [
                "Answer the question using only the document excerpts below. If the excerpts do not contain the answer, say that the uploaded documents do not provide enough information.",
                `Document excerpts:\n${context.map((chunk, index) => `[${index + 1}] ${chunk}`).join("\n\n")}`,
                `Question: ${question}`,
            ].join("\n\n"),
        });

        return res.json({
            answer: response.text,
            sources: matches.map((match) => ({
                filename: match.metadata?.filename,
                chunkIndex: match.metadata?.chunkIndex,
                score: match.score,
            })),
        });
    } catch (error) {
        return next(error);
    }
});

module.exports = router;