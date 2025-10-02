import { Request, Response, NextFunction } from "express";
import { AppDataSource } from "../config/database";
import { Member } from "../entities/Member";
import { TransactionLog } from "../entities/TransactionLog";
import { PointsLog } from "../entities/PointsLog";
import { Return } from "../entities/Return";
import { Product } from "../entities/Product";
import { Sale } from "../entities/Sale";
import { SaleItem } from "../entities/SaleItem";
import { ReturnItem } from "../entities/ReturnItem";
import { User } from "../entities/User";

export class ExportController {
    // 导出会员列表
    static async exportMembers(req: Request, res: Response, next: NextFunction) {
        try {
            const { search, groupId, status } = req.query;
            
            const queryBuilder = AppDataSource.createQueryBuilder()
                .select([
                    "m.id AS id",
                    "m.name AS name",
                    "m.phone AS phone",
                    "m.idNumber AS idNumber",
                    "m.email AS email",
                    "m.address AS address",
                    "m.balance AS balance",
                    "m.points AS points",
                    "m.status AS status",
                    "m.validUntil AS validUntil",
                    "m.createdAt AS createdAt",
                    "g.name AS groupName",
                    "g.discount AS discount",
                    "g.pointsRate AS pointsRate"
                ])
                .from(Member, "m")
                .leftJoin("m.group", "g");
            
            if (search) {
                queryBuilder.andWhere("(m.name LIKE :search OR m.phone LIKE :search OR m.idNumber LIKE :search)", {
                    search: `%${search}%`
                });
            }
            
            if (groupId) {
                queryBuilder.andWhere("m.groupId = :groupId", { groupId });
            }
            
            if (status) {
                queryBuilder.andWhere("m.status = :status", { status });
            }
            
            const members = await queryBuilder.getRawMany();
            
            // 转换为CSV
            const headers = ['ID', '姓名', '手机号', '身份证号', '邮箱', '地址', '余额', '积分', '状态', '有效期', '创建时间', '会员组', '折扣率', '积分比率'];
            let csvContent = headers.join(',') + '\n';
            
            members.forEach(member => {
                const row = [
                    member.id,
                    `"${member.name || ''}"`,
                    `"${member.phone || ''}"`,
                    `"${member.idNumber || ''}"`,
                    `"${member.email || ''}"`,
                    `"${member.address || ''}"`.replace(/\n/g, ' '), // 移除换行符
                    member.balance,
                    member.points,
                    `"${member.status || ''}"`,
                    `"${member.validUntil ? new Date(member.validUntil).toLocaleDateString() : ''}"`,
                    `"${member.createdAt ? new Date(member.createdAt).toLocaleString() : ''}"`,
                    `"${member.groupName || ''}"`,
                    member.discount,
                    member.pointsRate
                ];
                csvContent += row.join(',') + '\n';
            });
            
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', 'attachment; filename=members.csv');
            
            res.status(200).send(csvContent);
        } catch (error) {
            next(error);
        }
    }
    
    // 导出交易记录
    static async exportTransactions(req: Request, res: Response, next: NextFunction) {
        try {
            const { memberId, startDate, endDate, type } = req.query;
            
            let queryBuilder = AppDataSource.createQueryBuilder()
                .select([
                    "t.id AS id",
                    "t.memberId AS memberId",
                    "m.name AS memberName",
                    "t.type AS type",
                    "t.amount AS amount",
                    "t.balanceBefore AS balanceBefore",
                    "t.balanceAfter AS balanceAfter",
                    "t.relatedOrder AS relatedOrder",
                    "t.remark AS remark",
                    "t.createdAt AS createdAt"
                ])
                .from(TransactionLog, "t")
                .leftJoin(Member, "m", "t.memberId = m.id");
            
            if (memberId) {
                queryBuilder.andWhere("t.memberId = :memberId", { memberId });
            }
            
            if (startDate) {
                queryBuilder.andWhere("t.createdAt >= :startDate", { startDate });
            }
            
            if (endDate) {
                queryBuilder.andWhere("t.createdAt <= :endDate", { endDate: new Date(endDate + "T23:59:59") });
            }
            
            if (type) {
                queryBuilder.andWhere("t.type = :type", { type });
            }
            
            queryBuilder.orderBy("t.createdAt", "DESC");
            
            const transactions = await queryBuilder.getRawMany();
            
            // 转换为CSV
            const headers = ['ID', '会员ID', '会员姓名', '交易类型', '金额', '交易前余额', '交易后余额', '关联订单', '备注', '交易时间'];
            let csvContent = headers.join(',') + '\n';
            
            transactions.forEach(trans => {
                // 定义交易类型的映射
                const typeMap: {[key: string]: string} = {
                    'recharge': '充值',
                    'consume': '消费',
                    'refund': '退款'
                };
                
                const row = [
                    trans.id,
                    trans.memberId,
                    `"${trans.memberName || ''}"`,
                    `"${typeMap[trans.type] || trans.type || ''}"`,
                    trans.amount,
                    trans.balanceBefore,
                    trans.balanceAfter,
                    `"${trans.relatedOrder || ''}"`,
                    `"${trans.remark || ''}"`.replace(/\n/g, ' '), // 移除换行符
                    `"${trans.createdAt ? new Date(trans.createdAt).toLocaleString() : ''}"`,
                ];
                csvContent += row.join(',') + '\n';
            });
            
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', 'attachment; filename=transactions.csv');
            
            res.status(200).send(csvContent);
        } catch (error) {
            next(error);
        }
    }
    
