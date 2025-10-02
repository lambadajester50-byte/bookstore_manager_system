export interface Product {
    id: number;
    name: string;
    code: string;
    category: string;
    price: number;
    stock: number;
    alertStock?: number;
    status: string;
    description?: string;
    author?: string;
    publisher?: string;
    publishDate?: string;
    isbn?: string;
    costPrice?: number;
    unit?: string;
    imageUrl?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface StockLog {
    id: number;
    product: Product;
    operator: {
        id: number;
        username: string;
    };
    type: 'in' | 'out' | 'sale' | 'return';
    quantity: number;
    beforeStock: number;
    afterStock: number;
    remark?: string;
    relatedOrder?: string;
    createdAt: string;
}

export interface ProductFormData {
    name: string;
    code: string;
    description?: string;
    price: number;
    costPrice?: number;
    stock?: number;
    alertStock?: number;
    unit?: string;
    category?: string;
    author?: string;
    publisher?: string;
    publishDate?: any;
    isbn?: string;
    imageUrl?: string;
}

export interface StockAdjustmentData {
    quantity: number;
    type: 'in' | 'out';
    remark?: string;
}

// 产品销售统计接口
export interface ProductSalesStat {
    productId: number;
    productName: string;
    productCode: string;
    author: string | null;
    publisher: string | null;
    category: string;
    price: number;
    totalSold: number;
    netSold: number;  // 总销售量减去退货量
    totalRevenue: number;
} 