import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany } from "typeorm";
import { Book } from "./Book";

@Entity()
export class Publisher {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ length: 100, unique: true })
    name: string;

    @Column({ length: 200 })
    address: string;

    @Column({ length: 50 })
    contact: string;

    @Column({ length: 20 })
    phone: string;

    @Column({ length: 100, nullable: true })
    email: string;

    @Column({ type: "text", nullable: true })
    description: string;

    @OneToMany(() => Book, book => book.publisher)
    books: Book[];

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;
} 