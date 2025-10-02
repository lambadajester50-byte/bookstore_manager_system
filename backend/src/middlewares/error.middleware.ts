import { Request, Response, NextFunction } from "express";

export class AppError extends Error {
    statusCode: number;
    status: string;

    constructor(message: string, statusCode: number) {
        super(message);
        this.statusCode = statusCode;
        this.status = `${statusCode}`.startsWith("4") ? "fail" : "error";

        Error.captureStackTrace(this, this.constructor);
    }
}

export const errorHandler = (
    err: Error | AppError,
    req: Request,
    res: Response,
    next: NextFunction
) => {
    if (err instanceof AppError) {
        console.error(`AppError: ${err.message} (${err.statusCode})`);
        return res.status(err.statusCode).json({
            status: err.status,
            message: err.message
        });
    }

    console.error("服务器错误:", err);
    console.error("错误堆栈:", err.stack);

    return res.status(500).json({
        status: "error",
        message: "服务器内部错误",
        error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
}; 