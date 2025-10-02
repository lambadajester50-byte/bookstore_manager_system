import React, { useState, useEffect } from 'react';
import { Card, Table, Typography, Button, Tag, Statistic, Row, Col, Divider, Select, message } from 'antd';
import { ArrowLeftOutlined, GiftOutlined, ReloadOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import axios from '../../utils/axios';
import { AuthService } from '../../services/auth.service';

const { Title, Text } = Typography;
const { Option } = Select;

const CustomerPointsLogs: React.FC = () => {
  const [pointsLogs, setPointsLogs] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [pointsType, setPointsType] = useState<string>(''); // 积分类型筛选
  const navigate = useNavigate();

  useEffect(() => {
    fetchPointsLogs();
  }, [pointsType]);

  const fetchPointsLogs = async () => {
    try {
      setLoading(true);
      const user = AuthService.getCurrentUser();
      if (!user || !user.id) {
        navigate('/login');
        return;
      }

      // 构建查询参数
      let url = `/api/members/${user.id}/points-logs`;
      if (pointsType) {
        url += `?type=${pointsType}`;
      }

      const response = await axios.get(url);
      setPointsLogs(response.data.data);
      setSummary(response.data.summary);
    } catch (error) {
      console.error('获取积分记录失败:', error);
    } finally {
      setLoading(false);
    }
  };

  // 获取积分类型的标签颜色
  const getPointsTypeTag = (type: string) => {
    switch (type) {
      case 'earn':
        return <Tag color="green">获得</Tag>;
      case 'use':
        return <Tag color="red">使用</Tag>;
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
      render: (type: string) => getPointsTypeTag(type),
    },
    {
      title: '积分变化',
      dataIndex: 'points',
      key: 'points',
      render: (points: number) => {
        const isPositive = points > 0;
        return (
          <Text style={{ color: isPositive ? '#52c41a' : '#f5222d' }}>
            {isPositive ? '+' : ''}{points}
          </Text>
        );
      },
    },
    {
      title: '变动前积分',
      dataIndex: 'pointsBefore',
      key: 'pointsBefore',
    },
    {
      title: '变动后积分',
      dataIndex: 'pointsAfter',
      key: 'pointsAfter',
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
      title: '原因',
      dataIndex: 'reason',
      key: 'reason',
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
        <GiftOutlined style={{ marginRight: 8 }} /> 我的积分记录
      </Title>
      <Divider />
      
      <Card 
        style={{ marginBottom: 24, boxShadow: '0 4px 12px rgba(0,0,0,0.08)', borderRadius: '12px' }}
      >
        <Row gutter={24}>
          <Col span={8}>
            <Statistic 
              title="当前积分" 
              value={summary.currentPoints || 0} 
              valueStyle={{ color: '#52c41a' }}
              prefix={<GiftOutlined />}
            />
          </Col>
          <Col span={8}>
            <Statistic 
              title="累计获得积分" 
              value={summary.totalEarned || 0} 
              valueStyle={{ color: '#1890ff' }}
            />
          </Col>
          <Col span={8}>
            <Statistic 
              title="累计使用积分" 
              value={summary.totalUsed || 0} 
              valueStyle={{ color: '#f5222d' }}
            />
          </Col>
        </Row>
      </Card>
      
      <Card
        title="积分记录"
        extra={
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <Select 
              style={{ width: 120, marginRight: 16 }} 
              placeholder="积分类型"
              value={pointsType || undefined}
              onChange={setPointsType}
              allowClear
            >
              <Option value="earn">获得</Option>
              <Option value="use">使用</Option>
              <Option value="adjust">调整</Option>
            </Select>
            <Button 
              icon={<ReloadOutlined />} 
              onClick={fetchPointsLogs}
            >
              刷新
            </Button>
          </div>
        }
        style={{ boxShadow: '0 4px 12px rgba(0,0,0,0.08)', borderRadius: '12px' }}
      >
        <Table 
          columns={columns} 
          dataSource={pointsLogs} 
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

export default CustomerPointsLogs; 