import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from 'dotenv';
import { AppDataSource } from '../config/database';
import { User } from '../entities/User';

config();

interface JwtPayload {
    userId: number;
    role: string;
}

declare global {
    namespace Express {
        interface Request {
            user?: User;
        }
    }
}

export const auth = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const token = req.header('Authorization')?.replace('Bearer ', '');

        if (!token) {
            throw new Error();
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET!) as JwtPayload;
        const userRepository = AppDataSource.getRepository(User);
        const user = await userRepository.findOne({ where: { id: decoded.userId } });

        if (!user) {
            throw new Error();
        }

        req.user = user;
        next();
    } catch (error) {
        res.status(401).json({ message: '请先登录' });
    }
};

export const adminAuth = async (req: Request, res: Response, next: NextFunction) => {
    try {
        await auth(req, res, () => {
            if (req.user?.role !== 'admin') {
                return res.status(403).json({ message: '需要管理员权限' });
            }
            next();
        });
    } catch (error) {
        res.status(401).json({ message: '请先登录' });
    }
}; 