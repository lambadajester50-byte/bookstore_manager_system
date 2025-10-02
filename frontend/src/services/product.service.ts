import axios from '../utils/axios';
import { Product, ProductFormData, StockAdjustmentData, StockLog } from '../types/product';

const API_URL = '/api/products';

export const ProductService = {
    // 获取所有商品
    getAll: async (params?: any) => {
        const response = await axios.get(API_URL, { params });
        return response.data.data as Product[];
    },

    // 搜索商品
    search: async (query: string) => {
        const response = await axios.get(`${API_URL}`, { 
            params: { search: query } 
        });
        return response.data.data as Product[];
    },

    // 获取商品列表
    getProducts: async (params?: {
        search?: string;
        category?: string;
        status?: string;
        lowStock?: boolean;
    }) => {
        const response = await axios.get(API_URL, { params });
        return response.data.data as Product[];
    },

    // 获取单个商品
    getProduct: async (id: number) => {
        const response = await axios.get(`${API_URL}/${id}`);
        return response.data.data as Product;
    },

    // 创建商品
    createProduct: async (data: ProductFormData) => {
        const response = await axios.post(API_URL, data);
        return response.data.data as Product;
    },

    // 更新商品
    updateProduct: async (id: number, data: Partial<ProductFormData>) => {
        const response = await axios.patch(`${API_URL}/${id}`, data);
        return response.data.data as Product;
    },

    // 调整库存
    adjustStock: async (id: number, data: StockAdjustmentData) => {
        try {
            const response = await axios.patch(`${API_URL}/${id}/stock`, {
                quantity: Number(data.quantity),
                type: data.type,
                remark: data.remark || ''
            });
            return response.data.data as { product: Product; stockLog: StockLog };
        } catch (error: any) {
            console.error('库存调整请求失败:', error);
            if (error.response?.data?.message) {
                throw new Error(error.response.data.message);
            }
            throw error;
        }
    },

    // 切换商品状态（启用/停用）
    toggleProductStatus: async (id: number, status: 'active' | 'inactive') => {
        const response = await axios.patch(`${API_URL}/${id}/status`, { status });
        return response.data.data as Product;
    },

    // 获取商品的库存日志
    getProductStockLogs: async (id: number) => {
        const response = await axios.get(`/api/stock-logs/product/${id}`);
        return response.data.data as StockLog[];
    },

    // 获取所有库存日志
    getStockLogs: async (params?: {
        productId?: number;
        type?: string;
        startDate?: string;
        endDate?: string;
        relatedOrder?: string;
    }) => {
        const response = await axios.get('/api/stock-logs', { params });
        return response.data.data as StockLog[];
    },

    // 获取产品销售统计数据
    getSalesStats: async (params?: {
        startDate?: string | null;
        endDate?: string | null;
        category?: string;
        search?: string;
    }) => {
        try {
            // 过滤掉null值
            const filteredParams = Object.fromEntries(
                Object.entries(params || {})
                    .filter(([_, value]) => value !== null && value !== undefined)
            );
            
            const response = await axios.get(`${API_URL}/stats/sales`, { params: filteredParams });
            return response.data.data || [];
        } catch (error) {
            console.error('获取产品销售统计失败:', error);
            throw error;
        }
    },

    // 上传商品图片
    uploadImage: async (id: number, file: File): Promise<string> => {
        try {
            // 将文件转换为Base64
            const reader = new FileReader();
            const imageDataPromise = new Promise<string>((resolve, reject) => {
                reader.onload = () => resolve(reader.result as string);
                reader.onerror = () => reject(new Error('文件读取失败'));
                reader.readAsDataURL(file);
            });

            const imageData = await imageDataPromise;
            
            const response = await axios.post(`/api/images/products/${id}/image`, {
                imageData,
                filename: file.name
            });
            
            return response.data.data.imageUrl;
        } catch (error) {
            console.error('上传商品图片失败:', error);
            throw error;
        }
    },
    
    // 删除商品图片
    deleteImage: async (id: number): Promise<void> => {
        try {
            await axios.delete(`/api/images/products/${id}/image`);
        } catch (error) {
            console.error('删除商品图片失败:', error);
            throw error;
        }
    }
}; 