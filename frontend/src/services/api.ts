import axios from 'axios';
import { message } from 'antd';

const api = axios.create({
    baseURL: '/api',
    timeout: 10000,
    headers: {
        'Content-Type': 'application/json'
    }
});

// 请求拦截器
api.interceptors.request.use(
    (config) => {
        // 从localStorage获取token
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        console.error('请求拦截器错误:', error);
        return Promise.reject(error);
    }
);

// 响应拦截器
api.interceptors.response.use(
    (response) => {
        return response;
    },
    (error) => {
        console.error('API请求错误:', error);
        
        if (error.response) {
            const { status, data } = error.response;
            console.log('错误状态码:', status);
            console.log('错误响应数据:', data);
            
            // 处理特定状态码
            switch (status) {
                case 400:
                    // 不在这里显示错误消息，让具体业务组件处理
                    console.log('请求参数错误:', data.message);
                    break;
                case 401:
                    // 处理未授权错误
                    localStorage.removeItem('token');
                    message.error('用户未登录或会话已过期，请重新登录');
                    window.location.href = '/login';
                    break;
                case 403:
                    message.error('没有权限执行此操作');
                    break;
                case 404:
                    console.log('请求的资源不存在:', data.message);
                    break;
                case 500:
                    message.error('服务器内部错误，请稍后再试');
                    break;
                default:
                    // 其他错误不在这里处理，让具体业务组件处理
                    break;
            }
        } else if (error.request) {
            // 请求发出但没有收到响应
            console.error('请求超时或网络错误:', error.request);
            message.error('网络连接错误，请检查您的网络连接');
        } else {
            // 请求配置错误
            console.error('请求配置错误:', error.message);
        }
        
        return Promise.reject(error);
    }
);

export { api }; 