    // 导出积分记录
    static async exportPointsLogs(req: Request, res: Response, next: NextFunction) {
        try {
            const { memberId, startDate, endDate, type } = req.query;
            
            let queryBuilder = AppDataSource.createQueryBuilder()
                .select([
                    "p.id AS id",
                    "p.memberId AS memberId",
                    "m.name AS memberName",
                    "p.type AS type",
                    "p.points AS points",
                    "p.pointsBefore AS pointsBefore",
                    "p.pointsAfter AS pointsAfter",
                    "p.relatedOrder AS relatedOrder",
                    "p.reason AS reason",
                    "p.createdAt AS createdAt"
                ])
                .from(PointsLog, "p")
                .leftJoin(Member, "m", "p.memberId = m.id");
            
            if (memberId) {
                queryBuilder.andWhere("p.memberId = :memberId", { memberId });
            }
            
            if (startDate) {
                queryBuilder.andWhere("p.createdAt >= :startDate", { startDate });
            }
            
            if (endDate) {
                queryBuilder.andWhere("p.createdAt <= :endDate", { endDate: new Date(endDate + "T23:59:59") });
            }
            
            if (type) {
                queryBuilder.andWhere("p.type = :type", { type });
            }
            
            queryBuilder.orderBy("p.createdAt", "DESC");
            
            const pointsLogs = await queryBuilder.getRawMany();
            
            // 转换为CSV
            const headers = ['ID', '会员ID', '会员姓名', '积分类型', '积分变动', '变动前积分', '变动后积分', '关联订单', '备注', '记录时间'];
            let csvContent = headers.join(',') + '\n';
            
            pointsLogs.forEach(log => {
                // 定义积分类型的映射
                const typeMap: {[key: string]: string} = {
                    'earn': '获得积分',
                    'use': '使用积分',
                    'adjust': '积分调整'
                };
                
                const row = [
                    log.id,
                    log.memberId,
                    `"${log.memberName || ''}"`,
                    `"${typeMap[log.type] || log.type || ''}"`,
                    log.points,
                    log.pointsBefore,
                    log.pointsAfter,
                    `"${log.relatedOrder || ''}"`,
                    `"${log.reason || ''}"`.replace(/\n/g, ' '), // 移除换行符
                    `"${log.createdAt ? new Date(log.createdAt).toLocaleString() : ''}"`,
                ];
                csvContent += row.join(',') + '\n';
            });
            
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', 'attachment; filename=points-logs.csv');
            
            res.status(200).send(csvContent);
        } catch (error) {
            next(error);
        }
    }
    
