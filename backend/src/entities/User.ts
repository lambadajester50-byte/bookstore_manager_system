import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from "typeorm";

@Entity()
export class User {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ length: 50, unique: true })
    username: string;

    @Column()
    password: string;

    @Column({ length: 50 })
    realName: string;

    @Column({
        type: "enum",
        enum: ["admin", "operator", "customer"],
        default: "operator"
    })
    role: string = "operator";

    @Column({ default: true })
    isActive: boolean = true;

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;

    constructor() {
        this.id = 0;
        this.username = "";
        this.password = "";
        this.realName = "";
        this.createdAt = new Date();
        this.updatedAt = new Date();
    }
} 