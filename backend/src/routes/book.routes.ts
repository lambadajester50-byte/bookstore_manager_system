import { Router } from "express";
import { BookController } from "../controllers/book.controller";
import { adminMiddleware } from "../middlewares/admin.middleware";

const router = Router();

// 公共路由
router.get("/", BookController.getAll);
router.get("/:id", BookController.getOne);

// 需要管理员权限的路由
router.use(adminMiddleware);
router.post("/", BookController.create);
router.patch("/:id", BookController.update);
router.delete("/:id", BookController.delete);
router.patch("/:id/stock", BookController.adjustStock);

export default router; 