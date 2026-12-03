import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import bcrypt from "bcrypt";
import cookieParser from "cookie-parser";
import express from "express";
import jwt from "jsonwebtoken";
import User from "../Modles/UserModel.js";
import authRoutes from "../Routes.js/AuthRoutes.js";
import userRoutes from "../Routes.js/UserRoutes.js";

test("auth routes register, authenticate, identify, authorize, and log out users", async () => {
    const originals = {
        findOne: User.findOne,
        create: User.create,
        findById: User.findById,
        find: User.find
    };
    const originalJwtSecret = process.env.JWT_SECRET;
    const users = new Map();
    const userDoc = (data) => ({
        ...data,
        _id: data._id || "0123456789abcdef01234567",
        comparePassword(password) {
            return bcrypt.compare(password, this.passwordHash);
        },
        toJSON() {
            const { passwordHash, ...safeUser } = this;
            return safeUser;
        }
    });

    User.findOne = (filter) => {
        const result = Promise.resolve(
            [...users.values()].find((user) => user.email === filter.email) || null
        );
        result.select = () => result;
        return result;
    };
    User.create = async (data) => {
        const user = userDoc({
            ...data,
            passwordHash: await bcrypt.hash(data.passwordHash, 12)
        });
        users.set(user._id, user);
        return user;
    };
    User.findById = async (id) => users.get(id) || null;
    User.find = async () => [...users.values()];

    process.env.JWT_SECRET = "test-only-secret-for-auth-flow";
    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.use("/api/auth", authRoutes);
    app.use("/api/users", userRoutes);

    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    try {
        const registration = await fetch(`${baseUrl}/api/auth/register`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                fullname: "Test User",
                email: "test@example.com",
                password: "test-password-123"
            })
        });
        assert.equal(registration.status, 201);
        const registeredUser = (await registration.json()).user;
        assert.equal(registeredUser.roles, "student");
        assert.equal("passwordHash" in registeredUser, false);

        const duplicateRegistration = await fetch(`${baseUrl}/api/auth/register`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                fullname: "Test User",
                email: "test@example.com",
                password: "test-password-123"
            })
        });
        assert.equal(duplicateRegistration.status, 409);

        const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ email: "test@example.com", password: "wrong-password" })
        });
        assert.equal(badLogin.status, 401);

        const login = await fetch(`${baseUrl}/api/auth/login`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                email: "test@example.com",
                password: "test-password-123"
            })
        });
        assert.equal(login.status, 200);
        const cookie = login.headers.get("set-cookie");
        assert.match(cookie, /HttpOnly/i);
        const tokenCookie = cookie.split(";")[0];

        const currentUser = await fetch(`${baseUrl}/api/auth/me`, {
            headers: { cookie: tokenCookie }
        });
        assert.equal(currentUser.status, 200);
        assert.equal((await currentUser.json()).user.email, "test@example.com");

        const studentAccess = await fetch(`${baseUrl}/api/users`, {
            headers: { cookie: tokenCookie }
        });
        assert.equal(studentAccess.status, 403);

        const faculty = userDoc({
            _id: "abcdef0123456789abcdef01",
            fullname: "Faculty User",
            email: "faculty@example.com",
            passwordHash: await bcrypt.hash("faculty-password-123", 12),
            roles: "faculty"
        });
        users.set(faculty._id, faculty);
        const facultyToken = jwt.sign(
            { sub: faculty._id },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
        );
        const facultyAccess = await fetch(`${baseUrl}/api/users`, {
            headers: { cookie: `authToken=${facultyToken}` }
        });
        assert.equal(facultyAccess.status, 200);
        assert.equal(
            (await facultyAccess.json()).some((user) => "passwordHash" in user),
            false
        );

        const logout = await fetch(`${baseUrl}/api/auth/logout`, { method: "POST" });
        assert.equal(logout.status, 204);
        assert.match(logout.headers.get("set-cookie"), /authToken=;/);
    } finally {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
        User.findOne = originals.findOne;
        User.create = originals.create;
        User.findById = originals.findById;
        User.find = originals.find;
        if (originalJwtSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalJwtSecret;
        }
    }
});

test("the user model hashes passwords before save and excludes hashes from JSON", async () => {
    const password = "model-hook-test-123";
    const user = new User({
        fullname: "Model Test",
        email: "model@example.com",
        passwordHash: password
    });

    await User.schema.s.hooks.execPre("save", user, []);
    assert.notEqual(user.passwordHash, password);
    assert.equal(await bcrypt.compare(password, user.passwordHash), true);
    assert.equal("passwordHash" in user.toJSON(), false);
});