    // 导出退货记录
    static async exportReturns(req: Request, res: Response, next: NextFunction) {
        try {
            const { memberId, startDate, endDate, status } = req.query;
            
            let queryBuilder = AppDataSource.createQueryBuilder()
                .select([
                    "r.id AS id",
                    "r.returnNumber AS returnNumber",
                    "r.saleId AS saleId",
                    "s.orderNumber AS orderNumber",
                    "m.id AS memberId",
                    "m.name AS memberName",
                    "u1.username AS operatorName",
                    "u2.username AS reviewerName",
                    "r.totalAmount AS totalAmount",
                    "r.refundAmount AS refundAmount",
                    "r.refundBalance AS refundBalance",
                    "r.deductedPoints AS deductedPoints",
                    "r.refundMethod AS refundMethod",
                    "r.reason AS reason",
                    "r.status AS status",
                    "r.reviewComment AS reviewComment",
                    "r.reviewedAt AS reviewedAt",
                    "r.createdAt AS createdAt"
                ])
                .from(Return, "r")
                .leftJoin("r.sale", "s")
                .leftJoin("s.member", "m")
                .leftJoin("r.operator", "u1")
                .leftJoin("r.reviewer", "u2");
            
            if (memberId) {
                queryBuilder.andWhere("m.id = :memberId", { memberId });
            }
            
            if (startDate) {
                queryBuilder.andWhere("r.createdAt >= :startDate", { startDate });
            }
            
            if (endDate) {
                queryBuilder.andWhere("r.createdAt <= :endDate", { endDate: new Date(endDate + "T23:59:59") });
            }
            
            if (status) {
                queryBuilder.andWhere("r.status = :status", { status });
            }
            
            queryBuilder.orderBy("r.createdAt", "DESC");
            
            const returns = await queryBuilder.getRawMany();
            
            // 获取退货详情
            const returnIds = returns.map(r => r.id);
            
            let itemsForCSV: any[] = [];
            
            if (returnIds.length > 0) {
                const itemsQuery = AppDataSource.createQueryBuilder()
                    .select([
                        "ri.id AS id",
                        "ri.returnId AS returnId",
                        "ri.productId AS productId",
                        "p.code AS productCode",
                        "p.name AS productName",
                        "ri.quantity AS quantity",
                        "ri.unitPrice AS unitPrice",
                        "ri.totalPrice AS totalPrice",
                        "ri.discountAmount AS discountAmount",
                        "ri.actualPrice AS actualPrice"
                    ])
                    .from(ReturnItem, "ri")
                    .leftJoin("ri.product", "p")
                    .where("ri.returnId IN (:...returnIds)", { returnIds });
                
                const items = await itemsQuery.getRawMany();
                
                // 存储所有项目以便CSV导出
                itemsForCSV = items;
            }
            
            // 状态映射
            const statusMap: {[key: string]: string} = {
                'pending': '待审核',
                'completed': '已完成',
                'rejected': '已拒绝',
                'cancelled': '已取消'
            };
            
            // 退款方式映射
            const refundMethodMap: {[key: string]: string} = {
                'balance': '退回余额',
                'original': '原路退回',
                'cash': '现金退款'
            };
            
            // 转换为CSV - 退货记录
            const returnHeaders = ['退货ID', '退货单号', '订单ID', '订单编号', '会员ID', '会员姓名', '操作员', '审核员', '退货金额', '实际退款', '退回余额', '扣减积分', '退款方式', '退货原因', '状态', '审核意见', '审核时间', '创建时间'];
            let csvContent = returnHeaders.join(',') + '\n';
            
            returns.forEach(ret => {
                const row = [
                    ret.id,
                    `"${ret.returnNumber || ''}"`,
                    ret.saleId,
                    `"${ret.orderNumber || ''}"`,
                    ret.memberId,
                    `"${ret.memberName || ''}"`,
                    `"${ret.operatorName || ''}"`,
                    `"${ret.reviewerName || ''}"`,
                    ret.totalAmount,
                    ret.refundAmount,
                    ret.refundBalance,
                    ret.deductedPoints,
                    `"${refundMethodMap[ret.refundMethod] || ret.refundMethod || ''}"`,
                    `"${ret.reason || ''}"`.replace(/\n/g, ' '), // 移除换行符
                    `"${statusMap[ret.status] || ret.status || ''}"`,
                    `"${ret.reviewComment || ''}"`.replace(/\n/g, ' '), // 移除换行符
                    `"${ret.reviewedAt ? new Date(ret.reviewedAt).toLocaleString() : ''}"`,
                    `"${ret.createdAt ? new Date(ret.createdAt).toLocaleString() : ''}"`,
                ];
                csvContent += row.join(',') + '\n';
            });
            
            // 添加退货明细
            if (itemsForCSV.length > 0) {
                csvContent += '\n\n退货明细\n';
                const itemHeaders = ['退货ID', '退货单号', '商品ID', '商品编码', '商品名称', '退货数量', '单价', '总价', '折扣', '实付金额'];
                csvContent += itemHeaders.join(',') + '\n';
                
                itemsForCSV.forEach(item => {
                    // 找出对应的退货记录以获取退货单号
                    const relatedReturn = returns.find(r => r.id === item.returnId);
                    const returnNumber = relatedReturn ? relatedReturn.returnNumber : '';
                    
                    const row = [
                        item.returnId,
                        `"${returnNumber}"`,
                        item.productId,
                        `"${item.productCode || ''}"`,
                        `"${item.productName || ''}"`,
                        item.quantity,
                        item.unitPrice,
                        item.totalPrice,
                        item.discountAmount,
                        item.actualPrice
                    ];
                    csvContent += row.join(',') + '\n';
                });
            }
            
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', 'attachment; filename=returns.csv');
            
            res.status(200).send(csvContent);
        } catch (error) {
            next(error);
        }
    }
    
