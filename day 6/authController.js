import jwt from "jsonwebtoken";
import User from "../Modles/UserModel.js";
import {
    AUTH_COOKIE_NAME,
    AUTH_TOKEN_TTL_MS,
    authCookieOptions,
    getJwtSecret
} from "../config/auth.js";

const serializeUser = (user) => ({
    id: user._id.toString(),
    fullname: user.fullname,
    email: user.email,
    age: user.age,
    roles: user.roles,
    imageUrl: user.imageUrl
});

const isValidPassword = (password) =>
    typeof password === "string" &&
    Buffer.byteLength(password, "utf8") >= 8 &&
    Buffer.byteLength(password, "utf8") <= 72;

export const register = async (req, res) => {
    const body = req.body ?? {};
    const fullname = body.fullname ?? body.name;
    const { email, password, age } = body;

    if (typeof fullname !== "string" || fullname.trim().length < 3 ||
        typeof email !== "string" ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
        !isValidPassword(password)) {
        return res.status(400).json({
            message: "Provide a name, valid email, and password between 8 and 72 bytes"
        });
    }

    if (age !== undefined && (!Number.isInteger(Number(age)) || Number(age) < 0)) {
        return res.status(400).json({ message: "Age must be a non-negative integer" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
        return res.status(409).json({ message: "An account with this email already exists" });
    }

    try {
        const user = await User.create({
            fullname: fullname.trim(),
            email: normalizedEmail,
            passwordHash: password,
            age: age === undefined ? undefined : Number(age),
            roles: "student"
        });

        return res.status(201).json({ user: serializeUser(user) });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ message: "An account with this email already exists" });
        }
        throw error;
    }
};

export const login = async (req, res) => {
    const { email, password } = req.body ?? {};

    if (typeof email !== "string" || typeof password !== "string" ||
        Buffer.byteLength(password, "utf8") > 72) {
        return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() })
        .select("+passwordHash");
    if (!user || !(await user.comparePassword(password))) {
        return res.status(401).json({ message: "Invalid email or password" });
    }

    const token = jwt.sign(
        { sub: user._id.toString() },
        getJwtSecret(),
        { expiresIn: "1h" }
    );

    res.cookie(AUTH_COOKIE_NAME, token, {
        ...authCookieOptions(),
        maxAge: AUTH_TOKEN_TTL_MS
    });

    return res.json({ user: serializeUser(user) });
};

export const currentUser = (req, res) =>
    res.json({ user: serializeUser(req.user) });

export const logout = (_req, res) => {
    res.clearCookie(AUTH_COOKIE_NAME, authCookieOptions());
    res.status(204).end();
};
