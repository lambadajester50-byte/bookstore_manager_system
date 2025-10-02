import { Router } from "express";
import { PublisherController } from "../controllers/publisher.controller";
import { adminMiddleware } from "../middlewares/admin.middleware";

const router = Router();

// 公共路由
router.get("/", PublisherController.getAll);
router.get("/:id", PublisherController.getOne);

// 需要管理员权限的路由
router.use(adminMiddleware);
router.post("/", PublisherController.create);
router.patch("/:id", PublisherController.update);
router.delete("/:id", PublisherController.delete);

export default router; 