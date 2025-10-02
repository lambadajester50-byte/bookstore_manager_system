import { Request, Response, NextFunction } from "express";
import { AppError } from "./error.middleware";

export const operatorMiddleware = (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    if (req.user?.role !== "operator" && req.user?.role !== "admin") {
        return next(new AppError("需要操作员或管理员权限", 403));
    }
    next();
}; 