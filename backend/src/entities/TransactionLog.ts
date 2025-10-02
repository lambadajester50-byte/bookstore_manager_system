import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from "typeorm";
import { Member } from "./Member";

@Entity("transaction_log")
export class TransactionLog {
    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => Member, member => member.transactions)
    @JoinColumn({ name: "memberId" })
    member: Member;

    @Column()
    memberId: number;

    @Column({
        type: "enum",
        enum: ["recharge", "consume", "refund"],
        default: "recharge"
    })
    type: string;

    @Column("decimal", { precision: 10, scale: 2 })
    amount: number;

    @Column("decimal", { precision: 10, scale: 2 })
    balanceBefore: number;

    @Column("decimal", { precision: 10, scale: 2 })
    balanceAfter: number;

    @Column({ nullable: true })
    relatedOrder: string;

    @Column({ nullable: true })
    remark: string;

    @CreateDateColumn()
    createdAt: Date;

    constructor() {
        this.id = 0;
        this.memberId = 0;
        this.type = "recharge";
        this.amount = 0;
        this.balanceBefore = 0;
        this.balanceAfter = 0;
        this.createdAt = new Date();
    }
} 