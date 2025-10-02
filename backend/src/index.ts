import "reflect-metadata";
import express from "express";
import cors from "cors";
import { config } from "dotenv";
import { AppDataSource } from "./config/database";
import authRoutes from "./routes/auth.routes";
import userRoutes from "./routes/user.routes";
import memberRoutes from "./routes/member.routes";
import memberGroupRoutes from "./routes/memberGroup.routes";
import saleRoutes from "./routes/sale.routes";
import returnRoutes from "./routes/return.routes";
import productRoutes from "./routes/product.routes";
import imageRoutes from "./routes/image.routes";
import stockLogRoutes from "./routes/stockLog.routes";
import exportRoutes from "./routes/export.routes";
// import dashboardRoutes from "./routes/dashboard.routes";
import { errorHandler } from "./middlewares/error.middleware";
import { authMiddleware } from "./middlewares/auth.middleware";
import path from "path";

config();

const app = express();
const PORT = process.env.PORT || 3001;

// 设置请求头大小限制
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// 配置 CORS - 更宽松的配置
app.use(cors({
    origin: 'http://localhost:3000', // 指定前端地址而不是使用通配符
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Cache-Control', 'Pragma'],
    maxAge: 86400 // 预检请求缓存时间，单位为秒
}));

// 增加请求头大小限制的中间件
app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept, Cache-Control, Pragma');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Origin', 'http://localhost:3000');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    next();
});

// 设置静态文件服务
app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

// 添加请求日志中间件
app.use((req, res, next) => {
  // 打印请求路径和方法
  console.log(`\n=========================================`);
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  console.log(`全路径: ${req.originalUrl}`);
  console.log(`请求参数: ${JSON.stringify(req.params)}`);
  console.log(`查询参数: ${JSON.stringify(req.query)}`);
  console.log(`=========================================\n`);
  
  // 克隆请求体以避免修改原始请求
  const requestBody = JSON.parse(JSON.stringify(req.body || {}));
  
  // 如果请求体中有敏感信息，在日志中隐藏它
  if (requestBody.password) {
    requestBody.password = '[REDACTED]';
  }
  
  if (Object.keys(requestBody).length > 0) {
    console.log('Request body:', JSON.stringify(requestBody, null, 2));
  }
  
  // 捕获响应
  const originalSend = res.send;
  res.send = function(body) {
    // 记录响应，但对于大型响应只记录状态
    let logBody = body;
    try {
      if (typeof body === 'string' && body.length > 500) {
        const parsedBody = JSON.parse(body);
        logBody = {
          status: parsedBody.status,
          message: parsedBody.message,
          responseSize: body.length,
          note: '大型响应被截断'
        };
      }
      console.log(`[${new Date().toISOString()}] Response ${res.statusCode}:`, 
                 typeof logBody === 'string' && logBody.length > 100 
                    ? `${logBody.substring(0, 100)}... (truncated)` 
                    : logBody);
    } catch (e) {
      console.log(`[${new Date().toISOString()}] Response ${res.statusCode}: [无法记录响应体]`);
    }
    return originalSend.call(this, body);
  };
  
  next();
});

// 路由
app.use("/api/auth", authRoutes);
app.use("/api/users", authMiddleware, userRoutes);
app.use("/api/members", authMiddleware, memberRoutes);
app.use("/api/member-groups", authMiddleware, memberGroupRoutes);
app.use("/api/sales", authMiddleware, saleRoutes);
app.use("/api/returns", authMiddleware, returnRoutes);
app.use("/api/products", authMiddleware, productRoutes);
app.use("/api/images", imageRoutes);
app.use("/api/stock-logs", authMiddleware, stockLogRoutes);
app.use("/api/export", exportRoutes);
// app.use("/api/dashboard", dashboardRoutes);

// 错误处理中间件
app.use(errorHandler);

// 启动数据库连接和服务器
AppDataSource.initialize()
    .then(() => {
        console.log("数据库连接成功");
        app.listen(PORT, () => {
            console.log(`服务器运行在端口 ${PORT}`);
        });
    })
    .catch((error) => {
        console.error("数据库连接失败:", error);
    }); 