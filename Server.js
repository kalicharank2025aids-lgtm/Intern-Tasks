import express from "express";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";
import "dotenv/config";
import cookieParser from "cookie-parser";
import userRoutes from "./Routes.js/UserRoutes.js";
import authRoutes from "./Routes.js/AuthRoutes.js";
import logger from "./middleware/logger.js";
import aiRoutes from "./Routes.js/temp.js";

const app = express();
const PORT = process.env.PORT || 5000;
const allowedOrigins = (process.env.CLIENT_ORIGINS ||
    "http://localhost:5173,http://127.0.0.1:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(helmet());
app.use(logger);
app.use(express.json());
app.use(cookieParser());
app.use(cors({
    origin(origin, callback) {
        callback(null, !origin || allowedOrigins.includes(origin));
    },
    credentials: true
}));
app.use("/api/auth", authRoutes);

app.use("/api/ai", aiLimiter, aiRoutes);

app.use("/api/users", userRoutes);
app.use("/users", userRoutes);

const startServer = async () => {
    const mongoUri = process.env.MONGODB_URI || process.env.URL;

    if (!mongoUri) {
        throw new Error("MONGODB_URI or URL is not set");
    }
    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is not set");
    }

    await mongoose.connect(mongoUri);
    app.listen(PORT, () => {
        console.log(`Server listening on port ${PORT}`);
    });
};

startServer().catch((error) => {
    console.error("Failed to start server:", error);
    process.exitCode = 1;
});