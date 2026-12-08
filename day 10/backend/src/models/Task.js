const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, default: '', maxlength: 5000 },
  priority: { type: String, enum: ['Low', 'Medium', 'High'], default: 'Medium' },
  status: { type: String, enum: ['Pending', 'In Progress', 'Completed'], default: 'Pending' },
  dueDate: Date,
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  attachment: {
    url: String,
    name: String,
    type: String,
    size: Number
  },
  aiSummary: { type: String, default: '' }
}, { timestamps: true });

taskSchema.index({ title: 'text', description: 'text' });
module.exports = mongoose.model('Task', taskSchema);
