import axios from '../utils/axios';
import { Sale } from '../types/sale';

const API_URL = '/api/sales';

export const SaleService = {
    getAll: async (params?: any): Promise<Sale[]> => {
        console.log('SaleService.getAll 请求参数:', params);
        
        // 构建查询参数
        const queryParams = { ...params };
        
        // 发送请求
        try {
            const response = await axios.get(API_URL, { params: queryParams });
            console.log('SaleService.getAll 响应数据:', response.data);
            return response.data.data;
        } catch (error) {
            console.error('SaleService.getAll 请求失败:', error);
            throw error;
        }
    },

    getOne: async (id: number): Promise<Sale> => {
        const response = await axios.get(`${API_URL}/${id}`);
        return response.data.data;
    },

    create: async (data: any): Promise<Sale> => {
        const response = await axios.post(API_URL, data);
        return response.data.data;
    },

    // 获取指定操作员的销售数据
    getOperatorSales: async (operatorId: number, params?: any): Promise<any> => {
        try {
            const response = await axios.get(`${API_URL}/operator/${operatorId}`, { params });
            return response.data.data;
        } catch (error) {
            console.error('获取操作员销售数据失败:', error);
            throw error;
        }
    },

    // 获取所有操作员的销售统计
    getOperatorStats: async (params?: any): Promise<any[]> => {
        try {
            const response = await axios.get(`${API_URL}/operators/stats`, { params });
            return response.data.data;
        } catch (error) {
            console.error('获取操作员销售统计失败:', error);
            throw error;
        }
    },

    // 导出订单详情
    exportSaleDetail: async (id: number): Promise<void> => {
        try {
            // 使用blob响应类型直接下载文件
            const response = await axios.get(`/api/export/sale/${id}`, {
                responseType: 'blob'
            });
            
            // 创建一个Blob对象
            const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
            
            // 准备文件名
            const currentDate = new Date();
            const formattedDate = `${currentDate.getFullYear()}${String(currentDate.getMonth() + 1).padStart(2, '0')}${String(currentDate.getDate()).padStart(2, '0')}`;
            
            // 创建一个临时链接来下载文件
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `订单详情_${id}_${formattedDate}.csv`);
            document.body.appendChild(link);
            
            // 触发下载
            link.click();
            
            // 清理
            window.URL.revokeObjectURL(url);
            document.body.removeChild(link);
        } catch (error) {
            console.error('导出订单详情失败:', error);
            throw error;
        }
    },

    // 导出订单列表
    exportSalesList: async (params?: any): Promise<void> => {
        try {
            // 使用blob响应类型直接下载文件
            const response = await axios.get('/api/export/sales', {
                params,
                responseType: 'blob'
            });
            
            // 创建一个Blob对象
            const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
            
            // 准备文件名
            const currentDate = new Date();
            const formattedDate = `${currentDate.getFullYear()}${String(currentDate.getMonth() + 1).padStart(2, '0')}${String(currentDate.getDate()).padStart(2, '0')}`;
            
            // 添加日期范围到文件名（如果有）
            let dateRangeStr = '';
            if (params?.startDate && params?.endDate) {
                dateRangeStr = `_${params.startDate.replace(/-/g, '')}-${params.endDate.replace(/-/g, '')}`;
            }
            
            // 创建一个临时链接来下载文件
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `订单列表${dateRangeStr}_${formattedDate}.csv`);
            document.body.appendChild(link);
            
            // 触发下载
            link.click();
            
            // 清理
            window.URL.revokeObjectURL(url);
            document.body.removeChild(link);
        } catch (error) {
            console.error('导出订单列表失败:', error);
            throw error;
        }
    }
}; 