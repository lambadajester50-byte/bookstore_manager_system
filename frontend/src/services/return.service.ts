import axios from '../utils/axios';
import { ReturnFormData } from '../types/return';
import eventBus, { EventTypes } from '../utils/eventBus';

export class ReturnService {
  /**
   * 创建退货申请
   * @param data 退货数据
   * @returns 创建的退货记录
   */
  static async create(data: ReturnFormData): Promise<any> {
    try {
      console.log('发送退货申请请求:', JSON.stringify(data, null, 2));
      const response = await axios.post('/api/returns', data);
      
      // 成功创建退货申请后，发布相关事件以更新UI
      if (response.data) {
        console.log('退货申请创建成功，发布事件通知其他组件更新...');
        // 发布退货创建事件，触发仪表盘更新
        eventBus.publish(EventTypes.RETURN_CREATED, response.data.data || response.data);
        // 发布待处理项计数刷新事件，触发小红点更新
        eventBus.publish(EventTypes.PENDING_COUNTS_REFRESH);
        // 通知仪表盘刷新
        eventBus.publish(EventTypes.DASHBOARD_REFRESH);
      }
      
      return response.data;
    } catch (error: any) {
      // 增强错误日志，便于排查问题
      console.error('退货申请创建失败:', error);
      
      // 如果有响应数据，提供更详细的错误信息
      if (error.response) {
        const { status, data } = error.response;
        console.error(`服务器响应状态码: ${status}，错误信息:`, data);
        
        // 重新抛出错误，保持原始错误响应，以便调用方可以处理特定错误类型
        throw error;
      } else if (error.request) {
        // 请求已发出但没有收到响应
        console.error('服务器未响应请求:', error.request);
        throw new Error('服务器未响应，请检查网络连接后重试');
      } else {
        // 请求配置错误
        console.error('请求配置错误:', error.message);
        throw new Error(`退货申请创建失败: ${error.message}`);
      }
    }
  }

  /**
   * 获取所有退货记录
   * @param params 查询参数
   * @returns 退货记录列表
   */
  static async getAll(params?: any): Promise<any[]> {
    try {
      console.log('获取退货记录，参数:', params);
      const response = await axios.get('/api/returns', { params });
      console.log('获取退货记录响应:', response.data);
      
      // 处理不同格式的响应数据
      if (response.data && response.data.status === "success" && Array.isArray(response.data.data)) {
        // 格式1: { status: "success", data: [...] }
        return response.data.data;
      } else if (response.data && response.data.success === true && Array.isArray(response.data.data)) {
        // 格式2: { success: true, data: [...] }
        return response.data.data;
      } else if (Array.isArray(response.data)) {
        // 格式3: 直接返回数组
        return response.data;
      }
      
      // 无法识别的格式，记录错误并返回空数组
      console.error('无法识别的退货记录响应格式:', response.data);
      return [];
    } catch (error) {
      console.error('获取退货记录失败:', error);
      return [];
    }
  }

  /**
   * 获取单个退货记录详情
   * @param id 退货记录ID
   * @returns 退货记录详情
   */
  static async getOne(id: number): Promise<any> {
    try {
      console.log(`获取退货记录详情(ID: ${id})...`);
      const response = await axios.get(`/api/returns/${id}`);
      console.log(`获取退货记录详情响应数据:`, JSON.stringify(response.data, null, 2));
      
      // 处理不同格式的响应数据
      if (response.data && response.data.status === "success" && response.data.data) {
        // 格式1: { status: "success", data: {...} }
        console.log('使用格式1处理响应数据');
        return response.data.data;
      } else if (response.data && response.data.success === true && response.data.data) {
        // 格式2: { success: true, data: {...} }
        console.log('使用格式2处理响应数据');
        return response.data.data;
      } else if (response.data && typeof response.data === 'object' && !Array.isArray(response.data)) {
        // 格式3: 直接返回对象
        console.log('使用格式3处理响应数据');
        // 检查返回的对象是否包含必要的字段
        if (response.data.id && response.data.returnNumber) {
          return response.data;
        } else {
          console.error('返回的对象缺少必要字段:', response.data);
          throw new Error('获取退货记录详情失败: 响应数据缺少必要字段');
        }
      }
      
      // 无法识别的格式，记录错误
      console.error('无法识别的退货记录详情响应格式:', JSON.stringify(response.data, null, 2));
      // 尝试从任何格式中提取有效数据
      if (response.data && response.data.data) {
        console.log('尝试从data字段提取数据');
        return response.data.data;
      }
      
      if (response.data && !response.data.data) {
        console.log('尝试直接使用响应数据');
        return response.data;
      }
      
      throw new Error('获取退货记录详情失败: 响应格式不正确');
    } catch (error) {
      console.error(`获取退货记录详情(ID: ${id})失败:`, error);
      throw error;
    }
  }

