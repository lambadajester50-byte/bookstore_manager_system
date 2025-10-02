import React, { useEffect, useState, useCallback } from 'react';
import { Table, Card, Row, Col, DatePicker, Button, message, Spin, Typography, Statistic, Space, Tooltip, Progress, Modal, Form, Input, Select } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useNavigate } from 'react-router-dom';
import { TeamOutlined, DollarOutlined, ShoppingCartOutlined, LineChartOutlined, EyeOutlined, PlusOutlined, DownloadOutlined } from '@ant-design/icons';
import { SaleService } from '../../services/sale.service';
import { AuthService } from '../../services/auth.service';
import { BreadcrumbNav } from '../../components/BreadcrumbNav';
import { formatAmount } from '../../utils/format';
import dayjs from 'dayjs';
import { useNavigation } from '../../hooks/useNavigation';
import axios from '../../utils/axios';

const { RangePicker } = DatePicker;
const { Title, Text } = Typography;
const { Option } = Select;

interface OperatorStat {
    operatorId: number;
    username: string;
    realName: string;
    orderCount: number;
    totalAmount: number;
    discountAmount: number;
    actualAmount: number;
    totalPoints: number;
}

const OperatorStatsPage: React.FC = () => {
    const navigate = useNavigate();
    const navigateTo = useNavigation();
    const [loading, setLoading] = useState(false);
    const [stats, setStats] = useState<OperatorStat[]>([]);
    const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null]>([null, null]);
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [form] = Form.useForm();

    const currentUser = AuthService.getCurrentUser();

    // 检查当前用户是否有权限访问此页面
    useEffect(() => {
        if (!currentUser || currentUser.role !== 'admin') {
            message.error('您没有权限访问此页面');
            navigateTo('/');
        }
    }, [currentUser, navigateTo]);

    // 计算总销售额、总订单数等统计数据
    const totalStats = {
        totalSales: stats.reduce((sum, item) => sum + item.actualAmount, 0),
        totalOrders: stats.reduce((sum, item) => sum + item.orderCount, 0),
        totalOperators: stats.length,
        totalDiscounts: stats.reduce((sum, item) => sum + item.discountAmount, 0),
        totalPoints: stats.reduce((sum, item) => sum + item.totalPoints, 0)
    };

    // 计算每个销售员的贡献百分比
    const getContributionPercentage = (actualAmount: number) => {
        if (totalStats.totalSales === 0) return 0;
        return (actualAmount / totalStats.totalSales) * 100;
    };

    // 导出销售员统计数据
    const handleExportStats = async () => {
        try {
            // 准备参数
            const params: any = {};
            if (dateRange && dateRange[0] && dateRange[1]) {
                params.startDate = dateRange[0].format('YYYY-MM-DD');
                params.endDate = dateRange[1].format('YYYY-MM-DD');
            }
            
            // 准备请求配置
            const token = localStorage.getItem('token');
            const config = {
                responseType: 'blob' as 'blob',
                params,
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            };

            // 请求服务器导出
            const response = await axios.get('/api/export/operator-stats', config);
            
            // 创建下载链接
            const url = window.URL.createObjectURL(response.data);
            const link = document.createElement('a');
            link.href = url;
            
            // 设置文件名
            const filename = `销售员统计_${new Date().toISOString().split('T')[0]}.csv`;
            link.setAttribute('download', filename);
            
            // 添加到文档并触发下载
            document.body.appendChild(link);
            link.click();
            
            // 清理
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            
            message.success('已将"销售员统计"保存到您的下载文件夹');
        } catch (error) {
            console.error('导出失败:', error);
            // 服务器导出失败，使用本地数据生成CSV
            generateLocalCSV();
        }
    };

    // 使用本地数据生成CSV文件
    const generateLocalCSV = () => {
        if (stats.length > 0) {
            try {
                message.info('使用本地数据导出...');
                
                // 创建CSV头部
                let csvContent = '排名,销售员ID,用户名,姓名,订单数量,销售总额,折扣金额,实收金额,提供积分,销售贡献率(%)\n';
                
                // 添加数据行
                stats.forEach((stat, index) => {
                    const contribution = totalStats.totalSales > 0 
                        ? (stat.actualAmount / totalStats.totalSales * 100).toFixed(2) 
                        : '0.00';
                        
                    csvContent += `${index+1},${stat.operatorId},${stat.username},${stat.realName},${stat.orderCount},${stat.totalAmount.toFixed(2)},${stat.discountAmount.toFixed(2)},${stat.actualAmount.toFixed(2)},${stat.totalPoints},${contribution}\n`;
                });
                
                // 创建Blob对象
                const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' }); // 添加 BOM 标记以支持中文
                const url = window.URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.setAttribute('download', `销售员统计_${new Date().toISOString().split('T')[0]}.csv`);
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                window.URL.revokeObjectURL(url);
                
                message.success('已将"销售员统计"保存到您的下载文件夹');
            } catch (localError) {
                console.error('本地导出失败:', localError);
                message.error('导出失败');
            }
        } else {
            message.warning('没有数据可导出');
        }
    };

    // 打开创建销售员的弹窗
    const showCreateModal = () => {
        setIsModalVisible(true);
    };

    // 关闭弹窗
    const handleCancel = () => {
        setIsModalVisible(false);
        form.resetFields();
    };

    // 创建销售员
    const handleCreateOperator = async (values: any) => {
        try {
            setLoading(true);
            const response = await axios.post('/api/users', {
                username: values.username,
                password: values.password,
                realName: values.realName,
                role: 'operator'
            });
            
            message.success('销售员创建成功');
            setIsModalVisible(false);
            form.resetFields();
            loadData(); // 重新加载数据以更新列表
        } catch (error: any) {
            console.error('创建销售员失败:', error);
            message.error(error.response?.data?.message || '创建销售员失败');
        } finally {
            setLoading(false);
        }
    };

    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const params: any = {};
            if (dateRange && dateRange[0] && dateRange[1]) {
                params.startDate = dateRange[0].format('YYYY-MM-DD');
                params.endDate = dateRange[1].format('YYYY-MM-DD');
            }

            const data = await SaleService.getOperatorStats(params);
            setStats(data);
        } catch (error) {
            console.error('加载销售员统计数据失败:', error);
            message.error('加载销售员统计数据失败');
        } finally {
            setLoading(false);
        }
    }, [dateRange]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const columns: ColumnsType<OperatorStat> = [
        {
            title: '排名',
            key: 'rank',
            width: 80,
            render: (_: any, _record: any, index: number) => (
                <span style={{ fontWeight: 'bold' }}>{index + 1}</span>
            ),
        },
        {
            title: '销售员ID',
            dataIndex: 'operatorId',
            key: 'operatorId',
        },
        {
            title: '销售员',
            dataIndex: 'realName',
            key: 'realName',
            render: (text: string, record: OperatorStat) => (
                <Space>
                    <Text strong>{text || record.username}</Text>
                    <Text type="secondary">({record.username})</Text>
                </Space>
            )
        },
        {
            title: '订单数量',
            dataIndex: 'orderCount',
            key: 'orderCount',
            sorter: (a: OperatorStat, b: OperatorStat) => a.orderCount - b.orderCount,
        },
        {
            title: '销售总额',
            dataIndex: 'totalAmount',
            key: 'totalAmount',
            sorter: (a: OperatorStat, b: OperatorStat) => a.totalAmount - b.totalAmount,
            render: (amount: number) => formatAmount(amount)
        },
        {
            title: '折扣金额',
            dataIndex: 'discountAmount',
            key: 'discountAmount',
            sorter: (a: OperatorStat, b: OperatorStat) => a.discountAmount - b.discountAmount,
            render: (amount: number) => formatAmount(amount)
        },
        {
            title: '实收金额',
            dataIndex: 'actualAmount',
            key: 'actualAmount',
            defaultSortOrder: 'descend' as const,
            sorter: (a: OperatorStat, b: OperatorStat) => a.actualAmount - b.actualAmount,
            render: (amount: number) => formatAmount(amount)
        },
        {
            title: '销售贡献',
            dataIndex: 'actualAmount',
            key: 'contribution',
            render: (amount: number) => (
                <Tooltip title={`${getContributionPercentage(amount).toFixed(2)}%`}>
                    <Progress 
                        percent={getContributionPercentage(amount)} 
                        size="small" 
                        showInfo={false}
                        status="active"
                    />
                </Tooltip>
            )
        },
        {
            title: '操作',
            key: 'action',
            render: (_: any, record: OperatorStat) => (
                <Button 
                    type="link" 
                    icon={<EyeOutlined />}
                    onClick={() => navigateTo(`/sales/operator/${record.operatorId}`)}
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
                { path: '/operators', name: '销售员统计' }
            ]} />

            <div style={{ marginBottom: '24px' }}>
                <Card>
                    <Row gutter={24} align="middle">
                        <Col>
                            <div style={{ display: 'flex', alignItems: 'center' }}>
                                <TeamOutlined style={{ fontSize: '24px', marginRight: '12px' }} />
                                <div>
                                    <Title level={4} style={{ margin: 0 }}>
                                        销售员业绩统计
                                    </Title>
                                    <Text type="secondary">查看所有销售员的销售业绩和数据统计</Text>
                                </div>
                            </div>
                        </Col>
                        <Col flex="auto"></Col>
                        <Col>
                            <Space>
                                <RangePicker
                                    onChange={(dates) => {
                                        if (dates) {
                                            setDateRange([dates[0], dates[1]]);
                                        } else {
                                            setDateRange([null, null]);
                                        }
                                    }}
                                />
                                <Button type="primary" onClick={loadData}>
                                    查询
                                </Button>
                                <Button 
                                    icon={<DownloadOutlined />} 
                                    onClick={handleExportStats}
                                >
                                    导出统计
                                </Button>
                                <Button 
                                    type="primary" 
                                    icon={<PlusOutlined />} 
                                    onClick={showCreateModal}
                                >
                                    新增销售员
                                </Button>
                            </Space>
                        </Col>
                    </Row>
                </Card>
            </div>

            <Row gutter={24} style={{ marginBottom: '24px' }} className="admin-flex-layout">
                <Col span={6}>
                    <Card>
                        <Statistic 
                            title="销售员数量" 
                            value={totalStats.totalOperators} 
                            prefix={<TeamOutlined />}
                            valueStyle={{ color: '#1890ff' }}
                        />
                    </Card>
                </Col>
                <Col span={6}>
                    <Card>
                        <Statistic 
                            title="订单总数" 
                            value={totalStats.totalOrders} 
                            prefix={<ShoppingCartOutlined />}
                            valueStyle={{ color: '#52c41a' }}
                        />
                    </Card>
                </Col>
                <Col span={6}>
                    <Card>
                        <Statistic 
                            title="销售总额" 
                            value={totalStats.totalSales} 
                            precision={2} 
                            prefix={<DollarOutlined />}
                            suffix="元"
                            valueStyle={{ color: '#fa8c16' }}
                        />
                    </Card>
                </Col>
                <Col span={6}>
                    <Card>
                        <Statistic 
                            title="提供折扣" 
                            value={totalStats.totalDiscounts} 
                            precision={2} 
                            prefix={<LineChartOutlined />}
                            suffix="元"
                            valueStyle={{ color: '#f5222d' }}
                        />
                    </Card>
                </Col>
            </Row>

            <Card title="销售员业绩排行" className="admin-content">
                <Table
                    columns={columns}
                    dataSource={stats}
                    rowKey="operatorId"
                    loading={loading}
                    pagination={{
                        defaultPageSize: 10,
                        showSizeChanger: true,
                        pageSizeOptions: ['10', '20', '50'],
                        showTotal: (total) => `共 ${total} 名销售员`
                    }}
                />
            </Card>

            {/* 创建销售员弹窗 */}
            <Modal
                title="新增销售员"
                open={isModalVisible}
                onCancel={handleCancel}
                footer={null}
            >
                <Form
                    form={form}
                    layout="vertical"
                    onFinish={handleCreateOperator}
                >
                    <Form.Item
                        name="username"
                        label="用户名"
                        rules={[
                            { required: true, message: '请输入用户名' },
                            { min: 3, message: '用户名至少3个字符' },
                            { max: 20, message: '用户名最多20个字符' }
                        ]}
                    >
                        <Input placeholder="请输入用户名" />
                    </Form.Item>
                    <Form.Item
                        name="password"
                        label="密码"
                        rules={[
                            { required: true, message: '请输入密码' },
                            { min: 6, message: '密码至少6个字符' }
                        ]}
                    >
                        <Input.Password placeholder="请输入密码" />
                    </Form.Item>
                    <Form.Item
                        name="realName"
                        label="姓名"
                        rules={[{ required: true, message: '请输入姓名' }]}
                    >
                        <Input placeholder="请输入姓名" />
                    </Form.Item>
                    <Form.Item>
                        <Space>
                            <Button type="primary" htmlType="submit" loading={loading}>
                                确认创建
                            </Button>
                            <Button onClick={handleCancel}>
                                取消
                            </Button>
                        </Space>
                    </Form.Item>
                </Form>
            </Modal>
        </>
    );
};

export default OperatorStatsPage; 