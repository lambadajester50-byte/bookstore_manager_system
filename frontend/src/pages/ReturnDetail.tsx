import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Card, Descriptions, Table, Spin, Space, message, Button, Tag } from 'antd';
import dayjs from 'dayjs';
import { formatAmount } from '../utils/format';
import { ReturnService } from '../services/return.service';
import { Return } from '../types/return';
import { BreadcrumbNav } from '../components/BreadcrumbNav';

const ReturnDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState<Return | null>(null);

    const columns = [
        {
            title: '商品名称',
            dataIndex: ['product', 'name'],
            key: 'productName',
            render: (_: any, record: any) => {
                // 获取商品信息，首先尝试直接关联的product，然后是saleItem的product
                const productName = record.product?.name || record.saleItem?.product?.name || '未知商品';
                const productCode = record.product?.code || record.saleItem?.product?.code || '';
                const productAuthor = record.product?.author || record.saleItem?.product?.author || '';
                const productPublisher = record.product?.publisher || record.saleItem?.product?.publisher || '';
                
                return (
                    <div>
                        <div><strong>{productName}</strong> {productCode && <span style={{ color: '#666', fontSize: '0.85em' }}>({productCode})</span>}</div>
                        {(productAuthor || productPublisher) && 
                            <div style={{ color: '#666', fontSize: '0.85em' }}>
                                {productAuthor && <span>作者: {productAuthor}</span>}
                                {productAuthor && productPublisher && <span> | </span>}
                                {productPublisher && <span>出版社: {productPublisher}</span>}
                            </div>
                        }
                    </div>
                );
            },
        },
        {
            title: '退货数量',
            dataIndex: 'quantity',
            key: 'quantity',
        },
        {
            title: '单价',
            dataIndex: 'unitPrice',
            key: 'unitPrice',
            render: (price: any) => formatAmount(price),
        },
        {
            title: '总价',
            dataIndex: 'totalPrice',
            key: 'totalPrice',
            render: (price: any) => formatAmount(price),
        },
        {
            title: '折扣金额',
            dataIndex: 'discountAmount',
            key: 'discountAmount',
            render: (amount: any) => formatAmount(amount),
        },
        {
            title: '实际金额',
            dataIndex: 'actualPrice',
            key: 'actualPrice',
            render: (price: any) => formatAmount(price),
        },
    ];

    const loadData = async () => {
        if (!id) return;
        setLoading(true);
        try {
            console.log(`开始获取退货详情，ID: ${id}`);
            const response = await ReturnService.getOne(parseInt(id));
            console.log('获取到的退货详情数据:', JSON.stringify(response, null, 2));
            
            // 处理不同格式的响应
            let returnData;
            if (response && response.data) {
                console.log('从response.data提取数据');
                returnData = response.data;
            } else if (response && response.success && response.success.data) {
                console.log('从response.success.data提取数据');
                returnData = response.success.data;
            } else {
                console.log('直接使用response作为数据');
                returnData = response;
            }
            
            // 确保items是数组
            if (returnData && !Array.isArray(returnData.items)) {
                console.log('items不是数组，设置为空数组');
                returnData.items = [];
            }
            
            console.log('处理后的退货详情数据:', JSON.stringify(returnData, null, 2));
            setData(returnData);
        } catch (error: any) {
            console.error('加载退货详情失败:', error);
            message.error(error.message || '加载退货详情失败');
            setData(null);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, [id]);

    if (loading) {
        return (
            <div style={{ textAlign: 'center', padding: '50px' }}>
                <Spin size="large" />
            </div>
        );
    }

    if (!data) {
        return null;
    }

    const breadcrumbItems = [
        {
            path: '/returns',
            name: '退货管理'
        },
        {
            path: `/returns/${id}`,
            name: `退货详情 (${data.returnNumber})`
        }
    ];

    return (
        <div>
            <BreadcrumbNav items={breadcrumbItems} showHomeItem={true} />
            
            <Space direction="vertical" size="large" style={{ width: '100%' }}>
                <Card 
                    title="退货基本信息"
                    extra={
                        data.sale?.id && (
                            <Button type="link">
                                <Link to={`/sales/${data.sale.id}`}>查看原订单</Link>
                            </Button>
                        )
                    }
                >
                    <Descriptions column={2}>
                        <Descriptions.Item label="退货单号">{data.returnNumber}</Descriptions.Item>
                        <Descriptions.Item label="关联销售单号">
                            {data.sale?.orderNumber ? (
                                <Link to={`/sales/${data.sale.id}`}>{data.sale.orderNumber}</Link>
                            ) : '-'}
                        </Descriptions.Item>
                        <Descriptions.Item label="退款金额">{formatAmount(data.totalAmount)}</Descriptions.Item>
                        <Descriptions.Item label="退款方式">{
                            !data.refundMethod ? '-' :
                            {
                                'cash': '现金',
                                'balance': '余额',
                                'card': '银行卡',
                                'wechat': '微信',
                                'alipay': '支付宝'
                            }[data.refundMethod] || data.refundMethod
                        }</Descriptions.Item>
                        {(data.refundBalance ?? 0) > 0 && (
                            <Descriptions.Item label="退回余额">{formatAmount(data.refundBalance)}</Descriptions.Item>
                        )}
                        {(data.deductedPoints ?? 0) > 0 && (
                            <Descriptions.Item label="扣减积分">{data.deductedPoints}</Descriptions.Item>
                        )}
                        <Descriptions.Item label="退货原因">{data.reason}</Descriptions.Item>
                        <Descriptions.Item label="状态">{
                            data.status === 'completed' ? '已完成' : data.status
                        }</Descriptions.Item>
                        <Descriptions.Item label="操作员">{data.operator?.username || '未知'}</Descriptions.Item>
                        <Descriptions.Item label="创建时间">
                            {dayjs(data.createdAt).format('YYYY-MM-DD HH:mm:ss')}
                        </Descriptions.Item>
                    </Descriptions>
                </Card>

                <Card title="退货商品明细">
                    <Table
                        columns={columns}
                        dataSource={data && Array.isArray(data.items) ? data.items : []}
                        rowKey="id"
                        pagination={false}
                    />
                </Card>
            </Space>
        </div>
    );
};

export default ReturnDetail; 