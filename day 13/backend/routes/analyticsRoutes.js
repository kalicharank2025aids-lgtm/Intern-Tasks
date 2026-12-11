import { Router } from "express";
import Task from "../models/Task.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/", requireAuth, async (req, res, next) => {
  try {
    const filter = req.user.role === "admin"
      ? {}
      : { $or: [{ assignedTo: req.user._id }, { createdBy: req.user._id }] };
    const [metrics] = await Task.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          pending: { $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] } },
          progress: { $sum: { $cond: [{ $eq: ["$status", "in-progress"] }, 1, 0] } },
          completed: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
        },
      },
    ]);

    return res.json({
      analytics: {
        total: metrics?.total ?? 0,
        pending: metrics?.pending ?? 0,
        progress: metrics?.progress ?? 0,
        completed: metrics?.completed ?? 0,
      },
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
