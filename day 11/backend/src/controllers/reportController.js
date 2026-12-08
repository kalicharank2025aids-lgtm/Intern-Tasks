const { z } = require('zod');
const Task = require('../models/Task');

const dashboardQuery = z.object({
  status: z.enum(['Pending', 'In Progress', 'Completed']).optional()
});
const analyticsQuery = z.object({
  period: z.enum(['7d', '30d', '90d', 'all']).default('30d')
});

exports.dashboard = async (req, res) => {
  const query = dashboardQuery.parse(req.query);
  const filter = {};
  if (req.user.role !== 'admin') filter.assignedTo = req.user._id;
  if (query.status) filter.status = query.status;

  const [statusCounts, recentTasks] = await Promise.all([
    Task.aggregate([
      { $match: filter },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]),
    Task.find(filter).populate('createdBy assignedTo').sort({ createdAt: -1 }).limit(5)
  ]);
  const counts = { Pending: 0, 'In Progress': 0, Completed: 0 };
  for (const item of statusCounts) counts[item._id] = item.count;

  res.json({
    summary: {
      total: Object.values(counts).reduce((total, count) => total + count, 0),
      pending: counts.Pending,
      inProgress: counts['In Progress'],
      completed: counts.Completed
    },
    recentTasks
  });
};

exports.analytics = async (req, res) => {
  const { period } = analyticsQuery.parse(req.query);
  const filter = {};
  if (req.user.role !== 'admin') filter.assignedTo = req.user._id;
  if (period !== 'all') {
    const days = Number(period.slice(0, -1));
    filter.createdAt = { $gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000) };
  }

  const [statusBreakdown, priorityBreakdown] = await Promise.all([
    Task.aggregate([
      { $match: filter },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]),
    Task.aggregate([
      { $match: filter },
      { $group: { _id: '$priority', count: { $sum: 1 } } }
    ])
  ]);
  const total = statusBreakdown.reduce((sum, item) => sum + item.count, 0);
  const completed = statusBreakdown.find(item => item._id === 'Completed')?.count || 0;

  res.json({
    period,
    total,
    completed,
    completionRate: total ? Math.round((completed / total) * 100) : 0,
    statusBreakdown,
    priorityBreakdown
  });
};
