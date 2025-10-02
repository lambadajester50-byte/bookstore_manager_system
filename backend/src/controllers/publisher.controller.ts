import { Request, Response, NextFunction } from "express";
import { AppDataSource } from "../config/database";
import { Publisher } from "../entities/Publisher";
import { AppError } from "../middlewares/error.middleware";
import { Like } from "typeorm";

export class PublisherController {
    static async create(req: Request, res: Response, next: NextFunction) {
        try {
            const { name, address, contact, phone, email, description } = req.body;

            if (!name || !address || !contact || !phone) {
                throw new AppError("请提供所有必要的出版社信息", 400);
            }

            const publisherRepository = AppDataSource.getRepository(Publisher);

            const existingPublisher = await publisherRepository.findOne({
                where: { name }
            });

            if (existingPublisher) {
                throw new AppError("出版社名称已存在", 400);
            }

            const publisher = publisherRepository.create({
                name,
                address,
                contact,
                phone,
                email,
                description
            });

            await publisherRepository.save(publisher);

            res.status(201).json({
                status: "success",
                data: publisher
            });
        } catch (error) {
            next(error);
        }
    }

    static async getAll(req: Request, res: Response, next: NextFunction) {
        try {
            const { search } = req.query;
            const publisherRepository = AppDataSource.getRepository(Publisher);

            let publishers;
            if (search) {
                publishers = await publisherRepository.find({
                    where: [
                        { name: Like(`%${search}%`) },
                        { contact: Like(`%${search}%`) }
                    ]
                });
            } else {
                publishers = await publisherRepository.find();
            }

            res.json({
                status: "success",
                data: publishers
            });
        } catch (error) {
            next(error);
        }
    }

    static async getOne(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const publisherRepository = AppDataSource.getRepository(Publisher);
            const publisher = await publisherRepository.findOne({
                where: { id: parseInt(id) },
                relations: ["books"]
            });

            if (!publisher) {
                throw new AppError("出版社不存在", 404);
            }

            res.json({
                status: "success",
                data: publisher
            });
        } catch (error) {
            next(error);
        }
    }

    static async update(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const { name, address, contact, phone, email, description } = req.body;

            const publisherRepository = AppDataSource.getRepository(Publisher);
            const publisher = await publisherRepository.findOne({
                where: { id: parseInt(id) }
            });

            if (!publisher) {
                throw new AppError("出版社不存在", 404);
            }

            if (name && name !== publisher.name) {
                const existingPublisher = await publisherRepository.findOne({
                    where: { name }
                });

                if (existingPublisher) {
                    throw new AppError("出版社名称已存在", 400);
                }

                publisher.name = name;
            }

            if (address) publisher.address = address;
            if (contact) publisher.contact = contact;
            if (phone) publisher.phone = phone;
            if (email !== undefined) publisher.email = email;
            if (description !== undefined) publisher.description = description;

            await publisherRepository.save(publisher);

            res.json({
                status: "success",
                data: publisher
            });
        } catch (error) {
            next(error);
        }
    }

    static async delete(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const publisherRepository = AppDataSource.getRepository(Publisher);
            const publisher = await publisherRepository.findOne({
                where: { id: parseInt(id) },
                relations: ["books"]
            });

            if (!publisher) {
                throw new AppError("出版社不存在", 404);
            }

            if (publisher.books && publisher.books.length > 0) {
                throw new AppError("该出版社有关联的图书，无法删除", 400);
            }

            await publisherRepository.remove(publisher);

            res.json({
                status: "success",
                message: "出版社删除成功"
            });
        } catch (error) {
            next(error);
        }
    }
} 