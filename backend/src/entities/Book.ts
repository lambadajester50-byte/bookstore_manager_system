import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, OneToMany } from "typeorm";
import { Publisher } from "./Publisher";
import { SaleItem } from "./SaleItem";
import { PurchaseItem } from "./PurchaseItem";
import { ReturnItem } from "./ReturnItem";

@Entity()
export class Book {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ length: 13, unique: true })
    isbn: string;

    @Column({ length: 200 })
    title: string;

    @Column({ length: 100 })
    author: string;

    @ManyToOne(() => Publisher, publisher => publisher.books)
    publisher: Publisher;

    @Column("decimal", { precision: 10, scale: 2 })
    retailPrice: number;

    @Column("decimal", { precision: 10, scale: 2 })
    purchasePrice: number;

    @Column("decimal", { precision: 10, scale: 2 })
    minDiscountPrice: number;

    @Column({ default: 0 })
    stock: number;

    @Column({ type: "text", nullable: true })
    description: string;

    @OneToMany(() => SaleItem, saleItem => saleItem.product)
    saleItems: SaleItem[];

    @OneToMany(() => PurchaseItem, purchaseItem => purchaseItem.book)
    purchaseItems: PurchaseItem[];

    @OneToMany(() => ReturnItem, returnItem => returnItem.product)
    returnItems: ReturnItem[];

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;
} 