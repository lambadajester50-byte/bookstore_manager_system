import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import {
    Card, Descriptions, Table, Button, Modal,
    message, Spin, Space, Tag, Alert, Tooltip
} from 'antd';
import { SaleService } from '../services/sale.service';
import { ReturnService } from '../services/return.service';
import { Sale } from '../types/sale';
import dayjs from 'dayjs';
import { formatAmount } from '../utils/format';
import { BreadcrumbNav } from '../components/BreadcrumbNav';
import SaleReturnForm from '../components/SaleReturnForm';
import { DownloadOutlined, InfoCircleOutlined, ExclamationCircleOutlined, CheckCircleOutlined } from '@ant-design/icons';

const SaleDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const [loading, setLoading] = useState(false);
    const [saleData, setSaleData] = useState<Sale | null>(null);
    const [returnModalVisible, setReturnModalVisible] = useState(false);
    const [returnHistory, setReturnHistory] = useState<any[]>([]);

    const fetchReturnHistory = useCallback(async () => {
        if (!id) return;
        try {
            const returns = await ReturnService.getReturnHistoryBySale(parseInt(id));
            setReturnHistory(returns);
        } catch (error) {
            console.error('获取退货历史失败:', error);
        }
    }, [id]);

    const loadSaleData = useCallback(async () => {
        if (!id) return;
        setLoading(true);
        try {
            const data = await SaleService.getOne(parseInt(id));
            if (data && !Array.isArray(data.items)) {
                data.items = [];
            }
            setSaleData(data);
            
            // 获取退货历史
            await fetchReturnHistory();
        } catch (error) {
            console.error('加载销售详情失败:', error);
            message.error('加载销售详情失败');
            setSaleData(null);
        } finally {
            setLoading(false);
        }
    }, [id, fetchReturnHistory]);

    useEffect(() => {
        loadSaleData();
    }, [loadSaleData]);

    const columns = [
        {
            title: '商品名称',
            dataIndex: ['product', 'name'],
            key: 'name',
            render: (text: string, record: any) => (
                <Space>
                    {text}
                    {(record.returnedQuantity ?? 0) > 0 && (
                        <Tag color="red">已退货 {record.returnedQuantity} 件</Tag>
                    )}
                </Space>
            ),
        },
        {
            title: '作者',
            dataIndex: ['product', 'author'],
            key: 'author',
            render: (text: string) => text || '-',
        },
        {
            title: '出版社',
            dataIndex: ['product', 'publisher'],
            key: 'publisher',
            render: (text: string) => text || '-',
        },
        {
            title: '商品编码',
            dataIndex: ['product', 'code'],
            key: 'code',
        },
        {
            title: '数量',
            dataIndex: 'quantity',
            key: 'quantity',
        },
        {
            title: '已退数量',
            dataIndex: 'returnedQuantity',
            key: 'returnedQuantity',
            render: (val: number) => val || 0,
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

    // 处理导出订单详情
    const handleExportSale = async () => {
        if (!id) return;
        
        try {
            await SaleService.exportSaleDetail(parseInt(id));
            message.success('已将"订单详情"保存到您的下载文件夹');
        } catch (error) {
            console.error('导出订单详情失败:', error);
            message.error('导出订单详情失败，请稍后重试');
        }
    };

    if (loading) {
        return (
            <div style={{ textAlign: 'center', padding: '50px' }}>
                <Spin size="large" />
            </div>
        );
    }

    if (!saleData) {
        return null;
    }

    const canReturn = saleData.items.some(
        (item: any) => (item.quantity - (item.returnedQuantity || 0)) > 0
    );

    const hasReturnedItems = saleData.items.some(
        (item: any) => (item.returnedQuantity ?? 0) > 0
    );

    // 检查是否所有商品都已退货
    const isFullyReturned = saleData.items.length > 0 && 
        saleData.items.every(
            (item: any) => item.quantity > 0 && (item.returnedQuantity ?? 0) === item.quantity
        );
        
    // 检查是否有待处理的退货申请
    const hasPendingReturn = returnHistory.some(
        (r: any) => r.status === 'pending'
    );
    
    // 查找待审核的退货申请，用于显示详细信息
    const pendingReturn = returnHistory.find(r => r.status === 'pending');
    const pendingDate = pendingReturn ? new Date(pendingReturn.createdAt).toLocaleString() : '未知时间';

    const breadcrumbItems = [
        {
            path: '/',
            name: '首页'
        },
        {
            path: '/sales',
            name: '订单管理'
        },
        {
            path: `/sales/${id}`,
            name: `订单详情 ${saleData?.orderNumber ? `(${saleData.orderNumber})` : ''}`
        }
    ];

    return (
        <Space direction="vertical" style={{ width: '100%' }} size="large">
            <BreadcrumbNav items={breadcrumbItems} />
            
            {hasPendingReturn && (
                <Alert
                    message="退货申请处理中"
                    description={
                        <div>
                            <p>该订单于 {pendingDate} 提交的退货申请正在等待审核。</p>
                            <p>请尽快处理该退货申请，或联系相关人员处理。</p>
                        </div>
                    }
                    type="info"
                    showIcon
                    icon={<InfoCircleOutlined />}
                    style={{ marginBottom: 16 }}
                />
            )}
            
            {(isFullyReturned || hasReturnedItems) && !hasPendingReturn && (
                <div style={{ marginBottom: 16 }}>
                    {isFullyReturned ? (
                        <Alert
                            message="订单状态: 已全部退货"
                            type="error"
                            showIcon
                            icon={<CheckCircleOutlined />}
                            style={{ fontSize: '14px' }}
                            banner
                        />
                    ) : (
                        <Alert
                            message="订单状态: 部分商品已退货"
                            type="warning"
                            showIcon
                            icon={<ExclamationCircleOutlined />}
                            style={{ fontSize: '14px' }}
                            banner
                        />
                    )}
                </div>
            )}
            
            <Card 
                title="销售基本信息"
                extra={
                    <Space>
                        {canReturn && !isFullyReturned && !hasPendingReturn && (
                            <Button 
                                type="primary" 
                                onClick={() => setReturnModalVisible(true)}
                            >
                                申请退货
                            </Button>
                        )}
                        <Button 
                            icon={<DownloadOutlined />} 
                            onClick={handleExportSale}
                        >
                            导出订单
                        </Button>
                    </Space>
                }
            >
                <Descriptions column={2}>
                    <Descriptions.Item label="订单号">{saleData.orderNumber}</Descriptions.Item>
                    <Descriptions.Item label="会员">
                        {saleData.member?.name || '非会员'}
                    </Descriptions.Item>
                    
                    <Descriptions.Item label="订单状态">
                        {isFullyReturned ? (
                            <Tag color="red">已全部退货</Tag>
                        ) : hasPendingReturn ? (
                            <Tag color="orange">退货申请处理中</Tag>
                        ) : hasReturnedItems ? (
                            <Tag color="orange">部分商品已退货</Tag>
                        ) : (
                            <Tag color="green">正常</Tag>
                        )}
                    </Descriptions.Item>
                    <Descriptions.Item label="总金额">{formatAmount(saleData.totalAmount)}</Descriptions.Item>
                    
                    <Descriptions.Item label="折扣金额">{formatAmount(saleData.discountAmount)}</Descriptions.Item>
                    <Descriptions.Item label="实付金额">{formatAmount(saleData.actualAmount)}</Descriptions.Item>
                    
                    <Descriptions.Item label="支付方式">
                        {(() => {
                            if (!saleData.paymentMethod) return '-';
                            
                            const methods = [];
                            if (saleData.usedBalance && typeof saleData.usedBalance === 'number' && saleData.usedBalance > 0) {
                                methods.push(`余额(¥${Number(saleData.usedBalance).toFixed(2)})`);
                            }
                            
                            if (saleData.paymentMethod !== 'balance') {
                                const methodMap: {[key: string]: string} = {
                                    'cash': '现金',
                                    'card': '银行卡',
                                    'wechat': '微信',
                                    'alipay': '支付宝'
                                };
                                methods.push(methodMap[saleData.paymentMethod] || saleData.paymentMethod);
                            }
                            
                            return methods.length > 0 ? methods.join(' + ') : '-';
                        })()}
                    </Descriptions.Item>
                    
                    {/* Conditional items need to be paired to maintain column balance */}
                    {(saleData.usedBalance ?? 0) > 0 ? (
                        <Descriptions.Item label="使用余额">{formatAmount(saleData.usedBalance)}</Descriptions.Item>
                    ) : (
                        <Descriptions.Item label="使用余额">¥0.00</Descriptions.Item>
                    )}
                    
                    {(saleData.earnedPoints ?? 0) > 0 ? (
                        <Descriptions.Item label="获得积分">{saleData.earnedPoints}</Descriptions.Item>
                    ) : (
                        <Descriptions.Item label="获得积分">0</Descriptions.Item>
                    )}
                    
                    <Descriptions.Item label="操作员">{saleData.operator?.username || '未知'}</Descriptions.Item>
                    <Descriptions.Item label="创建时间">
                        {dayjs(saleData.createdAt).format('YYYY-MM-DD HH:mm:ss')}
                    </Descriptions.Item>
                    
                    {/* Always show remark field with span=2 to maintain column balance */}
                    <Descriptions.Item label="订单备注" span={2}>
                        {saleData.remark || '无'}
                    </Descriptions.Item>
                </Descriptions>
            </Card>

            <Card 
                title="销售商品明细"
                extra={null}
            >
                <Table
                    columns={columns}
                    dataSource={saleData && Array.isArray(saleData.items) ? saleData.items : []}
                    rowKey="id"
                    pagination={false}
                />
            </Card>

            {saleData && returnModalVisible && (
                <Modal
                    title="申请退货"
                    open={returnModalVisible}
                    footer={null}
                    onCancel={() => setReturnModalVisible(false)}
                    width={1200}
                    destroyOnHidden={true}
                    maskClosable={false}
                >
                    <SaleReturnForm
                        sale={saleData}
                        visible={returnModalVisible}
                        onClose={() => setReturnModalVisible(false)}
                        onSuccess={() => {
                            setReturnModalVisible(false);
                            loadSaleData();
                        }}
                    />
                </Modal>
            )}
        </Space>
    );
};

export default SaleDetail; 