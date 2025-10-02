import { Request, Response, NextFunction } from "express";
import { AppDataSource } from "../config/database";
import { User } from "../entities/User";
import { AppError } from "../middlewares/error.middleware";

export class UserController {
    static async create(req: Request, res: Response, next: NextFunction) {
        try {
            const { username, password, realName, role } = req.body;

            if (!username || !password || !realName || !role) {
                throw new AppError("请提供所有必要的用户信息", 400);
            }

            // 验证用户名格式，如果是客户角色且不是手机号格式，给出警告
            if (role === "customer") {
                const phoneRegex = /^1[3-9]\d{9}$/;
                if (!phoneRegex.test(username)) {
                    return res.status(400).json({
                        status: "error",
                        message: "客户账号的用户名必须使用手机号格式"
                    });
                }
            }

            const userRepository = AppDataSource.getRepository(User);
            
            const existingUser = await userRepository.findOne({
                where: { username }
            });

            if (existingUser) {
                throw new AppError("用户名已存在", 400);
            }

            const user = userRepository.create({
                username,
                password,
                realName,
                role
            });

            await userRepository.save(user);

            const { password: _, ...userWithoutPassword } = user;

            res.status(201).json({
                status: "success",
                data: userWithoutPassword
            });
        } catch (error) {
            next(error);
        }
    }

    static async getAll(req: Request, res: Response, next: NextFunction) {
        try {
            const userRepository = AppDataSource.getRepository(User);
            const users = await userRepository.find({
                select: ["id", "username", "realName", "role", "isActive", "createdAt", "updatedAt"]
            });

            res.json({
                status: "success",
                data: users
            });
        } catch (error) {
            next(error);
        }
    }

    static async getOne(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const userRepository = AppDataSource.getRepository(User);
            const user = await userRepository.findOne({
                where: { id: parseInt(id) },
                select: ["id", "username", "realName", "role", "isActive", "createdAt", "updatedAt"]
            });

            if (!user) {
                throw new AppError("用户不存在", 404);
            }

            res.json({
                status: "success",
                data: user
            });
        } catch (error) {
            next(error);
        }
    }

    static async update(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const { realName, role, isActive } = req.body;

            const userRepository = AppDataSource.getRepository(User);
            const user = await userRepository.findOne({
                where: { id: parseInt(id) }
            });

            if (!user) {
                throw new AppError("用户不存在", 404);
            }

            if (realName) user.realName = realName;
            if (role) user.role = role;
            if (typeof isActive === "boolean") user.isActive = isActive;

            await userRepository.save(user);

            const { password: _, ...userWithoutPassword } = user;

            res.json({
                status: "success",
                data: userWithoutPassword
            });
        } catch (error) {
            next(error);
        }
    }

    static async delete(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const userRepository = AppDataSource.getRepository(User);
            const user = await userRepository.findOne({
                where: { id: parseInt(id) }
            });

            if (!user) {
                throw new AppError("用户不存在", 404);
            }

            await userRepository.remove(user);

            res.json({
                status: "success",
                message: "用户删除成功"
            });
        } catch (error) {
            next(error);
        }
    }
} 