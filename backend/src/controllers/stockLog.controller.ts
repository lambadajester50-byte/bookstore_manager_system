import { Request, Response, NextFunction } from "express";
import { AppDataSource } from "../config/database";
import { StockLog } from "../entities/StockLog";
import { AppError } from "../middlewares/error.middleware";
import { Between } from "typeorm";

export class StockLogController {
    static async getAll(req: Request, res: Response, next: NextFunction) {
        try {
            const {
                productId,
                type,
                startDate,
                endDate,
                relatedOrder
            } = req.query;

            const stockLogRepository = AppDataSource.getRepository(StockLog);
            const queryBuilder = stockLogRepository.createQueryBuilder("stockLog")
                .leftJoinAndSelect("stockLog.product", "product")
                .leftJoinAndSelect("stockLog.operator", "operator");

            if (productId) {
                queryBuilder.andWhere("product.id = :productId", { productId });
            }

            if (type) {
                queryBuilder.andWhere("stockLog.type = :type", { type });
            }

            if (startDate && endDate) {
                queryBuilder.andWhere("stockLog.createdAt BETWEEN :startDate AND :endDate", {
                    startDate: new Date(startDate as string),
                    endDate: new Date(endDate as string)
                });
            }

            if (relatedOrder) {
                queryBuilder.andWhere("stockLog.relatedOrder = :relatedOrder", { relatedOrder });
            }

            queryBuilder.orderBy("stockLog.createdAt", "DESC");

            const stockLogs = await queryBuilder.getMany();

            res.json({
                status: "success",
                data: stockLogs
            });
        } catch (error) {
            next(error);
        }
    }

    static async getProductLogs(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const stockLogRepository = AppDataSource.getRepository(StockLog);
            
            const stockLogs = await stockLogRepository.find({
                where: {
                    product: { id: parseInt(id) }
                },
                relations: ["product", "operator"],
                order: {
                    createdAt: "DESC"
                }
            });

            res.json({
                status: "success",
                data: stockLogs
            });
        } catch (error) {
            next(error);
        }
    }
} 