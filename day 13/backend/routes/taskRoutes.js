import { Router } from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { z } from "zod";
import { cloudinary, cloudinaryConfigured } from "../config/cloudinary.js";
import upload from "../middleware/upload.js";
import Activity from "../models/Activity.js";
import Task from "../models/Task.js";
import User from "../models/User.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import logger from "../config/logger.js";
import { recordActivity } from "../utils/notify.js";

const router = Router();
const uploadDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../uploads");
const taskSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(5000).optional().default(""),
  status: z.enum(["pending", "in-progress", "completed"]).optional().default("pending"),
  priority: z.enum(["low", "medium", "high"]).optional().default("medium"),
  dueDate: z.union([z.string().date(), z.literal("")]).optional(),
  assignedTo: z.string().nullable().optional(),
});
const updateSchema = taskSchema.partial();
const sortFields = {
  dueDate: { dueDate: 1 },
  newest: { updatedAt: -1 },
};

function isAdmin(user) {
  return user.role === "admin";
}

function canAccessTask(user, task) {
  return isAdmin(user) ||
    task.createdBy?._id?.toString() === user._id.toString() ||
    task.createdBy?.toString() === user._id.toString() ||
    task.assignedTo?._id?.toString() === user._id.toString() ||
    task.assignedTo?.toString() === user._id.toString();
}

function populatedTask(query) {
  return query
    .populate("assignedTo", "name email role")
    .populate("createdBy", "name email role");
}

async function findTaskForUser(id, user) {
  if (!mongoose.isValidObjectId(id)) return null;
  const task = await populatedTask(Task.findById(id));
  return task && canAccessTask(user, task) ? task : null;
}

async function removePreviousAttachment(task) {
  if (!task.attachment) return;
  if (task.attachment.storage === "local") {
    await fs.rm(path.join(uploadDirectory, task.attachment.filename), { force: true });
  } else if (task.attachment.publicId) {
    await cloudinary.uploader.destroy(task.attachment.publicId, {
      resource_type: task.attachment.mimeType === "application/pdf" ? "raw" : "image",
    });
  }
}

router.get("/", requireAuth, async (req, res, next) => {
  try {
    const filter = {};
    if (!isAdmin(req.user)) {
      filter.$or = [{ assignedTo: req.user._id }, { createdBy: req.user._id }];
    }
    if (["pending", "in-progress", "completed"].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (typeof req.query.search === "string" && req.query.search.trim()) {
      filter.title = { $regex: req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    }
    const tasks = await populatedTask(Task.find(filter))
      .sort(sortFields[req.query.sort] || { updatedAt: -1 })
      .limit(200)
      .lean();
    if (req.query.sort === "priority") {
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      tasks.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
    }
    return res.json({ tasks });
  } catch (error) {
    return next(error);
  }
});

router.post("/", requireAuth, async (req, res, next) => {
  try {
    const parsed = taskSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Check the task title, status, priority, and due date." });
    }
    const data = parsed.data;
    let assignedTo = null;
    if (data.assignedTo) {
      if (!isAdmin(req.user)) {
        return res.status(403).json({ message: "Only administrators can assign tasks." });
      }
      if (!mongoose.isValidObjectId(data.assignedTo) || !(await User.exists({ _id: data.assignedTo, active: true }))) {
        return res.status(400).json({ message: "Choose an active workspace member." });
      }
      assignedTo = data.assignedTo;
    }
    const task = await Task.create({
      ...data,
      dueDate: data.dueDate ? new Date(`${data.dueDate}T00:00:00.000Z`) : null,
      assignedTo,
      createdBy: req.user._id,
    });
    await recordActivity(req, {
      action: `${req.user.name} created “${task.title}”.`,
      task: task._id,
      type: "task",
    });
    if (assignedTo) {
      await recordActivity(req, {
        action: `${req.user.name} assigned “${task.title}” to a teammate.`,
        task: task._id,
        recipient: assignedTo,
        type: "assignment",
      });
    }
    const populated = await populatedTask(Task.findById(task._id));
    return res.status(201).json({ task: populated });
  } catch (error) {
    return next(error);
  }
});

router.get("/:id", requireAuth, async (req, res, next) => {
  try {
    const task = await findTaskForUser(req.params.id, req.user);
    if (!task) return res.status(404).json({ message: "Task not found." });
    return res.json({ task });
  } catch (error) {
    return next(error);
  }
});

router.put("/:id", requireAuth, async (req, res, next) => {
  try {
    const task = await findTaskForUser(req.params.id, req.user);
    if (!task) return res.status(404).json({ message: "Task not found." });
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success || Object.keys(parsed.data || {}).length === 0) {
      return res.status(400).json({ message: "Provide valid task fields to update." });
    }
    const data = parsed.data;
    if (!isAdmin(req.user) && Object.hasOwn(data, "assignedTo")) {
      return res.status(403).json({ message: "Only administrators can reassign tasks." });
    }
    if (
      !isAdmin(req.user) &&
      task.assignedTo?._id?.toString() !== req.user._id.toString() &&
      Object.keys(data).some((key) => key !== "status")
    ) {
      return res.status(403).json({ message: "You can only change the status of tasks assigned to you." });
    }
    const previousAssigneeId = task.assignedTo?._id?.toString() || task.assignedTo?.toString() || "";
    if (Object.hasOwn(data, "assignedTo")) {
      if (data.assignedTo && (!mongoose.isValidObjectId(data.assignedTo) ||
          !(await User.exists({ _id: data.assignedTo, active: true })))) {
        return res.status(400).json({ message: "Choose an active workspace member." });
      }
      task.assignedTo = data.assignedTo || null;
    }
    if (Object.hasOwn(data, "dueDate")) {
      task.dueDate = data.dueDate ? new Date(`${data.dueDate}T00:00:00.000Z`) : null;
    }
    for (const key of ["title", "description", "status", "priority"]) {
      if (Object.hasOwn(data, key)) task[key] = data[key];
    }
    await task.save();
    await recordActivity(req, {
      action: `${req.user.name} updated “${task.title}”.`,
      task: task._id,
      type: "task",
    });
    if (Object.hasOwn(data, "assignedTo")) {
      const newAssigneeId = data.assignedTo || "";
      if (previousAssigneeId !== newAssigneeId) {
        await recordActivity(req, {
          action: newAssigneeId
            ? `${req.user.name} assigned “${task.title}” to a teammate.`
            : `${req.user.name} removed the assignee from “${task.title}”.`,
          task: task._id,
          recipient: newAssigneeId || null,
          type: "assignment",
        });
      }
    }
    const populated = await populatedTask(Task.findById(task._id));
    return res.json({ task: populated });
  } catch (error) {
    return next(error);
  }
});

