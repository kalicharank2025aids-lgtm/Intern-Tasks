import jwt from "jsonwebtoken";
import { z } from "zod";
import DirectMessage from "../models/DirectMessage.js";
import User from "../models/User.js";
import logger from "../config/logger.js";

function readCookie(header, name) {
  const entry = header?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return entry ? decodeURIComponent(entry.slice(name.length + 1)) : null;
}

export function attachSockets(io) {
  io.use(async (socket, next) => {
    try {
      const token = readCookie(socket.handshake.headers.cookie, "pulseworks_token");
      if (!token) return next(new Error("Authentication required."));
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findOne({ _id: payload.sub, active: true }).select("_id name role");
      if (!user) return next(new Error("Account unavailable."));
      socket.user = user;
      return next();
    } catch {
      return next(new Error("Your session has expired."));
    }
  });

  io.on("connection", (socket) => {
    const userRoom = `user:${socket.user._id}`;
    socket.join(userRoom);
    socket.join("workspace");
    socket.broadcast.emit("presence:update", { userId: socket.user._id, online: true });

    socket.on("chat:send", async (payload, acknowledge = () => {}) => {
      const parsed = z.object({
        recipientId: z.string().regex(/^[a-f\d]{24}$/i),
        content: z.string().trim().min(1).max(2000),
      }).safeParse(payload);
      if (!parsed.success) {
        acknowledge({ error: "Enter a message of 1–2000 characters." });
        return;
      }
      try {
        const recipient = await User.findOne({ _id: parsed.data.recipientId, active: true }).select("_id");
        if (!recipient || recipient._id.equals(socket.user._id)) {
          acknowledge({ error: "Choose an active teammate." });
          return;
        }
        const message = await DirectMessage.create({
          sender: socket.user._id,
          recipient: recipient._id,
          content: parsed.data.content,
        });
        const data = {
          _id: message._id,
          sender: socket.user._id,
          recipient: recipient._id,
          content: message.content,
          createdAt: message.createdAt,
        };
        io.to(`user:${recipient._id}`).emit("chat:message", data);
        socket.emit("chat:message", data);
        logger.info("direct_message_sent", {
          senderId: socket.user._id.toString(),
          recipientId: recipient._id.toString(),
        });
        acknowledge({ message: data });
      } catch (error) {
        logger.error("socket_message_failed", { message: error.message, userId: socket.user._id.toString() });
        acknowledge({ error: "Your message could not be sent. Please try again." });
      }
    });

    socket.on("disconnect", () => {
      socket.broadcast.emit("presence:update", { userId: socket.user._id, online: false });
    });
  });
}
