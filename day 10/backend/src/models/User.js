const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 6, select: false },
  role: { type: String, enum: ['admin', 'member'], default: 'member' },
  active: { type: Boolean, default: true },
  avatar: String
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
