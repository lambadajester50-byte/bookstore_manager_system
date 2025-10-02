import axios from '../utils/axios';
import { LoginData } from '../types/auth';
import { smoothRedirect } from '../utils/navigation';

export interface RegisterData {
    username: string;
    password: string;
    name: string;
    idNumber: string;
    phone: string;
    email: string;
    address?: string;
    agreement: boolean;
}

export interface ResetPasswordData {
    email: string;
    verificationCode: string;
    newPassword: string;
}

export class AuthService {
    static async login(data: LoginData) {
        try {
            console.log('发送登录请求:', data);
            const response = await axios.post('/api/auth/login', data);
            console.log('登录响应:', response.data);
            
            if (response.data && response.data.data && response.data.data.token) {
                // 存储token和用户信息
                localStorage.setItem('token', response.data.data.token);
                localStorage.setItem('user', JSON.stringify(response.data.data.user));
                
                // 如果是客户角色，存储会员信息
                if (response.data.data.user.role === 'customer' && response.data.data.member) {
                    localStorage.setItem('member', JSON.stringify(response.data.data.member));
                }
                
                console.log('Token和用户信息已存储');
                return response.data;
            } else {
                console.error('响应中没有token:', response.data);
                throw new Error('登录响应格式错误');
            }
        } catch (error) {
            console.error('登录请求失败:', error);
            throw error;
        }
    }

    static async register(data: RegisterData) {
        try {
            console.log('发送注册请求:', data);
            const response = await axios.post('/api/auth/register', data);
            console.log('注册响应:', response.data);
            return response.data;
        } catch (error) {
            console.error('注册请求失败:', error);
            throw error;
        }
    }

    static async resetPassword(data: ResetPasswordData) {
        try {
            console.log('发送重置密码请求:', data);
            const response = await axios.post('/api/auth/reset-password', data);
            console.log('重置密码响应:', response.data);
            return response.data;
        } catch (error) {
            console.error('重置密码请求失败:', error);
            throw error;
        }
    }

    static async sendVerificationCode(email: string) {
        try {
            console.log('发送验证码请求:', email);
            // 增加超时时间到30秒，邮件发送可能需要更长时间
            const response = await axios.post('/api/auth/send-verification-code', { email }, {
                timeout: 30000 // 30秒超时
            });
            console.log('发送验证码响应:', response.data);
            return response.data;
        } catch (error: any) {
            console.error('发送验证码请求失败:', error);
            
            // 根据错误类型提供更友好的错误信息
            if (error.code === 'ECONNABORTED') {
                throw new Error('发送验证码请求超时，请检查网络连接或稍后重试');
            } else if (error.response) {
                // 服务器返回了错误响应
                throw error;
            } else if (error.request) {
                // 请求已发送但没有收到响应
                throw new Error('服务器无响应，请检查后端服务是否正常运行');
            } else {
                // 设置请求时发生错误
                throw error;
            }
        }
    }

    static async changePassword(oldPassword: string, newPassword: string) {
        try {
            const response = await axios.post('/api/auth/change-password', {
                currentPassword: oldPassword,
                newPassword
            });
            return response.data;
        } catch (error) {
            throw error;
        }
    }

    static logout(redirect: boolean = true) {
        // 清除本地存储中的认证信息
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        localStorage.removeItem('member');
        
        // 如果需要重定向到登录页面，使用平滑导航
        if (redirect) {
            smoothRedirect('/login', true);
        }
        
        // 返回退出成功的状态
        return true;
    }

    static getCurrentUser() {
        const userStr = localStorage.getItem('user');
        if (userStr) {
            try {
                return JSON.parse(userStr);
            } catch (e) {
                console.error('解析用户信息失败:', e);
                return null;
            }
        }
        return null;
    }
    
    static getCurrentMember() {
        const memberStr = localStorage.getItem('member');
        if (memberStr) {
            try {
                return JSON.parse(memberStr);
            } catch (e) {
                console.error('解析会员信息失败:', e);
                return null;
            }
        }
        return null;
    }

    static isAuthenticated() {
        // 对于公共页面，始终返回已认证，以避免重定向
        const currentPath = window.location.pathname;
        if (currentPath === '/agreement' || currentPath === '/privacy') {
            return true;
        }
        
        const token = localStorage.getItem('token');
        const user = this.getCurrentUser();
        return !!token && !!user;
    }

    static async updateUserInfo(data: any) {
        try {
            let response: any = null;
            let username = null;

            // 如果修改了用户名
            if (data.username) {
                // 调用更新用户名的API
                const usernameResponse = await axios.post('/api/auth/update-username', {
                    newUsername: data.username
                });
                response = usernameResponse;
                username = data.username;
            }

            // 如果修改了密码
            if (data.oldPassword && data.password) {
                // 调用修改密码的API
                const passwordResponse = await axios.post('/api/auth/change-password', {
                    currentPassword: data.oldPassword,
                    newPassword: data.password
                });
                response = passwordResponse;
            }

            // 如果至少有一个API调用成功
            if (response && response.data) {
                // 如果修改了用户名，更新本地存储
                if (username) {
                    const currentUser = this.getCurrentUser();
                    if (currentUser) {
                        currentUser.username = username;
                        localStorage.setItem('user', JSON.stringify(currentUser));
                    }
                }
                
                return {
                    success: true,
                    message: '个人信息更新成功',
                    data: response.data
                };
            } else {
                return {
                    success: false,
                    message: '没有提供任何需要更新的信息'
                };
            }
        } catch (error) {
            console.error('更新用户信息失败:', error);
            throw error;
        }
    }
} 