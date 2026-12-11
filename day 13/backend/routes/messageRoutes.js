import { Router } from "express";
import mongoose from "mongoose";
import DirectMessage from "../models/DirectMessage.js";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/:userId", requireAuth, async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.userId)) return res.status(400).json({ message: "Invalid teammate ID." });
  try {
    const otherUser = await User.exists({ _id: req.params.userId, active: true });
    if (!otherUser) return res.status(404).json({ message: "Teammate not found." });
    const messages = await DirectMessage.find({
      $or: [
        { sender: req.user._id, recipient: req.params.userId },
        { sender: req.params.userId, recipient: req.user._id },
      ],
    }).sort({ createdAt: 1 }).limit(200).lean();
    await DirectMessage.updateMany(
      { sender: req.params.userId, recipient: req.user._id, readAt: null },
      { $set: { readAt: new Date() } },
    );
    return res.json({ messages });
  } catch (error) {
    return next(error);
  }
});

export default router;
