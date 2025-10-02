import { Entity, PrimaryGeneratedColumn, Column, ManyToOne } from "typeorm";
import { Return } from "./Return";
import { SaleItem } from "./SaleItem";
import { Product } from "./Product";

@Entity()
export class ReturnItem {
    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => Return, return_ => return_.items)
    return: Return;

    @Column()
    returnId: number;

    @ManyToOne(() => SaleItem)
    saleItem: SaleItem;

    @Column()
    saleItemId: number;

    @ManyToOne(() => Product)
    product: Product;

    @Column()
    productId: number;

    @Column({ type: "int" })
    quantity: number;

    @Column({ type: "decimal", precision: 10, scale: 2 })
    unitPrice: number;

    @Column({ type: "decimal", precision: 10, scale: 2 })
    totalPrice: number;

    @Column({ type: "decimal", precision: 10, scale: 2, default: 0 })
    discountAmount: number;

    @Column({ type: "decimal", precision: 10, scale: 2 })
    actualPrice: number;
} 