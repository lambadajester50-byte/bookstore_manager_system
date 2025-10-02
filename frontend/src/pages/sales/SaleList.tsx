import React from 'react';
import { Space, Button } from 'antd';
import dayjs from 'dayjs';
import { formatAmount } from '../../utils/format';
import { Sale } from '../../types/sale';

const handleView = (record: Sale) => {
    // 实现查看详情逻辑
};

const handleReturn = (record: Sale) => {
    // 实现退货逻辑
};

const columns = [
    {
        title: '订单号',
        dataIndex: 'orderNumber',
        key: 'orderNumber',
    },
    {
        title: '会员',
        dataIndex: ['member', 'name'],
        key: 'memberName',
        render: (text: string, record: any) => record.member ? record.member.name : '非会员',
    },
    {
        title: '总金额',
        dataIndex: 'totalAmount',
        key: 'totalAmount',
        render: (amount: number) => formatAmount(amount),
    },
    {
        title: '折扣金额',
        dataIndex: 'discountAmount',
        key: 'discountAmount',
        render: (amount: number) => formatAmount(amount),
    },
    {
        title: '实付金额',
        dataIndex: 'actualAmount',
        key: 'actualAmount',
        render: (amount: number, record: any) => {
            if (amount === 0 && record.usedBalance > 0) {
                return formatAmount(record.totalAmount - record.discountAmount);
            }
            return formatAmount(amount);
        },
    },
    {
        title: '支付方式',
        dataIndex: 'paymentMethod',
        key: 'paymentMethod',
        render: (method: string, record: any) => {
            const methods = [];
            if (record.usedBalance > 0) {
                methods.push(`余额(¥${Number(record.usedBalance).toFixed(2)})`);
            }
            if (method !== 'balance') {
                methods.push({
                    cash: '现金',
                    card: '刷卡',
                    wechat: '微信',
                    alipay: '支付宝'
                }[method] || method);
            }
            return methods.join(' + ');
        }
    },
    {
        title: '获得积分',
        dataIndex: 'earnedPoints',
        key: 'earnedPoints',
    },
    {
        title: '操作员',
        dataIndex: ['operator', 'username'],
        key: 'operator',
        render: (text: string) => text || '未知',
    },
    {
        title: '创建时间',
        dataIndex: 'createdAt',
        key: 'createdAt',
        render: (date: string) => dayjs(date).format('YYYY-MM-DD HH:mm:ss'),
    },
    {
        title: '操作',
        key: 'action',
        render: (_: any, record: Sale) => (
            <Space>
                <Button type="link" onClick={() => handleView(record)}>
                    查看
                </Button>
                <Button type="link" onClick={() => handleReturn(record)}>
                    退货
                </Button>
            </Space>
        ),
    },
]; 