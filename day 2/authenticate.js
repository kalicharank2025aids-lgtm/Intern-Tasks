import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { AUTH_COOKIE_NAME, getJwtSecret } from "../config/auth.js";
import User from "../Modles/UserModel.js";

const authenticate = async (req, res, next) => {
    const token = req.cookies?.[AUTH_COOKIE_NAME];

    if (!token) {
        return res.status(401).json({ message: "Authentication required" });
    }

    let payload;
    try {
        payload = jwt.verify(token, getJwtSecret());
    } catch (error) {
        if (error instanceof jwt.JsonWebTokenError) {
            return res.status(401).json({ message: "Invalid or expired session" });
        }
        return next(error);
    }

    if (typeof payload !== "object" || typeof payload.sub !== "string" ||
        !mongoose.isValidObjectId(payload.sub)) {
        return res.status(401).json({ message: "Invalid or expired session" });
    }

    const user = await User.findById(payload.sub);
    if (!user) {
        return res.status(401).json({ message: "Invalid or expired session" });
    }

    req.user = user;
    next();
};

export default authenticate;
