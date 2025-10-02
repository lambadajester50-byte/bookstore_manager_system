import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, OneToMany } from "typeorm";
import { Member } from "./Member";
import { User } from "./User";
import { SaleItem } from "./SaleItem";

@Entity()
export class Sale {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ type: "varchar", length: 50, unique: true })
    orderNumber: string;

    @ManyToOne(() => Member, member => member.sales)
    member: Member;

    @Column({ nullable: true })
    memberId: number;

    @ManyToOne(() => User)
    operator: User;

    @Column()
    operatorId: number;

    @OneToMany(() => SaleItem, saleItem => saleItem.sale, { cascade: true })
    items: SaleItem[];

    @Column({ type: "decimal", precision: 10, scale: 2 })
    totalAmount: number;

    @Column({ type: "decimal", precision: 10, scale: 2 })
    actualAmount: number;

    @Column({ type: "decimal", precision: 10, scale: 2, default: 0 })
    discountAmount: number;

    @Column({ type: "int", default: 0 })
    earnedPoints: number;

    @Column({ type: "int", default: 0 })
    returnDeductedPoints: number;

    @Column({ type: "decimal", precision: 10, scale: 2, default: 0 })
    usedBalance: number;

    @Column({ 
        type: "enum", 
        enum: ["cash", "card", "wechat", "alipay", "balance"],
        default: "cash"
    })
    paymentMethod: string;

    @Column({ type: "varchar", length: 20, default: "completed" })
    status: string;

    @Column({ type: "varchar", length: 255, nullable: true })
    remark: string;

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;

    constructor() {
        this.id = 0;
        this.orderNumber = "";
        this.totalAmount = 0;
        this.actualAmount = 0;
        this.discountAmount = 0;
        this.earnedPoints = 0;
        this.returnDeductedPoints = 0;
        this.usedBalance = 0;
        this.status = "completed";
        this.remark = "";
        this.createdAt = new Date();
        this.updatedAt = new Date();
    }
} 