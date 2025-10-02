import { Router } from "express";
import { ProductController } from "../controllers/product.controller";
import { authMiddleware } from "../middlewares/auth.middleware";
import { adminMiddleware } from "../middlewares/admin.middleware";

const router = Router();

// 所有图片上传路由都需要认证和管理员权限
router.use(authMiddleware);
router.use(adminMiddleware);

// 产品图片上传和删除
router.post("/products/:id/image", ProductController.uploadImage);
router.delete("/products/:id/image", ProductController.deleteImage);

export default router; 