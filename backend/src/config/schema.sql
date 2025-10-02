-- 创建数据库
DROP DATABASE IF EXISTS bookstore;
CREATE DATABASE bookstore;
USE bookstore;

-- 创建用户表
CREATE TABLE user (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    realName VARCHAR(50),
    role ENUM('admin', 'operator', 'customer') NOT NULL,
    isActive BOOLEAN DEFAULT true,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 创建会员组表
CREATE TABLE member_group (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL UNIQUE,
    discount DECIMAL(4,2) NOT NULL DEFAULT 1.00,
    pointsRate DECIMAL(4,2) NOT NULL DEFAULT 1.00,
    description TEXT,
    isDefault BOOLEAN DEFAULT false,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 创建会员表
CREATE TABLE member (
    id INT PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    idNumber VARCHAR(18),
    phone VARCHAR(20),
    email VARCHAR(100),
    address VARCHAR(200),
    groupId INT,
    balance DECIMAL(10,2) DEFAULT 0.00,
    points INT DEFAULT 0,
    validUntil DATETIME DEFAULT CURRENT_TIMESTAMP,
    status ENUM('normal', 'locked', 'expired', 'pending') DEFAULT 'normal',
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (id) REFERENCES user(id),
    FOREIGN KEY (groupId) REFERENCES member_group(id)
);

-- 创建商品表
CREATE TABLE product (
    id INT PRIMARY KEY AUTO_INCREMENT,
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    category ENUM('literature', 'technology', 'education', 'economics', 'life', 'other') NOT NULL,
    author VARCHAR(100),
    publisher VARCHAR(100),
    publishDate DATE,
    isbn VARCHAR(20),
    unit VARCHAR(20) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    costPrice DECIMAL(10,2) NOT NULL,
    stock INT NOT NULL DEFAULT 0,
    alertStock INT DEFAULT 0,
    imageUrl VARCHAR(255),
    description TEXT,
    status ENUM('active', 'inactive') DEFAULT 'active',
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 创建销售表
CREATE TABLE sale (
    id INT PRIMARY KEY AUTO_INCREMENT,
    orderNumber VARCHAR(50) NOT NULL UNIQUE,
    memberId INT,
    totalAmount DECIMAL(10,2) NOT NULL,
    discountAmount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    actualAmount DECIMAL(10,2) NOT NULL,
    usedBalance DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    earnedPoints INT NOT NULL DEFAULT 0,
    paymentMethod ENUM('cash', 'card', 'wechat', 'alipay', 'balance') NOT NULL,
    operatorId INT NOT NULL,
    remark VARCHAR(255) DEFAULT NULL COMMENT '订单备注',
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (memberId) REFERENCES member(id),
    FOREIGN KEY (operatorId) REFERENCES user(id)
);

-- 创建销售明细表
CREATE TABLE sale_item (
    id INT PRIMARY KEY AUTO_INCREMENT,
    saleId INT NOT NULL,
    productId INT NOT NULL,
    quantity INT NOT NULL,
    unitPrice DECIMAL(10,2) NOT NULL,
    totalPrice DECIMAL(10,2) NOT NULL,
    discountAmount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    actualPrice DECIMAL(10,2) NOT NULL,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (saleId) REFERENCES sale(id),
    FOREIGN KEY (productId) REFERENCES product(id)
);

-- 创建退货表
CREATE TABLE `return` (
    id INT PRIMARY KEY AUTO_INCREMENT,
    returnNumber VARCHAR(50) NOT NULL UNIQUE,
    saleId INT NOT NULL,
    totalAmount DECIMAL(10,2) NOT NULL,
    refundAmount DECIMAL(10,2) NOT NULL,
    refundBalance DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    deductedPoints INT NOT NULL DEFAULT 0,
    refundMethod ENUM('cash', 'card', 'wechat', 'alipay', 'balance') NOT NULL,
    reason TEXT,
    operatorId INT NOT NULL,
    status ENUM('pending', 'approved', 'rejected', 'completed', 'cancelled') DEFAULT 'pending',
    reviewComment TEXT,
    reviewerId INT,
    reviewedAt DATETIME,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (saleId) REFERENCES sale(id),
    FOREIGN KEY (operatorId) REFERENCES user(id),
    FOREIGN KEY (reviewerId) REFERENCES user(id)
);

-- 创建退货明细表
CREATE TABLE return_item (
    id INT PRIMARY KEY AUTO_INCREMENT,
    returnId INT NOT NULL,
    saleItemId INT NOT NULL,
    productId INT NOT NULL,
    quantity INT NOT NULL,
    unitPrice DECIMAL(10,2) NOT NULL,
    totalPrice DECIMAL(10,2) NOT NULL,
    discountAmount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    actualPrice DECIMAL(10,2) NOT NULL,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (returnId) REFERENCES `return`(id),
    FOREIGN KEY (saleItemId) REFERENCES sale_item(id),
    FOREIGN KEY (productId) REFERENCES product(id)
);

-- 创建交易记录表
CREATE TABLE transaction_log (
    id INT PRIMARY KEY AUTO_INCREMENT,
    memberId INT NOT NULL,
    type ENUM('recharge', 'consume', 'refund') NOT NULL DEFAULT 'recharge',
    amount DECIMAL(10,2) NOT NULL,
    balanceBefore DECIMAL(10,2) NOT NULL,
    balanceAfter DECIMAL(10,2) NOT NULL,
    relatedOrder VARCHAR(50),
    remark VARCHAR(200),
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (memberId) REFERENCES member(id)
);

-- 创建积分记录表
CREATE TABLE points_log (
    id INT PRIMARY KEY AUTO_INCREMENT,
    memberId INT NOT NULL,
    type ENUM('earn', 'use', 'adjust') NOT NULL DEFAULT 'earn',
    points INT NOT NULL,
    pointsBefore INT NOT NULL,
    pointsAfter INT NOT NULL,
    relatedOrder VARCHAR(50),
    reason VARCHAR(200),
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (memberId) REFERENCES member(id)
);

INSERT INTO user (id, username, password, realName, role, isActive) VALUES 
-- 管理员用户 (密码: admin123)
(1, 'admin', 'admin123', '系统管理员', 'admin', 1);
