import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { requireAuth, requireRole } from "../middleware/auth.js";
import User from "../models/User.js";
import Task from "../models/Task.js";
import { recordActivity } from "../utils/notify.js";

const router = Router();
const userUpdateSchema = z.object({
  role: z.enum(["admin", "member"]).optional(),
  active: z.boolean().optional(),
});

router.get("/teammates", requireAuth, async (req, res, next) => {
  try {
    const users = await User.find({
      active: true,
      role: { $in: ["admin", "member"] },
      password: { $exists: true },
      _id: { $ne: req.user._id },
    })
      .select("name role")
      .sort({ name: 1 })
      .lean();
    return res.json({ users });
  } catch (error) {
    return next(error);
  }
});

router.get("/", requireAuth, requireRole("admin"), async (_req, res, next) => {
  try {
    const users = await User.find({
      role: { $in: ["admin", "member"] },
      password: { $exists: true },
    }).select("name email role active createdAt").sort({ name: 1 }).lean();
    return res.json({ users });
  } catch (error) {
    return next(error);
  }
});

router.get("/:id", requireAuth, async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid user ID." });
  if (req.user.role !== "admin" && req.user._id.toString() !== req.params.id) {
    return res.status(403).json({ message: "You can only view your own profile." });
  }
  try {
    const user = await User.findById(req.params.id).select("name email role active createdAt").lean();
    if (!user) return res.status(404).json({ message: "User not found." });
    const taskCount = await Task.countDocuments(
      req.user.role === "admin" ? { assignedTo: user._id } : { assignedTo: req.user._id },
    );
    return res.json({ user, taskCount });
  } catch (error) {
    return next(error);
  }
});

router.patch("/:id", requireAuth, requireRole("admin"), async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid user ID." });
  const parsed = userUpdateSchema.safeParse(req.body);
  if (!parsed.success || Object.keys(parsed.data || {}).length === 0) {
    return res.status(400).json({ message: "Provide a valid role or account status." });
  }
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found." });
    if (user._id.equals(req.user._id) && parsed.data.active === false) {
      return res.status(400).json({ message: "You cannot deactivate your own account." });
    }
    if (
      user.role === "admin" &&
      (parsed.data.role === "member" || parsed.data.active === false) &&
      (await User.countDocuments({ role: "admin", active: true })) <= 1
    ) {
      return res.status(400).json({ message: "The workspace must keep at least one active administrator." });
    }
    Object.assign(user, parsed.data);
    await user.save();
    await recordActivity(req, { type: "user", action: `${req.user.name} updated ${user.name}'s account.` });
    return res.json({
      user: { id: user._id, name: user.name, email: user.email, role: user.role, active: user.active },
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
