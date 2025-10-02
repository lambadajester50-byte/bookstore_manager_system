import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany } from "typeorm";
import { SaleItem } from "./SaleItem";
import { ReturnItem } from "./ReturnItem";
import { StockLog } from "./StockLog";

@Entity()
export class Product {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ length: 50, unique: true })
    code: string;

    @Column({ length: 100 })
    name: string;

    @Column({
        type: "enum",
        enum: ["literature", "technology", "education", "economics", "life", "other"]
    })
    category: string;

    @Column({ length: 100, nullable: true })
    author: string;

    @Column({ length: 100, nullable: true })
    publisher: string;
    
    @Column({ type: "date", nullable: true })
    publishDate: Date;
    
    @Column({ length: 20, nullable: true })
    isbn: string;

    @Column({ length: 20 })
    unit: string;

    @Column("decimal", { precision: 10, scale: 2 })
    price: number;

    @Column("decimal", { precision: 10, scale: 2 })
    costPrice: number;

    @Column({ default: 0 })
    stock: number;

    @Column({ default: 0 })
    alertStock: number;

    @Column({ length: 255, nullable: true })
    imageUrl: string;

    @Column({ type: "text", nullable: true })
    description: string;

    @Column({
        type: "enum",
        enum: ["active", "inactive"],
        default: "active"
    })
    status: string;

    @OneToMany(() => SaleItem, saleItem => saleItem.product)
    saleItems: SaleItem[];

    @OneToMany(() => ReturnItem, returnItem => returnItem.product)
    returnItems: ReturnItem[];

    @OneToMany(() => StockLog, stockLog => stockLog.product)
    stockLogs: StockLog[];

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;

    constructor() {
        this.id = 0;
        this.code = "";
        this.name = "";
        this.category = "";
        this.author = "";
        this.publisher = "";
        this.isbn = "";
        this.unit = "";
        this.price = 0;
        this.costPrice = 0;
        this.stock = 0;
        this.alertStock = 0;
        this.imageUrl = "";
        this.description = "";
        this.status = "active";
        this.createdAt = new Date();
        this.updatedAt = new Date();
    }
} 