    // 导出商品信息
    static async exportProducts(req: Request, res: Response, next: NextFunction) {
        try {
            const { search, category } = req.query;
            
            let queryBuilder = AppDataSource.createQueryBuilder()
                .select([
                    "p.id AS id",
                    "p.code AS code",
                    "p.name AS name",
                    "p.price AS price",
                    "p.costPrice AS costPrice",
                    "p.stock AS stock",
                    "p.author AS author",
                    "p.publisher AS publisher",
                    "p.publishDate AS publishDate",
                    "p.isbn AS isbn",
                    "p.category AS category",
                    "p.description AS description",
                    "p.status AS status",
                    "p.createdAt AS createdAt"
                ])
                .from(Product, "p");
            
            if (search) {
                queryBuilder.andWhere("(p.name LIKE :search OR p.code LIKE :search OR p.author LIKE :search OR p.isbn LIKE :search)", {
                    search: `%${search}%`
                });
            }
            
            if (category && category !== 'all') {
                queryBuilder.andWhere("p.category = :category", { category });
            }
            
            queryBuilder.orderBy("p.createdAt", "DESC");
            
            const products = await queryBuilder.getRawMany();
            
            // 状态映射
            const statusMap: {[key: string]: string} = {
                'active': '上架',
                'inactive': '下架'
            };
            
            // 转换为CSV
            const headers = ['ID', '商品编码', '商品名称', '售价', '成本价', '库存', '作者', '出版社', '出版日期', 'ISBN', '分类', '商品描述', '状态', '创建时间'];
            let csvContent = headers.join(',') + '\n';
            
            products.forEach(product => {
                const row = [
                    product.id,
                    `"${product.code || ''}"`,
                    `"${product.name || ''}"`,
                    product.price,
                    product.costPrice,
                    product.stock,
                    `"${product.author || ''}"`,
                    `"${product.publisher || ''}"`,
                    `"${product.publishDate ? new Date(product.publishDate).toLocaleDateString() : ''}"`,
                    `"${product.isbn || ''}"`,
                    `"${product.category || ''}"`,
                    `"${product.description || ''}"`.replace(/\n/g, ' '), // 移除换行符
                    `"${statusMap[product.status] || product.status || ''}"`,
                    `"${product.createdAt ? new Date(product.createdAt).toLocaleString() : ''}"`,
                ];
                csvContent += row.join(',') + '\n';
            });
            
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', 'attachment; filename=products.csv');
            
            res.status(200).send(csvContent);
        } catch (error) {
            next(error);
        }
    }

