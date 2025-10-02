import { Router } from "express";
import { ProductController } from "../controllers/product.controller";
import { adminMiddleware } from "../middlewares/admin.middleware";

const router = Router();

// 公共路由 - 不需要管理员权限
router.get("/", ProductController.getAll);

// 特定路径的路由放在前面
router.get("/stats/sales", ProductController.getSalesStats);

// 需要管理员权限的路由
router.use(adminMiddleware);
router.post("/", ProductController.create);

// 其他参数化路由
router.get("/:id", ProductController.getOne);
router.patch("/:id", ProductController.update);
router.delete("/:id", ProductController.delete);
router.patch("/:id/stock", ProductController.adjustStock);
router.patch("/:id/status", ProductController.updateStatus);

export default router; 