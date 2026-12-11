import { Router } from "express";
import jwt from "jsonwebtoken";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";
import { recordActivity } from "../utils/notify.js";

const router = Router();
const credentialsSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(72).refine(
    (password) => Buffer.byteLength(password, "utf8") <= 72,
    "Password must be 72 bytes or fewer.",
  ),
});
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many login attempts. Please wait and try again." },
});

function setSessionCookie(res, user) {
  const token = jwt.sign(
    { sub: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
  res.cookie("pulseworks_token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

function safeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    active: user.active,
  };
}

router.post("/register", loginLimiter, async (req, res, next) => {
  try {
    const parsed = credentialsSchema.safeParse(req.body);
    if (!parsed.success || !parsed.data.name) {
      return res.status(400).json({ message: "Provide a name, valid email, and password with at least 8 characters." });
    }
    const { name, email, password } = parsed.data;
    const normalizedEmail = email.toLowerCase();
    if (await User.exists({ email: normalizedEmail, password: { $exists: true } })) {
      return res.status(409).json({ message: "An account with that email already exists." });
    }
    const workspaceUsers = { password: { $exists: true }, role: { $in: ["admin", "member"] } };
    const isFirstUser = (await User.countDocuments(workspaceUsers)) === 0;
    const user = await User.create({
      name,
      email: normalizedEmail,
      password,
      role: isFirstUser ? "admin" : "member",
    });
    req.user = user;
    setSessionCookie(res, user);
    await recordActivity(req, { type: "user", action: `${user.name} created a workspace account.` });
    return res.status(201).json({ user: safeUser(user) });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "An account with that email already exists." });
    }
    return next(error);
  }
});

router.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const parsed = credentialsSchema.pick({ email: true, password: true }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Enter a valid email and password." });
    }
    const user = await User.findOne({
      email: parsed.data.email.toLowerCase(),
      password: { $exists: true },
      role: { $in: ["admin", "member"] },
    }).select("+password");
    if (!user || !(await user.comparePassword(parsed.data.password))) {
      return res.status(401).json({ message: "Email or password is incorrect." });
    }
    if (!user.active) {
      return res.status(403).json({ message: "This account is inactive. Contact an administrator." });
    }
    req.user = user;
    setSessionCookie(res, user);
    await recordActivity(req, { type: "user", action: `${user.name} signed in.` });
    return res.json({ user: safeUser(user) });
  } catch (error) {
    return next(error);
  }
});

router.post("/logout", requireAuth, async (req, res, next) => {
  try {
    await recordActivity(req, { type: "user", action: `${req.user.name} signed out.` });
    res.clearCookie("pulseworks_token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      path: "/",
    });
    return res.json({ message: "You have been logged out." });
  } catch (error) {
    return next(error);
  }
});

router.get("/me", requireAuth, (req, res) => res.json({ user: safeUser(req.user) }));

export default router;
