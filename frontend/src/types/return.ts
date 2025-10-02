import { Sale, SaleItem } from './sale';
import { User } from './user';
import { Product } from './product';
import { Member } from './member';

/**
 * 退货项表单数据
 */
export interface ReturnItemFormData {
    saleItemId: number;
    quantity: number;
}

/**
 * 退货表单数据
 */
export interface ReturnFormData {
    saleId: number;
    items: ReturnItemFormData[];
    refundMethod: string;
    reason: string;
}

/**
 * 退货项
 */
export interface ReturnItem {
    id: number;
    product: Product;
    quantity: number;
    unitPrice: number;
    discountAmount: number;
    actualPrice: number;
    createdAt: string;
    updatedAt: string;
}

/**
 * 退货记录
 */
export interface Return {
    id: number;
    returnNumber: string;
    sale: Sale;
    operator: User;
    reviewer?: User;
    items: ReturnItem[];
    totalAmount: number;
    refundMethod: string;
    refundBalance?: number;
    deductedPoints?: number;
    reason: string;
    status: 'pending' | 'approved' | 'rejected' | 'completed';
    reviewComment?: string;
    reviewedAt?: string;
    createdAt: string;
    updatedAt: string;
}

/**
 * 退货审核数据
 */
export interface ReturnReviewData {
    status: 'approved' | 'rejected';
    reviewComment: string;
}

export interface ReturnQueryParams {
    startDate?: string;
    endDate?: string;
    saleOrderNumber?: string;
    returnNumber?: string;
    status?: string;
} 