const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const User = require('../models/User');
const logger = require('../utils/logger');

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email(),
  password: z.string().min(6).max(72)
});
const loginSchema = z.object({ email: z.email(), password: z.string().min(1) });

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000
});

exports.register = async (req, res) => {
  const data = registerSchema.parse(req.body);
  const password = await bcrypt.hash(data.password, 12);
  const count = await User.countDocuments();
  const user = await User.create({ ...data, password, role: count === 0 ? 'admin' : 'member' });
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
  logger.info('User registered', { action: 'register', user: user._id });
  res.cookie('token', token, cookieOptions()).status(201).json({
    user: { id: user._id, name: user.name, email: user.email, role: user.role }
  });
};

exports.login = async (req, res) => {
  const data = loginSchema.parse(req.body);
  const user = await User.findOne({ email: data.email }).select('+password');
  if (!user || !user.active || !(await bcrypt.compare(data.password, user.password))) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
  logger.info('User login', { action: 'login', user: user._id, endpoint: '/api/auth/login' });
  res.cookie('token', token, cookieOptions()).json({
    user: { id: user._id, name: user.name, email: user.email, role: user.role }
  });
};

exports.logout = (req, res) => {
  logger.info('User logout', { action: 'logout', user: req.user._id });
  res.clearCookie('token', cookieOptions()).json({ message: 'Logged out' });
};

exports.me = (req, res) => {
  res.json({ user: { id: req.user._id, name: req.user.name, email: req.user.email, role: req.user.role, active: req.user.active } });
};
