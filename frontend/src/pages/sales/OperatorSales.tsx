import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Table, Space, DatePicker, Input, Button, message, Card, Row, Col, Tag, Typography, Statistic } from 'antd';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { PlusOutlined, DownloadOutlined, UserOutlined, ShoppingCartOutlined, DollarOutlined } from '@ant-design/icons';
import { Sale } from '../../types/sale';
import { SaleService } from '../../services/sale.service';
import { formatAmount } from '../../utils/format';
import { BreadcrumbNav } from '../../components/BreadcrumbNav';
import { AuthService } from '../../services/auth.service';
import { useNavigation } from '../../hooks/useNavigation';
import axios from '../../utils/axios';

const { RangePicker } = DatePicker;
const { Title, Text } = Typography;

const OperatorSales: React.FC = () => {
    const navigate = useNavigate();
    const navigateTo = useNavigation();
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState<Sale[]>([]);
    const [operatorInfo, setOperatorInfo] = useState<any>(null);
    const [searchParams, setSearchParams] = useState({
        startDate: '',
        endDate: '',
        orderNumber: '',
        memberName: ''
    });
    
    // 添加一个独立的查询参数状态，只在点击搜索按钮时更新
    const [queryParams, setQueryParams] = useState({
        startDate: '',
        endDate: '',
        orderNumber: '',
        memberName: ''
    });
    
    // 使用useRef跟踪初始化状态，避免重渲染触发额外的Effect执行
    const initializedRef = useRef(false);
    
    // 统计数据
    const [stats, setStats] = useState({
        totalOrders: 0,
        totalAmount: 0,
        totalActualAmount: 0
    });

    const currentUser = AuthService.getCurrentUser();

    // 处理导出销售记录
    const handleExportSales = async () => {
        if (!currentUser || !currentUser.id) {
            message.error('未能获取当前用户信息');
            return;
        }
        
        try {
            message.loading({ content: '正在准备导出文件...', key: 'exportLoading' });
            
            // 构建查询参数
            const params = {
                ...queryParams
            };
            
            // 发送请求下载CSV文件
            const response = await axios.get('/api/export/operator-sales', {
                params,
                responseType: 'blob'
            });
            
            // 创建下载链接
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            
            // 设置文件名
            const filename = `我的销售记录_${new Date().toISOString().split('T')[0]}.csv`;
            link.setAttribute('download', filename);
            
            // 添加到文档并触发下载
            document.body.appendChild(link);
            link.click();
            
            // 清理
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            
            message.success({ content: '已将"我的销售记录"保存到您的下载文件夹', key: 'exportLoading' });
        } catch (error) {
            console.error('导出销售记录失败:', error);
            message.error({ content: '导出销售记录失败', key: 'exportLoading' });
        }
    };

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
        if (!currentUser || !currentUser.id) {
            message.error('未能获取当前用户信息');
            return;
        }
        
        setLoading(true);
        try {
            const result = await SaleService.getOperatorSales(currentUser.id, queryParams);
            console.log('获取到的销售数据:', result);
            
            if (result && result.sales) {
                setData(result.sales);
                setOperatorInfo(result.operator);
                
                // 计算统计数据
                const totalOrders = result.sales.length;
                const totalAmount = result.sales.reduce((sum: number, sale: Sale) => sum + (sale.totalAmount || 0), 0);
                const totalActualAmount = result.sales.reduce((sum: number, sale: Sale) => sum + (sale.actualAmount || 0), 0);
                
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
    }, [queryParams, currentUser]);

    // 处理搜索操作
    const handleSearch = useCallback(() => {
        setQueryParams({...searchParams});
    }, [searchParams]);

    // 仅在queryParams改变时加载数据
    useEffect(() => {
        loadData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [queryParams]);

    // 组件挂载时初始化一次
    useEffect(() => {
        if (!initializedRef.current) {
            // 初始化时设置查询参数触发数据加载
            setQueryParams({...searchParams});
            initializedRef.current = true;
        }
    // 不依赖任何状态，仅在组件挂载时执行一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <>
            <BreadcrumbNav items={[
                { path: '/', name: '首页' },
                { path: '/sales', name: '订单管理' },
                { path: '/my-sales', name: '我的销售记录' }
            ]} />
            
            <div style={{ marginBottom: '24px' }}>
                <Card>
                    <Row gutter={24} align="middle">
                        <Col>
                            <div style={{ display: 'flex', alignItems: 'center' }}>
                                <UserOutlined style={{ fontSize: '24px', marginRight: '12px' }} />
                                <div>
                                    <Title level={4} style={{ margin: 0 }}>
                                        {operatorInfo?.realName || currentUser?.username || '销售员'}的销售记录
                                    </Title>
                                    <Text type="secondary">查看您的销售订单数据和统计信息</Text>
                                </div>
                            </div>
                        </Col>
                        <Col flex="auto"></Col>
                        <Col>
                            <Space>
                                <Button 
                                    type="primary" 
                                    icon={<DownloadOutlined />} 
                                    onClick={handleExportSales}
                                >
                                    导出销售记录
                                </Button>
                                <Button 
                                    type="primary" 
                                    icon={<PlusOutlined />} 
                                    onClick={() => navigateTo('/sales/create')}
                                >
                                    创建新订单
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
                        />
                    </Card>
                </Col>
            </Row>
            
            <Card title="我的销售订单">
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
                                    } else {
                                        setSearchParams({
                                            ...searchParams,
                                            startDate: '',
                                            endDate: ''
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
                            <Button type="primary" onClick={handleSearch}>
                                搜索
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
                        pageSizeOptions: ['8', '10', '20', '50'],
                        showTotal: (total) => `共 ${total} 条记录`
                    }}
                />
            </Card>
        </>
    );
};

export default OperatorSales; 