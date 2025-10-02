import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Descriptions, Table, Typography, Button, Divider, Tag, Row, Col, Modal, Form, InputNumber, Select, Input, message, Checkbox, Alert, Space, Badge, List, Radio, Progress } from 'antd';
import { ArrowLeftOutlined, ShoppingOutlined, RollbackOutlined, InfoCircleOutlined, ExclamationCircleOutlined, CheckCircleOutlined } from '@ant-design/icons';
import axios from '../../utils/axios';
import { ReturnService } from '../../services/return.service';
import { AuthService } from '../../services/auth.service';
import eventBus, { EventTypes } from '../../utils/eventBus';

const { Title, Text } = Typography;
const { Option } = Select;
const { TextArea } = Input;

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

// 计算已退货金额和数量
const calculateRefundedAmount = (orderItems: any[], returnHistoryItems: any[]) => {
  if (!orderItems || !returnHistoryItems) return { refundedAmount: 0, hasFullyRefunded: false, hasPendingReturn: false };

  let totalItems = 0;
  let totalReturnedItems = 0;
  let refundedAmount = 0;
  let hasPendingReturn = false;

  // 计算订单中所有商品总数
  orderItems.forEach(item => {
    totalItems += item.quantity;
  });

  // 计算退货历史中所有退货商品的数量和金额
  returnHistoryItems.forEach(returnRecord => {
    // 检查是否有待处理的退货
    if (returnRecord.status === 'pending') {
      hasPendingReturn = true;
    }

    // 只计算已批准和已完成的退货
    if (['approved', 'completed'].includes(returnRecord.status)) {
      // 如果退货记录有totalAmount属性，直接使用
      if (returnRecord.totalAmount && typeof returnRecord.totalAmount === 'number') {
        refundedAmount += returnRecord.totalAmount;
      } else {
        // 否则累加items中的金额
        returnRecord.items.forEach((item: any) => {
          refundedAmount += (item.actualPrice || 0);
        });
      }
      
      // 累计退货数量
      returnRecord.items.forEach((item: any) => {
        totalReturnedItems += (item.quantity || 0);
      });
    }
  });

  // 判断是否全部商品都已退货
  const hasFullyRefunded = totalReturnedItems >= totalItems;
  
  // 如果是全部退货且总金额异常，使用订单实际金额
  if (hasFullyRefunded && orderItems.length > 0 && refundedAmount <= 0) {
    // 尝试从orderItems中获取总金额
    refundedAmount = orderItems.reduce((sum, item) => sum + (item.actualPrice || 0), 0);
  }

  return { 
    refundedAmount, 
    hasFullyRefunded, 
    hasPendingReturn,
    returnedPercentage: totalItems > 0 ? Math.round((totalReturnedItems / totalItems) * 100) : 0
  };
};

const CustomerOrderDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [orderData, setOrderData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [returnModalVisible, setReturnModalVisible] = useState(false);
  const [returnItems, setReturnItems] = useState<any[]>([]);
  const [returnMethod, setReturnMethod] = useState<string>('cash');
  const [returnReason, setReturnReason] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [returnHistory, setReturnHistory] = useState<any[]>([]);
  const [returnHistoryVisible, setReturnHistoryVisible] = useState(false);
  const currentUser = AuthService.getCurrentUser();
  const [mainTablePageSize, setMainTablePageSize] = useState<number>(10);
  const [returnItemsPageSize, setReturnItemsPageSize] = useState<number>(5);
  const [returnHistoryPageSize, setReturnHistoryPageSize] = useState<number>(5);

  // 计算已退款金额
  const returnedAmount = useMemo(() => {
    if (!returnHistory || returnHistory.length === 0) return 0;
    
    // 只计算已完成的退货单
    return returnHistory
      .filter(r => r.status === 'completed')
      .reduce((sum, item) => sum + (item.totalAmount || 0), 0);
  }, [returnHistory]);
  
  // 检查是否有未审核的退货申请
  const hasPendingReturns = useMemo(() => {
    if (!returnHistory || returnHistory.length === 0) return false;
    return returnHistory.some(r => r.status === 'pending');
  }, [returnHistory]);
  
  // 检查是否有可退商品
  const hasReturnableItems = useMemo(() => {
    if (!orderData || !Array.isArray(orderData.items)) return false;
    
    return orderData.items.some((item: any) => 
      (item.quantity - (item.returnedQuantity || 0)) > 0
    );
  }, [orderData]);
  
  // 检查是否全部商品已退货
  const isFullyReturned = useMemo(() => {
    if (!orderData || !Array.isArray(orderData.items) || orderData.items.length === 0) return false;
    
    return orderData.items.every((item: any) => 
      item.returnedQuantity && item.returnedQuantity >= item.quantity
    );
  }, [orderData]);
  
  // 计算退款比例
  const refundPercentage = useMemo(() => {
    if (!orderData || !orderData.actualAmount || orderData.actualAmount <= 0) return 0;
    return Math.round((returnedAmount / orderData.actualAmount) * 100);
  }, [orderData, returnedAmount]);

  // 检查当前用户是否为管理员或操作员
  const isAdminOrOperator = useMemo(() => {
    return currentUser && (currentUser.role === 'admin' || currentUser.role === 'operator');
  }, [currentUser]);

  useEffect(() => {
    const fetchOrderDetail = async () => {
      try {
        const response = await axios.get(`/api/sales/${id}`);
        const data = response.data.data;
        
        // 确保items属性是数组
        if (data && !Array.isArray(data.items)) {
          data.items = [];
        }
        
        setOrderData(data);
        
        // 获取该订单的退货记录
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        if (user && user.id) {
          const returnsResponse = await ReturnService.getMemberReturns(user.id);
          // 确保返回的是数组
          const returnsData = Array.isArray(returnsResponse) ? returnsResponse : [];
          const orderReturns = returnsData.filter(r => r.sale && r.sale.id === parseInt(id || '0'));
          
          // 确保每条退货记录的items属性是数组
          orderReturns.forEach(r => {
            if (!Array.isArray(r.items)) {
              r.items = [];
            }
          });
          
          setReturnHistory(orderReturns);
        }
      } catch (error) {
        console.error('获取订单详情失败:', error);
        setOrderData(null);
        setReturnHistory([]);
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchOrderDetail();
    }
  }, [id]);

  const columns = [
    {
      title: '商品名称',
      dataIndex: 'product',
      key: 'product',
      render: (product: any) => product?.name || '-',
    },
    {
      title: '单价',
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      render: (price: number) => formatAmount(price),
    },
    {
      title: '数量',
      dataIndex: 'quantity',
      key: 'quantity',
    },
    {
      title: '折扣',
      dataIndex: 'discountAmount',
      key: 'discountAmount',
      render: (discount: number) => formatAmount(discount),
    },
    {
      title: '小计',
      dataIndex: 'actualPrice',
      key: 'actualPrice',
      render: (price: number) => formatAmount(price),
    },
    {
      title: '已退数量',
      dataIndex: 'returnedQuantity',
      key: 'returnedQuantity',
      render: (qty: number, record: any) => {
        if (!qty || qty === 0) return 0;
        const isFullyReturned = qty >= record.quantity;
        return (
          <span>
            {qty} {isFullyReturned && <Tag color="red">已全退</Tag>}
          </span>
        );
      }
    },
    {
      title: '可退数量',
      key: 'availableForReturn',
      render: (_: any, record: any) => {
        const available = record.quantity - (record.returnedQuantity || 0);
        return available > 0 ? available : <Tag color="red">不可退</Tag>;
      }
    },
  ];

  const returnColumns = [
    {
      title: '商品名称',
      dataIndex: ['product', 'name'],
      key: 'productName',
    },
    {
      title: '退货数量',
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
      title: '退款金额',
      dataIndex: 'actualPrice',
      key: 'actualPrice',
      render: (price: number) => formatAmount(price),
    },
  ];

  const returnHistoryColumns = [
    {
      title: '退货单号',
      dataIndex: 'returnNumber',
      key: 'returnNumber',
    },
    {
      title: '申请时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: string) => new Date(date).toLocaleString(),
    },
    {
      title: '退款金额',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      render: (amount: number) => formatAmount(amount),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const statusMap: {[key: string]: {color: string, text: string}} = {
          'pending': { color: 'orange', text: '待审核' },
          'approved': { color: 'green', text: '已批准' },
          'rejected': { color: 'red', text: '已拒绝' },
          'completed': { color: 'blue', text: '已完成' }
        };
        return <Tag color={statusMap[status]?.color || 'default'}>{statusMap[status]?.text || status}</Tag>;
      }
    },
    {
      title: '审核意见',
      dataIndex: 'reviewComment',
      key: 'reviewComment',
      render: (comment: string) => comment || '-',
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: any) => (
        record.status === 'pending' ? (
          <Button 
            type="link" 
            danger 
            onClick={() => handleCancelReturn(record.id)}
          >
            取消申请
          </Button>
        ) : null
      ),
    },
  ];

  // 处理退货申请
  const handleReturnRequest = () => {
    if (!orderData || !orderData.items) {
      message.error('订单数据不完整');
      return;
    }
    
    if (!Array.isArray(orderData.items)) {
      message.error('订单商品数据不完整');
      return;
    }
    
    // 重置退货状态
    setReturnItems([]);
    setReturnMethod('cash');
    setReturnReason('');
    
    // 设置可退货项
    const returnableItems = orderData.items
      .filter((item: any) => (item.quantity - (item.returnedQuantity || 0)) > 0)
      .map((item: any) => ({
        ...item,
        returnQuantity: 0,
        availableQuantity: item.quantity - (item.returnedQuantity || 0),
        // 确保单价是数值类型
        unitPrice: typeof item.unitPrice === 'number' ? item.unitPrice : parseFloat(item.unitPrice || '0'),
        // 确保actualPrice是数值类型
        actualPrice: typeof item.actualPrice === 'number' ? item.actualPrice : parseFloat(item.actualPrice || '0')
      }));
    
    setReturnItems(returnableItems);
    
    // 显示退货表单
    setReturnModalVisible(true);
  };

  // 更新退货数量
  const updateReturnQuantity = (itemId: number, quantity: number) => {
    setReturnItems(prevItems => 
      prevItems.map(item => 
        item.id === itemId 
          ? { ...item, returnQuantity: Math.min(quantity, item.availableQuantity) } 
          : item
      )
    );
  };

  // 提交退货申请
  const handleSubmitReturn = async () => {
    if (!orderData || !returnItems || returnItems.length === 0) {
      message.error('请选择要退货的商品');
      return;
    }
    
    if (!returnReason) {
      message.error('请填写退货原因');
      return;
    }
    
    // 检查是否有待处理的退货申请
    if (hasPendingReturns) {
      message.error('该订单已有待处理的退货申请，请等待处理完成后再申请');
      setReturnModalVisible(false);
      return;
    }
    
    // 获取选择了数量的商品
    const selectedItems = returnItems.filter((item: any) => item.returnQuantity > 0);
    if (selectedItems.length === 0) {
      message.error('请选择要退货的商品数量');
      return;
    }

    setSubmitting(true);
    
    try {
      console.log('准备提交退货申请...');
      const returnData = {
        saleId: orderData.id,
        refundMethod: returnMethod, // 传递用户选择的退款方式
        reason: returnReason,
        items: selectedItems.map((item: any) => ({
          saleItemId: item.id,
          quantity: item.returnQuantity
        }))
      };
      
      console.log('退货申请数据:', JSON.stringify(returnData));
      // 使用 ReturnService.create 方法替代直接 API 调用
      // 自动触发事件通知刷新
      const result = await ReturnService.create(returnData);
      console.log('退货申请提交成功，响应:', JSON.stringify(result));
      
      // 如果用户是管理员或操作员，自动审核
      if (isAdminOrOperator && result?.data?.id) {
        try {
          await ReturnService.reviewReturn(result.data.id, {
            status: 'approved',
            reviewComment: '系统自动审核通过（管理员提交）'
          });
          message.success('退货申请已自动审核通过');
          
          // 发布退货审核事件
          eventBus.publish(EventTypes.RETURN_REVIEWED);
        } catch (error) {
          console.error('自动审核失败:', error);
          // 即使自动审核失败，仍然显示申请成功
          message.success('退货申请已提交');
        }
      } else {
        message.success('退货申请已提交');
      }
      
      setReturnModalVisible(false);
      
      // 刷新订单详情和退货历史
      try {
        const response = await axios.get(`/api/sales/${id}`);
        if (response.data && response.data.data) {
          // 确保items属性是数组
          if (response.data.data && !Array.isArray(response.data.data.items)) {
            response.data.data.items = [];
          }
          setOrderData(response.data.data);
        }
        
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        if (user && user.id) {
          console.log('正在获取会员退货记录...');
          const returnsResponse = await ReturnService.getMemberReturns(user.id);
          console.log('获取会员退货记录成功:', returnsResponse);
          const orderReturns = returnsResponse.filter((r: any) => r.sale && r.sale.id === parseInt(id || '0'));
          setReturnHistory(orderReturns);
        }
      } catch (refreshError) {
        console.error('刷新数据失败:', refreshError);
        // 即使刷新失败也不影响用户操作，仅记录错误
      }
      
      // 重置状态
      setReturnItems([]);
      setReturnMethod('cash');
      setReturnReason('');
    } catch (error: any) {
      console.error('提交退货申请失败:', error);
      
      // 处理特定错误情况，提供友好的错误提示
      if (error.response) {
        const { status, data } = error.response;
        
        // 处理400错误，通常是业务逻辑错误
        if (status === 400) {
          // 检查是否是"订单已有待处理的退货申请"错误
          if (data.message && data.message.includes('已有待处理的退货申请')) {
            message.error('该订单已有待处理的退货申请，请等待处理完成后再申请');
            // 刷新退货历史，以便更新UI状态
            fetchReturnHistory();
          } else if (data.message && data.message.includes('可退数量不足')) {
            message.error('部分商品可退数量不足，请重新选择退货数量');
          } else {
            message.error(data.message || '提交退货申请失败，请稍后重试');
          }
        } else if (status === 404) {
          message.error('找不到相关订单信息，请刷新页面后重试');
        } else if (status === 403) {
          message.error('您没有权限执行此操作');
        } else {
          message.error('提交退货申请失败，请稍后重试');
        }
      } else if (error.request) {
        // 请求发出但没有收到响应
        message.error('网络连接异常，请检查您的网络连接后重试');
      } else {
        // 请求设置时出错
        message.error('提交退货申请失败，请稍后重试');
      }
      
      setReturnModalVisible(false);
    } finally {
      setSubmitting(false);
    }
  };

  // 辅助函数：获取退货历史
  const fetchReturnHistory = async () => {
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      if (user && user.id && id) {
        const returnsResponse = await ReturnService.getMemberReturns(user.id);
        const orderReturns = returnsResponse.filter((r: any) => r.sale && r.sale.id === parseInt(id || '0'));
        setReturnHistory(orderReturns);
      }
    } catch (error) {
      console.error('获取退货历史失败:', error);
    }
  };

  // 取消退货申请
  const handleCancelReturn = async (returnId: number) => {
    try {
      await ReturnService.cancelReturn(returnId);
      message.success('退货申请已取消');
      
      // 刷新退货记录
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      if (user && user.id) {
        const returnsResponse = await ReturnService.getMemberReturns(user.id);
        const orderReturns = returnsResponse.filter(r => r.sale.id === parseInt(id || '0'));
        setReturnHistory(orderReturns);
      }
      
      // 刷新订单详情
      const response = await axios.get(`/api/sales/${id}`);
      setOrderData(response.data.data);
    } catch (error: any) {
      console.error('取消退货申请失败:', error);
      message.error(error.response?.data?.message || '取消退货申请失败');
    }
  };

  // 查看退货记录
  const viewReturnHistory = () => {
    setReturnHistoryVisible(true);
  };

  // 添加表格分页变化处理函数
  const handleMainTableChange = (pagination: any) => {
    if (pagination.pageSize !== mainTablePageSize) {
      setMainTablePageSize(pagination.pageSize);
      // 可选：保存用户的分页偏好到 localStorage
      try {
        localStorage.setItem('customerOrderDetailPageSize', String(pagination.pageSize));
      } catch (e) {
        console.error('无法保存分页设置:', e);
      }
    }
  };

  const handleReturnItemsTableChange = (pagination: any) => {
    if (pagination.pageSize !== returnItemsPageSize) {
      setReturnItemsPageSize(pagination.pageSize);
    }
  };

  const handleReturnHistoryTableChange = (pagination: any) => {
    if (pagination.pageSize !== returnHistoryPageSize) {
      setReturnHistoryPageSize(pagination.pageSize);
    }
  };

  // 在组件加载时恢复用户的分页偏好
  useEffect(() => {
    try {
      const savedPageSize = localStorage.getItem('customerOrderDetailPageSize');
      if (savedPageSize) {
        const parsedSize = Number(savedPageSize);
        if (!isNaN(parsedSize) && parsedSize > 0) {
          setMainTablePageSize(parsedSize);
        }
      }
    } catch (e) {
      console.error('无法恢复分页设置:', e);
    }
  }, []);

  if (loading) {
    return <div>加载中...</div>;
  }

  if (!orderData) {
    return <div>未找到订单信息</div>;
  }

  // 格式化支付方式显示
  const formatPaymentMethod = () => {
    const methods = [];
    if (orderData.usedBalance && typeof orderData.usedBalance === 'number' && orderData.usedBalance > 0) {
      methods.push(`余额(¥${orderData.usedBalance.toFixed(2)})`);
    }
    
    const methodMap: {[key: string]: string} = {
      'cash': '现金',
      'alipay': '支付宝',
      'wechat': '微信',
      'card': '银行卡',
    };
    
    if (methods.length > 0 && orderData.paymentMethod !== 'balance') {
      methods.push(methodMap[orderData.paymentMethod] || orderData.paymentMethod);
      return methods.join(' + ');
    } else if (orderData.paymentMethod === 'balance') {
      return '余额';
    } else {
      return methodMap[orderData.paymentMethod] || orderData.paymentMethod;
    }
  };

  return (
    <div>
      <Button 
        type="link" 
        icon={<ArrowLeftOutlined />} 
        onClick={() => navigate('/customer/orders')}
        style={{ marginBottom: 16, padding: 0 }}
      >
        返回订单列表
      </Button>
      
      <Title level={2}>订单详情</Title>
      <Divider />
      
      {(() => {
        const { refundedAmount, hasFullyRefunded, hasPendingReturn, returnedPercentage } = calculateRefundedAmount(orderData.items, returnHistory);
        
        // 如果全部退货且总额有问题，直接使用订单总额
        const displayRefundAmount = hasFullyRefunded && (refundedAmount <= 0 || refundedAmount < orderData.actualAmount * 0.9) 
          ? orderData.actualAmount 
          : refundedAmount;
        
        if (hasFullyRefunded) {
          return (
            <Alert
              message="全部商品已退货退款"
              description={`此订单中的所有商品已全部退货处理完成，共退款 ${formatAmount(displayRefundAmount)}。不能再次申请退货。`}
              type="success"
              showIcon
              icon={<CheckCircleOutlined />}
              style={{ marginBottom: 16 }}
            />
          );
        } else if (returnedPercentage !== undefined && returnedPercentage > 0) {
          return (
            <Alert
              message={`部分商品已退货退款 (${returnedPercentage}%)`}
              description={
                <div>
                  <p>此订单部分商品已退货，共退款 {formatAmount(displayRefundAmount)}。您还可以继续申请退货没有退过的商品。</p>
                  <Progress percent={returnedPercentage} />
                </div>
              }
              type="warning"
              showIcon
              icon={<ExclamationCircleOutlined />}
              style={{ marginBottom: 16 }}
            />
          );
        } else if (hasPendingReturn) {
          // 查找待审核的退货申请
          const pendingReturn = returnHistory.find(r => r.status === 'pending');
          const pendingDate = pendingReturn ? new Date(pendingReturn.createdAt).toLocaleString() : '未知时间';
          
          return (
            <Alert
              message="退货申请处理中"
              description={
                <div>
                  <p>您于 {pendingDate} 提交的退货申请正在审核中，审核期间无法提交新的退货申请。</p>
                  <p>退货申请通常会在1-3个工作日内处理完成，请耐心等待。如有疑问，可联系客服咨询进度。</p>
                </div>
              }
              type="info"
              showIcon
              icon={<InfoCircleOutlined />}
              style={{ marginBottom: 16 }}
            />
          );
        }
        
        return null;
      })()}
      
      <Card>
        <Descriptions title="订单信息" bordered>
          <Descriptions.Item label="订单编号">{orderData.orderNumber}</Descriptions.Item>
          <Descriptions.Item label="下单时间">{new Date(orderData.createdAt).toLocaleString()}</Descriptions.Item>
          <Descriptions.Item label="支付方式">{formatPaymentMethod()}</Descriptions.Item>
          <Descriptions.Item label="商品总额">{formatAmount(orderData.totalAmount)}</Descriptions.Item>
          <Descriptions.Item label="折扣金额">{formatAmount(orderData.discountAmount)}</Descriptions.Item>
          <Descriptions.Item label="实付金额">{formatAmount(orderData.actualAmount)}</Descriptions.Item>
          <Descriptions.Item label="已退款金额">
            {formatAmount(returnedAmount)}
            {refundPercentage > 0 && <Tag color="orange" style={{ marginLeft: 8 }}>{refundPercentage}%</Tag>}
          </Descriptions.Item>
          <Descriptions.Item label="获得积分">{orderData.earnedPoints}</Descriptions.Item>
          {orderData.remark && (
            <Descriptions.Item label="订单备注" span={3}>
              {orderData.remark}
            </Descriptions.Item>
          )}
        </Descriptions>
        
        <div style={{ marginTop: 16, textAlign: 'right' }}>
          {returnHistory.length > 0 && (
            <Button 
              type="primary" 
              ghost 
              onClick={viewReturnHistory} 
              style={{ marginRight: 8 }}
            >
              查看退货记录
            </Button>
          )}
          
          {hasPendingReturns ? (
            <Tag color="orange" style={{ fontSize: '14px', padding: '5px 10px' }}>
              <InfoCircleOutlined style={{ marginRight: 5 }} />
              正在退货处理中
            </Tag>
          ) : (
            hasReturnableItems && !isFullyReturned && (
              <Button 
                type="primary" 
                icon={<RollbackOutlined />} 
                onClick={handleReturnRequest}
              >
                申请退货
              </Button>
            )
          )}
        </div>
      </Card>
      
      <Divider />
      
      <Card 
        title={
          <div>
            <ShoppingOutlined /> 商品明细
          </div>
        }
      >
        <Table 
          columns={columns} 
          dataSource={orderData && Array.isArray(orderData.items) ? orderData.items : []} 
          rowKey="id" 
          pagination={{
            pageSize: mainTablePageSize,
            showSizeChanger: true, 
            pageSizeOptions: ['5', '10', '20', '50'],
            showTotal: (total) => `共 ${total} 条记录`
          }}
          onChange={handleMainTableChange}
          summary={() => (
            <Table.Summary>
              <Table.Summary.Row>
                <Table.Summary.Cell index={0} colSpan={4} align="right">
                  <Text strong>总计：</Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={1}>
                  <Text strong>{formatAmount(orderData?.actualAmount)}</Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={2} colSpan={2}></Table.Summary.Cell>
              </Table.Summary.Row>
            </Table.Summary>
          )}
        />
      </Card>

      {/* 退货申请表单 */}
      <Modal
        title="申请退货"
        open={returnModalVisible}
        onCancel={() => setReturnModalVisible(false)}
        footer={[
          <Button key="cancel" onClick={() => setReturnModalVisible(false)}>
            取消
          </Button>,
          <Button 
            key="submit" 
            type="primary" 
            loading={submitting} 
            onClick={handleSubmitReturn}
          >
            提交申请
          </Button>
        ]}
        width={800}
      >
        <div style={{ marginBottom: 16 }}>
          <Text strong>请选择要退货的商品和数量：</Text>
        </div>
        
        <Table
          columns={[
            {
              title: '商品名称',
              dataIndex: ['product', 'name'],
              key: 'name',
            },
            {
              title: '单价',
              dataIndex: 'unitPrice',
              key: 'unitPrice',
              render: (price: number) => formatAmount(price),
            },
            {
              title: '购买数量',
              dataIndex: 'quantity',
              key: 'quantity',
            },
            {
              title: '已退数量',
              dataIndex: 'returnedQuantity',
              key: 'returnedQuantity',
              render: (qty: number) => qty || 0,
            },
            {
              title: '可退数量',
              key: 'availableForReturn',
              render: (_: any, record: any) => record.availableQuantity,
            },
            {
              title: '退货数量',
              key: 'returnQuantity',
              render: (_, record: any) => (
                <InputNumber
                  min={0}
                  max={record.availableQuantity}
                  value={record.returnQuantity}
                  onChange={(value) => updateReturnQuantity(record.id, value || 0)}
                  disabled={record.availableQuantity <= 0}
                />
              ),
            },
          ]}
          dataSource={Array.isArray(returnItems) ? returnItems : []}
          rowKey="id"
          pagination={{
            pageSize: returnItemsPageSize,
            showSizeChanger: true, 
            pageSizeOptions: ['5', '10', '20']
          }}
          onChange={handleReturnItemsTableChange}
        />
        
        <Divider />
        
        <Form layout="vertical">
          <Form.Item label="退款方式">
            <Select 
              value={returnMethod} 
              onChange={setReturnMethod}
              style={{ width: 200 }}
            >
              <Option value="cash">现金</Option>
              <Option value="card">银行卡</Option>
              <Option value="wechat">微信</Option>
              <Option value="alipay">支付宝</Option>
              {orderData.usedBalance > 0 && <Option value="balance">退回余额</Option>}
            </Select>
          </Form.Item>
          
          <Form.Item 
            label="退货原因" 
            rules={[{ required: true, message: '请填写退货原因' }]}
          >
            <TextArea 
              rows={4} 
              value={returnReason} 
              onChange={(e) => setReturnReason(e.target.value)}
              placeholder="请详细说明退货原因"
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* 退货记录列表 */}
      <Modal
        title="退货记录"
        open={returnHistoryVisible}
        onCancel={() => setReturnHistoryVisible(false)}
        footer={[
          <Button key="close" type="primary" onClick={() => setReturnHistoryVisible(false)}>
            关闭
          </Button>
        ]}
        width={1000}
      >
        <Table
          columns={returnHistoryColumns}
          dataSource={Array.isArray(returnHistory) ? returnHistory : []}
          rowKey="id"
          pagination={{
            pageSize: returnHistoryPageSize,
            showSizeChanger: true, 
            pageSizeOptions: ['5', '10', '20']
          }}
          onChange={handleReturnHistoryTableChange}
          expandable={{
            expandedRowRender: (record) => (
              <Table
                columns={returnColumns}
                dataSource={Array.isArray(record.items) ? record.items : []}
                rowKey="id"
                pagination={false}
              />
            ),
          }}
        />
      </Modal>
    </div>
  );
};

export default CustomerOrderDetail; 