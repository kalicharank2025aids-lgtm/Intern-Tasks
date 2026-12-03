import express from "express";
import mongoose from "mongoose";
import User from "../Modles/UserModel.js";
import authenticate from "../middleware/authenticate.js";
import checkRole from "../middleware/checkrole.js";
import upload from "../middleware/upload.js";

const router = express.Router();

router.use(authenticate, checkRole("faculty"));

const getUserFields = (body) => ({
    fullname: body.fullname ?? body.name,
    age: body.age,
    email: body.email,
    roles: body.roles ?? body.role,
});

const getImageUrl = (file) =>
    `data:${file.mimetype};base64,${file.buffer.toString("base64")}`;

router.param("id", (req, res, next, id) => {
    if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({ message: "Invalid user id" });
    }

    next();
});

// Get all users
router.get("/", async (req, res) => {
    const users = await User.find();
    res.json(users);
});

// Get one user
router.get("/:id", async (req, res) => {
    const user = await User.findById(req.params.id);

    if (!user) {
        return res.status(404).json({ message: "User not found" });
    }

    res.json(user);
});

// Create a user
router.post("/", upload.single("image"), async (req, res) => {
    if (typeof req.body.password !== "string" ||
        Buffer.byteLength(req.body.password, "utf8") < 8 ||
        Buffer.byteLength(req.body.password, "utf8") > 72) {
        return res.status(400).json({
            message: "Password must be between 8 and 72 bytes"
        });
    }

    const userFields = getUserFields(req.body);
    userFields.passwordHash = req.body.password;
    if (req.file) {
        userFields.imageUrl = getImageUrl(req.file);
    }

    const user = await User.create(userFields);
    res.status(201).json(user);
});

// Update a user
router.put("/:id", upload.single("image"), async (req, res) => {
    const user = await User.findById(req.params.id);

    if (!user) {
        return res.status(404).json({ message: "User not found" });
    }

    Object.assign(user, getUserFields(req.body));
    if (req.file) {
        user.imageUrl = getImageUrl(req.file);
    }

    await user.save();
    res.json(user);
});

// Delete a user
router.delete("/:id", async (req, res) => {
    const user = await User.findByIdAndDelete(req.params.id);

    if (!user) {
        return res.status(404).json({ message: "User not found" });
    }

    res.status(204).end();
});

export default router;