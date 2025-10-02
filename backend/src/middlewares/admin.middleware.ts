import { Request, Response, NextFunction } from "express";
import { AppError } from "./error.middleware";

export const adminMiddleware = (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    if (req.user?.role !== "admin") {
        return next(new AppError("需要管理员权限", 403));
    }
    next();
}; 