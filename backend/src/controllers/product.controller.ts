import { Request, Response, NextFunction } from "express";
import { AppDataSource } from "../config/database";
import { Product } from "../entities/Product";
import { StockLog } from "../entities/StockLog";
import { AppError } from "../middlewares/error.middleware";
import { Like } from "typeorm";
import { ImageService } from "../services/image.service";

export class ProductController {
    static async create(req: Request, res: Response, next: NextFunction) {
        try {
            const {
                name,
                code,
                description,
                price,
                costPrice,
                stock,
                alertStock,
                unit,
                category,
                author,
                publisher,
                publishDate,
                isbn,
                imageUrl
            } = req.body;

            if (!name || !code || !price) {
                throw new AppError("请提供所有必要的商品信息", 400);
            }

            const productRepository = AppDataSource.getRepository(Product);

            // 检查商品编码是否已存在
            const existingProduct = await productRepository.findOne({
                where: { code }
            });

            if (existingProduct) {
                throw new AppError("商品编码已存在", 400);
            }

            const product = productRepository.create({
                name,
                code,
                description,
                price,
                costPrice,
                stock: stock || 0,
                alertStock: alertStock || 0,
                unit,
                category,
                author,
                publisher,
                publishDate,
                isbn,
                status: "active",
                imageUrl
            });

            await productRepository.save(product);

            res.status(201).json({
                status: "success",
                data: product
            });
        } catch (error) {
            next(error);
        }
    }

    static async getAll(req: Request, res: Response, next: NextFunction) {
        try {
            const { search, category, status, lowStock } = req.query;
            const productRepository = AppDataSource.getRepository(Product);

            const queryBuilder = productRepository.createQueryBuilder("product");

            if (search) {
                queryBuilder.where(
                    "product.name LIKE :search OR product.code LIKE :search OR product.author LIKE :search OR product.publisher LIKE :search",
                    { search: `%${search}%` }
                );
            }

            if (category) {
                queryBuilder.andWhere("product.category = :category", { category });
            }

            if (status) {
                queryBuilder.andWhere("product.status = :status", { status });
            }

            if (lowStock === 'true') {
                queryBuilder.andWhere("product.stock <= product.alertStock");
            }

            const products = await queryBuilder.getMany();

            // 确保价格字段是数字类型
            const formattedProducts = products.map(product => ({
                ...product,
                price: parseFloat(product.price.toString()),
                costPrice: parseFloat(product.costPrice.toString())
            }));

            res.json({
                status: "success",
                data: formattedProducts
            });
        } catch (error) {
            next(error);
        }
    }

    static async getOne(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const productRepository = AppDataSource.getRepository(Product);
            const product = await productRepository.findOne({
                where: { id: parseInt(id) }
            });

            if (!product) {
                throw new AppError("商品不存在", 404);
            }

            res.json({
                status: "success",
                data: product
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
                description,
                price,
                costPrice,
                alertStock,
                unit,
                category,
                status,
                author,
                publisher,
                publishDate,
                isbn
            } = req.body;

            const productRepository = AppDataSource.getRepository(Product);
            const product = await productRepository.findOne({
                where: { id: parseInt(id) }
            });

            if (!product) {
                throw new AppError("商品不存在", 404);
            }

            // 不允许直接修改库存，库存的修改应该通过专门的接口
            if (name) product.name = name;
            if (description !== undefined) product.description = description;
            if (price) product.price = price;
            if (costPrice !== undefined) product.costPrice = costPrice;
            if (alertStock !== undefined) product.alertStock = alertStock;
            if (unit !== undefined) product.unit = unit;
            if (category !== undefined) product.category = category;
            if (status) product.status = status;
            if (author !== undefined) product.author = author;
            if (publisher !== undefined) product.publisher = publisher;
            if (publishDate !== undefined) product.publishDate = publishDate;
            if (isbn !== undefined) product.isbn = isbn;

            await productRepository.save(product);

            res.json({
                status: "success",
                data: product
            });
        } catch (error) {
            next(error);
        }
    }

