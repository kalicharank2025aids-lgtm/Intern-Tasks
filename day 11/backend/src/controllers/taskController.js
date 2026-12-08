const { z } = require('zod');
const Task = require('../models/Task');
const Notification = require('../models/Notification');
const logger = require('../utils/logger');

const taskSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().max(5000).optional().default(''),
  priority: z.enum(['Low', 'Medium', 'High']).optional(),
  status: z.enum(['Pending', 'In Progress', 'Completed']).optional(),
  dueDate: z.string().nullable().optional(),
  assignedTo: z.string().nullable().optional()
});

exports.createTask = async (req, res) => {
  const data = taskSchema.parse(req.body);
  const task = await Task.create({ ...data, createdBy: req.user._id });
  if (task.assignedTo) await notifyAssignment(task, req.io);
  logger.info('Task created', { action: 'task.create', user: req.user._id, task: task._id });
  res.status(201).json(await task.populate(['createdBy', 'assignedTo']));
};

exports.listTasks = async (req, res) => {
  const filter = {};
  if (req.user.role !== 'admin') filter.assignedTo = req.user._id;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.search) filter.title = { $regex: req.query.search, $options: 'i' };
  const sort = req.query.sort === 'dueDate' ? { dueDate: 1 } : { priority: 1, createdAt: -1 };
  const tasks = await Task.find(filter).populate('createdBy assignedTo').sort(sort);
  res.json(tasks);
};

exports.getTask = async (req, res) => {
  const task = await Task.findById(req.params.id).populate('createdBy assignedTo');
  if (!task) return res.status(404).json({ message: 'Task not found' });
  if (req.user.role !== 'admin' && String(task.assignedTo?._id) !== String(req.user._id) && String(task.createdBy?._id) !== String(req.user._id)) {
    return res.status(403).json({ message: 'You are not authorized to view this task' });
  }
  res.json(task);
};

exports.updateTask = async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) return res.status(404).json({ message: 'Task not found' });
  if (req.user.role !== 'admin' && String(task.createdBy) !== String(req.user._id) && String(task.assignedTo) !== String(req.user._id)) {
    return res.status(403).json({ message: 'Not authorized' });
  }
  const data = taskSchema.partial().parse(req.body);
  const oldAssignee = String(task.assignedTo || '');
  Object.assign(task, data);
  await task.save();
  if (data.assignedTo && oldAssignee !== data.assignedTo) await notifyAssignment(task, req.io);
  logger.info('Task updated', { action: 'task.update', user: req.user._id, task: task._id });
  await task.populate(['createdBy', 'assignedTo']);
  res.json(task);
};

exports.deleteTask = async (req, res) => {
  const task = await Task.findByIdAndDelete(req.params.id);
  if (!task) return res.status(404).json({ message: 'Task not found' });
  logger.info('Task deleted', { action: 'task.delete', user: req.user._id, task: task._id });
  res.json({ message: 'Task deleted' });
};

async function notifyAssignment(task, io) {
  await Notification.create({ recipient: task.assignedTo, message: `You were assigned: ${task.title}`, type: 'assignment', task: task._id });
  io?.to(String(task.assignedTo)).emit('notification', { message: `You were assigned: ${task.title}`, task: task._id });
  io?.emit('activity', { message: `Task assigned: ${task.title}`, timestamp: new Date() });
}
