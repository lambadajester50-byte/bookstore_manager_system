import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from "typeorm";
import { Member } from "./Member";

@Entity("points_log")
export class PointsLog {
    @PrimaryGeneratedColumn()
    id: number;

    @ManyToOne(() => Member, member => member.pointsLogs)
    @JoinColumn({ name: "memberId" })
    member: Member;

    @Column()
    memberId: number;

    @Column({
        type: "enum",
        enum: ["earn", "use", "adjust"],
        default: "earn"
    })
    type: string;

    @Column()
    points: number;

    @Column()
    pointsBefore: number;

    @Column()
    pointsAfter: number;

    @Column({ nullable: true })
    relatedOrder: string;

    @Column({ nullable: true })
    reason: string;

    @CreateDateColumn()
    createdAt: Date;

    constructor() {
        this.id = 0;
        this.memberId = 0;
        this.type = "earn";
        this.points = 0;
        this.pointsBefore = 0;
        this.pointsAfter = 0;
        this.createdAt = new Date();
    }
} 