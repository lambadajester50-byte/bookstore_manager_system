import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { AppError } from "./error.middleware";
import { AppDataSource } from "../config/database";
import { User } from "../entities/User";

declare global {
    namespace Express {
        interface Request {
            user?: User;
        }
    }
}

export const authMiddleware = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        // 获取token
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            throw new AppError("未提供访问令牌", 401);
        }

        const token = authHeader.split(" ")[1];

        // 验证token
        const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { id: number };

        // 查找用户
        const userRepository = AppDataSource.getRepository(User);
        const user = await userRepository.findOne({
            where: { id: decoded.id }
        });

        if (!user) {
            throw new AppError("用户不存在", 401);
        }

        if (!user.isActive) {
            throw new AppError("用户已被禁用", 401);
        }

        // 将用户信息添加到请求对象
        req.user = user;
        next();
    } catch (error) {
        if (error instanceof jwt.JsonWebTokenError) {
            next(new AppError("无效的访问令牌", 401));
        } else {
            next(error);
        }
    }
}; 