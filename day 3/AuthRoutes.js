import express from "express";
import authenticate from "../middleware/authenticate.js";
import { currentUser, login, logout, register } from "../controllers/authController.js";

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/logout", logout);
router.get("/me", authenticate, currentUser);

export default router;
