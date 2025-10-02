import { Router } from "express";
import { StockLogController } from "../controllers/stockLog.controller";
import { adminMiddleware } from "../middlewares/admin.middleware";

const router = Router();

// 需要管理员权限的路由
router.use(adminMiddleware);
router.get("/", StockLogController.getAll);
router.get("/product/:id", StockLogController.getProductLogs);

export default router; 