import React, { useEffect, useState, useCallback } from 'react';
import { Table, Space, DatePicker, Input, Button, message, Card } from 'antd';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { Return } from '../types/return';
import { ReturnService } from '../services/return.service';
import { formatAmount } from '../utils/format';
import { BreadcrumbNav } from '../components/BreadcrumbNav';
import axios from '../utils/axios';
import { DownloadOutlined } from '@ant-design/icons';

const { RangePicker } = DatePicker;

const ReturnList: React.FC = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState<Return[]>([]);
    const [searchParams, setSearchParams] = useState({
        startDate: '',
        endDate: '',
        returnNumber: '',
        saleOrderNumber: ''
    });
    const [dateRange, setDateRange] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);

    // 确保数据始终是数组类型
    const safeData: Return[] = Array.isArray(data) ? data : [];

    const columns = [
        {
            title: '退货单号',
            dataIndex: 'returnNumber',
            key: 'returnNumber',
        },
        {
            title: '关联销售单号',
            dataIndex: 'sale',
            key: 'saleOrderNumber',
            render: (sale: any) => sale?.orderNumber || '-'
        },
        {
            title: '退款金额',
            dataIndex: 'totalAmount',
            key: 'totalAmount',
            render: (amount: number) => formatAmount(amount),
        },
        {
            title: '退款方式',
            dataIndex: 'refundMethod',
            key: 'refundMethod',
            render: (method: string) => {
                if (!method) return '-';
                return {
                    'cash': '现金',
                    'balance': '余额',
                    'card': '银行卡',
                    'wechat': '微信',
                    'alipay': '支付宝'
                }[method] || method;
            }
        },
        {
            title: '状态',
            dataIndex: 'status',
            key: 'status',
            render: (status: string) => ({
                completed: '已完成'
            }[status] || status)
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
            render: (_: any, record: Return) => (
                <Space size="middle">
                    <Button type="link" onClick={() => navigate(`/returns/${record.id}`)}>
                        查看详情
                    </Button>
                </Space>
            ),
        },
    ];

    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const result = await ReturnService.getAll(searchParams);
            console.log('获取到的退货数据:', result);
            setData(result);
        } catch (error) {
            console.error('加载退货记录失败:', error);
            message.error('加载退货记录失败');
        } finally {
            setLoading(false);
        }
    }, [searchParams]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    // 处理日期范围变化
    const handleDateRangeChange = (dates: any, dateStrings: [string, string]) => {
        setDateRange(dates ? dates : null);
        setSearchParams(prev => ({
            ...prev,
            startDate: dateStrings[0],
            endDate: dateStrings[1]
        }));
    };

    // 导出退货记录
    const handleExportReturns = async () => {
        try {
            // 构建查询参数
            const queryParams: any = {};
            if (dateRange && dateRange[0] && dateRange[1]) {
                queryParams.startDate = dateRange[0].format('YYYY-MM-DD');
                queryParams.endDate = dateRange[1].format('YYYY-MM-DD');
            }
            
            const response = await axios.get('/api/export/returns', {
                responseType: 'blob',
                params: queryParams
            });
            
            // 创建下载链接
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            
            // 设置文件名
            const today = dayjs().format('YYYY-MM-DD');
            let filename = `退货记录_${today}.csv`;
            
            // 如果有日期范围，则在文件名中体现
            if (dateRange && dateRange[0] && dateRange[1]) {
                const startDate = dateRange[0].format('YYYYMMDD');
                const endDate = dateRange[1].format('YYYYMMDD');
                filename = `退货记录_${startDate}至${endDate}.csv`;
            }
            
            link.setAttribute('download', filename);
            
            // 添加到文档并触发下载
            document.body.appendChild(link);
            link.click();
            
            // 清理
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            
            message.success('已将"退货记录"保存到您的下载文件夹');
        } catch (error) {
            console.error('导出退货记录失败:', error);
            message.error('导出退货记录失败');
        }
    };

    return (
        <>
            <BreadcrumbNav currentPageName="退货管理" />
            <Card title="退货列表">
                <div style={{ marginBottom: 16 }}>
                    <Space size="large">
                        <RangePicker
                            onChange={handleDateRangeChange}
                            placeholder={['开始日期', '结束日期']}
                        />
                        <Input
                            placeholder="退货单号"
                            onChange={(e) => setSearchParams({ ...searchParams, returnNumber: e.target.value })}
                            style={{ width: 200 }}
                        />
                        <Input
                            placeholder="销售单号"
                            onChange={(e) => setSearchParams({ ...searchParams, saleOrderNumber: e.target.value })}
                            style={{ width: 200 }}
                        />
                        <Button type="primary" onClick={loadData}>
                            搜索
                        </Button>
                        <Button 
                            type="primary" 
                            icon={<DownloadOutlined />}
                            onClick={handleExportReturns}
                        >
                            导出退货记录
                        </Button>
                    </Space>
                </div>
                <Table
                    columns={columns}
                    dataSource={safeData}
                    loading={loading}
                    rowKey="id"
                />
            </Card>
        </>
    );
};

export default ReturnList; 