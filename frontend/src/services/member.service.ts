import { Member, RechargeData, TransactionLog, PointsLog, MemberRecharge } from '../types/member';
import { api } from './api';

export class MemberService {
    static async getMembers(params?: any) {
        const response = await api.get('/members', { params });
        return response.data.data;
    }

    static async getMember(id: number) {
        const response = await api.get(`/members/${id}`);
        return response.data.data;
    }

    static async createMember(member: Partial<Member>) {
        const response = await api.post('/members', member);
        return response.data.data;
    }

    static async updateMember(id: number, member: Partial<Member>) {
        const response = await api.put(`/members/${id}`, member);
        return response.data.data;
    }

    static async deleteMember(id: number) {
        await api.delete(`/members/${id}`);
    }

    static async rechargeMember(id: number, data: RechargeData) {
        const response = await api.post(`/members/${id}/recharge`, data);
        return response.data.data;
    }

    static async getTransactions(id: number, params?: any) {
        const response = await api.get(`/members/${id}/transactions`, { params });
        return response.data;
    }

    static async getPointsLogs(id: number) {
        const response = await api.get(`/members/${id}/points-logs`);
        return response.data;
    }

    static async getRecharges(id: number) {
        const response = await api.get(`/members/${id}/recharges`);
        return response.data.data;
    }

    static async adjustPoints(id: number, data: any) {
        const response = await api.post(`/members/${id}/points/adjust`, data);
        return response.data.data;
    }

    static async adjustBalance(id: number, data: any) {
        const response = await api.post(`/members/${id}/balance`, data);
        return response.data.data;
    }

    static async getPendingMembers() {
        const response = await api.get(`/members?status=pending`);
        return response.data.data;
    }

    static async approveMember(id: number) {
        const response = await api.post(`/members/${id}/approve`);
        return response.data.data;
    }

    static async rejectMember(id: number, reason: string) {
        const response = await api.post(`/members/${id}/reject`, { reason });
        return response.data.data;
    }

    static async toggleMemberStatus(id: number, status: 'normal' | 'locked' | 'expired' | 'pending') {
        const response = await api.post(`/members/${id}/status`, { status });
        return response.data.data;
    }

    static async search(query: string): Promise<Member[]> {
        try {
            // 检查搜索查询是否为数字 (可能是会员ID或电话号码)
            const isNumeric = /^\d+$/.test(query);
            
            // 对于数字查询，添加额外的search参数而不是query
            // 这样后端会接收到正确的参数名
            const params = isNumeric 
                ? { search: query, status: 'normal' } // 只搜索状态为normal的会员
                : { query: query, status: 'normal' }; // 只搜索状态为normal的会员
                
            const response = await api.get(`/members/search`, { params });
            return response.data.data || [];
        } catch (error) {
            console.error('会员搜索失败:', error);
            // 返回空数组而不是抛出错误，防止UI崩溃
            return [];
        }
    }

    static async getMemberPurchaseStats(startDate?: string, endDate?: string, search?: string) {
        const params = { startDate, endDate, search };
        const response = await api.get(`/members/stats/purchase`, { params });
        return response.data.data || [];
    }

    static async getMemberBookPurchaseStats(memberId: number, startDate?: string, endDate?: string) {
        const params = { memberId, startDate, endDate };
        const response = await api.get(`/members/stats/books`, { params });
        return response.data;
    }
}