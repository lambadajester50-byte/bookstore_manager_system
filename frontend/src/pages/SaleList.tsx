import React, { useEffect, useState, useCallback } from 'react';
import { Table, Space, DatePicker, Input, Button, message, Card, Row, Col, Tag } from 'antd';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { PlusOutlined, DownloadOutlined } from '@ant-design/icons';
import { Sale } from '../types/sale';
import { SaleService } from '../services/sale.service';
import { formatAmount } from '../utils/format';
import { BreadcrumbNav } from '../components/BreadcrumbNav';
import { useNavigation } from '../hooks/useNavigation';

const { RangePicker } = DatePicker;

const SaleList: React.FC = () => {
    const navigate = useNavigate();
    const navigateTo = useNavigation();
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState<Sale[]>([]);
    const [searchParams, setSearchParams] = useState({
        startDate: '',
        endDate: '',
        orderNumber: '',
        memberName: ''
    });

    const columns = [
        {
            title: '订单号',
            dataIndex: 'orderNumber',
            key: 'orderNumber',
            render: (text: string) => text
        },
        {
            title: '订单状态',
            key: 'orderStatus',
            render: (_: any, record: any) => {
                // 检查是否所有商品都已退货
                const isFullyReturned = 
                    record.items?.length > 0 && 
                    record.items.every((item: any) => 
                        item.quantity > 0 && (item.returnedQuantity ?? 0) === item.quantity
                    );
                
                // 检查是否部分商品已退货
                const hasReturnedItems = 
                    !isFullyReturned && 
                    record.items?.some((item: any) => (item.returnedQuantity ?? 0) > 0);
                
                if (isFullyReturned) {
                    return <Tag color="red">已全部退货</Tag>;
                } else if (hasReturnedItems) {
                    return <Tag color="orange">部分退货</Tag>;
                } else {
                    return <Tag color="green">正常</Tag>;
                }
            }
        },
        {
            title: '会员',
            dataIndex: ['member', 'name'],
            key: 'memberName',
            render: (text: string) => text || '非会员'
        },
        {
            title: '总金额',
            dataIndex: 'totalAmount',
            key: 'totalAmount',
            render: (amount: any) => formatAmount(amount)
        },
        {
            title: '折扣金额',
            dataIndex: 'discountAmount',
            key: 'discountAmount',
            render: (amount: any) => formatAmount(amount)
        },
        {
            title: '实付金额',
            dataIndex: 'actualAmount',
            key: 'actualAmount',
            render: (amount: any) => formatAmount(amount)
        },
        {
            title: '支付方式',
            dataIndex: 'paymentMethod',
            key: 'paymentMethod',
            render: (method: string, record: any) => {
                if (!method) return '-';
                
                const methods = [];
                if (record.usedBalance && typeof record.usedBalance === 'number' && record.usedBalance > 0) {
                    methods.push(`余额(¥${Number(record.usedBalance).toFixed(2)})`);
                }
                
                if (method !== 'balance') {
                    const methodMap: {[key: string]: string} = {
                        'cash': '现金',
                        'card': '银行卡',
                        'wechat': '微信',
                        'alipay': '支付宝'
                    };
                    methods.push(methodMap[method] || method);
                }
                
                return methods.length > 0 ? methods.join(' + ') : '-';
            }
        },
        {
            title: '备注',
            dataIndex: 'remark',
            key: 'remark',
            ellipsis: true,
            render: (remark: string) => remark || '-'
        },
        {
            title: '创建时间',
            dataIndex: 'createdAt',
            key: 'createdAt',
            render: (date: string) => date ? dayjs(date).format('YYYY-MM-DD HH:mm:ss') : '-'
        },
        {
            title: '操作',
            key: 'action',
            render: (_: any, record: Sale) => (
                <Space size="middle">
                    <Button type="link" onClick={() => navigateTo(`/sales/${record.id}`)}>
                        查看详情
                    </Button>
                </Space>
            ),
        },
    ];

    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const result = await SaleService.getAll(searchParams);
            console.log('获取到的销售数据:', result);
            setData(result);
        } catch (error) {
            console.error('加载销售记录失败:', error);
            message.error('加载销售记录失败');
        } finally {
            setLoading(false);
        }
    }, [searchParams]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    // 处理导出订单列表
    const handleExportSales = async () => {
        try {
            await SaleService.exportSalesList(searchParams);
            message.success('已将"订单列表"保存到您的下载文件夹');
        } catch (error) {
            console.error('导出订单列表失败:', error);
            message.error('导出订单列表失败，请稍后重试');
        }
    };

    return (
        <>
            <BreadcrumbNav items={[
                { path: '/', name: '首页' },
                { path: '/sales', name: '订单管理' }
            ]} />
            <Card title="订单管理">
                <Row style={{ marginBottom: 16 }} justify="space-between">
                    <Col>
                        <Space size="large">
                            <RangePicker
                                onChange={(dates) => {
                                    if (dates) {
                                        setSearchParams({
                                            ...searchParams,
                                            startDate: dates[0]?.format('YYYY-MM-DD') || '',
                                            endDate: dates[1]?.format('YYYY-MM-DD') || ''
                                        });
                                    }
                                }}
                            />
                            <Input
                                placeholder="订单号"
                                onChange={(e) => setSearchParams({ ...searchParams, orderNumber: e.target.value })}
                                style={{ width: 200 }}
                            />
                            <Input
                                placeholder="会员名称"
                                onChange={(e) => setSearchParams({ ...searchParams, memberName: e.target.value })}
                                style={{ width: 200 }}
                            />
                            <Button type="primary" onClick={loadData}>
                                搜索
                            </Button>
                        </Space>
                    </Col>
                    <Col>
                        <Space>
                            <Button 
                                icon={<DownloadOutlined />} 
                                onClick={handleExportSales}
                            >
                                导出订单
                            </Button>
                            <Button 
                                type="primary" 
                                icon={<PlusOutlined />} 
                                onClick={() => navigateTo('/sales/create')}
                            >
                                创建订单
                            </Button>
                        </Space>
                    </Col>
                </Row>
                <Table
                    columns={columns}
                    dataSource={Array.isArray(data) ? data : []}
                    loading={loading}
                    rowKey="id"
                    pagination={{
                        defaultPageSize: 8,
                        showSizeChanger: true,
                        pageSizeOptions: ['8', '10', '20', '50', '100'],
                        showTotal: (total) => `共 ${total} 条记录`
                    }}
                />
            </Card>
        </>
    );
};

export default SaleList; 