import { Request, Response, NextFunction } from "express";
import { AppDataSource } from "../config/database";
import { User } from "../entities/User";
import { Member } from "../entities/Member";
import { MemberGroup } from "../entities/MemberGroup";
import { AppError } from "../middlewares/error.middleware";
import jwt from "jsonwebtoken";
import nodemailer from "nodemailer";
import { v4 as uuidv4 } from "uuid";
import { EmailService } from "../services/email.service";

// 用于存储验证码的临时缓存
interface VerificationCode {
    code: string;
    createdAt: Date;
    email: string;
    attemptCount: number; // 尝试次数
}

// 用于限制发送频率
interface EmailRateLimit {
    lastSent: Date;
    count: number;
}

// 验证码有效期（分钟）
const VERIFICATION_CODE_EXPIRY = 10;

// 最大验证尝试次数
const MAX_VERIFICATION_ATTEMPTS = 5;

// 发送频率限制（单位：分钟）
const EMAIL_RATE_LIMIT_WINDOW = 60;
const MAX_EMAILS_PER_WINDOW = 3;

// 缓存验证码
const verificationCodes: Record<string, VerificationCode> = {};

// 记录每个邮箱的发送频率
const emailRateLimits: Record<string, EmailRateLimit> = {};

// 创建邮件传输器
const createTransporter = () => {
    // 从环境变量获取配置
    const host = process.env.SMTP_HOST || 'smtp.qq.com'; // 默认使用QQ邮箱
    const port = parseInt(process.env.SMTP_PORT || '587');
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS; // 应该替换为实际的授权码

    console.log(`创建邮件传输器: host=${host}, port=${port}, user=${user}`);

    return nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: {
            user,
            pass,
        },
        // 设置连接超时时间
        connectionTimeout: 30000, // 从10秒增加到30秒
        socketTimeout: 60000, // 添加socket超时设置为60秒
        // 如果是本地开发环境，可以跳过TLS验证
        ...(process.env.NODE_ENV === 'development' ? { 
            tls: { 
                rejectUnauthorized: false 
            } 
        } : {})
    });
};

// 生成验证码
const generateVerificationCode = () => {
    // 生成6位数字验证码
    return Math.floor(100000 + Math.random() * 900000).toString();
};

export class AuthController {
    static async login(req: Request, res: Response, next: NextFunction) {
        try {
            console.log("登录请求:", req.body);
            const { username, password } = req.body;

            if (!username || !password) {
                throw new AppError("请提供用户名和密码", 400);
            }

            const userRepository = AppDataSource.getRepository(User);
            const user = await userRepository.findOne({
                where: { username }
            });

            console.log("查询到的用户:", user);

            if (!user) {
                throw new AppError("用户不存在", 401);
            }

            if (password !== user.password) {
                throw new AppError("密码错误", 401);
            }

            if (!user.isActive) {
                throw new AppError("用户已被禁用", 401);
            }

            // 如果是客户角色，获取会员信息并检查状态
            if (user.role === 'customer') {
                console.log("用户是客户角色，获取会员信息");
                const memberRepository = AppDataSource.getRepository(Member);
                
                try {
                    const memberInfo = await memberRepository.findOne({
                        where: { id: user.id },
                        relations: ['group']
                    });
                    
                    console.log("查询到的会员信息:", memberInfo);
                    
                    if (!memberInfo) {
                        console.error(`会员信息不存在，用户ID: ${user.id}`);
                        throw new AppError("会员信息不存在", 401);
                    }
                    
                    // 检查会员状态，如果不是正常状态，拒绝登录
                    if (memberInfo.status !== 'normal') {
                        console.log(`会员状态异常: ${memberInfo.status}，拒绝登录`);
                        throw new AppError(`会员已${getMemberStatusText(memberInfo.status)}，请联系管理员处理`, 403);
                    }
                    
                    // 检查会员是否过期
                    if (memberInfo.validUntil) {
                        const now = new Date();
                        const validUntil = new Date(memberInfo.validUntil);
                        
                        if (now > validUntil) {
                            console.log(`会员已过期，有效期至: ${validUntil.toISOString()}，拒绝登录`);
                            // 自动更新会员状态为过期
                            memberInfo.status = 'expired';
                            await memberRepository.save(memberInfo);
                            
                            throw new AppError(`会员已过期，有效期至: ${validUntil.toLocaleDateString()}，请联系管理员续期`, 403);
                        }
                    }
                } catch (error) {
                    console.error("获取会员信息失败:", error);
                    if (error instanceof AppError) {
                        throw error;
                    } else {
                        throw new AppError("获取会员信息失败", 500);
                    }
                }
            }

            const token = jwt.sign(
                { id: user.id },
                process.env.JWT_SECRET!,
                { expiresIn: "1d" }
            );

            const { password: _, ...userWithoutPassword } = user;
            
            // 获取会员信息（确认状态检查通过后）
            let memberInfo = null;
            if (user.role === 'customer') {
                const memberRepository = AppDataSource.getRepository(Member);
                memberInfo = await memberRepository.findOne({
                    where: { id: user.id },
                    relations: ['group']
                });
                
                // 确保前端期望的格式
                if (memberInfo) {
                    const { group, ...memberData } = memberInfo;
                    memberInfo = {
                        ...memberData,
                        group
                    };
                }
            }

            console.log("登录成功，返回数据");
            res.json({
                status: "success",
                data: {
                    user: userWithoutPassword,
                    member: memberInfo,
                    token
                }
            });
        } catch (error) {
            console.error("登录失败:", error);
            next(error);
        }
    }

