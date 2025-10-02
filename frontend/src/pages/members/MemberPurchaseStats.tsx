import React, { useState, useEffect, Suspense } from 'react';
import { Table, Card, Input, DatePicker, Space, Button, Typography, Tag, Tooltip, Spin, Alert, Empty, message } from 'antd';
import type { TableColumnsType } from 'antd';
import { SearchOutlined, ReloadOutlined, ExportOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import locale from 'antd/es/date-picker/locale/zh_CN';
import dayjs from 'dayjs';
import { MemberService } from '../../services/member.service';
import { MemberPurchaseStat } from '../../types/member';
import { formatAmount } from '../../utils/format';

const { Title } = Typography;
const { RangePicker } = DatePicker;

// 添加懒加载导入
const BreadcrumbNav = React.lazy(() => import('../../components/BreadcrumbNav').then(module => ({ default: module.BreadcrumbNav })));

// 会员消费统计报表
const MemberPurchaseStats: React.FC = () => {
    const navigate = useNavigate();
    
    // 状态
    const [loading, setLoading] = useState<boolean>(false);
    const [stats, setStats] = useState<MemberPurchaseStat[]>([]);
    const [filteredStats, setFilteredStats] = useState<MemberPurchaseStat[]>([]);
    const [error, setError] = useState<string | null>(null);
    
    // 筛选条件
    const [filters, setFilters] = useState({
        search: '',
        startDate: null as string | null,
        endDate: null as string | null,
    });
    
    // 加载数据
    const loadData = async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await MemberService.getMemberPurchaseStats(
                filters.startDate || undefined,
                filters.endDate || undefined,
                filters.search || undefined
            );
            
            // 确保数据是数组，并处理数字类型
            if (Array.isArray(data)) {
                const formattedData = data.map(item => ({
                    ...item,
                    orderCount: Number(item.orderCount) || 0,
                    totalSpent: Number(item.totalSpent) || 0,
                    totalPoints: Number(item.totalPoints) || 0,
                    totalBooks: Number(item.totalBooks) || 0
                }));
                setStats(formattedData);
                setFilteredStats(formattedData);
            } else {
                setStats([]);
                setFilteredStats([]);
                setError('返回数据格式错误');
            }
        } catch (error: any) {
            console.error('获取会员消费统计数据失败:', error);
            setError(error.message || '获取会员消费统计数据失败');
            setStats([]);
            setFilteredStats([]);
            message.error('获取会员消费统计数据失败');
        } finally {
            setLoading(false);
        }
    };
    
    // 初始加载和筛选条件变化时加载数据
    useEffect(() => {
        loadData();
    }, [filters.startDate, filters.endDate]);
    
    // 处理搜索
    const handleSearch = () => {
        loadData();
    };
    
    // 处理日期范围变化
    const handleDateChange = (dates: any, dateStrings: [string, string]) => {
        setFilters({
            ...filters,
            startDate: dateStrings[0] || null,
            endDate: dateStrings[1] || null
        });
    };
    
    // 重置筛选
    const handleReset = () => {
        setFilters({
            search: '',
            startDate: null,
            endDate: null
        });
        // 重置后立即加载数据
        setTimeout(loadData, 0);
    };
    
    // 查看会员购书详情
    const viewMemberBookDetails = (memberId: number) => {
        navigate(`/members/stats/books/${memberId}`, { 
            state: { 
                startDate: filters.startDate,
                endDate: filters.endDate
            } 
        });
    };
    
    // 导出数据为CSV
    const exportToCSV = () => {
        try {
            if (filteredStats.length === 0) {
                message.warning('暂无数据可导出');
                return;
            }
            
            // 获取当前时间作为文件名
            const exportTime = dayjs().format('YYYY-MM-DD HH:mm:ss');
            const fileName = `会员消费统计_${dayjs().format('YYYYMMDDHHmmss')}.csv`;
            
            // 创建CSV内容
            let csvContent = '\ufeff'; // 添加BOM头，确保Excel正确显示中文
            
            // 添加标题和导出信息
            csvContent += `会员消费统计报表\n`;
            csvContent += `导出时间:,${exportTime}\n`;
            csvContent += `时间范围:,${filters.startDate && filters.endDate ? `${filters.startDate} 至 ${filters.endDate}` : '全部时间'}\n\n`;
            
            // 添加表头
            csvContent += `会员ID,会员姓名,联系电话,会员等级,订单数,消费总额,获得积分,购书数量\n`;
            
            // 添加数据行
            filteredStats.forEach(item => {
                csvContent += `${item.memberId},${item.memberName},${item.phone || ''},${item.memberGroup || ''},${item.orderCount},${item.totalSpent.toFixed(2)},${item.totalPoints},${item.totalBooks}\n`;
            });
            
            // 添加汇总行
            const totalOrders = filteredStats.reduce((sum, item) => sum + item.orderCount, 0);
            const totalSpent = filteredStats.reduce((sum, item) => sum + item.totalSpent, 0);
            const totalPoints = filteredStats.reduce((sum, item) => sum + item.totalPoints, 0);
            const totalBooks = filteredStats.reduce((sum, item) => sum + item.totalBooks, 0);
            
            csvContent += `\n合计,${filteredStats.length}人,,,${totalOrders},${totalSpent.toFixed(2)},${totalPoints},${totalBooks}\n`;
            
            // 创建Blob对象
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            
            // 创建下载链接
            const link = document.createElement('a');
            const url = URL.createObjectURL(blob);
            
            // 设置下载属性
            link.setAttribute('href', url);
            link.setAttribute('download', fileName);
            link.style.visibility = 'hidden';
            
            // 添加到文档并触发下载
            document.body.appendChild(link);
            link.click();
            
            // 清理
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            
            message.success('已将"会员消费统计"保存到您的下载文件夹');
        } catch (error) {
            console.error('导出数据失败:', error);
            message.error('导出失败，请稍后重试');
        }
    };
    
    // 表格列定义
    const columns: TableColumnsType<MemberPurchaseStat> = [
        {
            title: '会员ID',
            dataIndex: 'memberId',
            key: 'memberId',
            width: 80,
        },
        {
            title: '会员姓名',
            dataIndex: 'memberName',
            key: 'memberName',
            render: (text, record) => (
                <a onClick={() => navigate(`/members/${record.memberId}`)}>{text}</a>
            ),
        },
        {
            title: '联系电话',
            dataIndex: 'phone',
            key: 'phone',
        },
        {
            title: '会员等级',
            dataIndex: 'memberGroup',
            key: 'memberGroup',
            render: (text) => text ? <Tag color="blue">{text}</Tag> : '-',
            filters: [
                { text: '无会员等级', value: '' },
                { text: '普通会员', value: '普通会员' },
                { text: '高级会员', value: '高级会员' },
                { text: 'VIP会员', value: 'VIP会员' }
            ],
            onFilter: (value, record) => {
                if (value === '') {
                    return !record.memberGroup;
                }
                return record.memberGroup === value;
            },
        },
        {
            title: '订单数',
            dataIndex: 'orderCount',
            key: 'orderCount',
            sorter: (a, b) => a.orderCount - b.orderCount,
        },
        {
            title: '消费总额',
            dataIndex: 'totalSpent',
            key: 'totalSpent',
            sorter: (a, b) => a.totalSpent - b.totalSpent,
            render: (amount) => formatAmount(amount),
        },
        {
            title: '获得积分',
            dataIndex: 'totalPoints',
            key: 'totalPoints',
            sorter: (a, b) => a.totalPoints - b.totalPoints,
        },
        {
            title: '购书数量',
            dataIndex: 'totalBooks',
            key: 'totalBooks',
            sorter: (a, b) => a.totalBooks - b.totalBooks,
        },
        {
            title: '操作',
            key: 'action',
            render: (_, record) => (
                <Space size="small">
                    <Button 
                        type="link" 
                        size="small"
                        onClick={() => viewMemberBookDetails(record.memberId)}
                    >
                        购书详情
                    </Button>
                </Space>
            ),
        },
    ];
    
    // 统计信息
    const getSummary = () => {
        if (filteredStats.length === 0) return null;
        
        const totalOrders = filteredStats.reduce((sum, item) => sum + item.orderCount, 0);
        const totalSpent = filteredStats.reduce((sum, item) => sum + item.totalSpent, 0);
        const totalPoints = filteredStats.reduce((sum, item) => sum + item.totalPoints, 0);
        const totalBooks = filteredStats.reduce((sum, item) => sum + item.totalBooks, 0);
        
        return (
            <div style={{ marginTop: 16, display: 'flex', justifyContent: 'space-between' }}>
                <div>
                    <span>会员总数: {filteredStats.length} 人</span>
                    <span style={{ marginLeft: 24 }}>订单总数: {totalOrders} 笔</span>
                </div>
                <div>
                    <span>消费总额: {formatAmount(totalSpent)}</span>
                    <span style={{ marginLeft: 24 }}>获得积分: {totalPoints} 分</span>
                    <span style={{ marginLeft: 24 }}>购书总量: {totalBooks} 本</span>
                </div>
            </div>
        );
    };
    
    // 获取日期范围的 dayjs 对象
    const getDateRangeValue = () => {
        if (filters.startDate && filters.endDate) {
            return [dayjs(filters.startDate), dayjs(filters.endDate)] as [dayjs.Dayjs, dayjs.Dayjs];
        }
        return null;
    };
    
    return (
        <div style={{ padding: '20px' }}>
            <Suspense fallback={<Spin />}>
                <BreadcrumbNav items={[
                    { path: '/members', name: '会员管理' },
                    { path: '/members/stats/purchase', name: '会员消费统计' }
                ]} />
            </Suspense>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <Title level={2} style={{ margin: 0 }}>会员消费统计</Title>
                <Button 
                    type="primary" 
                    icon={<ExportOutlined />} 
                    onClick={exportToCSV}
                    disabled={filteredStats.length === 0}
                >
                    导出数据
                </Button>
            </div>
            
            {/* 筛选条件 */}
            <Card style={{ marginBottom: 20 }}>
                <Space style={{ marginBottom: 16 }}>
                    <Input
                        placeholder="搜索会员姓名/手机号"
                        value={filters.search}
                        onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                        style={{ width: 200 }}
                        suffix={<SearchOutlined />}
                        onPressEnter={handleSearch}
                        allowClear
                    />
                    <RangePicker
                        locale={locale}
                        value={getDateRangeValue()}
                        onChange={handleDateChange}
                        placeholder={['开始日期', '结束日期']}
                        allowClear
                    />
                    <Button type="primary" onClick={handleSearch} icon={<SearchOutlined />}>
                        搜索
                    </Button>
                    <Button onClick={handleReset} icon={<ReloadOutlined />}>
                        重置
                    </Button>
                </Space>
                
                {/* 统计信息 */}
                {getSummary()}
            </Card>
            
            {/* 错误提示 */}
            {error && (
                <Alert 
                    message="获取数据失败" 
                    description={error} 
                    type="error" 
                    showIcon 
                    style={{ marginBottom: 16 }} 
                    closable
                />
            )}
            
            {/* 统计表格 */}
            <Card>
                <Table
                    columns={columns}
                    dataSource={filteredStats}
                    rowKey="memberId"
                    loading={loading}
                    pagination={{
                        showSizeChanger: true,
                        showTotal: (total) => `共 ${total} 条数据`,
                    }}
                    locale={{
                        emptyText: <Empty description="暂无消费统计数据" />
                    }}
                    summary={(pageData) => {
                        if (pageData.length === 0) return null;
                        
                        const totalOrders = pageData.reduce((sum, item) => sum + item.orderCount, 0);
                        const totalSpent = pageData.reduce((sum, item) => sum + item.totalSpent, 0);
                        const totalPoints = pageData.reduce((sum, item) => sum + item.totalPoints, 0);
                        const totalBooks = pageData.reduce((sum, item) => sum + item.totalBooks, 0);
                        
                        return (
                            <Table.Summary.Row>
                                <Table.Summary.Cell index={0} colSpan={4}>
                                    <strong>本页合计</strong>
                                </Table.Summary.Cell>
                                <Table.Summary.Cell index={1}>
                                    <strong>{totalOrders}</strong>
                                </Table.Summary.Cell>
                                <Table.Summary.Cell index={2}>
                                    <strong>{formatAmount(totalSpent)}</strong>
                                </Table.Summary.Cell>
                                <Table.Summary.Cell index={3}>
                                    <strong>{totalPoints}</strong>
                                </Table.Summary.Cell>
                                <Table.Summary.Cell index={4}>
                                    <strong>{totalBooks}</strong>
                                </Table.Summary.Cell>
                                <Table.Summary.Cell index={5}></Table.Summary.Cell>
                            </Table.Summary.Row>
                        );
                    }}
                />
            </Card>
        </div>
    );
};

export default MemberPurchaseStats; 