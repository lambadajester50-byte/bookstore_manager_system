import { Request, Response, NextFunction } from "express";
import { AppDataSource } from "../config/database";
import { Sale } from "../entities/Sale";
import { SaleItem } from "../entities/SaleItem";
import { Member } from "../entities/Member";
import { Product } from "../entities/Product";
import { StockLog } from "../entities/StockLog";
import { AppError } from "../middlewares/error.middleware";
import { Between, Like } from "typeorm";
import { TransactionLog } from "../entities/TransactionLog";
import { PointsLog } from "../entities/PointsLog";
import { User } from "../entities/User";
import { EmailService } from "../services/email.service";
import { Return } from "../entities/Return";

export class SaleController {
    static async create(req: Request, res: Response, next: NextFunction) {
        const queryRunner = AppDataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            // 打印完整的请求体，用于调试
            console.log('收到的完整请求体:', JSON.stringify(req.body, null, 2));
            
            const { memberId, items, paymentMethod, usedBalance = 0, remark } = req.body;
            
            console.log('解构后的请求参数:');
            console.log('- memberId:', memberId);
            console.log('- paymentMethod:', paymentMethod);
            console.log('- usedBalance:', usedBalance);
            console.log('- items数量:', items?.length || 0);

            if (!items || !Array.isArray(items) || items.length === 0) {
                throw new AppError("请提供有效的商品信息", 400);
            }

            // 生成订单号 (年月日时分秒 + 4位随机数)
            const now = new Date();
            const orderNumber = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`;

            // 创建销售记录
            const sale = new Sale();
            sale.orderNumber = orderNumber;

            // 有效的支付方式
            const validPaymentMethods = ['cash', 'wechat', 'alipay', 'card', 'balance'];
            const requestedPaymentMethod = paymentMethod || 'cash';
            const effectivePaymentMethod = validPaymentMethods.includes(requestedPaymentMethod) 
                ? requestedPaymentMethod 
                : 'cash';

            // 明确设置支付方式 - 先从请求中获取，不使用实体默认值
            console.log(`-------------------- 初始化销售支付方式 --------------------`);
            console.log(`请求的原始支付方式: ${paymentMethod}`);
            console.log(`请求的支付方式类型: ${typeof paymentMethod}`);
            console.log(`支付方式是否为空: ${!paymentMethod}`);
            console.log(`有效的支付方式: ${effectivePaymentMethod}`);
            sale.paymentMethod = effectivePaymentMethod;
            console.log(`已设置销售对象的支付方式为: ${sale.paymentMethod}`);

            sale.operator = (req as any).user;
            sale.remark = remark || ""; // 设置备注信息

            // 如果有会员信息，查询会员
            let member: Member | null = null;
            if (memberId) {
                member = await queryRunner.manager.findOne(Member, {
                    where: { id: memberId },
                    relations: ["group"]
                });

                if (!member) {
                    throw new AppError("会员不存在", 404);
                }

                if (member.status !== "normal") {
                    throw new AppError("会员状态异常，无法进行消费", 400);
                }

                sale.member = member;
            }

            // 处理商品明细
            let totalAmount = 0;
            let discountAmount = 0;
            const saleItems: SaleItem[] = [];
            const stockLogs: StockLog[] = [];

            for (const item of items) {
                const { productId, quantity } = item;
                
                if (!productId || !quantity || quantity <= 0) {
                    throw new AppError("商品信息不完整或无效", 400);
                }

                const product = await queryRunner.manager.findOne(Product, {
                    where: { id: productId }
                });

                if (!product) {
                    throw new AppError(`商品 ID ${productId} 不存在`, 404);
                }

                if (product.stock < quantity) {
                    throw new AppError(`商品 ${product.name} 库存不足`, 400);
                }

                // 更新库存
                const beforeStock = product.stock;
                product.stock -= quantity;
                await queryRunner.manager.save(product);

                // 创建库存日志
                const stockLog = new StockLog();
                stockLog.product = product;
                stockLog.operator = (req as any).user;
                stockLog.type = 'sale';
                stockLog.quantity = quantity;
                stockLog.beforeStock = beforeStock;
                stockLog.afterStock = product.stock;
                stockLog.relatedOrder = orderNumber;
                stockLogs.push(stockLog);

                const saleItem = new SaleItem();
                saleItem.product = product;
                saleItem.quantity = quantity;
                saleItem.unitPrice = product.price;
                saleItem.totalPrice = product.price * quantity;
                
                // 计算折扣
                if (member && member.group) {
                    saleItem.discountAmount = saleItem.totalPrice * (1 - member.group.discount);
                    saleItem.actualPrice = saleItem.totalPrice * member.group.discount;
                } else {
                    saleItem.discountAmount = 0;
                    saleItem.actualPrice = saleItem.totalPrice;
                }

                totalAmount += saleItem.totalPrice;
                discountAmount += saleItem.discountAmount;
                saleItems.push(saleItem);
            }

            sale.totalAmount = totalAmount;
            sale.discountAmount = discountAmount;
            sale.actualAmount = totalAmount - discountAmount;

            // 处理会员余额使用
            if (member && usedBalance > 0) {
                // 使用更安全的浮点数比较，避免精度问题
                // 将数值转换为分（乘以100）进行整数比较，或使用小的容差值
                const tolerance = 0.01; // 1分的容差
                const actualAmountRounded = Math.round(sale.actualAmount * 100) / 100;
                const usedBalanceRounded = Math.round(usedBalance * 100) / 100;
                
                console.log(`余额验证: usedBalance=${usedBalanceRounded}, actualAmount=${actualAmountRounded}`);
                
                if (usedBalanceRounded > actualAmountRounded + tolerance) {
                    throw new AppError("使用的余额不能超过实际支付金额", 400);
                }

                if (member.balance < usedBalance) {
                    throw new AppError("会员余额不足", 400);
                }

                // 更新会员余额
                member.balance -= usedBalance;
                await queryRunner.manager.save(member);

                // 创建交易记录
                const transactionLog = new TransactionLog();
                transactionLog.member = member;
                transactionLog.memberId = member.id;
                transactionLog.type = "consume";
                transactionLog.amount = -usedBalance;
                transactionLog.balanceBefore = member.balance + usedBalance;
                transactionLog.balanceAfter = member.balance;
                transactionLog.relatedOrder = orderNumber;
                transactionLog.remark = `订单 ${orderNumber} 余额支付`;
                await queryRunner.manager.save(transactionLog);

                sale.usedBalance = usedBalance;
                // 实付金额保持不变，仍然为折扣后的金额
            }

            // 计算赠送积分
            if (member && member.group) {
                sale.earnedPoints = Math.floor((totalAmount - discountAmount) * member.group.pointsRate);
                
                // 更新会员积分
                const pointsBefore = member.points;
                const pointsAfter = pointsBefore + sale.earnedPoints;
                member.points = pointsAfter;
                await queryRunner.manager.save(member);
                
                // 如果获得了积分，创建积分记录
                if (sale.earnedPoints > 0) {
                    const pointsLogRepository = AppDataSource.getRepository(PointsLog);
                    const pointsLog = new PointsLog();
                    pointsLog.member = member;
                    pointsLog.memberId = member.id;
                    pointsLog.points = sale.earnedPoints;
                    pointsLog.pointsBefore = pointsBefore;
                    pointsLog.pointsAfter = pointsAfter;
                    pointsLog.type = "earn";
                    pointsLog.relatedOrder = sale.orderNumber;
                    pointsLog.reason = `购买商品获得积分`;
                    
                    await queryRunner.manager.save(pointsLog);
                    console.log(`会员 ${member.name} 购物获得 ${sale.earnedPoints} 积分, 当前积分: ${pointsAfter}`);
                }

                // 为实际支付金额（非余额部分）创建消费交易记录
                const actualPayAmount = sale.actualAmount - usedBalance;
                
                // 如果实际支付金额大于0，记录一笔消费交易
                if (actualPayAmount > 0) {
                    const transactionLog = new TransactionLog();
                    transactionLog.member = member;
                    transactionLog.memberId = member.id;
                    transactionLog.type = "consume";
                    transactionLog.amount = -actualPayAmount; // 消费金额为负数
                    transactionLog.balanceBefore = member.balance;
                    transactionLog.balanceAfter = member.balance; // 不影响余额，余额保持不变
                    transactionLog.relatedOrder = orderNumber; // 关联订单号
                    transactionLog.remark = `订单 ${orderNumber} 消费(${sale.paymentMethod})`;
                    
                    await queryRunner.manager.save(transactionLog);
                    console.log(`会员 ${member.name} 通过 ${sale.paymentMethod} 支付 ${actualPayAmount} 元`);
                }
            } else {
                sale.earnedPoints = 0;
            }

            // 如果全部使用余额支付，则支付方式强制为'balance'
            if (usedBalance > 0 && usedBalance >= sale.actualAmount) {
                console.log(`全部使用余额支付，原支付方式: ${sale.paymentMethod}`);
                sale.paymentMethod = 'balance';
                console.log(`全部使用余额支付，强制设置paymentMethod为: balance`);
            }
            // 否则如果部分使用余额，保持原支付方式不变
            else if (usedBalance > 0) {
                console.log(`部分使用余额支付(${usedBalance})，最终支付方式为: ${sale.paymentMethod}`);
            }

            // 保存销售记录前，确认该字段已被设置，并再次显式分配
            const finalPaymentMethod = sale.paymentMethod;
            console.log(`-------------------- 保存前确认支付方式 --------------------`);
            console.log(`[保存前] 最终支付方式: ${finalPaymentMethod}`);

            // 使用Object.assign确保所有属性都被正确设置
            Object.assign(sale, { paymentMethod: finalPaymentMethod });
            console.log(`准备保存，最终支付方式(通过Object.assign): ${sale.paymentMethod}`);

            // 保存销售记录
            const savedSale = await queryRunner.manager.save(sale);

            // 再次检查保存后的支付方式是否正确
            console.log(`-------------------- 保存后验证支付方式 --------------------`);
            console.log(`[保存后] 支付方式: ${savedSale.paymentMethod}`);
            console.log(`[期望的] 支付方式: ${finalPaymentMethod}`);

            // 如果保存后的支付方式与预期不一致，使用显式的TypeORM更新
            if (savedSale.paymentMethod !== finalPaymentMethod) {
                console.log(`支付方式不匹配，使用直接更新SQL语句修正`);
                try {
                    // 使用原始SQL更新，避免任何ORM的干扰
                    await queryRunner.manager.query(
                        `UPDATE sale SET paymentMethod = ? WHERE id = ?`,
                        [finalPaymentMethod, savedSale.id]
                    );
                    
                    // 重新查询确认更新成功
                    const updatedSale = await queryRunner.manager.findOne(Sale, {
                        where: { id: savedSale.id }
                    });
                    console.log(`更新后的支付方式: ${updatedSale?.paymentMethod}`);
                    // 更新savedSale对象以保持一致性
                    if (updatedSale) {
                        savedSale.paymentMethod = updatedSale.paymentMethod;
                    }
                } catch (updateError) {
                    console.error('更新支付方式失败:', updateError);
                }
            }

            // 保存销售明细
            for (const item of saleItems) {
                item.sale = savedSale;
                await queryRunner.manager.save(item);
            }

            // 保存库存日志
            for (const log of stockLogs) {
                await queryRunner.manager.save(log);
            }

            await queryRunner.commitTransaction();

            // 准备返回的响应数据，包含销售详情和所有关联的明细项
            const responseData = {
                ...savedSale,
                items: saleItems.map(item => ({
                    ...item,
                    product: {
                        id: item.product.id,
                        name: item.product.name,
                        code: item.product.code,
                        price: item.product.price
                    }
                }))
            };

            // 如果有会员，异步发送购书成功邮件
            if (member && member.email) {
                try {
                    console.log("购书成功，准备发送邮件通知...");
                    console.log("会员信息:", {
                        id: member.id,
                        name: member.name,
                        email: member.email
                    });
                    
                    // 查询完整的销售记录，包括所有关联的商品明细
                    const completeOrder = await AppDataSource.getRepository(Sale).findOne({
                        where: { id: savedSale.id },
                        relations: ["items", "items.product", "member", "member.group"]
                    });

                    console.log("查询到的完整订单信息:", completeOrder ? "成功" : "失败");
                    if (completeOrder) {
                        console.log("订单ID:", completeOrder.id);
                        console.log("订单号:", completeOrder.orderNumber);
                        console.log("商品数量:", completeOrder.items?.length || 0);
                        
                        // 改为同步方式发送邮件，确保能看到完整错误
                        try {
                            console.log("开始同步发送购书成功邮件...");
                            await EmailService.sendPurchaseSuccessEmail(completeOrder, member);
                            console.log(`购书成功邮件发送成功: ${member.email}`);
                        } catch (mailError) {
                            console.error("发送邮件时出现错误:", mailError);
                        }
                    } else {
                        console.error("无法获取完整的订单信息，邮件发送失败");
                    }
                } catch (emailError) {
                    console.error('购书成功邮件发送失败:', emailError);
                    console.error('错误详情:', emailError instanceof Error ? emailError.message : '未知错误');
                    console.error('错误堆栈:', emailError instanceof Error ? emailError.stack : '无堆栈信息');
                    // 邮件发送失败不影响购书流程
                }
            }

            res.status(201).json({
                status: "success",
                data: responseData,
                message: "销售记录创建成功"
            });
        } catch (error) {
            await queryRunner.rollbackTransaction();
            console.error("创建销售记录失败:", error);
            next(error);
        } finally {
            await queryRunner.release();
        }
    }

    static async getAll(req: Request, res: Response, next: NextFunction) {
        try {
            const { startDate, endDate, memberId, orderNumber, memberName, operatorId } = req.query;
            
            console.log('销售查询参数:', { startDate, endDate, memberId, orderNumber, memberName, operatorId });
            
            const saleRepository = AppDataSource.getRepository(Sale);
            
            const queryBuilder = saleRepository.createQueryBuilder("sale")
                .leftJoinAndSelect("sale.member", "member")
                .leftJoinAndSelect("sale.items", "items")
                .leftJoinAndSelect("items.product", "product")
                .leftJoinAndSelect("sale.operator", "operator");
            
            if (startDate && endDate) {
                try {
                    // 转换为日期对象并设置时间
                    const start = new Date(startDate as string);
                    start.setHours(0, 0, 0, 0);
                    
                    const end = new Date(endDate as string);
                    end.setHours(23, 59, 59, 999);
                    
                    console.log('处理后的日期范围:', {
                        startDate: start.toISOString(),
                        endDate: end.toISOString()
                    });
                    
                    queryBuilder.andWhere("sale.createdAt BETWEEN :startDate AND :endDate", {
                        startDate: start,
                        endDate: end
                    });
                } catch (error) {
                    console.error('日期解析错误:', error);
                }
            }
            
            if (memberId) {
                queryBuilder.andWhere("member.id = :memberId", { memberId });
            }
            
            // 根据操作员ID筛选
            if (operatorId) {
                queryBuilder.andWhere("sale.operatorId = :operatorId", { operatorId });
            }
            
            if (orderNumber) {
                queryBuilder.andWhere("sale.orderNumber LIKE :orderNumber", { orderNumber: `%${orderNumber}%` });
            }
            
            if (memberName) {
                queryBuilder.andWhere("member.name LIKE :memberName", { memberName: `%${memberName}%` });
            }
            
            queryBuilder.orderBy("sale.createdAt", "DESC");
            
            const sales = await queryBuilder.getMany();
            
            res.status(200).json({
                success: true,
                data: sales
            });
        } catch (error) {
            next(error);
        }
    }

    static async getOne(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const currentUser = req.user;
            
            const saleRepository = AppDataSource.getRepository(Sale);
            const sale = await saleRepository.findOne({
                where: { id: parseInt(id) },
                relations: ["member", "member.group", "items", "items.product", "operator"]
            });

            if (!sale) {
                throw new AppError("销售记录不存在", 404);
            }

            // 检查权限：只有管理员、操作员或订单所属会员可以查看
            if (currentUser?.role !== 'admin' && 
                currentUser?.role !== 'operator' && 
                (!sale.member || sale.member.id !== currentUser?.id)) {
                throw new AppError("没有权限查看该订单", 403);
            }

            res.status(200).json({
                success: true,
                data: sale
            });
        } catch (error) {
            next(error);
        }
    }

    // 根据会员ID获取订单
    static async getSalesByMemberId(req: Request, res: Response, next: NextFunction) {
        try {
            const { memberId } = req.params;
            
            if (!memberId) {
                throw new AppError("会员ID不能为空", 400);
            }
            
            const saleRepository = AppDataSource.getRepository(Sale);
            const sales = await saleRepository
                .createQueryBuilder("sale")
                .leftJoinAndSelect("sale.items", "items")
                .leftJoinAndSelect("items.product", "product")
                .where("sale.memberId = :memberId", { memberId: parseInt(memberId) })
                .orderBy("sale.createdAt", "DESC")
                .getMany();
            
            res.json({
                status: "success",
                data: sales
            });
        } catch (error) {
            next(error);
        }
    }

    // 根据操作员ID获取订单
    static async getSalesByOperator(req: Request, res: Response, next: NextFunction) {
        try {
            const { operatorId } = req.params;
            const { startDate, endDate } = req.query;
            
            if (!operatorId) {
                throw new AppError("操作员ID不能为空", 400);
            }
            
            // 验证当前用户权限
            const currentUser = req.user;
            
            // 如果不是管理员，且不是查询自己的数据，则拒绝访问
            if (currentUser?.role !== 'admin' && currentUser?.id !== parseInt(operatorId)) {
                throw new AppError("没有权限查看其他操作员的销售数据", 403);
            }
            
            const saleRepository = AppDataSource.getRepository(Sale);
            
            const queryBuilder = saleRepository
                .createQueryBuilder("sale")
                .leftJoinAndSelect("sale.items", "items")
                .leftJoinAndSelect("items.product", "product")
                .leftJoinAndSelect("sale.member", "member")
                .where("sale.operatorId = :operatorId", { operatorId: parseInt(operatorId) });
            
            // 添加日期筛选
            if (startDate && endDate) {
                const start = new Date(startDate as string);
                const end = new Date(endDate as string);
                end.setHours(23, 59, 59, 999);
                
                queryBuilder.andWhere("sale.createdAt BETWEEN :startDate AND :endDate", {
                    startDate: start,
                    endDate: end
                });
            }
            
            queryBuilder.orderBy("sale.createdAt", "DESC");
            
            const sales = await queryBuilder.getMany();
            
            // 获取操作员信息
            const userRepository = AppDataSource.getRepository(User);
            const operator = await userRepository.findOne({
                where: { id: parseInt(operatorId) }
            });
            
            res.json({
                status: "success",
                data: {
                    sales,
                    operator: operator ? {
                        id: operator.id,
                        username: operator.username,
                        realName: operator.realName
                    } : null
                }
            });
        } catch (error) {
            next(error);
        }
    }

    // 获取销售员统计数据
    static async getOperatorStats(req: Request, res: Response, next: NextFunction) {
        try {
            const { startDate, endDate } = req.query;
            const currentUser = req.user;
            
            // 必须是管理员才能查看所有销售员的统计
            if (currentUser?.role !== 'admin') {
                throw new AppError("需要管理员权限", 403);
            }
            
            // 创建查询 - 先获取所有操作员
            const userRepository = AppDataSource.getRepository(User);
            const operators = await userRepository.find({
                where: { role: 'operator' }
            });
            
            // 获取每个操作员的销售统计数据
            const result = [];
            
            for (const operator of operators) {
                // 构建销售查询
                let salesQuery = AppDataSource.createQueryBuilder()
                    .select('COUNT(sale.id)', 'orderCount')
                    .addSelect('SUM(sale.totalAmount)', 'totalAmount')
                    .addSelect('SUM(sale.discountAmount)', 'discountAmount')
                    .addSelect('SUM(sale.actualAmount)', 'actualAmount')
                    .addSelect('SUM(sale.earnedPoints)', 'totalPoints')
                    .from(Sale, 'sale')
                    .where('sale.operatorId = :operatorId', { operatorId: operator.id });
                
                // 添加日期筛选
                if (startDate && endDate) {
                    const start = new Date(startDate as string);
                    const end = new Date(endDate as string);
                    end.setHours(23, 59, 59, 999);
                    
                    salesQuery = salesQuery.andWhere('sale.createdAt BETWEEN :startDate AND :endDate', {
                        startDate: start,
                        endDate: end
                    });
                }
                
                const salesStats = await salesQuery.getRawOne();
                
                // 将统计数据添加到结果集
                result.push({
                    operatorId: operator.id,
                    username: operator.username,
                    realName: operator.realName || operator.username,
                    orderCount: Number(salesStats?.orderCount) || 0,
                    totalAmount: Number(salesStats?.totalAmount) || 0,
                    discountAmount: Number(salesStats?.discountAmount) || 0,
                    actualAmount: Number(salesStats?.actualAmount) || 0,
                    totalPoints: Number(salesStats?.totalPoints) || 0
                });
            }
            
            // 按照实际销售额排序
            result.sort((a, b) => b.actualAmount - a.actualAmount);
            
            res.status(200).json({
                status: "success",
                data: result
            });
        } catch (error) {
            console.error('获取销售员统计数据失败:', error);
            next(error);
        }
    }

    // 根据订单号查询订单
    static async getByOrderNumber(req: Request, res: Response, next: NextFunction) {
        try {
            const { orderNumber } = req.params;
            
            if (!orderNumber) {
                throw new AppError("订单号不能为空", 400);
            }
            
            const saleRepository = AppDataSource.getRepository(Sale);
            let sale;
            
            // 如果是退货单号（以R开头），需要先查找退货记录，然后获取关联的销售订单
            if (orderNumber.startsWith('R')) {
                const returnRepository = AppDataSource.getRepository(Return);
                const returnRecord = await returnRepository.findOne({
                    where: { returnNumber: orderNumber },
                    relations: ["sale"]
                });
                
                if (!returnRecord) {
                    throw new AppError("退货记录不存在", 404);
                }
                
                // 获取关联的销售订单
                sale = await saleRepository.findOne({
                    where: { id: returnRecord.sale.id },
                    relations: ["member", "member.group", "items", "items.product", "operator"]
                });
            } else {
                // 直接查询销售订单
                sale = await saleRepository.findOne({
                    where: { orderNumber },
                    relations: ["member", "member.group", "items", "items.product", "operator"]
                });
            }
            
            if (!sale) {
                throw new AppError("订单不存在", 404);
            }
            
            // 如果是会员用户，只能查询自己的订单
            if (req.user?.role === 'customer' && sale.memberId !== req.user.id) {
                throw new AppError("您无权查看此订单", 403);
            }
            
            res.json({
                status: "success",
                data: sale
            });
        } catch (error) {
            next(error);
        }
    }
} 