const logger = require('../utils/logger');

exports.notFound = (req, res) => res.status(404).json({ message: 'Route not found' });

exports.errorHandler = (err, req, res, next) => {
  logger.error('API error', { message: err.message, endpoint: req.originalUrl, user: req.user?._id });
  if (err.code === 11000) return res.status(409).json({ message: 'Email already exists' });
  return res.status(err.status || 500).json({ message: err.message || 'Server error' });
};
