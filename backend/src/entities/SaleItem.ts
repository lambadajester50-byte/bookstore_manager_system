import { Entity, PrimaryGeneratedColumn, Column, ManyToOne } from "typeorm";
import { Sale } from "./Sale";
import { Product } from "./Product";

@Entity()
export class SaleItem {
    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => Sale, sale => sale.items)
    sale: Sale;

    @Column()
    saleId: number;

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

    @Column({ type: "int", default: 0 })
    returnedQuantity: number;

    constructor() {
        this.id = 0;
        this.quantity = 0;
        this.unitPrice = 0;
        this.totalPrice = 0;
        this.discountAmount = 0;
        this.actualPrice = 0;
        this.returnedQuantity = 0;
    }
} 