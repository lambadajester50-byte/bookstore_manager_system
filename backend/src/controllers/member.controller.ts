import { Request, Response, NextFunction } from "express";
import { AppDataSource } from "../config/database";
import { Member } from "../entities/Member";
import { MemberGroup } from "../entities/MemberGroup";
import { AppError } from "../middlewares/error.middleware";
import { TransactionLog } from "../entities/TransactionLog";
import { PointsLog } from "../entities/PointsLog";
import { Sale } from "../entities/Sale";
import { User } from "../entities/User";
import { EmailService } from "../services/email.service";


export class MemberController {
    static async create(req: Request, res: Response, next: NextFunction) {
        try {
            console.log('创建会员请求体:', req.body);
            
            const {
                name,
                idNumber,
                phone,
                email,
                address,
                groupId,
                validUntil,
                balance,
                points,
                password
            } = req.body;

            if (!name || !idNumber || !phone || !groupId || !validUntil || !email) {
                throw new AppError("请提供所有必要的会员信息", 400);
            }

            const memberRepository = AppDataSource.getRepository(Member);
            const memberGroupRepository = AppDataSource.getRepository(MemberGroup);
            const userRepository = AppDataSource.getRepository(User);
            const transactionLogRepository = AppDataSource.getRepository(TransactionLog);
            const pointsLogRepository = AppDataSource.getRepository(PointsLog);

            // 检查手机号作为用户名是否已存在
            const existingUser = await userRepository.findOne({
                where: { username: phone }
            });

            if (existingUser) {
                throw new AppError("该手机号已关联其他用户账号，请使用其他手机号", 400);
            }

            // 检查身份证号是否已存在
            const existingMemberByIdNumber = await memberRepository.findOne({
                where: { idNumber }
            });

            if (existingMemberByIdNumber) {
                throw new AppError("身份证号已存在，一个身份证只能创建一个会员账号", 400);
            }

            // 检查手机号是否已存在
            const existingMemberByPhone = await memberRepository.findOne({
                where: { phone }
            });

            if (existingMemberByPhone) {
                throw new AppError("手机号已存在，一个手机号只能注册一个会员账号", 400);
            }

            // 检查会员组是否存在
            const memberGroup = await memberGroupRepository.findOne({
                where: { id: groupId }
            });

            if (!memberGroup) {
                throw new AppError("会员组不存在", 404);
            }

            console.log('找到会员组:', memberGroup);

            // 开启事务以确保会员和用户同时创建成功
            const queryRunner = AppDataSource.createQueryRunner();
            await queryRunner.connect();
            await queryRunner.startTransaction();

            try {
                // 创建用户账号
                // 使用自定义密码或默认使用身份证后6位作为密码
                const defaultPassword = idNumber.substring(idNumber.length - 6);
                
                const user = userRepository.create({
                    username: phone,
                    password: password || defaultPassword, // 如果提供了自定义密码则使用，否则使用默认密码
                    realName: name,
                    role: "customer"
                });

                // 先保存用户以获取用户ID
                await queryRunner.manager.save(user);
                console.log('创建的用户账号:', user);

                // 初始化余额和积分
                const initialBalance = balance || 0;
                const initialPoints = points || 0;

                // 使用用户ID创建会员
                const member = memberRepository.create({
                    id: user.id, // 使用用户ID作为会员ID
                    name,
                    idNumber,
                    phone,
                    email,
                    address,
                    group: memberGroup,
                    groupId,
                    validUntil: new Date(validUntil),
                    balance: initialBalance,
                    points: initialPoints,
                    status: "normal"
                });

                console.log('创建的会员对象:', member);

                await queryRunner.manager.save(member);

                // 如果有初始余额，则创建初始交易记录
                if (initialBalance > 0) {
                    const transactionLog = transactionLogRepository.create({
                        member,
                        memberId: member.id,
                        type: "recharge",
                        amount: initialBalance,
                        balanceBefore: 0,
                        balanceAfter: initialBalance,
                        remark: "会员创建时初始充值"
                    });
                    await queryRunner.manager.save(transactionLog);
                    console.log('创建的初始交易记录:', transactionLog);
                }

                // 如果有初始积分，则创建初始积分记录
                if (initialPoints > 0) {
                    const pointsLog = pointsLogRepository.create({
                        member,
                        memberId: member.id,
                        type: "adjust",
                        points: initialPoints,
                        pointsBefore: 0,
                        pointsAfter: initialPoints,
                        reason: "会员创建时初始积分"
                    });
                    await queryRunner.manager.save(pointsLog);
                    console.log('创建的初始积分记录:', pointsLog);
                }

                // 提交事务
                await queryRunner.commitTransaction();

                // 将memberGroup转换为group以匹配前端类型定义
                const transformedMember = {
                    ...member,
                    group: member.group
                };

                // 异步发送注册成功邮件
                try {
                    // 发送会员注册成功的邮件（异步，不影响注册流程）
                    console.log("准备发送会员注册成功邮件...");
                    console.log("会员信息:", {
                        id: member.id,
                        name: member.name,
                        email: member.email,
                        phone: member.phone
                    });
                    
                    // 查询完整的会员记录，包括所有关联信息
                    const completeMember = await AppDataSource.getRepository(Member).findOne({
                        where: { id: member.id },
                        relations: ["group"]
                    });
                    
                    console.log("查询到的完整会员信息:", completeMember ? "成功" : "失败");
                    
                    if (completeMember) {
                        console.log("会员ID:", completeMember.id);
                        console.log("会员等级:", completeMember.group?.name || "未分组");
                        
                        // 改为同步方式发送邮件，确保能看到完整错误
                        try {
                            console.log("开始同步发送会员注册成功邮件...");
                            await EmailService.sendMemberRegistrationEmail(completeMember);
                            console.log(`会员注册成功邮件发送成功: ${completeMember.email}`);
                        } catch (mailError) {
                            console.error("发送会员注册邮件时出现错误:", mailError);
                            console.error("错误详情:", mailError instanceof Error ? mailError.message : '未知错误');
                        }
                    } else {
                        console.error("无法获取完整的会员信息，邮件发送失败");
                    }
                } catch (emailError) {
                    console.error('会员创建邮件发送失败:', emailError);
                    console.error('错误详情:', emailError instanceof Error ? emailError.message : '未知错误');
                    console.error('错误堆栈:', emailError instanceof Error ? emailError.stack : '无堆栈信息');
                    // 邮件发送失败不影响创建流程
                }

                res.status(201).json({
                    status: "success",
                    data: transformedMember,
                    message: password ? "会员创建成功，已同时创建用户账号。密码已设置为自定义密码。" : "会员创建成功，已同时创建用户账号。默认密码为身份证后6位。"
                });
            } catch (error) {
                // 如果出错，回滚事务
                await queryRunner.rollbackTransaction();
                throw error;
            } finally {
                // 释放查询运行器
                await queryRunner.release();
            }
        } catch (error) {
            console.error('创建会员失败:', error);
            next(error);
        }
    }

