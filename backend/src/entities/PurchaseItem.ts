import { Entity, PrimaryGeneratedColumn, Column, ManyToOne } from "typeorm";
import { Purchase } from "./Purchase";
import { Book } from "./Book";

@Entity()
export class PurchaseItem {
    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => Purchase, purchase => purchase.items)
    purchase: Purchase;

    @ManyToOne(() => Book, book => book.purchaseItems)
    book: Book;

    @Column()
    quantity: number;

    @Column("decimal", { precision: 10, scale: 2 })
    price: number;

    @Column("decimal", { precision: 10, scale: 2 })
    subtotal: number;
} 