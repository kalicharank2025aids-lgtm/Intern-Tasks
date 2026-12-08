const { z } = require('zod');
const User = require('../models/User');
const Task = require('../models/Task');
const logger = require('../utils/logger');

exports.listUsers = async (req, res) => {
  res.json(await User.find().select('-password').sort({ createdAt: -1 }));
};

exports.getUser = async (req, res) => {
  const user = await User.findById(req.params.id).select('-password');
  if (!user) return res.status(404).json({ message: 'User not found' });
  if (req.user.role !== 'admin' && String(req.user._id) !== String(user._id)) return res.status(403).json({ message: 'Not authorized' });
  const tasks = await Task.find({ assignedTo: user._id });
  res.json({ user, tasks });
};

exports.updateUser = async (req, res) => {
  const data = z.object({ role: z.enum(['admin', 'member']).optional(), active: z.boolean().optional() }).parse(req.body);
  const user = await User.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true }).select('-password');
  if (!user) return res.status(404).json({ message: 'User not found' });
  logger.info('User admin action', { action: 'user.update', user: req.user._id, target: user._id, data });
  res.json(user);
};
