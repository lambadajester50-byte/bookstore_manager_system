import React, { useState, useEffect } from 'react';
import { Card, Table, Typography, Button, Tag, Statistic, Row, Col, Divider, Select, message } from 'antd';
import { ArrowLeftOutlined, TransactionOutlined, ReloadOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import axios from '../../utils/axios';
import { AuthService } from '../../services/auth.service';

const { Title, Text } = Typography;
const { Option } = Select;

// 格式化金额函数
const formatAmount = (amount: number): string => {
  return `¥${Math.abs(amount).toFixed(2)}`;
};

const CustomerTransactions: React.FC = () => {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [transactionType, setTransactionType] = useState<string>(''); // 交易类型筛选
  const navigate = useNavigate();

  useEffect(() => {
    fetchTransactions();
  }, [transactionType]);

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      const user = AuthService.getCurrentUser();
      if (!user || !user.id) {
        navigate('/login');
        return;
      }

      // 构建查询参数
      let url = `/api/members/${user.id}/transactions`;
      if (transactionType) {
        url += `?type=${transactionType}`;
      }

      const response = await axios.get(url);
      setTransactions(response.data.data);
      setSummary(response.data.summary);
    } catch (error) {
      console.error('获取交易记录失败:', error);
    } finally {
      setLoading(false);
    }
  };

  // 获取交易类型的标签颜色
  const getTransactionTypeTag = (type: string) => {
    switch (type) {
      case 'recharge':
        return <Tag color="green">充值</Tag>;
      case 'consume':
        return <Tag color="red">消费</Tag>;
      case 'refund':
        return <Tag color="blue">退款</Tag>;
      case 'adjust':
        return <Tag color="orange">调整</Tag>;
      default:
        return <Tag>{type}</Tag>;
    }
  };

  // 表格列配置
  const columns = [
    {
      title: '时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (text: string) => new Date(text).toLocaleString(),
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      render: (type: string) => getTransactionTypeTag(type),
    },
    {
      title: '金额',
      dataIndex: 'amount',
      key: 'amount',
      render: (amount: number) => {
        const isPositive = amount > 0;
        return (
          <Text style={{ color: isPositive ? '#52c41a' : '#f5222d' }}>
            {isPositive ? '+' : ''}{formatAmount(amount)}
          </Text>
        );
      },
    },
    {
      title: '交易前余额',
      dataIndex: 'balanceBefore',
      key: 'balanceBefore',
      render: (amount: number) => formatAmount(amount),
    },
    {
      title: '交易后余额',
      dataIndex: 'balanceAfter',
      key: 'balanceAfter',
      render: (amount: number) => formatAmount(amount),
    },
    {
      title: '相关订单',
      dataIndex: 'relatedOrder',
      key: 'relatedOrder',
      render: (order: string) => {
        if (!order) return '-';
        return (
          <Button 
            type="link" 
            onClick={async () => {
              try {
                // 根据订单号查询订单ID
                const response = await axios.get(`/api/sales/by-order-number/${order}`);
                const saleId = response.data.data.id;
                navigate(`/customer/orders/${saleId}`);
              } catch (error) {
                console.error('获取订单ID失败:', error);
                message.error('无法获取订单详情');
              }
            }}
          >
            {order}
          </Button>
        );
      },
    },
    {
      title: '备注',
      dataIndex: 'remark',
      key: 'remark',
      render: (text: string) => text || '-',
    },
  ];

  return (
    <div style={{ padding: '0 24px' }}>
      <Button 
        type="link" 
        icon={<ArrowLeftOutlined />} 
        onClick={() => navigate('/customer')}
        style={{ marginBottom: 16, padding: 0 }}
      >
        返回会员中心
      </Button>
      
      <Title level={2} style={{ display: 'flex', alignItems: 'center' }}>
        <TransactionOutlined style={{ marginRight: 8 }} /> 我的交易记录
      </Title>
      <Divider />
      
      <Card 
        style={{ marginBottom: 24, boxShadow: '0 4px 12px rgba(0,0,0,0.08)', borderRadius: '12px' }}
      >
        <Row gutter={24}>
          <Col span={6}>
            <Statistic 
              title="账户余额" 
              value={summary.currentBalance || 0} 
              precision={2} 
              prefix="¥"
              valueStyle={{ color: '#1890ff' }}
            />
          </Col>
          <Col span={6}>
            <Statistic 
              title="总充值" 
              value={Math.abs(summary.totalRecharge || 0)} 
              precision={2} 
              prefix="¥"
              valueStyle={{ color: '#52c41a' }}
            />
          </Col>
          <Col span={6}>
            <Statistic 
              title="总消费" 
              value={Math.abs(summary.totalConsume || 0)} 
              precision={2} 
              prefix="¥"
              valueStyle={{ color: '#f5222d' }}
            />
          </Col>
          <Col span={6}>
            <Statistic 
              title="总退款" 
              value={Math.abs(summary.totalRefund || 0)} 
              precision={2} 
              prefix="¥"
              valueStyle={{ color: '#1890ff' }}
            />
          </Col>
        </Row>
      </Card>
      
      <Card
        title="交易记录"
        extra={
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <Select 
              style={{ width: 120, marginRight: 16 }} 
              placeholder="交易类型"
              value={transactionType || undefined}
              onChange={setTransactionType}
              allowClear
            >
              <Option value="recharge">充值</Option>
              <Option value="consume">消费</Option>
              <Option value="refund">退款</Option>
              <Option value="adjust">调整</Option>
            </Select>
            <Button 
              icon={<ReloadOutlined />} 
              onClick={fetchTransactions}
            >
              刷新
            </Button>
          </div>
        }
        style={{ boxShadow: '0 4px 12px rgba(0,0,0,0.08)', borderRadius: '12px' }}
      >
        <Table 
          columns={columns} 
          dataSource={transactions} 
          rowKey="id" 
          loading={loading}
          pagination={{ 
            pageSize: 10,
            showTotal: (total) => `共 ${total} 条记录`
          }}
        />
      </Card>
    </div>
  );
};

export default CustomerTransactions; 