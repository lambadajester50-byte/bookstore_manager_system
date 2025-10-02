import { Request, Response, NextFunction } from "express";
import { AppDataSource } from "../config/database";
import { MemberGroup } from "../entities/MemberGroup";
import { AppError } from "../middlewares/error.middleware";

export class MemberGroupController {
    static async create(req: Request, res: Response, next: NextFunction) {
        try {
            const { name, discount, pointsRate, description, isDefault } = req.body;

            if (!name || !discount || !pointsRate) {
                throw new AppError("请提供所有必要的会员组信息", 400);
            }

            if (discount <= 0 || discount > 1) {
                throw new AppError("折扣率必须在0-1之间", 400);
            }

            if (pointsRate < 0) {
                throw new AppError("积分比率不能为负数", 400);
            }

            const memberGroupRepository = AppDataSource.getRepository(MemberGroup);

            const existingGroup = await memberGroupRepository.findOne({
                where: { name }
            });

            if (existingGroup) {
                throw new AppError("会员组名称已存在", 400);
            }

            if (isDefault) {
                await memberGroupRepository.update({}, { isDefault: false });
            }

            const memberGroup = memberGroupRepository.create({
                name,
                discount,
                pointsRate,
                description,
                isDefault: isDefault || false
            });

            await memberGroupRepository.save(memberGroup);

            res.status(201).json({
                status: "success",
                data: memberGroup
            });
        } catch (error) {
            next(error);
        }
    }

    static async getAll(req: Request, res: Response, next: NextFunction) {
        try {
            const memberGroupRepository = AppDataSource.getRepository(MemberGroup);
            const memberGroups = await memberGroupRepository.find();

            res.json({
                status: "success",
                data: memberGroups
            });
        } catch (error) {
            next(error);
        }
    }

    static async getOne(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const memberGroupRepository = AppDataSource.getRepository(MemberGroup);
            const memberGroup = await memberGroupRepository.findOne({
                where: { id: parseInt(id) },
                relations: ["members"]
            });

            if (!memberGroup) {
                throw new AppError("会员组不存在", 404);
            }

            res.json({
                status: "success",
                data: memberGroup
            });
        } catch (error) {
            next(error);
        }
    }

    static async update(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const { name, discount, pointsRate, description, isDefault } = req.body;

            const memberGroupRepository = AppDataSource.getRepository(MemberGroup);
            const memberGroup = await memberGroupRepository.findOne({
                where: { id: parseInt(id) }
            });

            if (!memberGroup) {
                throw new AppError("会员组不存在", 404);
            }

            if (name && name !== memberGroup.name) {
                const existingGroup = await memberGroupRepository.findOne({
                    where: { name }
                });

                if (existingGroup) {
                    throw new AppError("会员组名称已存在", 400);
                }

                memberGroup.name = name;
            }

            if (discount !== undefined) {
                if (discount <= 0 || discount > 1) {
                    throw new AppError("折扣率必须在0-1之间", 400);
                }
                memberGroup.discount = discount;
            }

            if (pointsRate !== undefined) {
                if (pointsRate < 0) {
                    throw new AppError("积分比率不能为负数", 400);
                }
                memberGroup.pointsRate = pointsRate;
            }

            if (description !== undefined) {
                memberGroup.description = description;
            }

            if (isDefault !== undefined && isDefault !== memberGroup.isDefault) {
                if (isDefault) {
                    await memberGroupRepository.update({}, { isDefault: false });
                }
                memberGroup.isDefault = isDefault;
            }

            await memberGroupRepository.save(memberGroup);

            res.json({
                status: "success",
                data: memberGroup
            });
        } catch (error) {
            next(error);
        }
    }

    static async delete(req: Request, res: Response, next: NextFunction) {
        try {
            const { id } = req.params;
            const memberGroupRepository = AppDataSource.getRepository(MemberGroup);
            const memberGroup = await memberGroupRepository.findOne({
                where: { id: parseInt(id) },
                relations: ["members"]
            });

            if (!memberGroup) {
                throw new AppError("会员组不存在", 404);
            }

            if (memberGroup.members && memberGroup.members.length > 0) {
                throw new AppError("该会员组下还有会员，无法删除", 400);
            }

            await memberGroupRepository.remove(memberGroup);

            res.json({
                status: "success",
                message: "会员组删除成功"
            });
        } catch (error) {
            next(error);
        }
    }
} 