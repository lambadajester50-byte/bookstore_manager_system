import { Router } from "express";
import { ReturnController } from "../controllers/return.controller";
import { adminMiddleware } from "../middlewares/admin.middleware";
import { authMiddleware } from "../middlewares/auth.middleware";
import { operatorMiddleware } from "../middlewares/operator.middleware";

const router = Router();

// 所有认证用户都能访问的路由
router.use(authMiddleware);
router.post("/", ReturnController.create);
router.get("/member/:memberId", ReturnController.getReturnsByMemberId);
router.post("/:id/cancel", ReturnController.cancelReturn);
router.get("/by-sale/:saleId", ReturnController.getReturnsBySale);

// 需要管理员或销售员权限的路由
router.use(operatorMiddleware);
// 特殊路径必须放在:id路由前面
router.get("/pending", ReturnController.getPendingReturns);
router.post("/:id/review", ReturnController.reviewReturn);
router.get("/", ReturnController.getAll);

// 仅管理员权限路由
router.use(adminMiddleware);
router.get("/stats/customer", ReturnController.getStatsByCustomer);
router.get("/stats/operator", ReturnController.getStatsByOperator);

// 获取单个退货详情放在最后，避免路径冲突
router.get("/:id", ReturnController.getOne);

export default router; 