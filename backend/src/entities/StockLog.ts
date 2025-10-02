import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from "typeorm";
import { Product } from "./Product";
import { User } from "./User";

@Entity()
export class StockLog {
    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => Product, product => product.stockLogs)
    @JoinColumn({ name: "productId" })
    product: Product;

    @Column()
    productId: number;

    @ManyToOne(() => User)
    @JoinColumn({ name: "operatorId" })
    operator: User;

    @Column()
    operatorId: number;

    @Column({
        type: "enum",
        enum: ["in", "out", "sale", "return"],
    })
    type: string;

    @Column()
    quantity: number;

    @Column()
    beforeStock: number;

    @Column()
    afterStock: number;

    @Column({ nullable: true })
    relatedOrder: string;

    @Column({ type: "text", nullable: true })
    remark: string;

    @CreateDateColumn()
    createdAt: Date;

    constructor() {
        this.id = 0;
        this.productId = 0;
        this.operatorId = 0;
        this.type = "in";
        this.quantity = 0;
        this.beforeStock = 0;
        this.afterStock = 0;
        this.relatedOrder = "";
        this.remark = "";
        this.createdAt = new Date();
    }
} 