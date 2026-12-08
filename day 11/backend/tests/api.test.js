process.env.JWT_SECRET = 'test-secret-with-more-than-thirty-two-characters';

jest.mock('../src/models/User', () => ({
  countDocuments: jest.fn(),
  create: jest.fn(),
  findOne: jest.fn(),
  findById: jest.fn()
}));

jest.mock('../src/models/Task', () => ({
  aggregate: jest.fn(),
  find: jest.fn()
}));

const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const User = require('../src/models/User');
const Task = require('../src/models/Task');

describe('PulseWorks API', () => {
  let currentUser;
  let agent;

  beforeEach(async () => {
    jest.clearAllMocks();
    currentUser = {
      _id: 'user-1',
      name: 'Taylor Tester',
      email: 'taylor@example.com',
      password: await bcrypt.hash('correct-password', 6),
      role: 'admin',
      active: true
    };
    User.countDocuments.mockResolvedValue(0);
    User.create.mockImplementation(async data => {
      currentUser = { ...currentUser, ...data, _id: 'user-1', active: true };
      return currentUser;
    });
    User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(currentUser) });
    User.findById.mockImplementation(async id => id === currentUser._id ? currentUser : null);
    agent = request.agent(app);
  });

  describe('POST /api/auth/register', () => {
    it('registers a valid user and sets an HTTP-only auth cookie', async () => {
      const response = await agent.post('/api/auth/register').send({
        name: 'Taylor Tester',
        email: 'taylor@example.com',
        password: 'correct-password'
      });

      expect(response.status).toBe(201);
      expect(response.body.user).toMatchObject({
        id: 'user-1',
        email: 'taylor@example.com',
        role: 'admin'
      });
      expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
      expect(User.create).toHaveBeenCalledWith(expect.objectContaining({
        email: 'taylor@example.com',
        role: 'admin'
      }));
      expect(currentUser.password).not.toBe('correct-password');
    });

    it('rejects invalid registration data', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'T',
        email: 'not-an-email',
        password: '123'
      });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Invalid request');
      expect(User.create).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in a user with valid credentials', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: 'taylor@example.com',
        password: 'correct-password'
      });

      expect(response.status).toBe(200);
      expect(response.body.user.email).toBe('taylor@example.com');
      expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
    });

    it('rejects an incorrect password', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: 'taylor@example.com',
        password: 'incorrect-password'
      });

      expect(response.status).toBe(401);
      expect(response.body.message).toBe('Invalid email or password');
    });

    it('rejects malformed login data', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: 'invalid',
        password: ''
      });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Invalid request');
    });
  });

  describe('GET /api/dashboard', () => {
    it('returns summary counts and recent tasks to an authenticated user', async () => {
      await agent.post('/api/auth/register').send({
        name: 'Taylor Tester',
        email: 'taylor@example.com',
        password: 'correct-password'
      });
      const recentTasks = [{ _id: 'task-1', title: 'Ship API tests', status: 'Pending' }];
      Task.aggregate.mockResolvedValue([
        { _id: 'Pending', count: 2 },
        { _id: 'In Progress', count: 1 },
        { _id: 'Completed', count: 3 }
      ]);
      Task.find.mockReturnValue({
        populate: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        limit: jest.fn().mockResolvedValue(recentTasks)
      });

      const response = await agent.get('/api/dashboard');

      expect(response.status).toBe(200);
      expect(response.body.summary).toEqual({ total: 6, pending: 2, inProgress: 1, completed: 3 });
      expect(response.body.recentTasks).toEqual(recentTasks);
    });

    it('rejects unauthenticated access and invalid status filters', async () => {
      const unauthorized = await request(app).get('/api/dashboard');
      await agent.post('/api/auth/register').send({
        name: 'Taylor Tester',
        email: 'taylor@example.com',
        password: 'correct-password'
      });
      const invalid = await agent.get('/api/dashboard?status=unknown');

      expect(unauthorized.status).toBe(401);
      expect(invalid.status).toBe(400);
    });
  });

  describe('GET /api/analytics', () => {
    it('returns status and priority analytics for a valid period', async () => {
      await agent.post('/api/auth/register').send({
        name: 'Taylor Tester',
        email: 'taylor@example.com',
        password: 'correct-password'
      });
      Task.aggregate
        .mockResolvedValueOnce([
          { _id: 'Completed', count: 4 },
          { _id: 'Pending', count: 1 }
        ])
        .mockResolvedValueOnce([
          { _id: 'High', count: 2 },
          { _id: 'Medium', count: 3 }
        ]);

      const response = await agent.get('/api/analytics?period=all');

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        period: 'all',
        total: 5,
        completed: 4,
        completionRate: 80
      });
      expect(response.body.priorityBreakdown).toHaveLength(2);
    });

    it('rejects unauthenticated access and unsupported periods', async () => {
      const unauthorized = await request(app).get('/api/analytics');
      await agent.post('/api/auth/register').send({
        name: 'Taylor Tester',
        email: 'taylor@example.com',
        password: 'correct-password'
      });
      const invalid = await agent.get('/api/analytics?period=forever');

      expect(unauthorized.status).toBe(401);
      expect(invalid.status).toBe(400);
    });
  });
});
