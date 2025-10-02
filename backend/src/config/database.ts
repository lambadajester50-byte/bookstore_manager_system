import { DataSource } from "typeorm";
import { config } from "dotenv";
import { User } from "../entities/User";
import { Member } from "../entities/Member";
import { MemberGroup } from "../entities/MemberGroup";
import { Sale } from "../entities/Sale";
import { SaleItem } from "../entities/SaleItem";
import { Return } from "../entities/Return";
import { ReturnItem } from "../entities/ReturnItem";
import { Product } from "../entities/Product";
import { StockLog } from "../entities/StockLog";
import { TransactionLog } from "../entities/TransactionLog";
import { PointsLog } from "../entities/PointsLog";

config();

// 打印数据库配置信息（不包含敏感信息）
console.log("数据库配置信息:");
console.log("Host:", process.env.DB_HOST || "localhost");
console.log("Port:", process.env.DB_PORT || "3306");
console.log("Database:", process.env.DB_DATABASE || "bookstore");
console.log("Username:", process.env.DB_USERNAME || "root");

export const AppDataSource = new DataSource({
    type: "mysql",
    host: process.env.DB_HOST || "localhost",
    port: parseInt(process.env.DB_PORT || "3306"),
    username: process.env.DB_USERNAME || "root",
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE || "bookstore",
    synchronize: true,
    logging: true,
    entities: [
        User,
        Member,
        MemberGroup,
        Sale,
        SaleItem,
        Return,
        ReturnItem,
        Product,
        StockLog,
        TransactionLog,
        PointsLog
    ],
    migrations: [],
    subscribers: [],
    connectTimeout: 60000,
    extra: {
        connectionLimit: 10
    },
    charset: "utf8mb4_unicode_ci"
}); 