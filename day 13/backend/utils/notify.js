import Activity from "../models/Activity.js";
import logger from "../config/logger.js";

export async function recordActivity(req, { action, type = "task", task = null, recipient = null }) {
  const activity = await Activity.create({
    action,
    type,
    task,
    recipient,
    actor: req.user?._id ?? null,
  });
  const io = req.app.get("io");
  if (io) {
    const payload = {
      _id: activity._id,
      action: activity.action,
      type: activity.type,
      createdAt: activity.createdAt,
      task,
      actor: req.user ? { _id: req.user._id, name: req.user.name } : null,
    };
    io.to(recipient ? `user:${recipient}` : "workspace").emit("notification:new", payload);
    io.to("workspace").emit("activity:new", payload);
  }
  logger.info("workspace_activity", {
    action,
    type,
    actorId: req.user?._id?.toString(),
    taskId: task?.toString?.(),
    recipientId: recipient?.toString?.(),
    endpoint: req.originalUrl,
  });
  return activity;
}
