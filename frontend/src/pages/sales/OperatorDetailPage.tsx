import React, { useEffect, useState, useCallback } from 'react';
import { Table, Card, Row, Col, DatePicker, Button, message, Typography, Statistic, Space, Tag, Modal } from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import { 
    UserOutlined, 
    ShoppingCartOutlined, 
    DollarOutlined, 
    ArrowLeftOutlined, 
    EyeOutlined,
    InfoCircleOutlined 
} from '@ant-design/icons';
import { SaleService } from '../../services/sale.service';
import { ReturnService } from '../../services/return.service';
import { AuthService } from '../../services/auth.service';
import { BreadcrumbNav } from '../../components/BreadcrumbNav';
import { formatAmount } from '../../utils/format';
import dayjs from 'dayjs';
import { Sale } from '../../types/sale';

const { RangePicker } = DatePicker;
const { Title, Text } = Typography;

const OperatorDetailPage: React.FC = () => {
    const { id: operatorId } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [sales, setSales] = useState<Sale[]>([]);
    const [operatorInfo, setOperatorInfo] = useState<any>(null);
    const [searchParams, setSearchParams] = useState({
        startDate: '',
        endDate: ''
    });
    
    // 统计数据
    const [stats, setStats] = useState({
        totalOrders: 0,
        totalAmount: 0,
        totalActualAmount: 0
    });

    const currentUser = AuthService.getCurrentUser();

    // 检查当前用户是否有权限访问此页面
    useEffect(() => {
        if (!currentUser) {
            message.error('请先登录');
            navigate('/login');
            return;
        }
        
        // 如果不是管理员，且不是查看自己的数据，则没有权限
        if (currentUser.role !== 'admin' && currentUser.id !== Number(operatorId)) {
            message.error('您没有权限查看其他销售员的数据');
            navigate('/');
        }
    }, [currentUser, navigate, operatorId]);

    const loadData = useCallback(async () => {
        if (!operatorId) {
            message.error('未提供销售员ID');
            return;
        }
        
        setLoading(true);
        try {
            const result = await SaleService.getOperatorSales(Number(operatorId), searchParams);
            console.log('获取到的销售数据:', result);
            
            if (result) {
                const salesData = result.sales || [];
                
                // 为每个订单获取退货信息
                const salesWithReturns = await Promise.all(
                    salesData.map(async (sale: Sale) => {
                        try {
                            // 获取订单的退货历史
                            const returnHistory = await ReturnService.getReturnHistoryBySale(sale.id);
                            
                            // 标记是否有待处理的退货申请
                            const hasPendingReturn = returnHistory.some((r: any) => r.status === 'pending');
                            
                            return { 
                                ...sale, 
                                hasPendingReturn,
                                returnHistory
                            };
                        } catch (error) {
                            console.error(`获取订单 ${sale.id} 的退货历史失败:`, error);
                            return sale;
                        }
                    })
                );
                
                setSales(salesWithReturns);
                setOperatorInfo(result.operator);
                
                // 计算统计数据
                const totalOrders = salesWithReturns.length;
                const totalAmount = salesWithReturns.reduce((sum: number, sale: Sale) => sum + (sale.totalAmount || 0), 0);
                const totalActualAmount = salesWithReturns.reduce((sum: number, sale: Sale) => sum + (sale.actualAmount || 0), 0);
                
                setStats({
                    totalOrders,
                    totalAmount,
                    totalActualAmount
                });
            }
        } catch (error) {
            console.error('加载销售记录失败:', error);
            message.error('加载销售记录失败');
        } finally {
            setLoading(false);
        }
    }, [operatorId, searchParams]);

    useEffect(() => {
        loadData();
    }, [loadData]);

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
                
                // 检查是否有待处理的退货申请
                const hasPendingReturn = record.hasPendingReturn === true;
                
                if (isFullyReturned) {
                    return <Tag color="red">已全部退货</Tag>;
                } else if (hasPendingReturn) {
                    return (
                        <Tag color="orange">
                            <InfoCircleOutlined style={{ marginRight: 5 }} />
                            退货申请处理中
                        </Tag>
                    );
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
            title: '创建时间',
            dataIndex: 'createdAt',
            key: 'createdAt',
            render: (date: string) => date ? dayjs(date).format('YYYY-MM-DD HH:mm:ss') : '-'
        },
        {
            title: '操作',
            key: 'action',
            render: (_: any, record: Sale) => (
                <Button 
                    type="link" 
                    icon={<EyeOutlined />}
                    onClick={() => navigate(`/sales/${record.id}`)}
                >
                    查看详情
                </Button>
            ),
        },
    ];

    return (
        <>
            <BreadcrumbNav items={[
                { path: '/', name: '首页' },
                { path: '/sales', name: '订单管理' },
                { path: '/operators', name: '销售员统计' },
                { path: `/sales/operator/${operatorId}`, name: '销售员详情' }
            ]} />
            
            <div style={{ marginBottom: '24px' }}>
                <Card>
                    <Row gutter={24} align="middle">
                        <Col>
                            <div style={{ display: 'flex', alignItems: 'center' }}>
                                <UserOutlined style={{ fontSize: '24px', marginRight: '12px' }} />
                                <div>
                                    <Title level={4} style={{ margin: 0 }}>
                                        {operatorInfo?.realName || '销售员'} 的销售数据
                                    </Title>
                                    <Text type="secondary">
                                        用户名: {operatorInfo?.username || '未知'} | ID: {operatorId}
                                    </Text>
                                </div>
                            </div>
                        </Col>
                        <Col flex="auto"></Col>
                        <Col>
                            <Space>
                                <Button 
                                    icon={<ArrowLeftOutlined />} 
                                    onClick={() => navigate(currentUser?.role === 'admin' ? '/sales/operators' : '/sales/my-sales')}
                                >
                                    返回
                                </Button>
                                <RangePicker
                                    onChange={(dates) => {
                                        if (dates) {
                                            setSearchParams({
                                                startDate: dates[0]?.format('YYYY-MM-DD') || '',
                                                endDate: dates[1]?.format('YYYY-MM-DD') || ''
                                            });
                                        } else {
                                            setSearchParams({
                                                startDate: '',
                                                endDate: ''
                                            });
                                        }
                                    }}
                                />
                                <Button type="primary" onClick={loadData}>
                                    查询
                                </Button>
                            </Space>
                        </Col>
                    </Row>
                </Card>
            </div>
            
            <Row gutter={24} style={{ marginBottom: '24px' }}>
                <Col span={8}>
                    <Card>
                        <Statistic 
                            title="订单总数" 
                            value={stats.totalOrders} 
                            prefix={<ShoppingCartOutlined />}
                            valueStyle={{ color: '#1890ff' }}
                        />
                    </Card>
                </Col>
                <Col span={8}>
                    <Card>
                        <Statistic 
                            title="销售总额" 
                            value={stats.totalAmount} 
                            precision={2} 
                            prefix={<DollarOutlined />}
                            suffix="元"
                            valueStyle={{ color: '#52c41a' }}
                        />
                    </Card>
                </Col>
                <Col span={8}>
                    <Card>
                        <Statistic 
                            title="实收金额" 
                            value={stats.totalActualAmount} 
                            precision={2} 
                            prefix={<DollarOutlined />}
                            suffix="元"
                            valueStyle={{ color: '#fa8c16' }}
                        />
                    </Card>
                </Col>
            </Row>
            
            <Card title={`${operatorInfo?.realName || '销售员'}的销售订单`}>
                <Table
                    columns={columns}
                    dataSource={Array.isArray(sales) ? sales : []}
                    loading={loading}
                    rowKey="id"
                    pagination={{
                        defaultPageSize: 10,
                        showSizeChanger: true,
                        pageSizeOptions: ['10', '20', '50'],
                        showTotal: (total) => `共 ${total} 条记录`
                    }}
                />
            </Card>
        </>
    );
};

export default OperatorDetailPage; 