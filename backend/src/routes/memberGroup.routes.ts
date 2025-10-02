import { Router } from "express";
import { MemberGroupController } from "../controllers/memberGroup.controller";
import { adminMiddleware } from "../middlewares/admin.middleware";

const router = Router();

// 公共路由
router.get("/", MemberGroupController.getAll);
router.get("/:id", MemberGroupController.getOne);

// 需要管理员权限的路由
router.use(adminMiddleware);
router.post("/", MemberGroupController.create);
router.patch("/:id", MemberGroupController.update);
router.delete("/:id", MemberGroupController.delete);

export default router; 