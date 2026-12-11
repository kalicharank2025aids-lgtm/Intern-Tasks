import { Router } from "express";
import mongoose from "mongoose";
import Activity from "../models/Activity.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/", requireAuth, async (req, res, next) => {
  try {
    const filter = req.user.role === "admin"
      ? {}
      : { $or: [{ recipient: null }, { recipient: req.user._id }] };
    const activities = await Activity.find(filter)
      .populate("actor", "name")
      .populate("task", "title")
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();
    return res.json({ activities });
  } catch (error) {
    return next(error);
  }
});

router.patch("/:id/read", requireAuth, async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid notification ID." });
  try {
    const activity = await Activity.findOne({
      _id: req.params.id,
      $or: [{ recipient: req.user._id }, { recipient: null }],
    });
    if (!activity) return res.status(404).json({ message: "Notification not found." });
    activity.readAt = new Date();
    await activity.save();
    return res.json({ message: "Notification marked as read." });
  } catch (error) {
    return next(error);
  }
});

export default router;