    // 检查并更新会员过期状态
    static async checkMemberExpiration(memberId?: number) {
        try {
            const memberRepository = AppDataSource.getRepository(Member);
            let query = memberRepository
                .createQueryBuilder("member")
                .where("member.status = :status", { status: "normal" })
                .andWhere("member.validUntil < :now", { now: new Date() });
            
            // 如果指定了会员ID，只检查该会员
            if (memberId) {
                query = query.andWhere("member.id = :id", { id: memberId });
            }
            
            // 查找所有已过期但状态仍为normal的会员
            const expiredMembers = await query.getMany();
            
            if (expiredMembers.length > 0) {
                console.log(`发现${expiredMembers.length}个已过期会员，更新状态为expired`);
                
                // 更新这些会员的状态为expired
                await memberRepository
                    .createQueryBuilder()
                    .update(Member)
                    .set({ status: "expired" })
                    .whereInIds(expiredMembers.map(m => m.id))
                    .execute();
                
                return true; // 返回true表示有会员被更新
            }
            
            return false; // 返回false表示没有会员需要更新
        } catch (error) {
            console.error("检查会员过期状态时出错:", error);
            return false;
        }
    }

    static async getAll(req: Request, res: Response, next: NextFunction) {
        try {
            // 先检查并更新过期会员
            await MemberController.checkMemberExpiration();

            const { search, memberGroupId, status } = req.query;
            const memberRepository = AppDataSource.getRepository(Member);

            const queryBuilder = memberRepository.createQueryBuilder("member")
                .leftJoinAndSelect("member.group", "group");

            if (search) {
                queryBuilder.where(
                    "member.name LIKE :search OR member.idNumber LIKE :search OR member.phone LIKE :search",
                    { search: `%${search}%` }
                );
            }

            if (memberGroupId) {
                queryBuilder.andWhere("group.id = :memberGroupId", { memberGroupId });
            }

            if (status) {
                queryBuilder.andWhere("member.status = :status", { status });
            }

            const members = await queryBuilder.getMany();

            // 将memberGroup转换为group以匹配前端类型定义
            const transformedMembers = members.map(member => {
                const { group, ...rest } = member;
                return {
                    ...rest,
                    group: group
                };
            });

            res.json({
                status: "success",
                data: transformedMembers
            });
        } catch (error) {
            next(error);
        }
    }

