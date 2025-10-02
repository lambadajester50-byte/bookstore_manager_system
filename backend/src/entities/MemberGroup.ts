import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany } from "typeorm";
import { Member } from "./Member";

@Entity()
export class MemberGroup {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ length: 50, unique: true })
    name: string;

    @Column("decimal", { precision: 5, scale: 2, default: 1.00 })
    discount: number;

    @Column("decimal", { precision: 10, scale: 2, default: 1.00 })
    pointsRate: number;

    @Column({ type: "text", nullable: true })
    description: string;

    @Column({ default: false })
    isDefault: boolean;

    @OneToMany(() => Member, member => member.group)
    members: Member[];

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;

    constructor() {
        this.id = 0;
        this.name = "";
        this.discount = 1.00;
        this.pointsRate = 1.00;
        this.description = "";
        this.isDefault = false;
        this.createdAt = new Date();
        this.updatedAt = new Date();
    }
} 