import { User } from './user';
import { Product } from './product';

export interface Sale {
    id: number;
    orderNumber: string;
    member?: {
        id: number;
        name: string;
        phone: string;
    };
    totalAmount: number;
    discountAmount: number;
    actualAmount: number;
    paymentMethod: string;
    usedBalance: number;
    earnedPoints: number;
    remark?: string;
    operator?: {
        id: number;
        username: string;
    };
    createdAt: string;
    items: SaleItem[];
}

export interface SaleItem {
    id: number;
    product: {
        id: number;
        name: string;
        code: string;
        price: number;
    };
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    discountAmount: number;
    actualPrice: number;
    returnedQuantity?: number;
} 