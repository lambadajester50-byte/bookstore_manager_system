import axios from '../utils/axios';
import { User } from '../types/user';

export class UserService {
  /**
   * 获取用户信息
   */
  static async getUserInfo(userId: string) {
    try {
      const response = await axios.get(`/api/users/${userId}`);
      return response.data;
    } catch (error) {
      console.error('获取用户信息失败:', error);
      throw error;
    }
  }

  /**
   * 更新用户信息
   */
  static async updateUserInfo(userId: string, data: Partial<User>) {
    try {
      const response = await axios.put(`/api/users/${userId}`, data);
      return response.data;
    } catch (error) {
      console.error('更新用户信息失败:', error);
      throw error;
    }
  }

  /**
   * 获取用户列表
   */
  static async getUserList(params?: any) {
    try {
      const response = await axios.get('/api/users', { params });
      return response.data;
    } catch (error) {
      console.error('获取用户列表失败:', error);
      throw error;
    }
  }
} 