  /**
   * 获取待审核的退货申请
   * @returns 待审核的退货申请列表
   */
  static async getPendingReturns(): Promise<any[]> {
    try {
      console.log('开始获取待审核退货申请列表...');
      
      // 使用简化的请求配置，避免不必要的自定义头
      const response = await axios.get('/api/returns/pending', { 
        timeout: 15000  // 仅保留超时时间
      });
      
      console.log('获取待审核退货申请响应状态:', response.status);
      
      // 响应成功但没有数据的处理
      if (!response.data) {
        console.warn('响应成功但没有数据');
        return [];
      }
      
      // 更完善的响应处理
      if (response.data.status === "success" && Array.isArray(response.data.data)) {
        console.log(`成功获取${response.data.data.length}条待审核退货申请`);
        return response.data.data;
      } else if (response.data.success === true && Array.isArray(response.data.data)) {
        console.log(`成功获取${response.data.data.length}条待审核退货申请`);
        return response.data.data;
      } else if (Array.isArray(response.data)) {
        console.log(`成功获取${response.data.length}条待审核退货申请`);
        return response.data;
      } else if (response.data.data && Array.isArray(response.data.data)) {
        // 额外检查data字段
        console.log(`从data字段获取${response.data.data.length}条待审核退货申请`);
        return response.data.data;
      } else {
        console.warn('返回数据结构不是预期的数组格式, 尝试返回空数组:', JSON.stringify(response.data));
        return [];
      }
    } catch (error: any) {
      console.error('获取待审核退货申请错误:', error);
      
      // 提供更详细的错误信息，帮助调试
      if (error.response) {
        console.error('响应状态:', error.response.status);
        console.error('响应数据:', JSON.stringify(error.response.data));
      } else if (error.request) {
        console.error('请求发送但没有收到响应');
        console.error('请求详情:', JSON.stringify(error.request));
      } else {
        console.error('请求配置错误:', error.message);
      }
      
      // 向上抛出错误，让调用者处理重试逻辑
      throw error;
    }
  }

  /**
   * 审核退货申请
   * @param id 退货记录ID
   * @param data 审核数据
   * @returns 更新后的退货记录
   */
  static async reviewReturn(id: number, data: { status: string; reviewComment: string }): Promise<any> {
    const response = await axios.post(`/api/returns/${id}/review`, data);
    return response.data;
  }

  /**
   * 获取销售订单的退货历史
   * @param saleId 销售订单ID
   * @returns 退货历史记录
   */
  static async getReturnHistoryBySale(saleId: number): Promise<any[]> {
    try {
      console.log(`获取销售订单(ID: ${saleId})的退货记录...`);
      const response = await axios.get(`/api/returns/by-sale/${saleId}`);
      
      // 处理返回数据
      if (Array.isArray(response.data)) {
        console.log(`成功获取 ${response.data.length} 条退货记录`);
        return response.data;
      } else if (response.data && response.data.data && Array.isArray(response.data.data)) {
        console.log(`成功获取 ${response.data.data.length} 条退货记录`);
        return response.data.data;
      } else {
        console.warn('返回数据格式不符合预期:', response.data);
        return [];
      }
    } catch (error) {
      console.error(`获取销售订单(ID: ${saleId})退货记录失败:`, error);
      // 返回空数组而不是抛出错误，以确保UI不会崩溃
      return [];
    }
  }

  /**
   * 获取会员的退货记录
   * @param memberId 会员ID
   * @returns 会员的退货记录列表
   */
  static async getMemberReturns(memberId: number): Promise<any[]> {
    try {
      console.log(`获取会员(ID: ${memberId})的退货记录...`);
      const response = await axios.get(`/api/returns/member/${memberId}`);
      console.log('会员退货记录响应数据:', JSON.stringify(response.data));

      // 确保正确处理响应数据
      if (response.data && response.data.data) {
        return response.data.data;
      } else if (response.data && response.data.success === true && Array.isArray(response.data.data)) {
        return response.data.data;
      } else if (Array.isArray(response.data)) {
        return response.data;
      }
      
      console.error('响应数据结构不符合预期:', response.data);
      return [];
    } catch (error) {
      console.error(`获取会员(ID: ${memberId})退货记录失败:`, error);
      return [];
    }
  }

  /**
   * 取消退货申请
   * @param id 退货记录ID
   * @returns 更新后的退货记录
   */
  static async cancelReturn(id: number): Promise<any> {
    const response = await axios.post(`/api/returns/${id}/cancel`);
    return response.data;
  }
}