import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, OneToMany } from "typeorm";
import { User } from "./User";
import { Publisher } from "./Publisher";
import { PurchaseItem } from "./PurchaseItem";

@Entity()
export class Purchase {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ length: 20, unique: true })
    serialNumber: string;

    @ManyToOne(() => Publisher)
    publisher: Publisher;

    @ManyToOne(() => User)
    operator: User;

    @Column("decimal", { precision: 10, scale: 2 })
    totalAmount: number;

    @OneToMany(() => PurchaseItem, purchaseItem => purchaseItem.purchase, { cascade: true })
    items: PurchaseItem[];

    @Column({
        type: "enum",
        enum: ["pending", "completed", "cancelled"],
        default: "pending"
    })
    status: string;

    @Column({ type: "text", nullable: true })
    notes: string;

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;
} 