import React, { useState, useEffect } from 'react';
import { Card, Tabs, Button, Table, Space, Statistic, message, Radio, Spin } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { useParams } from 'react-router-dom';
import axios from '../../utils/axios';
import { BreadcrumbNav } from '../../components/BreadcrumbNav';

const { TabPane } = Tabs;

// 定义销售记录的接口
interface SaleRecord {
    id: number;
    orderNumber: string;
    actualAmount: number;
    createdAt: string;
    items: SaleItem[];
}

// 定义销售商品项的接口
interface SaleItem {
    id: number;
    product: {
        name: string;
    };
    quantity: number;
    unitPrice: number;
    actualPrice: number;
}

const MemberDetail: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const [member, setMember] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [transactions, setTransactions] = useState([]);
    const [transactionsLoading, setTransactionsLoading] = useState(false);
    const [pointsLogs, setPointsLogs] = useState([]);
    const [pointsLoading, setPointsLoading] = useState(false);
    const [sales, setSales] = useState<SaleRecord[]>([]);
    const [salesLoading, setSalesLoading] = useState(false);
    const [transactionFilter, setTransactionFilter] = useState('');

    useEffect(() => {
        fetchMemberData();
        fetchTransactions();
        fetchPointsLogs();
        fetchSales();
    }, [id]);

    const fetchMemberData = async () => {
        try {
            setLoading(true);
            const response = await axios.get(`/api/members/${id}`);
            setMember(response.data.data);
        } catch (error) {
            console.error('获取会员详情失败:', error);
            message.error('获取会员详情失败');
        } finally {
            setLoading(false);
        }
    };

    const fetchTransactions = async () => {
        try {
            setTransactionsLoading(true);
            const response = await axios.get(`/api/members/${id}/transactions`, {
                params: { type: transactionFilter }
            });
            setTransactions(response.data.data);
        } catch (error) {
            console.error('获取交易记录失败:', error);
            message.error('获取交易记录失败');
        } finally {
            setTransactionsLoading(false);
        }
    };

    const fetchPointsLogs = async () => {
        try {
            setPointsLoading(true);
            const response = await axios.get(`/api/members/${id}/points-logs`);
            setPointsLogs(response.data.data);
        } catch (error) {
            console.error('获取积分记录失败:', error);
            message.error('获取积分记录失败');
        } finally {
            setPointsLoading(false);
        }
    };

    const fetchSales = async () => {
        try {
            setSalesLoading(true);
            const response = await axios.get(`/api/members/${id}/sales`);
            setSales(response.data.data);
        } catch (error) {
            console.error('获取消费记录失败:', error);
            message.error('获取消费记录失败');
        } finally {
            setSalesLoading(false);
        }
    };

    // 导出交易记录
    const handleExportTransactions = async () => {
        try {
            const response = await axios.get('/api/export/transactions', {
                responseType: 'blob',
                params: {
                    memberId: member?.id
                }
            });
            
            // 创建下载链接
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            
            // 设置文件名
            const filename = `${member?.name || '会员'}_交易记录_${new Date().toISOString().split('T')[0]}.csv`;
            link.setAttribute('download', filename);
            
            // 添加到文档并触发下载
            document.body.appendChild(link);
            link.click();
            
            // 清理
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            
            message.success(`已将"${member?.name || '会员'}交易记录"保存到您的下载文件夹`);
        } catch (error) {
            console.error('导出交易记录失败:', error);
            message.error('导出交易记录失败');
        }
    };

    // 导出积分记录
    const handleExportPointsLogs = async () => {
        try {
            const response = await axios.get('/api/export/points-logs', {
                responseType: 'blob',
                params: {
                    memberId: member?.id
                }
            });
            
            // 创建下载链接
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            
            // 设置文件名
            const filename = `${member?.name || '会员'}_积分记录_${new Date().toISOString().split('T')[0]}.csv`;
            link.setAttribute('download', filename);
            
            // 添加到文档并触发下载
            document.body.appendChild(link);
            link.click();
            
            // 清理
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            
            message.success(`已将"${member?.name || '会员'}积分记录"保存到您的下载文件夹`);
        } catch (error) {
            console.error('导出积分记录失败:', error);
            message.error('导出积分记录失败');
        }
    };

    // 导出会员消费记录
    const handleExportSales = async () => {
        try {
            const response = await axios.get('/api/export/member-sales', {
                responseType: 'blob',
                params: {
                    memberId: member?.id
                }
            });
            
            // 创建下载链接
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            
            // 设置文件名
            const filename = `${member?.name || '会员'}_消费记录_${new Date().toISOString().split('T')[0]}.csv`;
            link.setAttribute('download', filename);
            
            // 添加到文档并触发下载
            document.body.appendChild(link);
            link.click();
            
            // 清理
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            
            message.success(`已将"${member?.name || '会员'}消费记录"保存到您的下载文件夹`);
        } catch (error) {
            console.error('导出消费记录失败:', error);
            message.error('导出消费记录失败');
        }
    };

    // 假设的交易记录表格列定义
    const transactionColumns = [
        { title: '交易ID', dataIndex: 'id', key: 'id' },
        { title: '类型', dataIndex: 'type', key: 'type' },
        { title: '金额', dataIndex: 'amount', key: 'amount' },
        { title: '时间', dataIndex: 'createdAt', key: 'createdAt' }
    ];

    // 假设的积分记录表格列定义
    const pointsColumns = [
        { title: '积分ID', dataIndex: 'id', key: 'id' },
        { title: '类型', dataIndex: 'type', key: 'type' },
        { title: '积分', dataIndex: 'points', key: 'points' },
        { title: '时间', dataIndex: 'createdAt', key: 'createdAt' }
    ];

    // 假设的销售记录表格列定义
    const salesColumns = [
        { title: '订单ID', dataIndex: 'id', key: 'id' },
        { title: '订单号', dataIndex: 'orderNumber', key: 'orderNumber' },
        { title: '金额', dataIndex: 'actualAmount', key: 'actualAmount' },
        { title: '时间', dataIndex: 'createdAt', key: 'createdAt' }
    ];

    // 假设的销售记录详情表格列定义
    const salesItemColumns = [
        { title: '商品', dataIndex: ['product', 'name'], key: 'name' },
        { title: '数量', dataIndex: 'quantity', key: 'quantity' },
        { title: '单价', dataIndex: 'unitPrice', key: 'unitPrice' },
        { title: '小计', dataIndex: 'actualPrice', key: 'actualPrice' }
    ];

    if (loading) {
        return (
            <div style={{ textAlign: 'center', padding: '50px' }}>
                <Spin size="large" />
                <p>加载中...</p>
            </div>
        );
    }

    return (
        <>
            <BreadcrumbNav currentPageName={`会员详情 - ${member?.name || ''}`} />

            <Card title="会员详情">
                <Tabs defaultActiveKey="transactions">
                    <TabPane tab="交易记录" key="transactions">
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                            <div>
                                <Radio.Group value={transactionFilter} onChange={e => setTransactionFilter(e.target.value)}>
                                    <Radio.Button value="">全部</Radio.Button>
                                    <Radio.Button value="recharge">充值</Radio.Button>
                                    <Radio.Button value="consume">消费</Radio.Button>
                                    <Radio.Button value="refund">退款</Radio.Button>
                                </Radio.Group>
                            </div>
                            <Button 
                                type="primary" 
                                icon={<DownloadOutlined />}
                                onClick={handleExportTransactions}
                            >
                                导出交易记录
                            </Button>
                        </div>
                        <Table
                            columns={transactionColumns}
                            dataSource={Array.isArray(transactions) ? transactions : []}
                            rowKey="id"
                            pagination={false}
                            loading={transactionsLoading}
                            locale={{ emptyText: '暂无交易记录' }}
                        />
                    </TabPane>

                    <TabPane tab="积分记录" key="points">
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                            <div>
                                <Statistic title="当前积分" value={member?.points || 0} />
                            </div>
                            <Button 
                                type="primary" 
                                icon={<DownloadOutlined />}
                                onClick={handleExportPointsLogs}
                            >
                                导出积分记录
                            </Button>
                        </div>
                        <Table
                            columns={pointsColumns}
                            dataSource={Array.isArray(pointsLogs) ? pointsLogs : []}
                            rowKey="id"
                            pagination={false}
                            loading={pointsLoading}
                            locale={{ emptyText: '暂无积分记录' }}
                        />
                    </TabPane>

                    <TabPane tab="消费记录" key="sales">
                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
                            <Button 
                                type="primary" 
                                icon={<DownloadOutlined />}
                                onClick={handleExportSales}
                            >
                                导出消费记录
                            </Button>
                        </div>
                        <Table
                            columns={salesColumns}
                            dataSource={Array.isArray(sales) ? sales : []}
                            rowKey="id"
                            pagination={false}
                            loading={salesLoading}
                            locale={{ emptyText: '暂无消费记录' }}
                            expandable={{
                                expandedRowRender: record => (
                                    <Table
                                        columns={salesItemColumns}
                                        dataSource={Array.isArray(record.items) ? record.items : []}
                                        pagination={false}
                                        rowKey="id"
                                    />
                                )
                            }}
                        />
                    </TabPane>
                </Tabs>
            </Card>
        </>
    );
};

export default MemberDetail; 