    // 导出会员消费记录
    static async exportMemberSales(req: Request, res: Response, next: NextFunction) {
        try {
            const { memberId, startDate, endDate } = req.query;
            
            if (!memberId) {
                return res.status(400).json({
                    status: "error",
                    message: "请提供会员ID"
                });
            }
            
            // 查询会员信息
            const member = await AppDataSource.getRepository(Member).findOne({
                where: { id: Number(memberId) }
            });
            
            if (!member) {
                return res.status(404).json({
                    status: "error",
                    message: "会员不存在"
                });
            }
            
            // 查询销售记录
            let salesQuery = AppDataSource.createQueryBuilder()
                .select([
                    "s.id AS s_id",
                    "s.orderNumber AS orderNumber",
                    "s.totalAmount AS totalAmount",
                    "s.discountAmount AS discountAmount",
                    "s.actualAmount AS actualAmount",
                    "s.usedBalance AS usedBalance",
                    "s.earnedPoints AS earnedPoints",
                    "s.paymentMethod AS paymentMethod",
                    "s.status AS status",
                    "s.createdAt AS createdAt",
                    "o.realName AS operatorName"
                ])
                .from(Sale, "s")
                .leftJoin("s.operator", "o")
                .where("s.memberId = :memberId", { memberId });
            
            if (startDate) {
                salesQuery.andWhere("s.createdAt >= :startDate", { startDate });
            }
            
            if (endDate) {
                salesQuery.andWhere("s.createdAt <= :endDate", { endDate: new Date(endDate + "T23:59:59") });
            }
            
            salesQuery.orderBy("s.createdAt", "DESC");
            
            const sales = await salesQuery.getRawMany();
            
            // 查询销售明细
            const saleIds = sales.map(s => s.s_id);
            
            let itemsForCSV: any[] = [];
            
            if (saleIds.length > 0) {
                const itemsQuery = AppDataSource.createQueryBuilder()
                    .select([
                        "si.id AS id",
                        "si.saleId AS saleId",
                        "si.productId AS productId",
                        "p.code AS productCode",
                        "p.name AS productName",
                        "p.author AS author",
                        "p.category AS category",
                        "si.quantity AS quantity",
                        "si.returnedQuantity AS returnedQuantity",
                        "si.unitPrice AS unitPrice",
                        "si.totalPrice AS totalPrice",
                        "si.discountAmount AS discountAmount",
                        "si.actualPrice AS actualPrice"
                    ])
                    .from(SaleItem, "si")
                    .leftJoin("si.product", "p")
                    .where("si.saleId IN (:...saleIds)", { saleIds });
                
                const items = await itemsQuery.getRawMany();
                
                // 存储所有项目以便CSV导出
                itemsForCSV = items;
            }
            
            // 状态映射
            const statusMap: {[key: string]: string} = {
                'pending': '待支付',
                'completed': '已完成',
                'cancelled': '已取消'
            };
            
            // 支付方式映射
            const paymentMethodMap: {[key: string]: string} = {
                'cash': '现金',
                'card': '刷卡',
                'wechat': '微信',
                'alipay': '支付宝',
                'balance': '余额支付',
                'mixed': '混合支付'
            };
            
            // 转换为CSV - 会员信息
            let csvContent = '会员信息\n';
            csvContent += '会员ID,会员姓名,会员手机号\n';
            csvContent += `${member.id},"${member.name}","${member.phone}"\n\n`;
            
            // 转换为CSV - 销售记录
            csvContent += '销售记录\n';
            const saleHeaders = ['订单ID', '订单编号', '总金额', '折扣金额', '实付金额', '使用余额', '获得积分', '支付方式', '状态', '订单时间', '操作员'];
            csvContent += saleHeaders.join(',') + '\n';
            
            sales.forEach(sale => {
                const row = [
                    sale.s_id,
                    `"${sale.orderNumber || ''}"`,
                    sale.totalAmount,
                    sale.discountAmount,
                    sale.actualAmount,
                    sale.usedBalance,
                    sale.earnedPoints,
                    `"${paymentMethodMap[sale.paymentMethod] || sale.paymentMethod || ''}"`,
                    `"${statusMap[sale.status] || sale.status || ''}"`,
                    `"${sale.createdAt ? new Date(sale.createdAt).toLocaleString() : ''}"`,
                    `"${sale.operatorName || ''}"`
                ];
                csvContent += row.join(',') + '\n';
            });
            
            // 添加销售明细
            if (itemsForCSV.length > 0) {
                csvContent += '\n\n销售明细\n';
                const itemHeaders = ['订单ID', '订单编号', '商品ID', '商品编码', '商品名称', '作者', '分类', '数量', '已退数量', '单价', '总价', '折扣', '实付金额'];
                csvContent += itemHeaders.join(',') + '\n';
                
                itemsForCSV.forEach(item => {
                    // 找出对应的销售记录以获取订单编号
                    const relatedSale = sales.find(s => s.s_id === item.saleId);
                    const orderNumber = relatedSale ? relatedSale.orderNumber : '';
                    
                    const row = [
                        item.saleId,
                        `"${orderNumber}"`,
                        item.productId,
                        `"${item.productCode || ''}"`,
                        `"${item.productName || ''}"`,
                        `"${item.author || ''}"`,
                        `"${item.category || ''}"`,
                        item.quantity,
                        item.returnedQuantity || 0,
                        item.unitPrice,
                        item.totalPrice,
                        item.discountAmount,
                        item.actualPrice
                    ];
                    csvContent += row.join(',') + '\n';
                });
            }
            
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename=member-${memberId}-sales.csv`);
            
            res.status(200).send(csvContent);
        } catch (error) {
            next(error);
        }
    }

    // 导出单个订单详情
    static async exportSaleDetail(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            
            if (!id) {
                return res.status(400).json({
                    status: "error",
                    message: "请提供订单ID"
                });
            }
            
            // 查询销售记录
            const saleRepository = AppDataSource.getRepository(Sale);
            const sale = await saleRepository.findOne({
                where: { id: parseInt(id) },
                relations: ["member", "member.group", "items", "items.product", "operator"]
            });
            
            if (!sale) {
                return res.status(404).json({
                    status: "error",
                    message: "订单不存在"
                });
            }

            // 支付方式映射
            const paymentMethodMap: {[key: string]: string} = {
                'cash': '现金',
                'card': '银行卡',
                'wechat': '微信',
                'alipay': '支付宝',
                'balance': '余额支付'
            };
            
            // 转换为CSV
            let csvContent = '订单详情\n';
            
            // 基本信息
            csvContent += '订单编号,' + sale.orderNumber + '\n';
            csvContent += '创建时间,' + new Date(sale.createdAt).toLocaleString() + '\n';
            csvContent += '会员信息,' + (sale.member ? `${sale.member.name} (${sale.member.phone})` : '非会员') + '\n';
            csvContent += '操作员,' + (sale.operator ? sale.operator.realName || sale.operator.username : '未知') + '\n';
            csvContent += '支付方式,' + (paymentMethodMap[sale.paymentMethod] || sale.paymentMethod) + '\n';
            
            if (sale.usedBalance > 0) {
                csvContent += '使用余额,' + sale.usedBalance + '\n';
            }
            
            csvContent += '商品总额,' + sale.totalAmount + '\n';
            csvContent += '折扣金额,' + sale.discountAmount + '\n';
            csvContent += '实付金额,' + sale.actualAmount + '\n';
            
            if (sale.earnedPoints > 0) {
                csvContent += '获得积分,' + sale.earnedPoints + '\n';
            }
            
            if (sale.remark) {
                csvContent += '订单备注,' + sale.remark + '\n';
            }
            
            csvContent += '\n商品明细\n';
            csvContent += '商品编码,商品名称,作者,出版社,单价,数量,总价,折扣,实付金额,退货数量\n';
            
            // 添加商品明细
            if (sale.items && sale.items.length > 0) {
                for (const item of sale.items) {
                    const row = [
                        `"${item.product.code || ''}"`,
                        `"${item.product.name || ''}"`,
                        `"${item.product.author || ''}"`,
                        `"${item.product.publisher || ''}"`,
                        item.unitPrice,
                        item.quantity,
                        item.totalPrice,
                        item.discountAmount,
                        item.actualPrice,
                        item.returnedQuantity || 0
                    ];
                    csvContent += row.join(',') + '\n';
                }
            }
            
            // 添加汇总行
            const totalQuantity = sale.items.reduce((sum, item) => sum + item.quantity, 0);
            const totalReturnedQuantity = sale.items.reduce((sum, item) => sum + (item.returnedQuantity || 0), 0);
            
            csvContent += '\n汇总,总购买数量,总退货数量,实际数量\n';
            csvContent += `合计,${totalQuantity},${totalReturnedQuantity},${totalQuantity - totalReturnedQuantity}\n`;
            
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename=order-${sale.orderNumber}.csv`);
            
            res.status(200).send(csvContent);
        } catch (error) {
            next(error);
        }
    }

    // 导出订单列表
    static async exportSalesList(req: Request, res: Response, next: NextFunction) {
        try {
            const { startDate, endDate, orderNumber, memberName, status } = req.query;
            const currentUser = req.user;
            
            // 查询订单列表
            let queryBuilder = AppDataSource.createQueryBuilder()
                .select([
                    "s.id AS id",
                    "s.orderNumber AS orderNumber",
                    "s.totalAmount AS totalAmount",
                    "s.discountAmount AS discountAmount",
                    "s.actualAmount AS actualAmount",
                    "s.usedBalance AS usedBalance",
                    "s.earnedPoints AS earnedPoints",
                    "s.paymentMethod AS paymentMethod",
                    "s.status AS status",
                    "s.remark AS remark",
                    "s.createdAt AS createdAt",
                    "m.id AS memberId",
                    "m.name AS memberName",
                    "m.phone AS memberPhone",
                    "o.username AS operatorName",
                    "o.realName AS operatorRealName"
                ])
                .from(Sale, "s")
                .leftJoin("s.member", "m")
                .leftJoin("s.operator", "o");
            
            // 如果是通过operator-sales路由访问，则只能查看自己的销售记录
            // 通过路径判断是否是操作员访问
            const requestPath = req.path;
            if (requestPath.includes('/operator-sales') && currentUser) {
                queryBuilder.andWhere("s.operatorId = :operatorId", { operatorId: currentUser.id });
            } else if (req.query.operatorId) {
                // 如果请求中指定了操作员ID（管理员查询特定操作员的销售记录）
                queryBuilder.andWhere("s.operatorId = :operatorId", { operatorId: req.query.operatorId });
            }
            
            // 添加筛选条件
            if (startDate) {
                queryBuilder.andWhere("s.createdAt >= :startDate", { startDate });
            }
            
            if (endDate) {
                queryBuilder.andWhere("s.createdAt <= :endDate", { endDate: new Date(endDate + "T23:59:59") });
            }
            
            if (orderNumber) {
                queryBuilder.andWhere("s.orderNumber LIKE :orderNumber", { orderNumber: `%${orderNumber}%` });
            }
            
            if (memberName) {
                queryBuilder.andWhere("m.name LIKE :memberName", { memberName: `%${memberName}%` });
            }
            
            if (status) {
                queryBuilder.andWhere("s.status = :status", { status });
            }
            
            queryBuilder.orderBy("s.createdAt", "DESC");
            
            const sales = await queryBuilder.getRawMany();
            
            // 查询订单项目
            const saleIds = sales.map(s => s.id);
            let itemsForCSV: any[] = [];
            
            if (saleIds.length > 0) {
                const itemsQuery = AppDataSource.createQueryBuilder()
                    .select([
                        "si.id AS id",
                        "si.saleId AS saleId",
                        "si.productId AS productId",
                        "p.code AS productCode",
                        "p.name AS productName",
                        "p.author AS author",
                        "p.publisher AS publisher",
                        "p.category AS category",
                        "si.quantity AS quantity",
                        "si.returnedQuantity AS returnedQuantity",
                        "si.unitPrice AS unitPrice",
                        "si.totalPrice AS totalPrice",
                        "si.discountAmount AS discountAmount",
                        "si.actualPrice AS actualPrice"
                    ])
                    .from(SaleItem, "si")
                    .leftJoin("si.product", "p")
                    .where("si.saleId IN (:...saleIds)", { saleIds });
                
                const items = await itemsQuery.getRawMany();
                
                // 按订单ID分组
                for (const item of items) {
                    if (!itemsForCSV[item.saleId]) {
                        itemsForCSV[item.saleId] = [];
                    }
                    itemsForCSV[item.saleId].push(item);
                }
            }
            
            // 状态映射
            const statusMap: {[key: string]: string} = {
                'pending': '待支付',
                'completed': '已完成',
                'cancelled': '已取消'
            };
            
            // 支付方式映射
            const paymentMethodMap: {[key: string]: string} = {
                'cash': '现金',
                'card': '银行卡',
                'wechat': '微信',
                'alipay': '支付宝',
                'balance': '余额支付',
                'mixed': '混合支付'
            };
            
            // 转换为CSV
            const headers = [
                'ID', '订单编号', '会员姓名', '会员电话', '总金额', '折扣金额', '实付金额', 
                '使用余额', '获得积分', '支付方式', '状态', '备注', '操作员', '创建时间'
            ];
            let csvContent = headers.join(',') + '\n';
            
            sales.forEach(sale => {
                // 检查订单中商品的退货情况
                const saleItems = itemsForCSV[sale.id] || [];
                let orderStatus = sale.status;
                
                // 检查是否所有商品都已退货
                const isFullyReturned = 
                    saleItems.length > 0 && 
                    saleItems.every((item: any) => 
                        item.quantity > 0 && (item.returnedQuantity ?? 0) === item.quantity
                    );
                
                // 检查是否部分商品已退货
                const hasReturnedItems = 
                    !isFullyReturned && 
                    saleItems.some((item: any) => (item.returnedQuantity ?? 0) > 0);
                
                // 添加退货状态信息
                let statusText = statusMap[orderStatus] || orderStatus;
                if (isFullyReturned) {
                    statusText += "(已全部退货)";
                } else if (hasReturnedItems) {
                    statusText += "(部分退货)";
                }
                
                const row = [
                    sale.id,
                    `"${sale.orderNumber || ''}"`,
                    `"${sale.memberName || '非会员'}"`,
                    `"${sale.memberPhone || ''}"`,
                    sale.totalAmount,
                    sale.discountAmount,
                    sale.actualAmount,
                    sale.usedBalance || 0,
                    sale.earnedPoints || 0,
                    `"${paymentMethodMap[sale.paymentMethod] || sale.paymentMethod || ''}"`,
                    `"${statusText}"`,
                    `"${sale.remark || ''}"`.replace(/\n/g, ' '), // 移除换行符
                    `"${sale.operatorRealName || sale.operatorName || '未知'}"`,
                    `"${sale.createdAt ? new Date(sale.createdAt).toLocaleString() : ''}"`,
                ];
                csvContent += row.join(',') + '\n';
            });
            
            // 添加商品明细
            if (Object.keys(itemsForCSV).length > 0) {
                csvContent += '\n\n商品明细\n';
                const itemHeaders = [
                    '订单ID', '订单编号', '商品ID', '商品编码', '商品名称', '作者', '出版社', 
                    '分类', '数量', '已退数量', '单价', '总价', '折扣', '实付金额'
                ];
                csvContent += itemHeaders.join(',') + '\n';
                
                for (const saleId in itemsForCSV) {
                    const items = itemsForCSV[saleId];
                    // 找出对应的销售记录以获取订单编号
                    const relatedSale = sales.find(s => s.id === parseInt(saleId));
                    const orderNumber = relatedSale ? relatedSale.orderNumber : '';
                    
                    for (const item of items) {
                        const row = [
                            saleId,
                            `"${orderNumber}"`,
                            item.productId,
                            `"${item.productCode || ''}"`,
                            `"${item.productName || ''}"`,
                            `"${item.author || ''}"`,
                            `"${item.publisher || ''}"`,
                            `"${item.category || ''}"`,
                            item.quantity,
                            item.returnedQuantity || 0,
                            item.unitPrice,
                            item.totalPrice,
                            item.discountAmount,
                            item.actualPrice
                        ];
                        csvContent += row.join(',') + '\n';
                    }
                }
            }
            
            // 设置文件名，可以包含筛选条件信息
            let fileName = 'orders';
            if (startDate && endDate) {
                fileName += `-${startDate.toString().split('T')[0]}_to_${endDate.toString().split('T')[0]}`;
            } else if (startDate) {
                fileName += `-from_${startDate.toString().split('T')[0]}`;
            } else if (endDate) {
                fileName += `-to_${endDate.toString().split('T')[0]}`;
            }
            
            if (memberName) {
                fileName += `-member_${memberName}`;
            }
            
            if (orderNumber) {
                fileName += `-order_${orderNumber}`;
            }
            
            fileName += '.csv';
            
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename=${fileName}`);
            
            res.status(200).send(csvContent);
        } catch (error) {
            next(error);
        }
    }

    // 导出销售员统计数据
    static async exportOperatorStats(req: Request, res: Response, next: NextFunction) {
        try {
            const { startDate, endDate } = req.query;
            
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
                    try {
                        const start = new Date(startDate as string);
                        const end = new Date(endDate as string);
                        end.setHours(23, 59, 59, 999);
                        
                        salesQuery = salesQuery.andWhere('sale.createdAt BETWEEN :startDate AND :endDate', {
                            startDate: start,
                            endDate: end
                        });
                    } catch (dateError) {
                        console.error('日期格式错误:', dateError);
                    }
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
            
            // 创建CSV头部
            let csvContent = '排名,ID,用户名,姓名,订单数量,销售总额,折扣金额,实收金额,提供积分,销售贡献率(%)\n';
            
            // 计算总销售额
            const totalSales = result.reduce((sum, item) => sum + item.actualAmount, 0);
            
            // 添加数据行
            result.forEach((stat, index) => {
                // 计算贡献率
                const contributionRate = totalSales > 0 
                    ? (stat.actualAmount / totalSales * 100).toFixed(2) 
                    : '0.00';
                
                csvContent += `${index + 1},${stat.operatorId},${stat.username},${stat.realName},${stat.orderCount},${stat.totalAmount.toFixed(2)},${stat.discountAmount.toFixed(2)},${stat.actualAmount.toFixed(2)},${stat.totalPoints},${contributionRate}\n`;
            });
            
            // 设置文件名，根据日期范围添加日期信息
            let fileName = `销售员统计`;
            if (startDate && endDate) {
                fileName += `_${String(startDate).split('T')[0]}_to_${String(endDate).split('T')[0]}`;
            } else if (startDate) {
                fileName += `_from_${String(startDate).split('T')[0]}`;
            } else if (endDate) {
                fileName += `_to_${String(endDate).split('T')[0]}`;
            }
            fileName += `_${new Date().toISOString().slice(0, 10)}.csv`;
            
            // 设置响应头
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename=${encodeURIComponent(fileName)}`);
            
            // 发送CSV数据
            res.status(200).send('\ufeff' + csvContent); // 添加BOM标记以正确处理中文
        } catch (error) {
            console.error('导出销售员统计数据失败:', error);
            next(error);
        }
    }
} 