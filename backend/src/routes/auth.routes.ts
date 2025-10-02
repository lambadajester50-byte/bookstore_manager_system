import { Router } from "express";
import { AuthController } from "../controllers/auth.controller";
import { authMiddleware } from "../middlewares/auth.middleware";

const router = Router();

router.post("/login", AuthController.login);
router.post("/register", AuthController.register);
router.post("/reset-password", AuthController.resetPassword);
router.post("/send-verification-code", AuthController.sendVerificationCode);
router.post("/change-password", authMiddleware, AuthController.changePassword);
router.post("/update-username", authMiddleware, AuthController.updateUsername);

export default router; 