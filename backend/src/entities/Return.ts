import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, OneToMany } from "typeorm";
import { Sale } from "./Sale";
import { User } from "./User";
import { ReturnItem } from "./ReturnItem";

@Entity()
export class Return {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ type: "varchar", length: 50, unique: true })
    returnNumber: string;

    @ManyToOne(() => Sale)
    sale: Sale;

    @Column()
    saleId: number;

    @ManyToOne(() => User)
    operator: User;

    @Column()
    operatorId: number;

    @OneToMany(() => ReturnItem, returnItem => returnItem.return, { cascade: true })
    items: ReturnItem[];

    @Column({ type: "decimal", precision: 10, scale: 2 })
    totalAmount: number;

    @Column({ type: "decimal", precision: 10, scale: 2, default: 0 })
    refundAmount: number;

    @Column({ type: "decimal", precision: 10, scale: 2, default: 0 })
    refundBalance: number;

    @Column({ type: "int", default: 0 })
    deductedPoints: number;

    @Column({ type: "varchar", length: 20 })
    refundMethod: string;

    @Column({ type: "varchar", length: 200, nullable: true })
    reason: string;

    @Column({ type: "varchar", length: 20, default: "pending" })
    status: string;

    @Column({ type: "varchar", length: 200, nullable: true })
    reviewComment: string;

    @ManyToOne(() => User, { nullable: true })
    reviewer: User;

    @Column({ nullable: true })
    reviewerId: number;

    @Column({ nullable: true })
    reviewedAt: Date;

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;
} 