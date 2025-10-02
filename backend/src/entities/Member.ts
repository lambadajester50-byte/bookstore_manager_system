import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, OneToMany, JoinColumn, PrimaryColumn, OneToOne } from "typeorm";
import { MemberGroup } from "./MemberGroup";
import { Sale } from "./Sale";
import { TransactionLog } from "./TransactionLog";
import { PointsLog } from "./PointsLog";
import { User } from "./User";

@Entity("member")
export class Member {
    @PrimaryGeneratedColumn()
    id: number;

    @OneToOne(() => User)
    @JoinColumn({ name: "id" })
    user: User;

    @Column()
    name: string;

    @Column({ length: 18, nullable: true })
    idNumber: string;

    @Column({ nullable: true })
    phone: string;

    @Column({ nullable: true })
    email: string;

    @Column({ length: 200, nullable: true })
    address: string;

    @Column({ type: "decimal", precision: 10, scale: 2, default: 0 })
    balance: number;

    @Column({ default: 0 })
    points: number;

    @Column({ type: "date", nullable: true })
    validUntil: Date;

    @ManyToOne(() => MemberGroup)
    @JoinColumn({ name: "groupId" })
    group: MemberGroup;

    @Column()
    groupId: number;

    @Column({
        type: "enum",
        enum: ["normal", "locked", "expired", "pending"],
        default: "pending"
    })
    status: string;

    @Column({ nullable: true })
    remark: string;

    @OneToMany(() => Sale, sale => sale.member)
    sales: Sale[];

    @OneToMany(() => TransactionLog, transaction => transaction.member)
    transactions: TransactionLog[];

    @OneToMany(() => PointsLog, pointsLog => pointsLog.member)
    pointsLogs: PointsLog[];

    @CreateDateColumn()
    createdAt: Date;

    @UpdateDateColumn()
    updatedAt: Date;

    constructor() {
        this.id = 0;
        this.name = "";
        this.idNumber = "";
        this.phone = "";
        this.email = "";
        this.address = "";
        this.balance = 0;
        this.points = 0;
        this.groupId = 0;
        this.status = "pending";
        this.createdAt = new Date();
        this.updatedAt = new Date();
    }
} 