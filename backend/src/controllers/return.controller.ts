import { Request, Response, NextFunction } from "express";
import { AppDataSource } from "../config/database";
import { Return } from "../entities/Return";
import { ReturnItem } from "../entities/ReturnItem";
import { Sale } from "../entities/Sale";
import { SaleItem } from "../entities/SaleItem";
import { Member } from "../entities/Member";
import { Product } from "../entities/Product";
import { StockLog } from "../entities/StockLog";
import { AppError } from "../middlewares/error.middleware";
import { In } from "typeorm";
import { PointsLog } from "../entities/PointsLog";
import { TransactionLog } from "../entities/TransactionLog";
import { EmailService } from "../services/email.service";

export class ReturnController {
    // 申请退货（用户或管理员创建退货请求，状态为pending）
    static async create(req: Request, res: Response, next: NextFunction) {
        const queryRunner = AppDataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            console.log('退货申请数据:', JSON.stringify(req.body, null, 2));
            const { saleId, items, refundMethod, reason } = req.body;

            // 请求验证
            if (!saleId) {
                throw new AppError("请提供订单ID", 400);
            }

            if (!items || !Array.isArray(items) || items.length === 0) {
                throw new AppError("请提供有效的退货商品信息", 400);
            }

            if (!refundMethod) {
                throw new AppError("请提供退款方式", 400);
            }

            if (!reason) {
                throw new AppError("请提供退货原因", 400);
            }

            console.log(`开始查询销售记录 ID: ${saleId}`);
            // 查询销售记录
            const sale = await queryRunner.manager.findOne(Sale, {
                where: { id: saleId },
                relations: ["member", "member.group", "items", "items.product", "operator"]
            });

            if (!sale) {
                throw new AppError(`销售记录不存在 (ID: ${saleId})`, 404);
            }
            console.log(`找到销售记录: ${sale.orderNumber}`);

            // 检查该订单是否已有待处理的退货申请
            const pendingReturns = await queryRunner.manager.find(Return, {
                where: {
                    saleId: saleId,
                    status: 'pending'
                }
            });

            if (pendingReturns && pendingReturns.length > 0) {
                console.log(`订单 ${sale.orderNumber} 已有 ${pendingReturns.length} 个待处理的退货申请`);
                throw new AppError(`该订单已有待处理的退货申请，请等待处理完成后再申请`, 400);
            }

            // 生成退货单号 (R + 销售单号后12位 + 4位随机数)
            const returnNumber = `R${sale.orderNumber.slice(-12)}${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`;
            console.log(`生成退货单号: ${returnNumber}`);

            // 获取当前用户
            const currentUser = (req as any).user;
            console.log(`当前用户: ID=${currentUser.id}, 角色=${currentUser.role}`);
            
            if (!currentUser || !currentUser.id) {
                throw new AppError("无法获取当前用户信息", 401);
            }

            // 创建退货申请记录
            const return_ = new Return();
            return_.returnNumber = returnNumber;
            return_.sale = sale;
            return_.saleId = sale.id;
            return_.operator = currentUser;
            return_.operatorId = currentUser.id;
            return_.refundMethod = refundMethod;
            return_.reason = reason;
            
            // 所有用户（包括管理员和销售）都需要审核
            console.log(`设置退货申请状态为待审核`);
            return_.status = "pending";

            let totalAmount = 0;
            const returnItems: ReturnItem[] = [];

            console.log(`开始处理退货商品，共 ${items.length} 件:`);
            // 处理退货商品
            for (const item of items) {
                const { saleItemId, quantity } = item;
                console.log(`- 处理商品项: ID ${saleItemId}, 数量 ${quantity}`);

                if (!saleItemId || !quantity || quantity <= 0) {
                    throw new AppError(`退货商品信息不完整或无效 (ID: ${saleItemId}, 数量: ${quantity})`, 400);
                }

                const saleItem = sale.items.find(si => si.id === saleItemId);
                if (!saleItem) {
                    throw new AppError(`销售商品记录不存在 (ID: ${saleItemId})`, 404);
                }
                console.log(`- 找到销售商品: ${saleItem.product.name}`);

                const availableQuantity = saleItem.quantity - (saleItem.returnedQuantity || 0);
                console.log(`- 可退数量: ${availableQuantity} = ${saleItem.quantity} - ${saleItem.returnedQuantity || 0}`);

                if (quantity > availableQuantity) {
                    throw new AppError(`商品 ${saleItem.product.name} 可退数量不足 (要求: ${quantity}, 可用: ${availableQuantity})`, 400);
                }

                // 创建退货明细（此时不更新销售明细的退货数量和库存，等待审核通过后再处理）
                const returnItem = new ReturnItem();
                returnItem.return = return_;
                returnItem.returnId = 0; // 保存后会自动设置
                returnItem.saleItem = saleItem;
                returnItem.saleItemId = saleItem.id;
                returnItem.product = saleItem.product;
                returnItem.productId = saleItem.product.id;
                returnItem.quantity = quantity;
                returnItem.unitPrice = saleItem.unitPrice;
                returnItem.totalPrice = saleItem.unitPrice * quantity;
                
                // 根据比例计算折扣和实付金额
                const discountRatio = saleItem.quantity > 0 ? saleItem.discountAmount / saleItem.quantity : 0;
                const actualPriceRatio = saleItem.quantity > 0 ? saleItem.actualPrice / saleItem.quantity : 0;
                
                returnItem.discountAmount = discountRatio * quantity;
                returnItem.actualPrice = actualPriceRatio * quantity;

                console.log(`- 退货项计算: 单价 ${returnItem.unitPrice}, 总价 ${returnItem.totalPrice}, 折扣 ${returnItem.discountAmount}, 实付 ${returnItem.actualPrice}`);

                // 使用实际支付金额计算退款金额
                totalAmount += returnItem.actualPrice;
                returnItems.push(returnItem);
            }

            return_.totalAmount = totalAmount;
            console.log(`计算退款总额: ${totalAmount}`);

            // 计算退款金额和余额退回（审核通过后才会实际处理）
            if (refundMethod === 'balance' && sale.member) {
                // 如果选择余额退款方式，所有退款金额都退回到会员余额
                return_.refundBalance = totalAmount;
                return_.refundAmount = 0;
                console.log(`退款方式: 余额, 退回余额: ${totalAmount}, 其他退款: 0`);
            } else {
                return_.refundAmount = totalAmount;
                console.log(`退款方式: ${refundMethod}, 退款金额: ${totalAmount}`);
            }

            // 统一计算需要扣除的积分，无论使用什么退款方式
            if (sale.member && sale.earnedPoints > 0) {
                // 确保所有数值是有效的数字类型
                const saleTotal = typeof sale.totalAmount === 'number' ? sale.totalAmount : parseFloat(String(sale.totalAmount));
                const earnedPoints = typeof sale.earnedPoints === 'number' ? sale.earnedPoints : parseInt(String(sale.earnedPoints));
                
                // 检查数值是否有效
                if (isNaN(saleTotal) || saleTotal <= 0) {
                    console.warn(`销售总金额无效: ${sale.totalAmount}`);
                    return_.deductedPoints = 0;
                } else if (isNaN(earnedPoints) || earnedPoints <= 0) {
                    console.warn(`销售获得积分无效: ${sale.earnedPoints}`);
                    return_.deductedPoints = 0;
                } else {
                    // 计算订单商品总数量和当前退货商品总数量
                    const orderTotalQuantity = sale.items.reduce((sum, item) => sum + item.quantity, 0);
                    const returnTotalQuantity = items.reduce((sum, item) => {
                        const saleItem = sale.items.find(si => si.id === item.saleItemId);
                        return sum + (saleItem ? item.quantity : 0);
                    }, 0);
                    
                    // 判断是否全部退货
                    const isFullReturn = returnTotalQuantity >= orderTotalQuantity;
                    
                    // 如果是全部退货，则扣除全部积分
                    if (isFullReturn) {
                        return_.deductedPoints = earnedPoints;
                        console.log(`订单全部退货，扣除全部积分: ${earnedPoints}`);
                    } else {
                        // 否则按比例计算
                        // 1. 计算金额比例
                        const amountRatio = Math.min(totalAmount / saleTotal, 1.0);
                        // 2. 计算数量比例
                        const quantityRatio = Math.min(returnTotalQuantity / orderTotalQuantity, 1.0);
                        // 使用两种比例中较大的那个，确保积分扣减合理
                        const returnRatio = Math.max(amountRatio, quantityRatio);
                        
                        // 根据比例计算需要扣除的积分
                        const deductPoints = Math.floor(earnedPoints * returnRatio);
                        return_.deductedPoints = deductPoints;
                        console.log(`计算扣除积分: 订单积分 ${earnedPoints}, 金额比例 ${amountRatio.toFixed(4)}, 数量比例 ${quantityRatio.toFixed(4)}, 最终比例 ${returnRatio.toFixed(4)}, 扣除积分 ${deductPoints}`);
                    }
                }
            }

            // 保存退货申请记录和明细
            console.log(`保存退货申请记录`);
            const savedReturn = await queryRunner.manager.save(return_);
            console.log(`退货记录已保存: ID=${savedReturn.id}, 状态=${savedReturn.status}`);
            
            console.log(`保存 ${returnItems.length} 个退货明细`);
            for (const item of returnItems) {
                item.return = savedReturn;
                item.returnId = savedReturn.id;
            }
            await queryRunner.manager.save(returnItems);
            console.log(`退货明细已保存`);

            // 移除自动审核通过的处理逻辑
            console.log(`提交事务`);
            await queryRunner.commitTransaction();

            console.log(`退货申请创建成功: ${savedReturn.returnNumber}`);
            res.status(201).json({
                status: "success",
                data: {
                    ...savedReturn,
                    items: returnItems
                }
            });
        } catch (error) {
            console.error('创建退货申请失败:', error);
            
            // 打印更详细的错误信息，帮助诊断问题
            if (error instanceof Error) {
                console.error('错误类型:', error.constructor.name);
                console.error('错误消息:', error.message);
                console.error('错误堆栈:', error.stack);
                
                // 检查是否为数据库相关错误
                if ('code' in error && 'sqlMessage' in error) {
                    console.error('SQL错误代码:', (error as any).code);
                    console.error('SQL错误消息:', (error as any).sqlMessage);
                }
            } else {
                console.error('未知错误类型:', typeof error);
                console.error('错误内容:', JSON.stringify(error));
            }
            
            await queryRunner.rollbackTransaction();
            
            // 如果是自定义错误，直接传递给全局错误处理中间件
            if (error instanceof AppError) {
                next(error);
                return;
            }
            
            // 对于其他未知错误，确保提供有用的错误信息
            const errorMessage = error instanceof Error ? error.message : '未知错误';
            next(new AppError(`创建退货申请失败: ${errorMessage}`, 500));
        } finally {
            await queryRunner.release();
        }
    }

    // 审核退货申请
    static async reviewReturn(req: Request, res: Response, next: NextFunction) {
        const queryRunner = AppDataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            console.log('退货审核数据:', JSON.stringify(req.body, null, 2));
            console.log('URL参数:', req.params);
            
            // 从URL参数或请求体中获取returnId
            let returnId = req.params.id ? parseInt(req.params.id) : (req.body.returnId || null);
            const { status, reviewComment } = req.body;
            
            console.log(`处理退货审核, returnId=${returnId}, status=${status}`);

            // 请求验证
            if (!returnId) {
                throw new AppError("请提供退货ID", 400);
            }

            if (!status || !['approved', 'rejected'].includes(status)) {
                throw new AppError("请提供有效的审核状态: approved 或 rejected", 400);
            }

            const currentUser = (req as any).user;
            if (!currentUser || !currentUser.id) {
                throw new AppError("无法获取当前用户信息", 401);
            }

            // 只有管理员和操作员可以审核退货申请
            if (!['admin', 'operator'].includes(currentUser.role)) {
                throw new AppError("权限不足，仅管理员和操作员可以审核退货申请", 403);
            }

            // 查询退货申请记录
            const returnRecord = await queryRunner.manager.findOne(Return, {
                where: { id: returnId },
                relations: ["items", "items.product", "items.saleItem", "sale", "sale.member"]
            });

            if (!returnRecord) {
                throw new AppError(`退货申请记录不存在 (ID: ${returnId})`, 404);
            }

            if (returnRecord.status !== 'pending') {
                throw new AppError(`该退货申请已审核，当前状态: ${returnRecord.status}`, 400);
            }

            // 更新退货申请状态
            returnRecord.status = status;
            returnRecord.reviewComment = reviewComment || "";
            returnRecord.reviewer = currentUser;
            returnRecord.reviewerId = currentUser.id;
            returnRecord.reviewedAt = new Date();

            await queryRunner.manager.save(returnRecord);

            // 如果审核通过，处理退货操作
            if (status === 'approved') {
                // 更新商品库存和销售明细的退货数量
                const stockLogs: StockLog[] = [];

                for (const returnItem of returnRecord.items) {
                    const saleItem = returnItem.saleItem;
                    const product = returnItem.product;

                    // 更新销售明细的退货数量
                    saleItem.returnedQuantity = (saleItem.returnedQuantity || 0) + returnItem.quantity;
                    await queryRunner.manager.save(saleItem);

                    // 更新商品库存
                    const beforeStock = product.stock;
                    product.stock += returnItem.quantity;
                    await queryRunner.manager.save(product);

                    // 创建库存日志
                    const stockLog = new StockLog();
                    stockLog.product = product;
                    stockLog.operator = currentUser;
                    stockLog.type = 'return';
                    stockLog.quantity = returnItem.quantity;
                    stockLog.beforeStock = beforeStock;
                    stockLog.afterStock = product.stock;
                    stockLog.relatedOrder = returnRecord.returnNumber;
                    stockLogs.push(stockLog);
                }

                await queryRunner.manager.save(stockLogs);

                // 处理退款
                if (returnRecord.refundMethod === 'balance' && returnRecord.sale.member) {
                    // 记录处理前的余额
                    const beforeBalance = returnRecord.sale.member.balance;
                    console.log(`处理退款前会员余额: ${beforeBalance}`);
                    
                    // 退回会员余额
                    if (returnRecord.refundBalance > 0) {
                        // 确保使用数字类型进行计算
                        const currentBalance = parseFloat(String(returnRecord.sale.member.balance));
                        const refundBalance = parseFloat(String(returnRecord.refundBalance));
                        
                        if (isNaN(currentBalance) || isNaN(refundBalance)) {
                            console.error('余额数据类型错误:', { 
                                currentBalance: returnRecord.sale.member.balance, 
                                refundBalance: returnRecord.refundBalance 
                            });
                            throw new AppError('余额数据格式错误', 500);
                        }
                        
                        // 使用精确的小数计算
                        const newBalance = Math.round((currentBalance + refundBalance) * 100) / 100;
                        console.log(`退款计算: ${currentBalance} + ${refundBalance} = ${newBalance}`);
                        
                        // 保存余额变更前的值，用于创建交易记录
                        const balanceBefore = currentBalance;
                        const balanceAfter = newBalance;
                        
                        // 更新会员余额
                        returnRecord.sale.member.balance = newBalance;
                        await queryRunner.manager.save(returnRecord.sale.member);
                        
                        // 创建交易记录
                        const transactionLog = new TransactionLog();
                        transactionLog.member = returnRecord.sale.member;
                        transactionLog.memberId = returnRecord.sale.member.id;
                        transactionLog.type = "refund";
                        transactionLog.amount = refundBalance;
                        transactionLog.balanceBefore = balanceBefore;
                        transactionLog.balanceAfter = balanceAfter;
                        transactionLog.relatedOrder = returnRecord.returnNumber;
                        transactionLog.remark = `退货退款`;
                        
                        await queryRunner.manager.save(transactionLog);
                        console.log(`已创建退款交易记录: 金额 ${refundBalance}, 余额 ${balanceAfter}`);
                    }
                    
                    console.log(`处理退款后会员余额: ${returnRecord.sale.member.balance}`);
                } else if (returnRecord.sale.member) {
                    // 非余额退款方式，也创建交易记录用于记录
                    const transactionLog = new TransactionLog();
                    transactionLog.member = returnRecord.sale.member;
                    transactionLog.memberId = returnRecord.sale.member.id;
                    transactionLog.type = "refund";
                    transactionLog.amount = returnRecord.refundAmount;
                    transactionLog.balanceBefore = returnRecord.sale.member.balance;
                    transactionLog.balanceAfter = returnRecord.sale.member.balance; // 余额不变
                    transactionLog.relatedOrder = returnRecord.returnNumber;
                    
                    // 根据不同退款方式添加备注
                    let refundMethodText = "";
                    switch(returnRecord.refundMethod) {
                        case 'cash': refundMethodText = "现金"; break;
                        case 'card': refundMethodText = "银行卡"; break;
                        case 'wechat': refundMethodText = "微信"; break;
                        case 'alipay': refundMethodText = "支付宝"; break;
                        default: refundMethodText = returnRecord.refundMethod;
                    }
                    
                    transactionLog.remark = `退货退款(${refundMethodText})`;
                    
                    await queryRunner.manager.save(transactionLog);
                    console.log(`已创建${refundMethodText}退款交易记录: 金额 ${returnRecord.refundAmount}`);
                }

                // 扣除积分（对所有退款方式统一处理）
                if (returnRecord.sale.member && returnRecord.deductedPoints > 0) {
                    const currentPoints = parseInt(String(returnRecord.sale.member.points));
                    const deductPoints = parseInt(String(returnRecord.deductedPoints));
                    
                    console.log('积分扣除计算:', {
                        currentPoints: returnRecord.sale.member.points,
                        deductPoints: returnRecord.deductedPoints
                    });
                    
                    if (isNaN(currentPoints) || isNaN(deductPoints)) {
                        console.warn('积分格式错误：', {
                            currentPoints: returnRecord.sale.member.points,
                            deductPoints: returnRecord.deductedPoints
                        });
                        throw new AppError('积分数据格式错误', 500);
                    }

                    // 记录扣除前的积分
                    const pointsBefore = currentPoints;
                    
                    // 计算实际可扣除的积分
                    let actualDeductPoints;
                    let pointsAfter;
                    
                    if (currentPoints >= deductPoints) {
                        // 如果积分足够，全额扣除
                        actualDeductPoints = deductPoints;
                        pointsAfter = currentPoints - deductPoints;
                        returnRecord.sale.member.points = pointsAfter;
                    } else {
                        // 如果积分不足，只扣除全部可用积分
                        actualDeductPoints = currentPoints;
                        pointsAfter = 0;
                        returnRecord.deductedPoints = currentPoints;
                        returnRecord.sale.member.points = 0;
                    }
                    
                    // 保存会员积分更新
                    await queryRunner.manager.save(returnRecord.sale.member);
                    
                    // 创建积分记录
                    if (actualDeductPoints > 0) {
                        const pointsLog = new PointsLog();
                        pointsLog.member = returnRecord.sale.member;
                        pointsLog.memberId = returnRecord.sale.member.id;
                        pointsLog.points = -actualDeductPoints; // 负值表示扣除
                        pointsLog.pointsBefore = pointsBefore;
                        pointsLog.pointsAfter = pointsAfter;
                        pointsLog.type = "use";
                        pointsLog.relatedOrder = returnRecord.returnNumber;
                        pointsLog.reason = `退货扣除积分`;
                        
                        await queryRunner.manager.save(pointsLog);
                        console.log(`会员 ${returnRecord.sale.member.name} 退货扣除积分: ${actualDeductPoints}, 当前积分: ${pointsAfter}`);
                    }
                }

                // 更新状态为已完成
                returnRecord.status = 'completed';

                await queryRunner.manager.save(returnRecord);

                // 提交事务
                await queryRunner.commitTransaction();

                // 如果有会员且审核通过，异步发送退货成功邮件
                if (returnRecord.sale.member && returnRecord.sale.member.email) {
                    try {
                        console.log("退货审核通过，准备发送邮件通知...");
                        console.log("会员信息:", {
                            id: returnRecord.sale.member.id,
                            name: returnRecord.sale.member.name,
                            email: returnRecord.sale.member.email
                        });
                        
                        // 查询完整的退货记录，包括所有关联信息
                        const completeReturn = await AppDataSource.getRepository(Return).findOne({
                            where: { id: returnRecord.id },
                            relations: ["items", "items.product", "sale", "sale.member", "sale.member.group"]
                        });

                        console.log("查询到的完整退货信息:", completeReturn ? "成功" : "失败");
                        if (completeReturn) {
                            console.log("退货单ID:", completeReturn.id);
                            console.log("退货单号:", completeReturn.returnNumber);
                            console.log("退货商品数量:", completeReturn.items?.length || 0);
                            
                            // 改为同步方式发送邮件，确保能看到完整错误
                            try {
                                console.log("开始同步发送退货成功邮件...");
                                await EmailService.sendReturnSuccessEmail(completeReturn, returnRecord.sale.member);
                                console.log(`退货成功邮件发送成功: ${returnRecord.sale.member.email}`);
                            } catch (mailError) {
                                console.error("发送退货邮件时出现错误:", mailError);
                                console.error("错误详情:", mailError instanceof Error ? mailError.message : '未知错误');
                            }
                        } else {
                            console.error("无法获取完整的退货信息，邮件发送失败");
                        }
                    } catch (emailError) {
                        console.error('退货成功邮件发送失败:', emailError);
                        console.error('错误详情:', emailError instanceof Error ? emailError.message : '未知错误');
                        console.error('错误堆栈:', emailError instanceof Error ? emailError.stack : '无堆栈信息');
                        // 邮件发送失败不影响退货流程
                    }
                }

                res.status(200).json({
                    status: "success",
                    message: "退货申请已审核通过并处理",
                    data: returnRecord
                });
            } else {
                // 如果审核拒绝，不进行实际退货处理
                await queryRunner.commitTransaction();

                res.status(200).json({
                    status: "success",
                    message: "退货申请已拒绝",
                    data: returnRecord
                });
            }
        } catch (error) {
            // 回滚事务
            await queryRunner.rollbackTransaction();
            console.error("审核退货申请失败:", error);
            next(error);
        } finally {
            // 释放查询运行器
            await queryRunner.release();
        }
    }

    // 取消退货申请（用户或管理员可以取消待审核的申请）
    static async cancelReturn(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const currentUser = (req as any).user;

            const returnRepository = AppDataSource.getRepository(Return);
            const return_ = await returnRepository.findOne({
                where: { id: parseInt(id) },
                relations: ["operator"]
            });

            if (!return_) {
                throw new AppError("退货记录不存在", 404);
            }

            // 只能取消待审核的申请
            if (return_.status !== 'pending') {
                throw new AppError("只能取消待审核的退货申请", 400);
            }

            // 只有创建者或管理员可以取消
            if (return_.operatorId !== currentUser.id && currentUser.role !== 'admin' && currentUser.role !== 'operator') {
                throw new AppError("没有权限取消该退货申请", 403);
            }

            // 更新状态为已取消，而不是已拒绝
            return_.status = 'cancelled';
            return_.reviewComment = '用户取消申请';
            return_.reviewer = currentUser;
            return_.reviewedAt = new Date();

            await returnRepository.save(return_);

            res.status(200).json({
                status: "success",
                message: "退货申请已成功取消",
                data: return_
            });
        } catch (error) {
            next(error);
        }
    }

    // 获取待审核的退货申请列表（仅管理员和销售员可访问）
    static async getPendingReturns(req: Request, res: Response, next: NextFunction) {
        try {
            console.log('获取待审核退货申请列表...');
            console.log('当前用户:', req.user?.username, '角色:', req.user?.role);
            
            // 检查用户权限
            if (req.user?.role !== 'admin' && req.user?.role !== 'operator') {
                return res.status(403).json({
                    status: "error",
                    message: "只有管理员和操作员能访问此接口"
                });
            }
            
            try {
                console.log('开始查询待审核退货申请...');
                
                // 使用TypeORM的Repository方式，避免直接使用SQL
                const returnRepository = AppDataSource.getRepository(Return);
                const pendingReturns = await returnRepository.find({
                    where: { status: 'pending' },
                    relations: ["sale", "sale.member", "operator", "items", "items.product"],
                    order: { createdAt: "DESC" }
                });
                
                console.log(`找到 ${pendingReturns.length} 条待审核退货申请`);
                
                return res.status(200).json({
                    status: "success",
                    data: pendingReturns || []
                });
            } catch (queryError) {
                console.error('数据库查询失败:', queryError);
                console.error('错误详情:', queryError instanceof Error ? queryError.message : '未知错误');
                console.error('错误堆栈:', queryError instanceof Error ? queryError.stack : '无堆栈信息');
                
                // 直接返回错误响应，不再使用next()
                return res.status(500).json({
                    status: "error",
                    message: "获取待审核退货申请失败",
                    error: queryError instanceof Error ? queryError.message : "未知错误"
                });
            }
        } catch (error) {
            console.error('获取待审核退货申请列表失败:', error);
            console.error('错误详情:', error instanceof Error ? error.message : '未知错误');
            console.error('错误堆栈:', error instanceof Error ? error.stack : '无堆栈信息');
            
            // 不使用next，直接返回错误响应
            return res.status(500).json({
                status: "error",
                message: "服务器内部错误",
                error: error instanceof Error ? error.message : "未知错误"
            });
        }
    }

    // 按用户统计退货数据
    static async getStatsByCustomer(req: Request, res: Response, next: NextFunction) {
        try {
            const { startDate, endDate } = req.query;
            
            let query = AppDataSource.createQueryBuilder(Return, "return")
                .leftJoinAndSelect("return.sale", "sale")
                .leftJoinAndSelect("sale.member", "member")
                .where("return.status = :status", { status: 'completed' });

            if (startDate) {
                query = query.andWhere("return.createdAt >= :startDate", { startDate });
            }

            if (endDate) {
                query = query.andWhere("return.createdAt <= :endDate", { endDate });
            }

            const stats = await query
                .select("member.id", "memberId")
                .addSelect("member.name", "memberName")
                .addSelect("COUNT(return.id)", "returnCount")
                .addSelect("SUM(return.totalAmount)", "totalAmount")
                .groupBy("member.id")
                .addGroupBy("member.name")
                .orderBy("totalAmount", "DESC")
                .getRawMany();

            res.status(200).json({
                status: "success",
                data: stats
            });
        } catch (error) {
            next(error);
        }
    }

    // 按操作员统计退货数据
    static async getStatsByOperator(req: Request, res: Response, next: NextFunction) {
        try {
            const { startDate, endDate } = req.query;
            
            let query = AppDataSource.createQueryBuilder(Return, "return")
                .leftJoinAndSelect("return.operator", "operator")
                .where("return.status = :status", { status: 'completed' });

            if (startDate) {
                query = query.andWhere("return.createdAt >= :startDate", { startDate });
            }

            if (endDate) {
                query = query.andWhere("return.createdAt <= :endDate", { endDate });
            }

            const stats = await query
                .select("operator.id", "operatorId")
                .addSelect("operator.realName", "operatorName")
                .addSelect("COUNT(return.id)", "returnCount")
                .addSelect("SUM(return.totalAmount)", "totalAmount")
                .groupBy("operator.id")
                .addGroupBy("operator.realName")
                .orderBy("totalAmount", "DESC")
                .getRawMany();

            res.status(200).json({
                status: "success",
                data: stats
            });
        } catch (error) {
            next(error);
        }
    }

    static async getAll(req: Request, res: Response, next: NextFunction) {
        try {
            const { startDate, endDate, status } = req.query;
            
            let query = AppDataSource.getRepository(Return)
                .createQueryBuilder("return")
                .leftJoinAndSelect("return.sale", "sale")
                .leftJoinAndSelect("sale.member", "member")
                .leftJoinAndSelect("return.operator", "operator")
                .leftJoinAndSelect("return.reviewer", "reviewer")
                .leftJoinAndSelect("return.items", "items")
                .leftJoinAndSelect("items.product", "product");
            
            if (startDate) {
                query = query.andWhere("return.createdAt >= :startDate", { startDate });
            }

            if (endDate) {
                query = query.andWhere("return.createdAt <= :endDate", { endDate });
            }

            if (status) {
                query = query.andWhere("return.status = :status", { status });
            }
            
            const returns = await query
                .orderBy("return.createdAt", "DESC")
                .getMany();

            res.status(200).json({
                success: true,
                data: returns
            });
        } catch (error) {
            console.error('获取所有退货记录失败:', error);
            next(error);
        }
    }

    // 获取单个退货记录详情
    static async getOne(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            
            console.log(`查询退货记录详情 (ID: ${id})...`);
            
            const returnRepository = AppDataSource.getRepository(Return);
            const return_ = await returnRepository.findOne({
                where: { id: parseInt(id) },
                relations: ["sale", "sale.member", "operator", "reviewer", "items", "items.product"]
            });

            if (!return_) {
                throw new AppError("退货记录不存在", 404);
            }
            
            // 移除权限检查，允许所有用户访问退货详情
            // 不再检查用户是否为管理员、操作员或该记录的所有者
            
            console.log(`返回退货记录: ${return_.returnNumber}`);
            res.status(200).json({
                status: "success",
                data: return_
            });
        } catch (error) {
            console.error('获取退货记录详情失败:', error);
            next(error);
        }
    }

    static async getReturnsByMemberId(req: Request, res: Response, next: NextFunction) {
        try {
            const { memberId } = req.params;
            const currentUser = req.user;

            // 检查当前用户是否有权限查看该会员的退货记录
            // 只有管理员、销售员或者查询自己的记录才允许
            if (currentUser?.role !== 'admin' && currentUser?.role !== 'operator' && currentUser?.id !== parseInt(memberId)) {
                throw new AppError("没有权限查看该会员的退货记录", 403);
            }

            // 查询该会员的所有销售记录ID
            const sales = await AppDataSource.getRepository(Sale).find({
                where: { member: { id: parseInt(memberId) } },
                select: ["id"]
            });

            const saleIds = sales.map(sale => sale.id);

            // 如果没有销售记录，返回空数组
            if (saleIds.length === 0) {
                return res.status(200).json({
                    success: true,
                    data: []
                });
            }

            // 查询这些销售记录对应的退货记录
            const returns = await AppDataSource.getRepository(Return).find({
                where: { sale: { id: In(saleIds) } },
                relations: ["sale", "reviewer", "items"],
                order: { createdAt: "DESC" }
            });

            res.status(200).json({
                success: true,
                data: returns
            });
        } catch (error) {
            next(error);
        }
    }

    /**
     * 获取特定销售订单的退货记录
     */
    static async getReturnsBySale(req: Request, res: Response, next: NextFunction) {
        try {
            const { saleId } = req.params;
            const currentUser = req.user;
            
            console.log(`获取销售订单(ID: ${saleId})的退货记录...`);
            
            if (!saleId) {
                throw new AppError("销售订单ID不能为空", 400);
            }
            
            // 首先检查销售订单是否存在，以及当前用户是否有权限查看
            const sale = await AppDataSource.getRepository(Sale).findOne({
                where: { id: parseInt(saleId) },
                relations: ["member"]
            });
            
            if (!sale) {
                throw new AppError("销售订单不存在", 404);
            }
            
            // 检查权限：只有管理员、操作员或订单所属会员可以查看
            if (currentUser?.role !== 'admin' && 
                currentUser?.role !== 'operator' && 
                (!sale.member || sale.member.id !== currentUser?.id)) {
                throw new AppError("没有权限查看该订单的退货记录", 403);
            }
            
            // 查询该销售订单对应的退货记录
            const returns = await AppDataSource.getRepository(Return).find({
                where: { saleId: parseInt(saleId) },
                relations: ["items", "items.product", "reviewer", "operator"],
                order: { createdAt: "DESC" }
            });
            
            console.log(`找到 ${returns.length} 条退货记录`);
            
            // 数据格式保持一致，返回数组数据
            res.status(200).json(returns);
        } catch (error) {
            console.error('获取销售订单退货记录失败:', error);
            next(error);
        }
    }
} 