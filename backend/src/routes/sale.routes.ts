import { Router } from "express";
import { SaleController } from "../controllers/sale.controller";
import { adminMiddleware } from "../middlewares/admin.middleware";
import { authMiddleware } from "../middlewares/auth.middleware";
import { operatorMiddleware } from "../middlewares/operator.middleware";

const router = Router();

// 所有认证用户都能访问的路由
router.use(authMiddleware);
router.get('/member/:memberId', SaleController.getSalesByMemberId);
// 添加根据订单号查询订单的路由
router.get('/by-order-number/:orderNumber', SaleController.getByOrderNumber);
// 允许所有认证用户（包括会员）创建订单
router.post('/', SaleController.create);
// 通用ID路由需要放在此处，让所有认证用户都能访问
router.get('/:id', SaleController.getOne);

// 需要操作员或管理员权限的路由
router.use(operatorMiddleware);
router.get('/', SaleController.getAll);
router.get('/operator/:operatorId', SaleController.getSalesByOperator);

// 需要管理员权限的路由
router.use(adminMiddleware);
// 管理员特有路由
router.get('/operators/stats', SaleController.getOperatorStats);

export default router; 