    static async adjustStock(req: Request, res: Response, next: NextFunction) {
        const queryRunner = AppDataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            const { id } = req.params;
            const { quantity, type, remark } = req.body;

            if (!quantity || !type) {
                throw new AppError("请提供调整数量和类型", 400);
            }

            const product = await queryRunner.manager.findOne(Product, {
                where: { id: parseInt(id) }
            });

            if (!product) {
                throw new AppError("商品不存在", 404);
            }

            const beforeStock = product.stock;
            let newStock = beforeStock;

            if (type === 'in') {
                newStock += quantity;
            } else if (type === 'out') {
                newStock -= quantity;
                if (newStock < 0) {
                    throw new AppError("库存不足", 400);
                }
            } else {
                throw new AppError("无效的调整类型", 400);
            }

            // 更新库存
            product.stock = newStock;
            await queryRunner.manager.save(product);

            // 记录库存调整日志
            const stockLog = new StockLog();
            stockLog.product = product;
            stockLog.operator = (req as any).user; // 从请求中获取当前用户
            stockLog.type = type;
            stockLog.quantity = quantity;
            stockLog.beforeStock = beforeStock;
            stockLog.afterStock = newStock;
            stockLog.remark = remark;

            await queryRunner.manager.save(stockLog);
            await queryRunner.commitTransaction();

            res.json({
                status: "success",
                data: {
                    product,
                    stockLog
                }
            });
        } catch (error) {
            await queryRunner.rollbackTransaction();
            next(error);
        } finally {
            await queryRunner.release();
        }
    }

    static async delete(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const productRepository = AppDataSource.getRepository(Product);
            const product = await productRepository.findOne({
                where: { id: parseInt(id) }
            });

            if (!product) {
                throw new AppError("商品不存在", 404);
            }

            // 软删除：将状态改为 inactive
            product.status = "inactive";
            await productRepository.save(product);

            res.json({
                status: "success",
                message: "商品已停用"
            });
        } catch (error) {
            next(error);
        }
    }

    static async updateStatus(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const { status } = req.body;

            if (!status || !['active', 'inactive'].includes(status)) {
                throw new AppError("请提供有效的状态值（active 或 inactive）", 400);
            }

            const productRepository = AppDataSource.getRepository(Product);
            const product = await productRepository.findOne({
                where: { id: parseInt(id) }
            });

            if (!product) {
                throw new AppError("商品不存在", 404);
            }

            product.status = status;
            await productRepository.save(product);

            res.json({
                status: "success",
                data: product
            });
        } catch (error) {
            next(error);
        }
    }

    static async uploadImage(req: Request, res: Response, next: NextFunction) {
        console.log('开始处理图片上传请求 - productId:', req.params.id);
        try {
            const { id } = req.params;
            console.log('请求参数 - id:', id);
            
            const { imageData, filename } = req.body;
            console.log('请求体中是否有imageData:', !!imageData);
            console.log('请求体中是否有filename:', !!filename);

            if (!imageData || !filename) {
                console.log('缺少必要参数: imageData或filename');
                throw new AppError("请提供图片数据和文件名", 400);
            }

            // 检查商品是否存在
            const productRepository = AppDataSource.getRepository(Product);
            const product = await productRepository.findOne({
                where: { id: parseInt(id) }
            });

            if (!product) {
                console.log('商品不存在 - productId:', id);
                throw new AppError("商品不存在", 404);
            }
            
            console.log('已找到商品 - name:', product.name, 'code:', product.code);

            // 将Base64图片数据转换为Buffer
            const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
            const buffer = Buffer.from(base64Data, 'base64');
            console.log('已将图片数据转换为Buffer, 大小:', buffer.length, '字节');

            // 处理图片上传
            console.log('开始处理图片上传 - 旧图片URL:', product.imageUrl || '无');
            const imageUrl = await ImageService.updateImage(buffer, filename, product.imageUrl);
            console.log('图片上传完成 - 新图片URL:', imageUrl);
            
            // 更新商品记录
            product.imageUrl = imageUrl;
            await productRepository.save(product);
            console.log('商品记录已更新 - productId:', product.id);

            res.json({
                status: "success",
                data: {
                    id: product.id,
                    imageUrl: product.imageUrl
                }
            });
        } catch (error) {
            next(error);
        }
    }

    static async deleteImage(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;

            // 检查商品是否存在
            const productRepository = AppDataSource.getRepository(Product);
            const product = await productRepository.findOne({
                where: { id: parseInt(id) }
            });

            if (!product) {
                throw new AppError("商品不存在", 404);
            }

            // 检查商品是否有图片
            if (!product.imageUrl) {
                throw new AppError("商品没有图片", 400);
            }

            // 删除图片
            await ImageService.deleteImage(product.imageUrl);
            
            // 更新商品记录
            product.imageUrl = "";
            await productRepository.save(product);

            res.json({
                status: "success",
                message: "商品图片已删除"
            });
        } catch (error) {
            next(error);
        }
    }

    // 获取产品销售统计（按销售量排序）
    static async getSalesStats(req: Request, res: Response, next: NextFunction) {
        try {
            const { startDate, endDate, category, search } = req.query;
            
            console.log('获取产品销售统计，参数:', { startDate, endDate, category, search });
            
            // 构建查询
            let query = AppDataSource
                .createQueryBuilder()
                .select("product.id", "productId")
                .addSelect("product.name", "productName")
                .addSelect("product.code", "productCode")
                .addSelect("product.author", "author")
                .addSelect("product.publisher", "publisher")
                .addSelect("product.category", "category")
                .addSelect("product.price", "price")
                .addSelect("SUM(saleItem.quantity)", "totalSold")
                .addSelect("SUM(CASE WHEN saleItem.returnedQuantity > 0 THEN saleItem.actualPrice * (saleItem.quantity - saleItem.returnedQuantity) / saleItem.quantity ELSE saleItem.actualPrice END)", "totalRevenue")
                .addSelect("(SUM(saleItem.quantity) - COALESCE(SUM(saleItem.returnedQuantity), 0))", "netSold")
                .from("product", "product")
                .innerJoin("sale_item", "saleItem", "saleItem.productId = product.id")
                .innerJoin("sale", "sale", "sale.id = saleItem.saleId")
                .where("sale.status = 'completed'")
                .groupBy("product.id");
            
            // 应用筛选条件
            if (startDate) {
                query = query.andWhere("sale.createdAt >= :startDate", { startDate });
            }
            
            if (endDate) {
                // 添加一天，确保包含结束日期当天的数据
                const endDateObj = new Date(endDate.toString());
                endDateObj.setDate(endDateObj.getDate() + 1);
                const adjustedEndDate = endDateObj.toISOString().split('T')[0];
                query = query.andWhere("sale.createdAt < :endDate", { endDate: adjustedEndDate });
            }
            
            if (category && category !== 'all') {
                query = query.andWhere("product.category = :category", { category });
            }
            
            if (search) {
                query = query.andWhere("(product.name LIKE :search OR product.code LIKE :search OR product.author LIKE :search OR product.publisher LIKE :search)", 
                    { search: `%${search}%` });
            }
            
            // 按净销售量排序（销售量减去退货量）
            query = query.orderBy("netSold", "DESC");
            
            const stats = await query.getRawMany();
            
            // 处理结果，确保数值类型正确
            const formattedStats = stats.map(stat => ({
                ...stat,
                price: parseFloat(stat.price),
                totalSold: parseInt(stat.totalSold || '0'),
                netSold: parseInt(stat.netSold || '0'),
                totalRevenue: parseFloat(stat.totalRevenue || '0')
            }));
            
            console.log(`查询到 ${formattedStats.length} 条产品销售统计数据`);
            
            res.status(200).json({
                status: "success",
                data: formattedStats
            });
        } catch (error) {
            console.error('获取产品销售统计失败:', error);
            next(error);
        }
    }
} 