    static async getOne(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            
            // 权限检查：确保顾客只能查看自己的信息
            if (req.user?.role === 'customer' && req.user.id !== parseInt(id)) {
                throw new AppError("您无权查看其他会员的信息", 403);
            }
            
            const memberRepository = AppDataSource.getRepository(Member);
            
            const member = await memberRepository.findOne({
                where: { id: parseInt(id) },
                relations: ["group"]
            });

            if (!member) {
                throw new AppError("会员不存在", 404);
            }

            // 查询会员的销售记录
            const saleRepository = AppDataSource.getRepository(Sale);
            const sales = await saleRepository.find({
                where: { member: { id: parseInt(id) } },
                order: { createdAt: "DESC" },
                take: 10 // 只返回最近的10条记录
            });

            // 将销售记录添加到会员对象中
            member.sales = sales;

            // 将memberGroup转换为group以匹配前端类型定义
            const { group, ...rest } = member;
            const transformedMember = {
                ...rest,
                group
            };

            res.json({
                status: "success",
                data: transformedMember
            });
        } catch (error) {
            next(error);
        }
    }

    static async update(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const {
                name,
                idNumber,
                phone,
                email,
                address,
                groupId,
                validUntil,
                status,
                points
            } = req.body;

            const memberRepository = AppDataSource.getRepository(Member);
            const memberGroupRepository = AppDataSource.getRepository(MemberGroup);

            const member = await memberRepository.findOne({
                where: { id: parseInt(id) },
                relations: ["group"]
            });

            if (!member) {
                throw new AppError("会员不存在", 404);
            }

            // 如果更新了身份证号，检查是否与其他会员重复
            if (idNumber && idNumber !== member.idNumber) {
                const existingMemberByIdNumber = await memberRepository.findOne({
                    where: { idNumber }
                });

                if (existingMemberByIdNumber && existingMemberByIdNumber.id !== parseInt(id)) {
                    throw new AppError("身份证号已存在", 400);
                }
            }

            // 如果更新了手机号，检查是否与其他会员重复
            if (phone && phone !== member.phone) {
                const existingMemberByPhone = await memberRepository.findOne({
                    where: { phone }
                });

                if (existingMemberByPhone && existingMemberByPhone.id !== parseInt(id)) {
                    throw new AppError("手机号已存在", 400);
                }
            }

            if (groupId && (!member.group || groupId !== member.group.id)) {
                const memberGroup = await memberGroupRepository.findOne({
                    where: { id: groupId }
                });

                if (!memberGroup) {
                    throw new AppError("会员组不存在", 404);
                }

                member.group = memberGroup;
                member.groupId = groupId;
            }

            if (name) member.name = name;
            if (idNumber) member.idNumber = idNumber;
            if (phone) member.phone = phone;
            if (email !== undefined) {
                if (!email) {
                    throw new AppError("邮箱地址不能为空", 400);
                }
                member.email = email;
            }
            if (address !== undefined) member.address = address;
            if (validUntil !== undefined) {
                // 如果提供了有效的日期，使用它；否则，设置为当前日期后三年
                if (validUntil) {
                    member.validUntil = new Date(validUntil);
                } else {
                    // 如果提供了空值，设置为当前日期后三年
                    const threeYearsLater = new Date();
                    threeYearsLater.setFullYear(threeYearsLater.getFullYear() + 3);
                    member.validUntil = threeYearsLater;
                }
                console.log('更新会员有效期为:', member.validUntil);
            }
            if (status) member.status = status;
            if (points !== undefined) member.points = points;

            await memberRepository.save(member);

            const updatedMember = await memberRepository.findOne({
                where: { id: parseInt(id) },
                relations: ["group"]
            });

            if (!updatedMember) {
                throw new AppError("更新会员后无法获取会员信息", 500);
            }

            // 将memberGroup转换为group以匹配前端类型定义
            const transformedMember = {
                ...updatedMember,
                group: updatedMember.group
            };

            res.json({
                status: "success",
                data: transformedMember
            });
        } catch (error) {
            next(error);
        }
    }

    static async delete(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const memberRepository = AppDataSource.getRepository(Member);
            const member = await memberRepository.findOne({
                where: { id: parseInt(id) },
                relations: ["sales"]
            });

            if (!member) {
                throw new AppError("会员不存在", 404);
            }

            if (member.sales && member.sales.length > 0) {
                throw new AppError("该会员有消费记录，无法删除", 400);
            }

            await memberRepository.remove(member);

            res.json({
                status: "success",
                message: "会员删除成功"
            });
        } catch (error) {
            next(error);
        }
    }

    static async adjustBalance(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const { amount } = req.body;

            if (isNaN(Number(amount))) {
                throw new AppError("金额必须是数字", 400);
            }

            const memberRepository = AppDataSource.getRepository(Member);
            const member = await memberRepository.findOne({
                where: { id: parseInt(id) }
            });

            if (!member) {
                throw new AppError("会员不存在", 404);
            }

            const newBalance = member.balance + Number(amount);
            if (newBalance < 0) {
                throw new AppError("余额不足", 400);
            }

            member.balance = newBalance;
            await memberRepository.save(member);

            res.status(200).json({
                success: true,
                data: {
                    member,
                },
            });
        } catch (error) {
            next(error);
        }
    }

    static async adjustPoints(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const { points, reason } = req.body;
            const currentUser = (req as any).user;

            if (typeof points !== "number") {
                throw new AppError("请提供有效的积分数量", 400);
            }

            const memberRepository = AppDataSource.getRepository(Member);
            const pointsLogRepository = AppDataSource.getRepository(PointsLog);
            
            const member = await memberRepository.findOne({
                where: { id: parseInt(id) }
            });

            if (!member) {
                throw new AppError("会员不存在", 404);
            }

            const pointsBefore = member.points;
            const newPoints = pointsBefore + points;
            
            if (newPoints < 0) {
                throw new AppError("积分不足", 400);
            }

            // 更新会员积分
            member.points = newPoints;
            await memberRepository.save(member);

            // 创建积分记录
            const pointsLog = new PointsLog();
            pointsLog.member = member;
            pointsLog.points = points;
            pointsLog.pointsBefore = pointsBefore;
            pointsLog.pointsAfter = newPoints;
            pointsLog.type = "adjust";  // 无论积分增加或减少，管理员调整的类型都是adjust
            pointsLog.reason = reason || `管理员${currentUser.username}调整`;
            
            await pointsLogRepository.save(pointsLog);

            res.json({
                status: "success",
                data: {
                    member,
                    pointsLog
                }
            });
        } catch (error) {
            next(error);
        }
    }

    // 允许会员修改自己的基本信息
    static async updateProfile(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const currentUser = (req as any).user;
            
            // 只允许会员修改自己的信息或管理员修改
            if (currentUser.role !== 'admin' && currentUser.role !== 'operator' && currentUser.id !== parseInt(id)) {
                throw new AppError("没有权限修改该会员信息", 403);
            }
            
            const {
                name,
                phone,
                email,
                address,
            } = req.body;

            const memberRepository = AppDataSource.getRepository(Member);

            const member = await memberRepository.findOne({
                where: { id: parseInt(id) },
                relations: ["group"]
            });

            if (!member) {
                throw new AppError("会员不存在", 404);
            }

            // 如果更新了手机号，检查是否与其他会员重复
            if (phone && phone !== member.phone) {
                const existingMemberByPhone = await memberRepository.findOne({
                    where: { phone }
                });

                if (existingMemberByPhone && existingMemberByPhone.id !== parseInt(id)) {
                    throw new AppError("手机号已存在", 400);
                }
            }

            // 只允许修改基本信息
            if (name) member.name = name;
            if (phone) member.phone = phone;
            if (email !== undefined) member.email = email;
            if (address !== undefined) member.address = address;

            await memberRepository.save(member);

            const updatedMember = await memberRepository.findOne({
                where: { id: parseInt(id) },
                relations: ["group"]
            });

            if (!updatedMember) {
                throw new AppError("更新会员后无法获取会员信息", 500);
            }

            // 将memberGroup转换为group以匹配前端类型定义
            const transformedMember = {
                ...updatedMember,
                group: updatedMember.group
            };

            res.json({
                status: "success",
                data: transformedMember
            });
        } catch (error) {
            next(error);
        }
    }

    static async updateStatus(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const { status } = req.body;

            if (!status || !['normal', 'locked', 'expired', 'pending'].includes(status)) {
                throw new AppError("请提供有效的状态值（normal, locked, expired 或 pending）", 400);
            }

            const memberRepository = AppDataSource.getRepository(Member);
            const member = await memberRepository.findOne({
                where: { id: parseInt(id) }
            });

            if (!member) {
                throw new AppError("会员不存在", 404);
            }

            member.status = status;
            await memberRepository.save(member);

            res.json({
                status: "success",
                data: member
            });
        } catch (error) {
            next(error);
        }
    }

    static async getTransactions(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const { type } = req.query; // 添加类型参数
            
            // 权限检查：确保顾客只能查看自己的交易记录
            if (req.user?.role === 'customer' && req.user.id !== parseInt(id)) {
                throw new AppError("您无权查看其他会员的交易记录", 403);
            }
            
            const memberRepository = AppDataSource.getRepository(Member);
            const member = await memberRepository.findOne({
                where: { id: parseInt(id) }
            });

            if (!member) {
                throw new AppError("会员不存在", 404);
            }

            const transactionLogRepository = AppDataSource.getRepository(TransactionLog);
            
            // 创建查询构建器
            let queryBuilder = transactionLogRepository.createQueryBuilder("transaction")
                .where("transaction.memberId = :memberId", { memberId: parseInt(id) });
            
            // 如果指定了类型，添加类型筛选条件
            if (type) {
                queryBuilder = queryBuilder.andWhere("transaction.type = :type", { type });
            }
            
            // 获取交易记录并按时间降序排序
            const transactions = await queryBuilder
                .orderBy("transaction.createdAt", "DESC")
                .getMany();
            
            // 计算交易统计数据
            // 计算总充值金额（recharge类型的交易）
            const totalRecharge = await transactionLogRepository
                .createQueryBuilder("transaction")
                .select("SUM(transaction.amount)", "total")
                .where("transaction.memberId = :memberId", { memberId: parseInt(id) })
                .andWhere("transaction.type = :type", { type: "recharge" })
                .getRawOne();
                
            // 计算总消费金额（consume类型的交易）
            const totalConsume = await transactionLogRepository
                .createQueryBuilder("transaction")
                .select("SUM(transaction.amount)", "total")
                .where("transaction.memberId = :memberId", { memberId: parseInt(id) })
                .andWhere("transaction.type = :type", { type: "consume" })
                .getRawOne();
                
            // 计算总退款金额（refund类型的交易）
            const totalRefund = await transactionLogRepository
                .createQueryBuilder("transaction")
                .select("SUM(transaction.amount)", "total")
                .where("transaction.memberId = :memberId", { memberId: parseInt(id) })
                .andWhere("transaction.type = :type", { type: "refund" })
                .getRawOne();
            
            // 计算净变化：充值 + 退款 - 消费 
            const rechargeAmount = parseFloat(totalRecharge?.total || "0");
            const consumeAmount = parseFloat(totalConsume?.total || "0");
            const refundAmount = parseFloat(totalRefund?.total || "0");
            const netChange = rechargeAmount + refundAmount + consumeAmount;
            
            console.log(`会员 ${member.name} 的交易记录:`, {
                总数: transactions.length,
                筛选类型: type || '全部',
                总充值: rechargeAmount,
                总消费: consumeAmount,
                总退款: refundAmount,
                净变化: netChange
            });

            res.json({
                status: "success",
                data: transactions,
                summary: {
                    currentBalance: member.balance,
                    totalRecharge: rechargeAmount,
                    totalConsume: consumeAmount,
                    totalRefund: refundAmount,
                    netChange: netChange
                }
            });
        } catch (error) {
            next(error);
        }
    }

    static async getPointsLogs(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            
            // 权限检查：确保顾客只能查看自己的积分记录
            if (req.user?.role === 'customer' && req.user.id !== parseInt(id)) {
                throw new AppError("您无权查看其他会员的积分记录", 403);
            }
            
            const memberRepository = AppDataSource.getRepository(Member);
            const member = await memberRepository.findOne({
                where: { id: parseInt(id) }
            });

            if (!member) {
                throw new AppError("会员不存在", 404);
            }

            const pointsLogRepository = AppDataSource.getRepository(PointsLog);
            
            // 查询积分记录，并按创建时间降序排序
            const pointsLogs = await pointsLogRepository.find({
                where: { member: { id: parseInt(id) } },
                order: { createdAt: "DESC" }
            });
            
            console.log(`会员 ${member.name} 当前积分: ${member.points}, 积分记录数: ${pointsLogs.length}`);

            res.json({
                status: "success",
                data: pointsLogs,
                summary: {
                    currentPoints: member.points,
                    totalRecords: pointsLogs.length,
                    totalEarned: pointsLogs.filter(log => log.type === "earn").reduce((sum, log) => sum + log.points, 0),
                    totalUsed: Math.abs(pointsLogs.filter(log => log.type === "use").reduce((sum, log) => sum + log.points, 0)),
                    totalAdjusted: pointsLogs.filter(log => log.type === "adjust").reduce((sum, log) => sum + log.points, 0)
                }
            });
        } catch (error) {
            next(error);
        }
    }

    // 添加获取待审核会员的方法
    static async getPendingMembers(req: Request, res: Response, next: NextFunction) {
        try {
            const memberRepository = AppDataSource.getRepository(Member);
            
            const members = await memberRepository.find({
                where: { status: "pending" },
                relations: ["group"]
            });
            
            // 将memberGroup转换为group以匹配前端类型定义
            const transformedMembers = members.map(member => {
                const { group, ...rest } = member;
                return {
                    ...rest,
                    group: group
                };
            });
            
            res.json({
                status: "success",
                data: transformedMembers
            });
        } catch (error) {
            next(error);
        }
    }

    static async getByGroup(req: Request, res: Response, next: NextFunction) {
        try {
            const { groupId } = req.params;
            const memberRepository = AppDataSource.getRepository(Member);
            
            const members = await memberRepository.find({
                where: { groupId: parseInt(groupId) },
                relations: ["group"]
            });
            
            // 将memberGroup转换为group以匹配前端类型定义
            const transformedMembers = members.map(member => {
                const { group, ...rest } = member;
                return {
                    ...rest,
                    group: group
                };
            });
            
            res.json({
                status: "success",
                data: transformedMembers
            });
        } catch (error) {
            next(error);
        }
    }
    
    static async getMemberPurchaseStats(req: Request, res: Response, next: NextFunction) {
        try {
            const { startDate, endDate, search } = req.query;
            
            // 创建连接并开启事务，确保数据一致性
            const queryRunner = AppDataSource.createQueryRunner();
            await queryRunner.connect();
            await queryRunner.startTransaction();
            
            try {
                // 查询全部会员基本信息
                const memberQuery = queryRunner.manager.createQueryBuilder()
                    .select([
                        "m.id AS memberId",
                        "m.name AS memberName",
                        "m.phone AS phone",
                        "g.name AS memberGroup"
                    ])
                    .from(Member, "m")
                    .leftJoin(MemberGroup, "g", "m.groupId = g.id");
                
                // 添加搜索条件
                if (search) {
                    memberQuery.andWhere("(m.name LIKE :search OR m.phone LIKE :search)", {
                        search: `%${search}%`
                    });
                }
                
                const members = await memberQuery.getRawMany();
                
                // 准备查询每个会员的销售统计
                const resultStats = [];
                
                for (const member of members) {
                    // 查询该会员的销售订单
                    const salesQuery = queryRunner.manager.createQueryBuilder()
                        .select([
                            "s.id",
                            "s.totalAmount",  // 添加总金额字段
                            "s.actualAmount",
                            "s.earnedPoints",
                            "(SELECT COALESCE(SUM(r.deductedPoints), 0) FROM `return` r WHERE r.saleId = s.id AND r.status = 'completed') AS returnDeductedPoints"
                        ])
                        .from(Sale, "s")
                        .where("s.memberId = :memberId", { memberId: member.memberId })
                        .andWhere("s.status = 'completed'"); // 只统计已完成的订单
                    
                    // 添加日期筛选条件
                    if (startDate && endDate) {
                        salesQuery.andWhere("s.createdAt BETWEEN :startDate AND :endDate", {
                            startDate,
                            endDate: new Date(endDate + "T23:59:59")
                        });
                    }
                    
                    console.log(`会员 ${member.memberName} 销售查询SQL:`, salesQuery.getSql());
                    
                    const sales = await salesQuery.getRawMany(); // 使用getRawMany而不是getMany以确保可以获取计算字段
                    
                    console.log(`会员 ${member.memberName} 销售数据:`, sales);
                    
                    if (sales.length === 0) {
                        // 如果没有销售记录，添加零值统计
                        resultStats.push({
                            ...member,
                            orderCount: 0,
                            totalSpent: 0,
                            totalPoints: 0,
                            totalBooks: 0
                        });
                        continue;
                    }
                    
                    // 统计销售订单指标
                    const orderCount = sales.length;
                    
                    // 获取销售订单ID列表
                    const saleIds = sales.map(sale => sale.s_id);
                    
                    // 查询订单实际金额（考虑退货）
                    const totalAmountQuery = queryRunner.manager.createQueryBuilder()
                        .select([
                            "SUM(CASE WHEN si.returnedQuantity > 0 THEN si.actualPrice * (si.quantity - si.returnedQuantity) / si.quantity ELSE si.actualPrice END) AS totalActualAmount"
                        ])
                        .from("sale_item", "si")
                        .where("si.saleId IN (:...saleIds)", { saleIds })
                        .andWhere("si.quantity > COALESCE(si.returnedQuantity, 0)"); // 排除完全退货的商品
                    
                    const totalAmountResult = await totalAmountQuery.getRawOne();
                    const totalSpent = Number(totalAmountResult?.totalActualAmount || 0);
                    
                    console.log(`会员消费统计 - ${member.memberName}:`, {
                        订单数: orderCount,
                        消费总额: totalSpent,
                        查询结果: totalAmountResult
                    });
                    
                    const totalPoints = sales.reduce((sum, sale) => {
                        // 计算每个订单的积分
                        let orderPoints = Number(sale.s_earnedPoints);
                        
                        // 查询该销售订单关联的所有已完成退货记录
                        const deductedPoints = Number(sale.returnDeductedPoints) || 0;
                        
                        console.log(`会员 ${member.memberName} 订单 ${sale.s_id} 积分计算:`, {
                            原始积分: orderPoints,
                            退货扣除积分: deductedPoints,
                            实际积分: Math.max(0, orderPoints - deductedPoints)
                        });
                        
                        // 扣除退货积分
                        orderPoints -= deductedPoints;
                        
                        return sum + Math.max(0, orderPoints); // 确保积分不会为负数
                    }, 0);
                    
                    // 查询总销售数量和退货数量
                    const itemsQuery = queryRunner.manager.createQueryBuilder()
                        .select([
                            "SUM(si.quantity) AS totalQuantity", 
                            "SUM(COALESCE(si.returnedQuantity, 0)) AS totalReturnedQuantity"
                        ])
                        .from("sale_item", "si")
                        .where("si.saleId IN (:...saleIds)", { saleIds });
                    
                    const itemsResult = await itemsQuery.getRawOne();
                    
                    // 计算实际购书数量（总数量减去退货数量）
                    const totalQuantity = Number(itemsResult?.totalQuantity || 0);
                    const totalReturnedQuantity = Number(itemsResult?.totalReturnedQuantity || 0);
                    const totalBooks = totalQuantity - totalReturnedQuantity;
                    
                    // 添加该会员的统计数据
                    resultStats.push({
                        ...member,
                        orderCount,
                        totalSpent,
                        totalPoints,
                        totalBooks: totalBooks > 0 ? totalBooks : 0
                    });
                }
                
                // 提交事务
                await queryRunner.commitTransaction();
                
                res.json({
                    status: "success",
                    data: resultStats
                });
            } catch (error) {
                // 如果出错，回滚事务
                await queryRunner.rollbackTransaction();
                throw error;
            } finally {
                // 释放查询运行器
                await queryRunner.release();
            }
        } catch (error) {
            next(error);
        }
    }
    
    static async getMemberBookPurchaseStats(req: Request, res: Response, next: NextFunction) {
        try {
            const { memberId, startDate, endDate } = req.query;
            
            if (!memberId) {
                throw new AppError("请提供会员ID", 400);
            }
            
            // 首先获取会员信息
            const memberRepository = AppDataSource.getRepository(Member);
            const member = await memberRepository.findOne({
                where: { id: parseInt(memberId.toString()) }
            });
            const memberName = member ? member.name : '未知会员';
            
            // 开启事务确保数据一致性
            const queryRunner = AppDataSource.createQueryRunner();
            await queryRunner.connect();
            await queryRunner.startTransaction();
            
            try {
                // 查询该会员的所有已完成销售订单
                const salesQuery = queryRunner.manager.createQueryBuilder()
                    .select("s.id")
                    .from(Sale, "s")
                    .where("s.memberId = :memberId", { memberId })
                    .andWhere("s.status = 'completed'"); // 只统计已完成订单
                
                // 添加日期筛选条件
                if (startDate && endDate) {
                    salesQuery.andWhere("s.createdAt BETWEEN :startDate AND :endDate", {
                        startDate,
                        endDate: new Date(endDate + "T23:59:59")
                    });
                }
                
                const sales = await salesQuery.getMany();
                
                if (sales.length === 0) {
                    // 如果没有销售记录，返回空结果
                    await queryRunner.commitTransaction();
                    res.json({
                        status: "success",
                        data: [],
                        memberName: memberName,
                        summary: {
                            totalQuantity: 0,
                            totalSpent: 0
                        }
                    });
                    return;
                }
                
                // 获取所有销售订单ID
                const saleIds = sales.map(sale => sale.id);
                
                // 查询所有购书记录并按产品分组，同时考虑退货数量
                const productsQuery = queryRunner.manager.createQueryBuilder()
                    .select([
                        "p.id AS productId",
                        "p.code AS productCode",
                        "p.name AS productName",
                        "p.author AS author",
                        "p.category AS category",
                        "SUM(si.quantity) AS totalQuantity",
                        "SUM(COALESCE(si.returnedQuantity, 0)) AS totalReturnedQuantity",
                        "AVG(si.unitPrice) AS unitPrice",
                        "SUM(si.actualPrice) AS totalActualPrice",
                        "SUM(CASE WHEN si.returnedQuantity > 0 THEN si.actualPrice * (si.quantity - si.returnedQuantity) / si.quantity ELSE si.actualPrice END) AS totalSpent"
                    ])
                    .from("sale_item", "si")
                    .innerJoin("product", "p", "si.productId = p.id")
                    .where("si.saleId IN (:...saleIds)", { saleIds })
                    .andWhere("si.quantity > COALESCE(si.returnedQuantity, 0)") // 排除完全退货的商品
                    .groupBy("p.id");
                
                const rawStats = await productsQuery.getRawMany();
                
                console.log('会员购书统计原始数据:', JSON.stringify(rawStats));
                
                // 格式化数据，确保数值类型正确并计算有效数量
                const formattedStats = rawStats.map(item => {
                    const totalQuantity = Number(item.totalQuantity) || 0;
                    const totalReturnedQuantity = Number(item.totalReturnedQuantity) || 0;
                    const actualQuantity = totalQuantity - totalReturnedQuantity;
                    const unitPrice = Number(item.unitPrice) || 0;
                    const totalSpent = Number(item.totalSpent) || 0;
                    
                    // 记录每本书的金额计算
                    console.log(`书籍金额计算 - ${item.productCode} ${item.productName}:`, {
                        总数量: totalQuantity,
                        退货数量: totalReturnedQuantity,
                        有效数量: actualQuantity,
                        单价: unitPrice,
                        总金额: totalSpent,
                        计算金额: unitPrice * actualQuantity
                    });
                    
                    return {
                        productId: Number(item.productId) || 0,
                        productCode: item.productCode || '',
                        productName: item.productName || '',
                        author: item.author || '',
                        category: item.category || '',
                        unitPrice: unitPrice,
                        quantity: actualQuantity > 0 ? actualQuantity : 0,
                        totalSpent: totalSpent
                    };
                });
                
                // 过滤掉数量为0的商品
                const validStats = formattedStats.filter(item => item.quantity > 0);
                
                // 计算总购买数量和总金额
                const totalQuantity = validStats.reduce((sum, item) => sum + item.quantity, 0);
                const totalSpent = validStats.reduce((sum, item) => sum + item.totalSpent, 0);
                
                console.log('会员购书统计汇总:', {
                    会员: memberName,
                    总数量: totalQuantity,
                    总金额: totalSpent
                });
                
                await queryRunner.commitTransaction();
                
                res.json({
                    status: "success",
                    data: validStats,
                    memberName: memberName,
                    summary: {
                        totalQuantity,
                        totalSpent
                    }
                });
            } catch (error) {
                // 如果出错，回滚事务
                await queryRunner.rollbackTransaction();
                throw error;
            } finally {
                // 释放查询运行器
                await queryRunner.release();
            }
        } catch (error) {
            next(error);
        }
    }
    
    static async recharge(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const { amount, paymentMethod, remark } = req.body;
            
            if (!amount || amount <= 0) {
                throw new AppError("充值金额必须大于0", 400);
            }
            
            if (!paymentMethod) {
                throw new AppError("请选择支付方式", 400);
            }
            
            const memberRepository = AppDataSource.getRepository(Member);
            const transactionLogRepository = AppDataSource.getRepository(TransactionLog);
            
            // 开启事务
            const queryRunner = AppDataSource.createQueryRunner();
            await queryRunner.connect();
            await queryRunner.startTransaction();
            
            try {
                // 查找会员
                const member = await queryRunner.manager.findOne(Member, {
                    where: { id: parseInt(id) }
                });
                
                if (!member) {
                    throw new AppError("会员不存在", 404);
                }

                // 记录充值前的余额
                const balanceBefore = typeof member.balance === 'string' 
                    ? parseFloat(member.balance) 
                    : Number(member.balance);
                
                // 计算新余额
                const numAmount = Number(amount);
                const newBalance = balanceBefore + numAmount;
                
                console.log('余额计算:', { 
                    balanceBefore, 
                    amount: numAmount, 
                    newBalance 
                });
                
                // 更新会员余额
                member.balance = newBalance;
                await queryRunner.manager.save(member);
                
                // 创建交易记录
                const transactionLog = transactionLogRepository.create({
                    member,
                    amount: numAmount,
                    type: "recharge",
                    balanceBefore,
                    balanceAfter: newBalance,
                    remark: remark || "会员充值"
                });
                
                await queryRunner.manager.save(transactionLog);
                
                // 提交事务
                await queryRunner.commitTransaction();
                
                // 再次查询会员，确认余额已更新
                const updatedMember = await memberRepository.findOne({
                    where: { id: parseInt(id) }
                });
                
                console.log('充值后会员信息:', { 
                    id: updatedMember?.id, 
                    name: updatedMember?.name, 
                    balance: updatedMember?.balance, 
                    balanceType: typeof updatedMember?.balance 
                });
                
                res.json({
                    status: "success",
                    data: {
                        member: updatedMember || member,
                        transactionLog
                    },
                    message: "会员充值成功"
                });
            } catch (error) {
                // 回滚事务
                await queryRunner.rollbackTransaction();
                throw error;
            } finally {
                // 释放查询运行器
                await queryRunner.release();
            }
        } catch (error) {
            next(error);
        }
    }
    
    static async approve(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const { groupId, validUntil } = req.body;
            
            if (!groupId) {
                throw new AppError("请选择会员组", 400);
            }
            
            if (!validUntil) {
                throw new AppError("请设置有效期", 400);
            }
            
            const memberRepository = AppDataSource.getRepository(Member);
            const memberGroupRepository = AppDataSource.getRepository(MemberGroup);
            
            // 查询会员
            const member = await memberRepository.findOne({
                where: { id: parseInt(id) }
            });
            
            if (!member) {
                throw new AppError("会员不存在", 404);
            }
            
            if (member.status !== "pending") {
                throw new AppError("只有待审核的会员才能进行审批", 400);
            }
            
            // 查询会员组
            const memberGroup = await memberGroupRepository.findOne({
                where: { id: parseInt(groupId as any) }
            });
            
            if (!memberGroup) {
                throw new AppError("会员组不存在", 404);
            }
            
            // 更新会员信息
            member.status = "normal";
            member.groupId = memberGroup.id;
            member.validUntil = new Date(validUntil as any);
            
            await memberRepository.save(member);
            
            res.json({
                status: "success",
                data: member,
                message: "会员审批通过"
            });
        } catch (error) {
            next(error);
        }
    }
    
    static async reject(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const { reason } = req.body;
            
            const memberRepository = AppDataSource.getRepository(Member);
            
            // 查询会员
            const member = await memberRepository.findOne({
                where: { id: parseInt(id) }
            });
            
            if (!member) {
                throw new AppError("会员不存在", 404);
            }
            
            if (member.status !== "pending") {
                throw new AppError("只有待审核的会员才能拒绝审批", 400);
            }
            
            // 更新会员状态
            member.status = "rejected";
            // 可以添加拒绝原因字段，这里简化处理
            
            await memberRepository.save(member);
            
            res.json({
                status: "success",
                data: member,
                message: "已拒绝会员申请" + (reason ? `，原因：${reason}` : "")
            });
        } catch (error) {
            next(error);
        }
    }

    static async getRecharges(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const memberRepository = AppDataSource.getRepository(Member);
            const transactionLogRepository = AppDataSource.getRepository(TransactionLog);
            
            // 检查会员是否存在
            const member = await memberRepository.findOne({
                where: { id: parseInt(id) }
            });
            
            if (!member) {
                throw new AppError("会员不存在", 404);
            }
            
            // 获取会员的充值记录（从TransactionLog中筛选type为recharge的记录）
            const recharges = await transactionLogRepository.find({
                where: { 
                    member: { id: parseInt(id) },
                    type: "recharge"
                },
                order: { createdAt: "DESC" }
            });
            
            res.json({
                status: "success",
                data: recharges
            });
        } catch (error) {
            next(error);
        }
    }

    static async getMember(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            
            // 检查此会员是否过期
            await MemberController.checkMemberExpiration(parseInt(id));
            
            const memberRepository = AppDataSource.getRepository(Member);
            const member = await memberRepository.findOne({
                where: { id: parseInt(id) },
                relations: ["group"]
            });

            if (!member) {
                throw new AppError("会员不存在", 404);
            }

            res.json({
                status: "success",
                data: member
            });
        } catch (error) {
            next(error);
        }
    }

    static async search(req: Request, res: Response, next: NextFunction) {
        try {
            console.log("搜索会员，查询参数:", req.query);
            const { query, search, status = 'normal' } = req.query;
            
            // 在搜索前检查并更新所有过期会员
            await MemberController.checkMemberExpiration();
            
            // 客户端可能使用query或search参数，统一处理
            const searchTerm = (query || search || '').toString().trim();
            
            if (!searchTerm) {
                return res.json({
                    status: "success",
                    data: []
                });
            }
            
            // 构建查询条件
            const queryBuilder = AppDataSource.getRepository(Member)
                .createQueryBuilder("member")
                .leftJoinAndSelect("member.group", "group");
            
            // 添加状态筛选
            if (status) {
                queryBuilder.andWhere("member.status = :status", { status });
            }
            
            // 如果搜索词是数字，可能是ID或电话
            if (/^\d+$/.test(searchTerm)) {
                queryBuilder.andWhere(
                    "(member.id = :id OR member.phone LIKE :phone)",
                    { id: parseInt(searchTerm), phone: `%${searchTerm}%` }
                );
            } else {
                // 否则搜索名称和邮箱
                queryBuilder.andWhere(
                    "(member.name LIKE :name OR member.email LIKE :email)",
                    { name: `%${searchTerm}%`, email: `%${searchTerm}%` }
                );
            }
            
            // 限制返回结果数量
            queryBuilder.take(10);
            
            const members = await queryBuilder.getMany();
            
            console.log(`搜索会员结果数: ${members.length}`);
            
            res.json({
                status: "success",
                data: members
            });
        } catch (error) {
            console.error("搜索会员时出错:", error);
            next(error);
        }
    }
} 