    static async register(req: Request, res: Response, next: NextFunction) {
        try {
            console.log("注册请求:", req.body);
            const { 
                password, 
                name, 
                idNumber, 
                phone, 
                email, 
                address, 
                agreement 
            } = req.body;

            // 使用手机号作为用户名
            const username = phone;

            // 检查必要字段
            if (!password || !name || !idNumber || !phone || !email || !agreement) {
                throw new AppError("请提供所有必要的信息", 400);
            }

            // 检查用户协议
            if (!agreement) {
                throw new AppError("必须同意用户协议和隐私政策", 400);
            }

            const userRepository = AppDataSource.getRepository(User);
            const memberRepository = AppDataSource.getRepository(Member);
            const memberGroupRepository = AppDataSource.getRepository(MemberGroup);

            // 检查用户名(手机号)是否已存在
            const existingUser = await userRepository.findOne({
                where: { username }
            });

            if (existingUser) {
                throw new AppError("该手机号已被注册", 400);
            }

            // 检查身份证号是否已存在
            const existingMemberByIdNumber = await memberRepository.findOne({
                where: { idNumber }
            });

            if (existingMemberByIdNumber) {
                throw new AppError("身份证号已被注册", 400);
            }

            // 检查手机号是否已存在
            const existingMemberByPhone = await memberRepository.findOne({
                where: { phone }
            });

            if (existingMemberByPhone) {
                throw new AppError("手机号已被注册", 400);
            }

            // 获取默认会员组
            const defaultMemberGroup = await memberGroupRepository.findOne({
                where: { isDefault: true }
            });

            if (!defaultMemberGroup) {
                throw new AppError("默认会员组不存在，请联系管理员", 500);
            }

            // 开启事务
            const queryRunner = AppDataSource.createQueryRunner();
            await queryRunner.connect();
            await queryRunner.startTransaction();

            try {
                // 创建用户
                const user = userRepository.create({
                    username, // 使用手机号作为用户名
                    password, // 实际应用中应该加密密码
                    realName: name,
                    role: "customer"
                });

                await queryRunner.manager.save(user);
                console.log('创建的用户账号:', user);

                // 创建对应的会员
                const validUntil = new Date();
                validUntil.setFullYear(validUntil.getFullYear() + 1); // 默认有效期1年

                const member = memberRepository.create({
                    id: user.id, // 使用用户ID作为会员ID
                    name,
                    idNumber,
                    phone,
                    email,
                    address,
                    group: defaultMemberGroup,
                    groupId: defaultMemberGroup.id,
                    validUntil,
                    balance: 0,
                    points: 0,
                    status: "pending" // 设置为待审核状态
                });

                await queryRunner.manager.save(member);

                // 提交事务
                await queryRunner.commitTransaction();

                // 异步发送注册成功邮件
                try {
                    // 发送会员注册成功的邮件
                    console.log("准备发送会员注册成功邮件...");
                    console.log("会员信息:", {
                        id: member.id,
                        name: member.name,
                        email: member.email,
                        phone: member.phone
                    });
                    
                    // 查询完整的会员记录，包括所有关联信息
                    const completeMember = await queryRunner.manager.getRepository(Member).findOne({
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
                    console.error('注册邮件发送失败:', emailError);
                    console.error('错误详情:', emailError instanceof Error ? emailError.message : '未知错误');
                    console.error('错误堆栈:', emailError instanceof Error ? emailError.stack : '无堆栈信息');
                    // 邮件发送失败不影响注册流程
                }

                res.status(201).json({
                    status: "success",
                    message: "注册成功，账号审核通过后可登录"
                });
            }
            catch (error) {
                // 回滚事务
                await queryRunner.rollbackTransaction();
                throw error;
            }
            finally {
                // 释放查询运行器
                await queryRunner.release();
            }
        }
        catch (error) {
            console.error("注册失败:", error);
            next(error);
        }
    }

    static async resetPassword(req: Request, res: Response, next: NextFunction) {
        try {
            console.log("重置密码请求:", req.body);
            const { email, verificationCode, newPassword } = req.body;

            // 检查必要字段
            if (!email || !verificationCode || !newPassword) {
                throw new AppError("请提供所有必要的信息", 400);
            }

            // 密码长度验证
            if (newPassword.length < 6) {
                throw new AppError("密码长度不能少于6个字符", 400);
            }

            // 查找用户和会员
            const memberRepository = AppDataSource.getRepository(Member);
            const member = await memberRepository.findOne({
                where: { email }
            });

            if (!member) {
                throw new AppError("该邮箱未注册", 404);
            }

            const userRepository = AppDataSource.getRepository(User);
            const user = await userRepository.findOne({
                where: { id: member.id }
            });

            if (!user) {
                throw new AppError("用户不存在", 404);
            }

            // 验证验证码
            let isValid = false;
            let codeKey: string | null = null;
            
            // 检查该邮箱的所有验证码
            Object.entries(verificationCodes).forEach(([key, storedCode]) => {
                if (storedCode.email === email) {
                    // 检查尝试次数
                    if (storedCode.attemptCount >= MAX_VERIFICATION_ATTEMPTS) {
                        // 验证码已被锁定（尝试次数过多）
                        return;
                    }
                    
                    // 增加尝试次数
                    storedCode.attemptCount += 1;
                    
                    // 验证码是否正确且未过期
                    if (storedCode.code === verificationCode && 
                        (new Date().getTime() - storedCode.createdAt.getTime()) < VERIFICATION_CODE_EXPIRY * 60 * 1000) {
                        isValid = true;
                        codeKey = key;
                    }
                }
            });

            if (!isValid) {
                throw new AppError("验证码无效或已过期", 400);
            }

            // 更新用户密码
            user.password = newPassword;
            await userRepository.save(user);

            // 清除已使用的验证码
            if (codeKey) {
                delete verificationCodes[codeKey];
            }

            // 清除该邮箱的发送频率限制
            delete emailRateLimits[email];

            res.json({
                status: "success",
                message: "密码已重置，请使用新密码登录"
            });
        } catch (error) {
            console.error("重置密码失败:", error);
            next(error);
        }
    }

    static async sendVerificationCode(req: Request, res: Response, next: NextFunction) {
        try {
            console.log("发送验证码请求:", req.body);
            const { email } = req.body;

            if (!email) {
                throw new AppError("请提供邮箱地址", 400);
            }

            // 验证邮箱格式
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email)) {
                throw new AppError("请提供有效的邮箱地址", 400);
            }

            // 检查发送频率限制
            const now = new Date();
            if (emailRateLimits[email]) {
                const timeDiff = (now.getTime() - emailRateLimits[email].lastSent.getTime()) / (60 * 1000); // 转换为分钟
                
                // 如果在限制时间窗口内
                if (timeDiff < EMAIL_RATE_LIMIT_WINDOW) {
                    // 检查发送次数是否超过限制
                    if (emailRateLimits[email].count >= MAX_EMAILS_PER_WINDOW) {
                        throw new AppError(`发送频率过高，请在${Math.ceil(EMAIL_RATE_LIMIT_WINDOW - timeDiff)}分钟后重试`, 429);
                    }
                    
                    // 增加计数
                    emailRateLimits[email].count += 1;
                    emailRateLimits[email].lastSent = now;
                } else {
                    // 超过时间窗口，重置计数
                    emailRateLimits[email] = {
                        lastSent: now,
                        count: 1
                    };
                }
            } else {
                // 首次发送
                emailRateLimits[email] = {
                    lastSent: now,
                    count: 1
                };
            }

            // 验证邮箱是否属于系统中的用户
            const memberRepository = AppDataSource.getRepository(Member);
            const member = await memberRepository.findOne({
                where: { email }
            });

            // 只在开发环境下打印调试信息
            if (process.env.NODE_ENV === 'development') {
                console.log(`邮箱 ${email} 验证结果:`, member ? '找到会员' : '未找到会员');
            }

            if (!member) {
                // 为了防止邮箱枚举攻击，不直接返回错误
                // 而是假装发送成功，但实际不发送
                res.json({
                    status: "success",
                    message: "验证码已发送到您的邮箱"
                });
                return;
            }

            // 生成验证码
            const code = generateVerificationCode();
            const codeId = uuidv4();

            console.log(`为邮箱 ${email} 生成验证码: ${code}`);

            // 存储验证码
            verificationCodes[codeId] = {
                code,
                createdAt: new Date(),
                email,
                attemptCount: 0
            };

            // 清理过期的验证码
            Object.keys(verificationCodes).forEach(key => {
                if ((new Date().getTime() - verificationCodes[key].createdAt.getTime()) > VERIFICATION_CODE_EXPIRY * 60 * 1000) {
                    delete verificationCodes[key];
                }
            });

            // 配置邮件内容
            const mailOptions = {
                from: process.env.SMTP_USER,
                to: email,
                subject: '书店管理系统 - 密码重置验证码',
                html: `
                    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 5px;">
                        <h2 style="color: #1890ff; text-align: center;">书店管理系统</h2>
                        <p>尊敬的用户：</p>
                        <p>您正在进行密码重置操作，验证码为：</p>
                        <div style="text-align: center; padding: 15px; background-color: #f5f5f5; font-size: 24px; font-weight: bold; letter-spacing: 5px; color: #1890ff; margin: 20px 0;">
                            ${code}
                        </div>
                        <p>验证码有效期为${VERIFICATION_CODE_EXPIRY}分钟，请勿泄露给他人。</p>
                        <p>如果这不是您本人的操作，请忽略此邮件并考虑修改您的账户密码。</p>
                        <p style="margin-top: 30px; color: #999; font-size: 12px; text-align: center;">
                            此邮件由系统自动发送，请勿回复。
                        </p>
                    </div>
                `
            };

            // 由于SMTP连接可能较慢，我们先给用户一个成功响应
            res.json({
                status: "success",
                message: "验证码已发送到您的邮箱，请稍候查收"
            });

            try {
                // 创建邮件传输器并发送邮件
                console.log("开始创建邮件传输器...");
                const transporter = createTransporter();
                
                console.log("开始发送邮件...");
                await transporter.sendMail(mailOptions);
                
                console.log("验证码发送成功:", { email, codeId });
            } catch (emailError) {
                console.error("邮件发送失败:", emailError);
                // 我们已经给用户返回了响应，所以这里只记录错误，不抛出
                // 错误的邮件发送不影响验证码的生成和存储
            }
        } catch (error) {
            console.error("发送验证码失败:", error);
            next(error);
        }
    }

