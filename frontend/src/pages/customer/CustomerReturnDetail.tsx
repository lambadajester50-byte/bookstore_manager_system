import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Card, Button, Typography, Descriptions, Divider, Spin, 
  message, Table, Tag, Space, Alert, Badge, Progress 
} from 'antd';
import { 
  ArrowLeftOutlined, ShoppingOutlined, InfoCircleOutlined, 
  ExclamationCircleOutlined, CheckCircleOutlined 
} from '@ant-design/icons';
import { ReturnService } from '../../services/return.service';
import axios from '../../utils/axios';
import { formatAmount } from '../../utils/format';

const { Title, Text } = Typography;

// 格式化状态显示
const formatStatus = (status: string) => {
  const statusMap: Record<string, { color: string; text: string }> = {
    'pending': { color: 'orange', text: '待审核' },
    'approved': { color: 'green', text: '已批准' },
    'rejected': { color: 'red', text: '已拒绝' },
    'completed': { color: 'blue', text: '已完成' },
    'cancelled': { color: 'gray', text: '已取消' }
  };
  return (
    <Tag color={statusMap[status]?.color || 'default'}>
      {statusMap[status]?.text || status}
    </Tag>
  );
};

const CustomerReturnDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [returnData, setReturnData] = useState<any>(null);
  const [orderData, setOrderData] = useState<any>(null);
  const navigate = useNavigate();

  // 计算退货比例
  const returnPercentage = useMemo(() => {
    if (!orderData || !orderData.items || !returnData || !returnData.items) return null;

    // 创建一个Map来快速查找原订单每个商品的总数量
    const orderItemsMap = new Map();
    orderData.items.forEach((item: any) => {
      orderItemsMap.set(item.product.id, {
        totalQuantity: item.quantity,
        returnedQuantity: item.returnedQuantity || 0
      });
    });

    // 计算当前退货包含的商品数量
    let currentReturnItems = 0;
    returnData.items.forEach((item: any) => {
      if (item.product && item.product.id) {
        currentReturnItems += item.quantity;
      }
    });

    // 计算订单中所有商品的总数量
    const totalOrderItems = orderData.items.reduce((sum: number, item: any) => sum + item.quantity, 0);
    
    // 计算订单中已退货的总数量（不包括当前退货）
    const totalReturnedItems = orderData.items.reduce((sum: number, item: any) => sum + (item.returnedQuantity || 0), 0);
    
    // 当前退货所占百分比
    const currentReturnPercentage = Math.round((currentReturnItems / totalOrderItems) * 100);
    
    // 总退货百分比(包括本次和之前的退货)
    const totalReturnPercentage = Math.round(((totalReturnedItems + currentReturnItems) / totalOrderItems) * 100);
    
    return {
      currentReturnPercentage,
      totalReturnPercentage,
      isFullyReturned: totalReturnPercentage >= 100,
      isPartialReturned: totalReturnPercentage > 0 && totalReturnPercentage < 100
    };
  }, [orderData, returnData]);

  const fetchReturnDetail = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);

    try {
      console.log(`加载退货单详情(ID: ${id})...`);
      const data = await ReturnService.getOne(Number(id));
      console.log('获取到退货单数据:', JSON.stringify(data, null, 2));
      
      // 验证数据格式
      if (!data) {
        throw new Error('获取退货单详情失败: 未返回数据');
      }
      
      // 确保items是数组
      if (!data.items) {
        console.warn('退货单数据缺少items字段，设置为空数组');
        data.items = [];
      } else if (!Array.isArray(data.items)) {
        console.warn('退货单items字段不是数组，转换为空数组');
        data.items = [];
      }
      
      // 确保每个item都有product对象
      data.items = data.items.map((item: any) => {
        if (!item.product) {
          console.warn(`退货单项 ID:${item.id} 缺少product信息，设置为空对象`);
          item.product = { name: '未知商品', code: '未知编码', author: '未知', publisher: '未知' };
        }
        return item;
      });
      
      setReturnData(data);
      console.log('退货单数据处理完成:', JSON.stringify(data, null, 2));
      
      // 获取关联的订单详情
      if (data.sale && data.sale.id) {
        try {
          const orderResponse = await axios.get(`/api/sales/${data.sale.id}`);
          if (orderResponse.data && orderResponse.data.data) {
            setOrderData(orderResponse.data.data);
          }
        } catch (orderError) {
          console.error('获取关联订单详情失败:', orderError);
        }
      }
    } catch (error: any) {
      console.error('加载退货单详情失败:', error);
      setError(error.message || '加载退货单详情失败');
      message.error('加载退货单详情失败: ' + (error.message || '未知错误'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReturnDetail();
  }, [id]);

  // 商品列表的列定义
  const columns = [
    {
      title: '商品编码',
      dataIndex: ['product', 'code'],
      key: 'code',
      render: (text: string) => text || '未知编码',
    },
    {
      title: '商品名称',
      dataIndex: ['product', 'name'],
      key: 'name',
      render: (text: string) => text || '未知商品',
    },
    {
      title: '作者',
      dataIndex: ['product', 'author'],
      key: 'author',
      render: (text: string) => text || '未知',
    },
    {
      title: '出版社',
      dataIndex: ['product', 'publisher'],
      key: 'publisher',
      render: (text: string) => text || '未知',
    },
    {
      title: '数量',
      dataIndex: 'quantity',
      key: 'quantity',
    },
    {
      title: '单价',
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      render: (price: number) => formatAmount(price),
    },
    {
      title: '总价',
      dataIndex: 'totalPrice',
      key: 'totalPrice',
      render: (price: number) => formatAmount(price),
    },
    {
      title: '折扣',
      dataIndex: 'discountAmount',
      key: 'discountAmount',
      render: (amount: number) => formatAmount(amount),
    },
    {
      title: '实际金额',
      dataIndex: 'actualPrice',
      key: 'actualPrice',
      render: (price: number) => formatAmount(price),
    },
  ];

  const handleCancelReturn = async (returnId: number) => {
    try {
      await ReturnService.cancelReturn(returnId);
      message.success('退货申请已成功取消');
      // 重新加载退货详情
      fetchReturnDetail();
      // 如果需要，可以添加导航回退货列表的逻辑
      // navigate('/customer/returns');
    } catch (error: any) {
      console.error('取消退货申请失败:', error);
      message.error(error.response?.data?.message || '取消退货申请失败');
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <Spin size="large">
          <div style={{
            padding: '50px',
            textAlign: 'center',
            background: 'rgba(0, 0, 0, 0.05)',
            borderRadius: '4px',
            width: '300px',
            height: '200px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <div>加载退货单详情...</div>
          </div>
        </Spin>
      </div>
    );
  }

  if (error) {
    return (
      <Alert
        message="加载失败"
        description={error}
        type="error"
        showIcon
        action={
          <Button type="primary" onClick={() => navigate('/customer/returns')}>
            返回列表
          </Button>
        }
      />
    );
  }

  if (!returnData) {
    return (
      <Alert
        message="未找到数据"
        description="找不到请求的退货单数据"
        type="warning"
        showIcon
        action={
          <Button type="primary" onClick={() => navigate('/customer/returns')}>
            返回列表
          </Button>
        }
      />
    );
  }

  return (
    <div>
      <Card>
        <Space align="center" style={{ marginBottom: 16 }}>
          <Button 
            icon={<ArrowLeftOutlined />} 
            onClick={() => navigate('/customer/returns')}
          >
            返回列表
          </Button>
          <Title level={3} style={{ margin: 0 }}>
            退货详情
          </Title>
          {formatStatus(returnData.status)}
        </Space>
        
        <Divider />
        
        {returnPercentage && returnPercentage.isFullyReturned && (
          <Alert
            message="全部商品已退货"
            description="此订单中的所有商品已全部退货处理完成。"
            type="success"
            showIcon
            icon={<CheckCircleOutlined />}
            style={{ marginBottom: 16 }}
          />
        )}
        
        {returnPercentage && returnPercentage.isPartialReturned && !returnPercentage.isFullyReturned && (
          <Alert
            message={`部分商品已退货 (总计${returnPercentage.totalReturnPercentage}%)`}
            description={
              <div>
                <p>此订单部分商品已退货。</p>
                <Space direction="vertical" style={{ width: '100%' }}>
                  <div>当前退货比例: {returnPercentage.currentReturnPercentage}%</div>
                  <Progress percent={returnPercentage.currentReturnPercentage} />
                  <div>总退货比例: {returnPercentage.totalReturnPercentage}%</div>
                  <Progress percent={returnPercentage.totalReturnPercentage} />
                </Space>
              </div>
            }
            type="warning"
            showIcon
            icon={<ExclamationCircleOutlined />}
            style={{ marginBottom: 16 }}
          />
        )}
        
        <Descriptions title="基本信息" bordered column={2} size="middle">
          <Descriptions.Item label="退货单号">{returnData.returnNumber}</Descriptions.Item>
          <Descriptions.Item label="关联订单号">{returnData.sale?.orderNumber || '未知'}</Descriptions.Item>
          <Descriptions.Item label="申请日期">{new Date(returnData.createdAt).toLocaleString()}</Descriptions.Item>
          <Descriptions.Item label="状态">{formatStatus(returnData.status)}</Descriptions.Item>
          <Descriptions.Item label="退款方式">{returnData.refundMethod === 'balance' ? '余额退款' : returnData.refundMethod}</Descriptions.Item>
          <Descriptions.Item label="退款金额">{formatAmount(returnData.totalAmount)}</Descriptions.Item>
          
          {returnData.refundBalance > 0 && (
            <Descriptions.Item label="退回余额">{formatAmount(returnData.refundBalance)}</Descriptions.Item>
          )}
          
          {returnData.refundAmount > 0 && (
            <Descriptions.Item label="现金退款">{formatAmount(returnData.refundAmount)}</Descriptions.Item>
          )}
          
          {returnData.deductedPoints > 0 && (
            <Descriptions.Item label="扣除积分">{returnData.deductedPoints} 积分</Descriptions.Item>
          )}
          
          <Descriptions.Item label="退货原因" span={2}>{returnData.reason || '无'}</Descriptions.Item>
          
          {returnData.status !== 'pending' && (
            <>
              <Descriptions.Item label="审核时间">{returnData.reviewedAt ? new Date(returnData.reviewedAt).toLocaleString() : '未审核'}</Descriptions.Item>
              <Descriptions.Item label="审核结果">{formatStatus(returnData.status)}</Descriptions.Item>
              {returnData.reviewComment && (
                <Descriptions.Item label="审核意见" span={2}>{returnData.reviewComment}</Descriptions.Item>
              )}
            </>
          )}
        </Descriptions>
        
        <Divider />
        
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 16 }}>
          <ShoppingOutlined style={{ fontSize: 20, marginRight: 8 }} />
          <Title level={4} style={{ margin: 0 }}>退货商品</Title>
          <Badge 
            count={returnData.items.reduce((total: number, item: any) => total + item.quantity, 0)} 
            style={{ marginLeft: 8, backgroundColor: '#108ee9' }} 
          />
        </div>
        
        <Table 
          columns={columns} 
          dataSource={returnData.items} 
          rowKey="id" 
          pagination={false}
          summary={() => (
            <Table.Summary>
              <Table.Summary.Row>
                <Table.Summary.Cell index={0} colSpan={8} align="right">
                  <strong>总计：</strong>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={1}>
                  <strong>{formatAmount(returnData.totalAmount)}</strong>
                </Table.Summary.Cell>
              </Table.Summary.Row>
            </Table.Summary>
          )}
        />
        
        {returnData.status === 'pending' && (
          <div style={{ marginTop: 16, textAlign: 'right' }}>
            <Button 
              type="primary" 
              danger 
              onClick={() => handleCancelReturn(Number(id))}
            >
              取消申请
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
};

export default CustomerReturnDetail; 