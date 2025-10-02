import express from 'express';
import { MemberController } from '../controllers/member.controller';
import { auth } from '../middlewares/auth';
import { adminMiddleware } from '../middlewares/admin.middleware';
import { operatorMiddleware } from '../middlewares/operator.middleware';

const router = express.Router();

// 基本认证
router.use(auth);

// 所有认证用户（包括顾客）可访问的路由
router.get('/:id/transactions', MemberController.getTransactions);
router.get('/:id/points-logs', MemberController.getPointsLogs);

// 公共路由 - 操作员和管理员都可以访问
router.use(operatorMiddleware);

// 确保search路由在:id路由之前，避免路由匹配冲突
router.get('/search', MemberController.getAll);
router.get('/:id', MemberController.getOne);

// 会员管理
router.post('/', MemberController.create);
router.get('/', MemberController.getAll);
router.get('/pending', MemberController.getPendingMembers);
router.get('/group/:groupId', MemberController.getByGroup);

// 会员消费统计和购书统计路由 - 需要放在 /:id 路由之前，以避免路由冲突
router.get('/stats/purchase', MemberController.getMemberPurchaseStats);
router.get('/stats/books/:memberId?', MemberController.getMemberBookPurchaseStats);

// 会员详情和操作路由
router.put('/:id', MemberController.update);
router.post('/:id/recharge', MemberController.recharge);
router.get('/:id/recharges', MemberController.getRecharges);
router.post('/:id/approve', MemberController.approve);
router.post('/:id/reject', MemberController.reject);
router.post('/:id/status', MemberController.updateStatus);
router.delete('/:id', MemberController.delete);

// 删除这里的重复路由
// router.get('/:id/transactions', MemberController.getTransactions);
// router.get('/:id/points-logs', MemberController.getPointsLogs);
router.post('/:id/points/adjust', MemberController.adjustPoints);

export default router; 