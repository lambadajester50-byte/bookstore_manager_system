import { Request, Response, NextFunction } from "express";
import { AppDataSource } from "../config/database";
import { Book } from "../entities/Book";
import { Publisher } from "../entities/Publisher";
import { AppError } from "../middlewares/error.middleware";
import { Like } from "typeorm";

export class BookController {
    static async create(req: Request, res: Response, next: NextFunction) {
        try {
            const {
                isbn,
                title,
                author,
                publisherId,
                retailPrice,
                purchasePrice,
                minDiscountPrice,
                description
            } = req.body;

            // 验证必要字段
            if (!isbn || !title || !author || !publisherId || !retailPrice || !purchasePrice || !minDiscountPrice) {
                throw new AppError("请提供所有必要的图书信息", 400);
            }

            const bookRepository = AppDataSource.getRepository(Book);
            const publisherRepository = AppDataSource.getRepository(Publisher);

            // 检查ISBN是否已存在
            const existingBook = await bookRepository.findOne({
                where: { isbn }
            });

            if (existingBook) {
                throw new AppError("ISBN已存在", 400);
            }

            // 检查出版社是否存在
            const publisher = await publisherRepository.findOne({
                where: { id: publisherId }
            });

            if (!publisher) {
                throw new AppError("出版社不存在", 404);
            }

            const book = bookRepository.create({
                isbn,
                title,
                author,
                publisher,
                retailPrice,
                purchasePrice,
                minDiscountPrice,
                description,
                stock: 0
            });

            await bookRepository.save(book);

            res.status(201).json({
                status: "success",
                data: book
            });
        } catch (error) {
            next(error);
        }
    }

    static async getAll(req: Request, res: Response, next: NextFunction) {
        try {
            const { search, publisherId } = req.query;
            const bookRepository = AppDataSource.getRepository(Book);

            const queryBuilder = bookRepository.createQueryBuilder("book")
                .leftJoinAndSelect("book.publisher", "publisher");

            if (search) {
                queryBuilder.where(
                    "book.title LIKE :search OR book.author LIKE :search OR book.isbn LIKE :search",
                    { search: `%${search}%` }
                );
            }

            if (publisherId) {
                queryBuilder.andWhere("publisher.id = :publisherId", { publisherId });
            }

            const books = await queryBuilder.getMany();

            res.json({
                status: "success",
                data: books
            });
        } catch (error) {
            next(error);
        }
    }

    static async getOne(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const bookRepository = AppDataSource.getRepository(Book);
            const book = await bookRepository.findOne({
                where: { id: parseInt(id) },
                relations: ["publisher"]
            });

            if (!book) {
                throw new AppError("图书不存在", 404);
            }

            res.json({
                status: "success",
                data: book
            });
        } catch (error) {
            next(error);
        }
    }

    static async update(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const {
                title,
                author,
                publisherId,
                retailPrice,
                purchasePrice,
                minDiscountPrice,
                description
            } = req.body;

            const bookRepository = AppDataSource.getRepository(Book);
            const publisherRepository = AppDataSource.getRepository(Publisher);

            const book = await bookRepository.findOne({
                where: { id: parseInt(id) },
                relations: ["publisher"]
            });

            if (!book) {
                throw new AppError("图书不存在", 404);
            }

            if (publisherId) {
                const publisher = await publisherRepository.findOne({
                    where: { id: publisherId }
                });

                if (!publisher) {
                    throw new AppError("出版社不存在", 404);
                }

                book.publisher = publisher;
            }

            if (title) book.title = title;
            if (author) book.author = author;
            if (retailPrice) book.retailPrice = retailPrice;
            if (purchasePrice) book.purchasePrice = purchasePrice;
            if (minDiscountPrice) book.minDiscountPrice = minDiscountPrice;
            if (description !== undefined) book.description = description;

            await bookRepository.save(book);

            res.json({
                status: "success",
                data: book
            });
        } catch (error) {
            next(error);
        }
    }

    static async delete(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const bookRepository = AppDataSource.getRepository(Book);
            const book = await bookRepository.findOne({
                where: { id: parseInt(id) }
            });

            if (!book) {
                throw new AppError("图书不存在", 404);
            }

            // 检查是否有相关的销售记录
            if (book.saleItems && book.saleItems.length > 0) {
                throw new AppError("该图书有销售记录，无法删除", 400);
            }

            await bookRepository.remove(book);

            res.json({
                status: "success",
                message: "图书删除成功"
            });
        } catch (error) {
            next(error);
        }
    }

    static async adjustStock(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const { adjustment } = req.body;

            if (typeof adjustment !== "number") {
                throw new AppError("请提供有效的库存调整数量", 400);
            }

            const bookRepository = AppDataSource.getRepository(Book);
            const book = await bookRepository.findOne({
                where: { id: parseInt(id) }
            });

            if (!book) {
                throw new AppError("图书不存在", 404);
            }

            const newStock = book.stock + adjustment;
            if (newStock < 0) {
                throw new AppError("库存不足", 400);
            }

            book.stock = newStock;
            await bookRepository.save(book);

            res.json({
                status: "success",
                data: book
            });
        } catch (error) {
            next(error);
        }
    }
} 