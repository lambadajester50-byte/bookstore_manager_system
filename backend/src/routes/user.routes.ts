import { Router } from "express";
import { UserController } from "../controllers/user.controller";
import { adminMiddleware } from "../middlewares/admin.middleware";

const router = Router();

// 只有管理员可以管理用户
router.use(adminMiddleware);

router.post("/", UserController.create);
router.get("/", UserController.getAll);
router.get("/:id", UserController.getOne);
router.patch("/:id", UserController.update);
router.delete("/:id", UserController.delete);

export default router; 