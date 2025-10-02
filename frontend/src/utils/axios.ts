import axios from 'axios';
import { message } from 'antd';
import { smoothRedirect } from './navigation';

// 全局标志，用于防止多次重定向
let isRedirecting = false;

// 创建axios实例
const instance = axios.create({
    baseURL: 'http://localhost:3001', // 后端服务地址
    timeout: 10000,
    headers: {
        'Content-Type': 'application/json'
    },
    // 减少请求头大小
    maxContentLength: 20 * 1024 * 1024, // 20MB
    maxBodyLength: 20 * 1024 * 1024 // 20MB
});

// 请求拦截器
instance.interceptors.request.use(
    config => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    error => {
        console.error('请求发送失败:', error);
        message.error('请求发送失败');
        return Promise.reject(error);
    }
);

// 检查当前路径是否为公共路径
const isPublicPath = (path: string) => {
    return path === '/login' || 
           path === '/agreement' || 
           path === '/privacy' ||
           path.startsWith('/static/');
};

// 响应拦截器
instance.interceptors.response.use(
    response => {
        // 处理可能的decimal类型字段，确保它们在前端被正确解析为数字
        if (response.data?.data) {
            // 可能需要处理的decimal字段列表
            const decimalFields = ['balance', 'totalAmount', 'discountAmount', 'actualAmount', 'usedBalance', 'price', 'costPrice'];
            
            // 如果是数组，处理每个项目
            if (Array.isArray(response.data.data)) {
                response.data.data = response.data.data.map((item: any) => processDecimalFields(item, decimalFields));
            } 
            // 如果是单个对象，直接处理
            else if (typeof response.data.data === 'object') {
                response.data.data = processDecimalFields(response.data.data, decimalFields);
            }
        }
        
        // 注释掉自动显示成功消息的代码，让组件自己决定是否显示
        // 如果响应中包含成功消息，显示它
        // if (response.data?.message) {
        //     message.success(response.data.message);
        // }
        return response;
    },
    error => {
        console.error('请求错误:', error);
        
        if (error.response) {
            switch (error.response.status) {
                case 401:
                    // 区分登录失败和token过期的情况
                    // 如果是登录接口，直接返回错误，让登录页面处理
                    if (error.config.url === '/api/auth/login') {
                        // 不做全局处理，让登录页面自己处理错误
                        return Promise.reject(error);
                    }
                    
                    // 其他接口返回401，说明是token过期或无效
                    console.log('认证失败，准备重定向到登录页面');
                    
                    // 清除认证信息
                    localStorage.removeItem('token');
                    localStorage.removeItem('user');
                    localStorage.removeItem('member');
                    
                    // 确保只处理一次重定向，防止多个请求同时触发多次跳转
                    const currentPath = window.location.pathname;
                    
                    // 只有当前不在公共页面且未处于重定向过程中才进行重定向
                    if (!isPublicPath(currentPath) && !isRedirecting) {
                        console.log('设置重定向标志为true');
                        isRedirecting = true;
                        
                        message.error('登录已过期，请重新登录');
                        
                        // 使用带authRedirect参数的平滑导航
                        setTimeout(() => {
                            smoothRedirect('/login', true, true);
                            
                            // 在重定向之后，设置一个定时器，重置重定向标志
                            setTimeout(() => {
                                console.log('重置重定向标志为false');
                                isRedirecting = false;
                            }, 2000);
                        }, 100);
                    } else {
                        console.log('跳过重定向：当前路径=', currentPath, '重定向状态=', isRedirecting);
                    }
                    break;
                case 403:
                    // 不再全局处理403错误，让各组件自己处理
                    // 如果是登录或权限相关接口，直接返回错误，让组件处理
                    if (error.config.url === '/api/auth/login' || 
                        error.config.url?.includes('/auth/') || 
                        error.config.url?.includes('/members/')) {
                        console.log('403错误，将由组件处理:', error.config.url);
                        return Promise.reject(error);
                    }
                    
                    // 只有对普通操作的403才提示通用消息
                    message.error('没有权限执行此操作');
                    break;
                case 404:
                    message.error('请求的资源不存在');
                    break;
                case 431:
                    message.error('请求头字段过大');
                    break;
                case 500:
                    message.error('服务器错误，请稍后重试');
                    break;
                default:
                    message.error(error.response.data?.message || '请求失败');
            }
        } else if (error.request) {
            message.error('无法连接到服务器，请检查网络连接');
        } else {
            message.error('请求发送失败');
        }
        return Promise.reject(error);
    }
);

// 处理decimal字段的辅助函数
function processDecimalFields(obj: any, fields: string[]): any {
    if (!obj || typeof obj !== 'object') return obj;
    
    const result = { ...obj };
    
    // 处理主对象中的decimal字段
    fields.forEach(field => {
        if (field in result && result[field] !== null && result[field] !== undefined) {
            result[field] = parseFloat(Number(result[field]).toFixed(2));
        }
    });
    
    // 递归处理嵌套对象
    Object.keys(result).forEach(key => {
        if (typeof result[key] === 'object' && result[key] !== null) {
            if (Array.isArray(result[key])) {
                result[key] = result[key].map((item: any) => 
                    typeof item === 'object' ? processDecimalFields(item, fields) : item
                );
            } else {
                result[key] = processDecimalFields(result[key], fields);
            }
        }
    });
    
    return result;
}

export default instance; 