    static async changePassword(req: Request, res: Response, next: NextFunction) {
        try {
            const { currentPassword, newPassword } = req.body;
            const userId = (req as any).user.id;

            if (!currentPassword || !newPassword) {
                throw new AppError("请提供当前密码和新密码", 400);
            }

            const userRepository = AppDataSource.getRepository(User);
            const user = await userRepository.findOne({
                where: { id: userId }
            });

            if (!user) {
                throw new AppError("用户不存在", 404);
            }

            if (currentPassword !== user.password) {
                throw new AppError("当前密码错误", 401);
            }

            user.password = newPassword;
            await userRepository.save(user);

            res.json({
                status: "success",
                message: "密码修改成功"
            });
        } catch (error) {
            next(error);
        }
    }

    static async updateUsername(req: Request, res: Response, next: NextFunction) {
        try {
            const { newUsername } = req.body;
            const userId = (req as any).user.id;

            if (!newUsername) {
                throw new AppError("请提供新的用户名", 400);
            }

            const userRepository = AppDataSource.getRepository(User);
            
            // 检查新用户名是否已被使用
            const existingUser = await userRepository.findOne({
                where: { username: newUsername }
            });

            if (existingUser && existingUser.id !== userId) {
                throw new AppError("该用户名已被使用", 400);
            }

            // 获取当前用户
            const user = await userRepository.findOne({
                where: { id: userId }
            });

            if (!user) {
                throw new AppError("用户不存在", 404);
            }

            // 更新用户名
            user.username = newUsername;
            await userRepository.save(user);

            res.json({
                status: "success",
                message: "用户名修改成功",
                data: {
                    username: newUsername
                }
            });
        } catch (error) {
            next(error);
        }
    }
}

// 辅助函数：获取会员状态描述
function getMemberStatusText(status: string): string {
    const statusMap: { [key: string]: string } = {
        'locked': '锁定',
        'expired': '过期',
        'pending': '待审核',
        'rejected': '被拒绝'
    };
    return statusMap[status] || '停用';
} 