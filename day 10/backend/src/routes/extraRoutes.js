const router = require('express').Router();
const cloudinary = require('../config/cloudinary');
const upload = require('../middleware/upload');
const Task = require('../models/Task');
const Notification = require('../models/Notification');
const Message = require('../models/Message');
const { requireAuth } = require('../middleware/auth');
const { rateLimit } = require('express-rate-limit');

router.use(requireAuth);

router.post('/uploads/task/:taskId', upload.single('attachment'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'A file is required' });
  const task = await Task.findById(req.params.taskId);
  if (!task) return res.status(404).json({ message: 'Task not found' });
  if (!process.env.CLOUDINARY_CLOUD_NAME) return res.status(503).json({ message: 'Cloudinary is not configured' });
  const result = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: 'pulseworks/tasks', resource_type: 'auto' },
      (error, value) => error ? reject(error) : resolve(value)
    );
    stream.end(req.file.buffer);
  });
  task.attachment = { url: result.secure_url, name: req.file.originalname, type: req.file.mimetype, size: req.file.size };
  await task.save();
  res.json(task);
});

const aiLimiter = rateLimit({ windowMs: 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
router.post('/ai/summarize', aiLimiter, async (req, res) => {
  const { description, taskId } = req.body;
  if (!description?.trim()) return res.status(400).json({ message: 'Task description is required' });
  if (!process.env.AI_API_KEY) return res.status(503).json({ message: 'AI API key is not configured' });
  const response = await fetch(`${process.env.AI_API_URL}?key=${encodeURIComponent(process.env.AI_API_KEY)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text: `Summarize this task in 2 concise sentences:\n${description.slice(0, 5000)}` }] }] })
  });
  if (!response.ok) return res.status(502).json({ message: 'AI provider request failed' });
  const data = await response.json();
  const summary = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!summary) return res.status(502).json({ message: 'No summary returned by AI provider' });
  if (taskId) await Task.findByIdAndUpdate(taskId, { aiSummary: summary });
  res.json({ summary });
});

router.get('/notifications', async (req, res) => {
  res.json(await Notification.find({ recipient: req.user._id }).populate('task').sort({ createdAt: -1 }).limit(50));
});

router.patch('/notifications/:id/read', async (req, res) => {
  const notification = await Notification.findOneAndUpdate({ _id: req.params.id, recipient: req.user._id }, { read: true }, { new: true });
  res.json(notification || null);
});

router.get('/chat/:recipientId', async (req, res) => {
  const messages = await Message.find({
    $or: [
      { sender: req.user._id, recipient: req.params.recipientId },
      { sender: req.params.recipientId, recipient: req.user._id }
    ]
  }).populate('sender recipient', 'name email').sort({ createdAt: 1 }).limit(100);
  res.json(messages);
});

module.exports = router;
