import "dotenv/config";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { Server } from "socket.io";
import Activity from "./models/Activity.js";
import { requireAuth } from "./middleware/auth.js";
import aiLimiter from "./middleware/aiLimiter.js";
import requestLogger from "./middleware/requestLogger.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import activityRoutes from "./routes/activityRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import messageRoutes from "./routes/messageRoutes.js";
import taskRoutes from "./routes/taskRoutes.js";
import aiRoutes from "./routes/temp.js";
import userRoutes from "./routes/userRoutes.js";
import { attachSockets } from "./sockets/index.js";
import logger from "./config/logger.js";

const app = express();
const httpServer = createServer(app);
const port = Number(process.env.PORT) || 5000;
const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim());
const vercelPreviewOrigin =
  /^https:\/\/pulseworks-frontend-pcb5-[a-z0-9]+-krishkarthiks2025aids-1873\.vercel\.app$/i;
function isAllowedOrigin(origin) {
  return !origin || allowedOrigins.includes(origin) || vercelPreviewOrigin.test(origin);
}
const io = new Server(httpServer, {
  cors: { origin: isAllowedOrigin, credentials: true },
});

app.set("io", io);
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (isAllowedOrigin(origin)) return callback(null, true);
    return callback(new Error("This frontend origin is not allowed."));
  },
  credentials: true,
}));
app.use(express.json({ limit: "64kb" }));
app.use(cookieParser());
app.use(requestLogger);
app.use("/api", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    realtime: io.engine.clientsCount,
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/users", userRoutes);
app.use("/api/activity", activityRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/ai", aiLimiter, requireAuth, aiRoutes);

app.use((req, res) => res.status(404).json({ message: "API route not found." }));

app.use((error, req, res, _next) => {
  if (error?.message === "This frontend origin is not allowed.") {
    return res.status(403).json({ message: error.message });
  }
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({ message: "Invalid JSON request body." });
  }
  if (error?.name === "MulterError") {
    const message = error.code === "LIMIT_FILE_SIZE"
      ? "Files must be 5 MB or smaller."
      : "The file upload could not be completed.";
    return res.status(400).json({ message });
  }
  if (error?.message === "Upload a PDF, JPG, PNG, or WebP file.") {
    return res.status(400).json({ message: error.message });
  }
  if (
    error instanceof mongoose.Error.ValidationError ||
    error instanceof mongoose.Error.CastError
  ) {
    return res.status(400).json({ message: error.message });
  }
  logger.error("unhandled_api_error", {
    message: error.message,
    stack: error.stack,
    method: req.method,
    endpoint: req.originalUrl,
    userId: req.user?._id?.toString(),
  });
  return res.status(500).json({ message: "Something went wrong. Please try again." });
});

attachSockets(io);

async function startServer() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("Set JWT_SECRET to a random value of at least 32 characters in .env.");
  }
  const mongoUri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/user_api";
  await mongoose.connect(mongoUri);
  httpServer.listen(port, () => {
    logger.info("server_started", { port, database: mongoose.connection.name });
    console.log(`PulseWorks API listening on http://localhost:${port}`);
  });
}

if (process.argv[1] && path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1])) {
  startServer().catch((error) => {
    logger.error("server_start_failed", { message: error.message, stack: error.stack });
    console.error("Failed to start PulseWorks:", error.message);
    process.exitCode = 1;
  });
}

export { app, io };
