import { Router } from "express";
import { ExportController } from "../controllers/export.controller";
import { authMiddleware } from "../middlewares/auth.middleware";
import { adminMiddleware } from "../middlewares/admin.middleware";
import { operatorMiddleware } from "../middlewares/operator.middleware";

const router = Router();

// 所有导出路由需要身份验证
router.use(authMiddleware);

// 管理员可访问的导出路由
router.use(["/members", "/transactions", "/points-logs", "/returns", "/products", "/sales", "/operator-stats"], adminMiddleware);

router.get("/members", ExportController.exportMembers);
router.get("/transactions", ExportController.exportTransactions);
router.get("/points-logs", ExportController.exportPointsLogs);
router.get("/returns", ExportController.exportReturns);
router.get("/products", ExportController.exportProducts);
router.get("/sales", ExportController.exportSalesList);
router.get("/operator-stats", ExportController.exportOperatorStats);

// 会员可访问自己的消费记录和退货记录
router.get("/member-sales", ExportController.exportMemberSales);

// 操作员可以导出自己的销售记录
router.get("/operator-sales", operatorMiddleware, ExportController.exportSalesList);

// 导出单个订单详情（管理员或操作员可访问）
router.get("/sale/:id", adminMiddleware, ExportController.exportSaleDetail);

export default router; 