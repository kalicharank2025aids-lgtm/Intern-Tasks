import { jest, beforeEach, describe, expect, test } from "@jest/globals";
import bcrypt from "bcryptjs";
import request from "supertest";

process.env.JWT_SECRET = "jest-test-secret-with-at-least-32-characters";

const users = [];
const tasks = [];

const userModel = {
  exists: jest.fn(async ({ email }) => users.some((user) => user.email === email)),
  countDocuments: jest.fn(async () => users.length),
  create: jest.fn(async (data) => {
    const user = {
      ...data,
      _id: String(users.length + 1).padStart(24, "0"),
      active: true,
      password: await bcrypt.hash(data.password, 4),
      comparePassword(password) {
        return bcrypt.compare(password, this.password);
      },
    };
    users.push(user);
    return user;
  }),
  findOne: jest.fn((query) => ({
    select: async () => users.find((user) =>
      user.email === query.email && query.role.$in.includes(user.role),
    ) || null,
  })),
  findById: jest.fn((id) => ({
    select: async () => users.find((user) => user._id === String(id)) || null,
  })),
};

const taskModel = {
  aggregate: jest.fn(),
  create: jest.fn(async (data) => {
    const task = { ...data, _id: `task-${tasks.length + 1}` };
    tasks.push(task);
    return task;
  }),
  find: jest.fn(() => ({
    populate() { return this; },
    sort() { return this; },
    limit() { return this; },
    lean: async () => tasks,
  })),
  findById: jest.fn((id) => {
    const task = tasks.find((item) => item._id === String(id));
    return {
      populate() { return this; },
      then(resolve, reject) {
        return Promise.resolve(task).then(resolve, reject);
      },
    };
  }),
};

const passThroughRateLimit = jest.fn(() => (_req, _res, next) => next());

jest.unstable_mockModule("../models/User.js", () => ({ default: userModel }));
jest.unstable_mockModule("../models/Task.js", () => ({ default: taskModel }));
jest.unstable_mockModule("express-rate-limit", () => ({
  default: passThroughRateLimit,
  rateLimit: passThroughRateLimit,
}));
jest.unstable_mockModule("../utils/notify.js", () => ({
  recordActivity: jest.fn(async () => null),
}));

const { app } = await import("../Server.js");

async function register(name = "Test User", email = "test@example.com", password = "password123") {
  return request(app).post("/api/auth/register").send({ name, email, password });
}

describe("PulseWorks APIs", () => {
  beforeEach(() => {
    users.splice(0);
    tasks.splice(0);
    jest.clearAllMocks();
    taskModel.aggregate.mockResolvedValue([{
      total: 3,
      pending: 1,
      progress: 1,
      completed: 1,
    }]);
  });

  test("registers a valid account and rejects invalid registration data", async () => {
    const validResponse = await register();

    expect(validResponse.status).toBe(201);
    expect(validResponse.body.user).toMatchObject({
      name: "Test User",
      email: "test@example.com",
      role: "admin",
      active: true,
    });
    expect(validResponse.body.user.password).toBeUndefined();
    expect(validResponse.headers["set-cookie"][0]).toContain("pulseworks_token=");

    const invalidResponse = await register("", "invalid-email", "short");
    expect(invalidResponse.status).toBe(400);
  });

  test("allows only this project's Vercel preview origins", async () => {
    const previewOrigin =
      "https://pulseworks-frontend-pcb5-a6z9s4kcy-krishkarthiks2025aids-1873.vercel.app";
    const allowedResponse = await request(app)
      .options("/api/auth/register")
      .set("Origin", previewOrigin)
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "content-type");
    expect(allowedResponse.status).toBe(204);
    expect(allowedResponse.headers["access-control-allow-origin"]).toBe(previewOrigin);
    expect(allowedResponse.headers["access-control-allow-credentials"]).toBe("true");

    const deniedResponse = await request(app)
      .options("/api/auth/register")
      .set("Origin", "https://untrusted-preview-abc123-other-team.vercel.app")
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "content-type");
    expect(deniedResponse.status).toBe(403);
  });

  test("logs in with valid credentials and rejects an incorrect password", async () => {
    await register();

    const validResponse = await request(app)
      .post("/api/auth/login")
      .send({ email: "test@example.com", password: "password123" });
    expect(validResponse.status).toBe(200);
    expect(validResponse.body.user.email).toBe("test@example.com");
    expect(validResponse.headers["set-cookie"][0]).toContain("pulseworks_token=");

    const invalidResponse = await request(app)
      .post("/api/auth/login")
      .send({ email: "test@example.com", password: "incorrect123" });
    expect(invalidResponse.status).toBe(401);
  });

  test("serves dashboard tasks to an authenticated user and rejects unauthenticated access", async () => {
    const registration = await register();
    tasks.push({ _id: "task-1", title: "Ship API tests", status: "pending" });

    const unauthorized = await request(app).get("/api/tasks");
    expect(unauthorized.status).toBe(401);

    const response = await request(app)
      .get("/api/tasks")
      .set("Cookie", registration.headers["set-cookie"][0]);
    expect(response.status).toBe(200);
    expect(response.body.tasks).toEqual(tasks);
  });

  test("creates a task only when the session cookie is present", async () => {
    const payload = {
      title: "Prepare Q4 report",
      description: "Collect the latest results and prepare a summary.",
      status: "pending",
      priority: "high",
      dueDate: "2026-12-20",
    };
    const unauthorized = await request(app).post("/api/tasks").send(payload);
    expect(unauthorized.status).toBe(401);

    const registration = await register();
    const response = await request(app)
      .post("/api/tasks")
      .set("Cookie", registration.headers["set-cookie"][0])
      .send(payload);
    expect(response.status).toBe(201);
    expect(response.body.task).toMatchObject({
      title: payload.title,
      priority: payload.priority,
      status: payload.status,
    });
  });

  test("returns analytics counts and enforces authentication", async () => {
    const registration = await register();

    const unauthorized = await request(app).get("/api/analytics");
    expect(unauthorized.status).toBe(401);

    const response = await request(app)
      .get("/api/analytics")
      .set("Cookie", registration.headers["set-cookie"][0]);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      analytics: { total: 3, pending: 1, progress: 1, completed: 1 },
    });
    expect(taskModel.aggregate.mock.calls[0][0][0]).toEqual({ $match: {} });
  });

  test("limits member analytics to tasks they created or were assigned", async () => {
    await register("Workspace Admin", "admin@example.com");
    const member = await register("Workspace Member", "member@example.com");

    const response = await request(app)
      .get("/api/analytics")
      .set("Cookie", member.headers["set-cookie"][0]);
    expect(response.status).toBe(200);
    expect(taskModel.aggregate.mock.calls[0][0][0]).toEqual({
      $match: {
        $or: [
          { assignedTo: "000000000000000000000002" },
          { createdBy: "000000000000000000000002" },
        ],
      },
    });
  });

  test("returns zero counts when there are no tasks", async () => {
    taskModel.aggregate.mockResolvedValue([]);
    const registration = await register();

    const response = await request(app)
      .get("/api/analytics")
      .set("Cookie", registration.headers["set-cookie"][0]);
    expect(response.status).toBe(200);
    expect(response.body.analytics).toEqual({
      total: 0,
      pending: 0,
      progress: 0,
      completed: 0,
    });
  });
});