router.delete("/:id", requireAuth, requireRole("admin"), async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found." });
    await removePreviousAttachment(task);
    await Task.findByIdAndDelete(task._id);
    await Activity.deleteMany({ task: task._id });
    await recordActivity(req, {
      action: `${req.user.name} deleted “${task.title}”.`,
      type: "task",
    });
    return res.json({ message: "Task deleted." });
  } catch (error) {
    return next(error);
  }
});

router.post("/:id/attachment", requireAuth, upload.single("attachment"), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: "Choose a PDF or image to upload." });
    const task = await findTaskForUser(req.params.id, req.user);
    if (!task) return res.status(404).json({ message: "Task not found." });
    if (!isAdmin(req.user) && task.assignedTo?._id?.toString() !== req.user._id.toString() &&
        task.createdBy?._id?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "You cannot add attachments to this task." });
    }

    await removePreviousAttachment(task);
    const originalName = path.basename(req.file.originalname).slice(0, 180);
    const attachment = {
      originalName,
      mimeType: req.file.mimetype,
      size: req.file.size,
    };
    if (cloudinaryConfigured) {
      const result = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { resource_type: "auto", type: "authenticated", folder: "pulseworks/tasks" },
          (error, uploaded) => (error ? reject(error) : resolve(uploaded)),
        );
        stream.end(req.file.buffer);
      });
      attachment.filename = path.basename(result.public_id);
      attachment.publicId = result.public_id;
      attachment.storage = "cloudinary";
    } else {
      await fs.mkdir(uploadDirectory, { recursive: true });
      const extension = path.extname(originalName).toLowerCase();
      const filename = `${crypto.randomUUID()}${extension}`;
      await fs.writeFile(path.join(uploadDirectory, filename), req.file.buffer, { flag: "wx" });
      attachment.filename = filename;
      attachment.publicId = "";
      attachment.storage = "local";
    }
    task.attachment = attachment;
    await task.save();
    await recordActivity(req, {
      action: `${req.user.name} attached a file to “${task.title}”.`,
      task: task._id,
    });
    return res.status(201).json({ task: await populatedTask(Task.findById(task._id)) });
  } catch (error) {
    logger.error("task_attachment_upload_failed", { message: error.message, taskId: req.params.id });
    return next(error);
  }
});

router.get("/:id/attachment", requireAuth, async (req, res, next) => {
  try {
    const task = await findTaskForUser(req.params.id, req.user);
    if (!task?.attachment) return res.status(404).json({ message: "Attachment not found." });
    if (task.attachment.storage === "cloudinary") {
      const url = cloudinary.url(task.attachment.publicId, {
        secure: true,
        sign_url: true,
        type: "authenticated",
        resource_type: task.attachment.mimeType === "application/pdf" ? "raw" : "image",
        attachment: task.attachment.originalName,
      });
      return res.redirect(url);
    }
    return res.download(path.join(uploadDirectory, task.attachment.filename), task.attachment.originalName);
  } catch (error) {
    return next(error);
  }
});

export default router;
