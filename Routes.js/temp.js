import express from "express";
import ai from "../config/gemini.js";

const router = express.Router();

router.get("/test", (_req, res) => {
    res.send("AI ROUTES WORKING SUCCESSFULLY");
});

router.post("/summarize", async (req, res) => {
    const text = req.body?.task ?? req.body?.text;
    //check if text is provided and is a non-empty string
    if (typeof text !== "string" || !text.trim()) {
        return res.status(400).json({ message: "Provide text in the task or text field" });
    }

    try {
        const contents = `Summarize the following text in 2-3 sentences:\n\n${text.trim()}`;
        let response;

        try {
            response = await ai.models.generateContent({
                model: "gemini-3.8-flash",
                contents
            });
        } catch (error) {
            if (![429, 500, 502, 503, 504].includes(error.status)) {
                throw error;
            }

            console.warn("Primary Gemini model is temporarily unavailable; trying fallback.");
            response = await ai.models.generateContent({
                model: "gemini-3.5-flash-lite",
                contents
            });
        }

        res.json({
            summary: response.text
        });
    } catch (error) {
        console.error("Error summarizing text:", error);
        const status = error.status === 403 ? 503
            : [429, 500, 502, 503, 504].includes(error.status) ? 503
                : 502;
        const message = error.status === 403
            ? "Gemini access is unavailable. Check the API key's project access and billing."
            : status === 503
                ? "Gemini is temporarily unavailable. Please try again shortly."
                : "Gemini could not complete the summarization request.";

        res.status(status).json({
            message,
            error: "AI summarization failed"
        });
    }
});

export default router;