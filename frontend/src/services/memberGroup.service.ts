import { MemberGroup } from '../types/member';
import { api } from './api';

export class MemberGroupService {
    static async getMemberGroups() {
        const response = await api.get('/member-groups');
        return response.data.data;
    }

    static async getMemberGroup(id: number) {
        const response = await api.get(`/member-groups/${id}`);
        return response.data.data;
    }

    static async createMemberGroup(group: Partial<MemberGroup>) {
        const response = await api.post('/member-groups', group);
        return response.data.data;
    }

    static async updateMemberGroup(id: number, group: Partial<MemberGroup>) {
        const response = await api.put(`/member-groups/${id}`, group);
        return response.data.data;
    }

    static async deleteMemberGroup(id: number) {
        await api.delete(`/member-groups/${id}`);
    }
} 