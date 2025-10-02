export interface Member {
    id: number;
    name: string;
    phone?: string;
    email: string;
    balance: number;
    points: number;
    groupId: number;
    group?: MemberGroup;
    status: 'normal' | 'locked' | 'expired' | 'pending';
    validUntil?: Date;
    remark?: string;
    createdAt: Date;
    transactions?: TransactionLog[];
    pointsLogs?: PointsLog[];
    recharges?: MemberRecharge[];
}

export interface MemberGroup {
    id: number;
    name: string;
    description?: string;
    discount: number;
    pointsRate: number;
    createdAt: Date;
}

export interface MemberFormData {
    name: string;
    idNumber: string;
    phone: string;
    email: string;
    address?: string;
    groupId: number;
    validUntil: string;
    balance?: number;
    points?: number;
    password?: string;
}

export interface RechargeData {
    amount: number;
    paymentMethod: 'cash' | 'card' | 'wechat' | 'alipay';
    remark?: string;
}

export interface PointsAdjustmentData {
    points: number;
    type: 'add' | 'deduct';
    reason: string;
}

export interface TransactionLog {
    id: number;
    memberId: number;
    member?: Member;
    type: 'recharge' | 'consume' | 'refund';
    amount: number;
    balanceBefore: number;
    balanceAfter: number;
    relatedOrder?: string;
    remark?: string;
    createdAt: Date;
}

export interface PointsLog {
    id: number;
    memberId: number;
    member?: Member;
    type: 'earn' | 'use' | 'adjust';
    points: number;
    pointsBefore: number;
    pointsAfter: number;
    relatedOrder?: string;
    reason?: string;
    createdAt: Date;
}

export interface MemberRecharge {
    id: number;
    memberId: number;
    member?: Member;
    amount: number;
    balanceBefore: number;
    balanceAfter: number;
    paymentMethod: 'cash' | 'card' | 'wechat' | 'alipay';
    note?: string;
    operatorId?: number;
    operator?: User;
    createdAt: Date;
}

export interface User {
    id: number;
    username: string;
    name: string;
    role: string;
    createdAt: Date;
}

// 会员消费统计
export interface MemberPurchaseStat {
    memberId: number;
    memberName: string;
    phone: string;
    memberGroup: string;
    orderCount: number;
    totalSpent: number;
    totalPoints: number;
    totalBooks: number;
}

// 会员购书详情统计
export interface MemberBookPurchaseStat {
    productId: number;
    productName: string;
    productCode: string;
    author: string;
    category: string;
    quantity: number;
    totalSpent: number;
} 