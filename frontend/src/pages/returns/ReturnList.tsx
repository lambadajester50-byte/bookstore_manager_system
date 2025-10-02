import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Typography, Divider, Tag, DatePicker, Input, Space, Select, Row, Col, Tooltip, Badge, message } from 'antd';
import { SearchOutlined, EyeOutlined, CheckCircleOutlined, ClockCircleOutlined, CloseCircleOutlined, DownloadOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { ReturnService } from '../../services/return.service';
import dayjs from 'dayjs';
import { BreadcrumbNav, PageContent, NavButton } from '../../components';
import { smoothNavigate } from '../../utils/navigation';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

// 格式化金额函数
const formatAmount = (amount: number | undefined | string): string => {
  if (amount === undefined || amount === null) return '¥0.00';
  
  // 如果是字符串，尝试转换为数字
  if (typeof amount === 'string') {
    amount = parseFloat(amount);
  }
  
  // 检查是否是有效数字
  if (isNaN(amount) || typeof amount !== 'number') return '¥0.00';
  
  // 确保有两位小数
  return `¥${amount.toFixed(2)}`;
};

// 格式化退货状态
const formatReturnStatus = (status: string, record: any) => {
  const statusMap: {[key: string]: {color: string, text: string, icon: React.ReactNode}} = {
    'pending': { 
      color: 'orange', 
      text: '待审核', 
      icon: <ClockCircleOutlined /> 
    },
    'approved': { 
      color: 'green', 
      text: '已批准', 
      icon: <CheckCircleOutlined /> 
    },
    'rejected': { 
      color: 'red', 
      text: '已拒绝', 
      icon: <CloseCircleOutlined /> 
    },
    'completed': { 
      color: 'blue', 
      text: '已完成', 
      icon: <CheckCircleOutlined /> 
    }
  };
  
  const statusInfo = statusMap[status] || { color: 'default', text: status, icon: null };
  
  // 检查是否有额外的上下文信息
  const hasComment = record.reviewComment && record.reviewComment.trim() !== '';
  
  return (
    <Tooltip title={hasComment ? `批注: ${record.reviewComment}` : undefined}>
      <Tag color={statusInfo.color} icon={statusInfo.icon}>
        {statusInfo.text}
      </Tag>
    </Tooltip>
  );
};

const ReturnList: React.FC = () => {
  const [returns, setReturns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null);
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const navigate = useNavigate();

  useEffect(() => {
    fetchReturns();
  }, []);

  const fetchReturns = async () => {
    try {
      setLoading(true);
      
      const params: any = {};
      
      if (dateRange && dateRange[0] && dateRange[1]) {
        params.startDate = dateRange[0].format('YYYY-MM-DD');
        params.endDate = dateRange[1].format('YYYY-MM-DD');
      }
      
      if (statusFilter) {
        params.status = statusFilter;
      }
      
      console.log('开始获取退货记录，参数:', params);
      const data = await ReturnService.getAll(params);
      console.log('获取退货记录成功，记录数:', Array.isArray(data) ? data.length : 0);
      
      // 数据验证
      if (!Array.isArray(data)) {
        console.error('获取到的退货数据不是数组:', data);
        setReturns([]);
        return;
      }
      
      // 确保每个退货记录包含必要的字段
      const validReturns = data.filter(item => {
        if (!item || typeof item !== 'object') {
          console.warn('退货记录无效:', item);
          return false;
        }
        return true;
      });
      
      setReturns(validReturns);
    } catch (error) {
      console.error('获取退货记录失败:', error);
      setReturns([]);
    } finally {
      setLoading(false);
    }
  };

  const handleViewDetail = (id: number) => {
    smoothNavigate(navigate, `/returns/${id}`);
  };

  const handleSearch = () => {
    fetchReturns();
  };

  const handleReset = () => {
    setDateRange(null);
    setSearchText('');
    setStatusFilter('');
    fetchReturns();
  };

  // 过滤数据
  const filteredReturns = Array.isArray(returns) ? returns.filter(item => {
    if (!searchText) return true;
    
    const searchLower = searchText.toLowerCase();
    return (
      (item.returnNumber && item.returnNumber.toLowerCase().includes(searchLower)) ||
      (item.sale?.orderNumber && item.sale.orderNumber.toLowerCase().includes(searchLower)) ||
      (item.sale?.member?.name && item.sale.member.name.toLowerCase().includes(searchLower)) ||
      (item.operator?.realName && item.operator.realName.toLowerCase().includes(searchLower))
    );
  }) : [];

  const columns = [
    {
      title: '退货单号',
      dataIndex: 'returnNumber',
      key: 'returnNumber',
    },
    {
      title: '订单编号',
      dataIndex: ['sale', 'orderNumber'],
      key: 'orderNumber',
    },
    {
      title: '会员',
      dataIndex: ['sale', 'member', 'name'],
      key: 'memberName',
      render: (text: string, record: any) => record.sale.member ? record.sale.member.name : '非会员',
    },
    {
      title: '申请时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (text: string) => new Date(text).toLocaleString(),
      sorter: (a: any, b: any) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    },
    {
      title: '退款金额',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      render: (amount: number) => formatAmount(amount),
      sorter: (a: any, b: any) => a.totalAmount - b.totalAmount,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string, record: any) => formatReturnStatus(status, record),
      filters: [
        { text: '待审核', value: 'pending' },
        { text: '已批准', value: 'approved' },
        { text: '已拒绝', value: 'rejected' },
        { text: '已完成', value: 'completed' }
      ],
      onFilter: (value: any, record: any) => record.status === value,
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: any) => (
        <Button 
          type="link" 
          icon={<EyeOutlined />} 
          onClick={() => handleViewDetail(record.id)}
        >
          查看详情
        </Button>
      ),
    },
  ];

  // 导出退货数据为CSV
  const exportToCSV = () => {
    try {
      if (!returns || returns.length === 0) {
        message.error('没有可导出的数据');
        return;
      }

      // 构建CSV内容
      const headers = ['退货单号', '订单编号', '会员', '申请时间', '退款金额', '退款方式', '状态', '操作员', '审核人', '审核时间'];
      
      const rows = returns.map(item => [
        item.returnNumber || '',
        item.sale?.orderNumber || '',
        item.sale?.member?.name || '非会员',
        item.createdAt ? new Date(item.createdAt).toLocaleString() : '',
        item.totalAmount ? parseFloat(item.totalAmount).toFixed(2) : '0.00',
        (() => {
          const methodMap: {[key: string]: string} = {
            'cash': '现金',
            'card': '银行卡',
            'wechat': '微信支付',
            'alipay': '支付宝',
            'balance': '会员余额'
          };
          return methodMap[item.refundMethod] || item.refundMethod || '';
        })(),
        (() => {
          const statusMap: {[key: string]: string} = {
            'pending': '待审核',
            'approved': '已批准',
            'rejected': '已拒绝',
            'completed': '已完成',
            'cancelled': '已取消'
          };
          return statusMap[item.status] || item.status || '';
        })(),
        item.operator?.realName || '',
        item.reviewer?.realName || '',
        item.reviewedAt ? new Date(item.reviewedAt).toLocaleString() : ''
      ]);
      
      // 添加表头
      rows.unshift(headers);
      
      // 转换为CSV格式
      const csvContent = rows.map(row => row.map(cell => {
        // 如果单元格内容包含逗号、引号或换行符，则用引号括起来并处理内部引号
        if (cell.includes(',') || cell.includes('"') || cell.includes('\n')) {
          return `"${cell.replace(/"/g, '""')}"`;
        }
        return cell;
      }).join(',')).join('\n');
      
      // 创建Blob对象和下载链接
      const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `退货记录_${new Date().toISOString().slice(0, 10)}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      message.success('导出成功');
    } catch (error) {
      console.error('导出CSV失败:', error);
      message.error('导出失败，请重试');
    }
  };

  return (
    <PageContent animation="slide-up">
      <BreadcrumbNav currentPageName="退货记录" />
      <Card 
        title="退货记录管理"
        extra={
          <Button 
            type="primary" 
            icon={<DownloadOutlined />} 
            onClick={exportToCSV}
            disabled={loading || returns.length === 0}
          >
            导出记录
          </Button>
        }
      >
        <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
          <Col span={24}>
            <Space size="large">
              <RangePicker
                value={dateRange}
                onChange={(dates) => setDateRange(dates)}
                style={{ width: 320 }}
              />
              <Select
                placeholder="退货状态"
                style={{ width: 120 }}
                allowClear
                value={statusFilter}
                onChange={(value) => setStatusFilter(value)}
              >
                <Option value="pending">待审核</Option>
                <Option value="approved">已批准</Option>
                <Option value="rejected">已拒绝</Option>
                <Option value="completed">已完成</Option>
              </Select>
              
              <Input
                placeholder="搜索单号/会员/操作员"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                style={{ width: 220 }}
                prefix={<SearchOutlined />}
                allowClear
              />
              
              <Button type="primary" onClick={handleSearch}>
                搜索
              </Button>
              <Button onClick={handleReset}>
                重置
              </Button>
            </Space>
          </Col>
        </Row>

        <Table 
          columns={columns}
          dataSource={filteredReturns}
          rowKey="id"
          loading={loading}
          pagination={{
            defaultPageSize: 10,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条记录`
          }}
        />
      </Card>
    </PageContent>
  );
};

export default ReturnList; 