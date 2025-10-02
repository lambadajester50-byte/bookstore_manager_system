import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Typography, Divider, Tabs, Modal, Form, Input, Select, InputNumber, message, Spin, Tag, List, Space } from 'antd';
import { ArrowLeftOutlined, RollbackOutlined, SearchOutlined, ExclamationCircleOutlined, DownloadOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import axios from '../../utils/axios';
import { AuthService } from '../../services/auth.service';
import dayjs from 'dayjs';
import { formatAmount } from '../../utils/format';
import { ReturnService } from '../../services/return.service';

const { Title, Text } = Typography;
const { Option } = Select;
const { TextArea } = Input;
const { TabPane } = Tabs;
const { confirm } = Modal;

const CustomerAfterSale: React.FC = () => {
  const [orders, setOrders] = useState<any[]>([]);
  const [returns, setReturns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [returnModalVisible, setReturnModalVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [selectedItems, setSelectedItems] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();
  const navigate = useNavigate();
  const [ordersPageSize, setOrdersPageSize] = useState<number>(10);
  const [returnsPageSize, setReturnsPageSize] = useState<number>(10);

  useEffect(() => {
    fetchData();
    
    // 恢复用户的分页偏好
    try {
      const savedOrdersPageSize = localStorage.getItem('customerAfterSaleOrdersPageSize');
      if (savedOrdersPageSize) {
        const parsedSize = Number(savedOrdersPageSize);
        if (!isNaN(parsedSize) && parsedSize > 0) {
          setOrdersPageSize(parsedSize);
        }
      }
      
      const savedReturnsPageSize = localStorage.getItem('customerAfterSaleReturnsPageSize');
      if (savedReturnsPageSize) {
        const parsedSize = Number(savedReturnsPageSize);
        if (!isNaN(parsedSize) && parsedSize > 0) {
          setReturnsPageSize(parsedSize);
        }
      }
    } catch (e) {
      console.error('无法恢复分页设置:', e);
    }
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const user = AuthService.getCurrentUser();
      
      if (!user || !user.id) {
        message.error('用户信息获取失败，请重新登录');
        return;
      }
      
      // 获取订单列表
      try {
        const ordersResponse = await axios.get(`/api/sales/member/${user.id}`);
        const ordersData = ordersResponse.data.data || [];
        
        // 获取退货记录
        try {
          const returnsResponse = await axios.get(`/api/returns/member/${user.id}`);
          const returnsData = returnsResponse.data.data || [];
          setReturns(returnsData);
          
          // 标记有未处理退货申请或已拒绝申请的订单
          const ordersWithReturnStatus = ordersData.map((order: any) => {
            // 查找该订单的退货申请
            const orderReturns = returnsData.filter((ret: any) => 
              ret.sale && ret.sale.id === order.id
            );
            
            // 检查是否有pending状态的退货申请
            const hasPendingReturn = orderReturns.some((ret: any) => ret.status === 'pending' || ret.status === 'approved');
            
            // 检查是否有被拒绝的退货申请
            const hasRejectedReturn = orderReturns.some((ret: any) => ret.status === 'rejected');
            
            // 加入最近的退货记录ID，方便跳转查看详情
            const latestReturn = orderReturns.length > 0 
              ? orderReturns.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0]
              : null;
            
            // 返回带有退货状态标记的订单对象
            return {
              ...order,
              hasPendingReturn,
              hasRejectedReturn,
              latestReturnId: latestReturn?.id,
              latestReturnStatus: latestReturn?.status
            };
          });
          
          setOrders(ordersWithReturnStatus);
        } catch (error) {
          console.error('获取退货记录失败:', error);
          setReturns([]);
          setOrders(ordersData);
        }
      } catch (error) {
        console.error('获取订单列表失败:', error);
        setOrders([]);
      }
    } catch (error) {
      console.error('获取数据失败:', error);
      message.error('获取数据失败');
    } finally {
      setLoading(false);
    }
  };

  const handleViewOrder = (orderId: number) => {
    navigate(`/customer/orders/${orderId}`);
  };

  const handleViewReturn = (returnId: number) => {
    navigate(`/customer/returns/${returnId}`);
  };

  const showReturnModal = (order: any) => {
    // 检查是否有待处理的退货申请
    if (order.hasPendingReturn) {
      message.info('该订单已有待处理或已批准的退货申请，请等待处理完成');
      return;
    }
    
    // 深拷贝订单对象，防止修改原始数据
    const orderCopy = JSON.parse(JSON.stringify(order));
    
    // 确保订单项是数组
    if (!Array.isArray(orderCopy.items)) {
      orderCopy.items = [];
    }
    
    // 确保每个商品项都有returnedQuantity属性
    orderCopy.items = orderCopy.items.map((item: any) => ({
      ...item,
      returnedQuantity: item.returnedQuantity || 0,
      // 确保unitPrice是数值类型
      unitPrice: typeof item.unitPrice === 'number' ? item.unitPrice : parseFloat(item.unitPrice || '0'),
      // 确保actualPrice是数值类型
      actualPrice: typeof item.actualPrice === 'number' ? item.actualPrice : parseFloat(item.actualPrice || '0'),
    }));
    
    setSelectedOrder(orderCopy);
    setSelectedItems([]);
    setReturnModalVisible(true);
    form.resetFields();
  };

  const handleReturnItemSelect = (item: any, quantity: number) => {
    if (quantity <= 0) {
      setSelectedItems(prevItems => prevItems.filter(i => i.id !== item.id));
      return;
    }
    
    // 确保可退数量不超过购买数量减去已退数量
    const maxQuantity = item.quantity - (item.returnedQuantity || 0);
    const validQuantity = Math.min(quantity, maxQuantity);
    
    setSelectedItems(prevItems => {
      const existingItem = prevItems.find(i => i.id === item.id);
      
      if (existingItem) {
        return prevItems.map(i => 
          i.id === item.id 
            ? { ...i, returnQuantity: validQuantity } 
            : i
        );
      } else {
        return [...prevItems, { 
          ...item, 
          returnQuantity: validQuantity,
          // 确保单价和金额是数值类型
          unitPrice: typeof item.unitPrice === 'number' ? item.unitPrice : parseFloat(item.unitPrice || '0'),
          actualPrice: typeof item.actualPrice === 'number' ? item.actualPrice : parseFloat(item.actualPrice || '0')
        }];
      }
    });
  };

  const calculateTotalReturnAmount = () => {
    return selectedItems.reduce((total, item) => {
      // 确保单价、数量和返回金额都是数值类型
      const unitPrice = typeof item.unitPrice === 'number' ? item.unitPrice : parseFloat(item.unitPrice || '0');
      const discountRatio = item.quantity > 0 ? item.discountAmount / item.quantity : 0;
      const actualPricePerUnit = item.quantity > 0 ? item.actualPrice / item.quantity : 0;
      const returnQuantity = item.returnQuantity || 0;
      
      // 使用折扣后的单价（actualPrice/quantity）计算退款
      return total + (actualPricePerUnit * returnQuantity);
    }, 0);
  };

  const handleSubmitReturn = async (values: any) => {
    try {
      setSubmitting(true);
      
      if (selectedItems.length === 0) {
        message.error('请选择要退货的商品');
        return;
      }
      
      const user = AuthService.getCurrentUser();
      if (!user || !user.id) {
        message.error('用户信息获取失败，请重新登录');
        return;
      }
      
      // 再次检查订单是否有待处理的退货申请
      if (selectedOrder.hasPendingReturn) {
        message.error('该订单已有待处理的退货申请，请等待处理完成');
        setReturnModalVisible(false);
        return;
      }
      
      // 准备退货数据 - 调整为符合后端期望的格式
      const returnData = {
        saleId: selectedOrder.id,
        refundMethod: values.refundMethod || 'cash', // 使用表单中选择的退款方式
        reason: values.reason,
        items: selectedItems.map(item => ({
          saleItemId: item.id,
          quantity: item.returnQuantity
        }))
      };
      
      // 使用 ReturnService 创建退货单，确保事件触发
      await ReturnService.create(returnData);
      
      message.success('退货申请提交成功');
      setReturnModalVisible(false);
      fetchData(); // 刷新数据
    } catch (error: any) {
      console.error('提交退货申请失败:', error);
      
      // 处理特定错误情况，提供友好的错误提示
      if (error.response) {
        const { status, data } = error.response;
        
        // 处理400错误，通常是业务逻辑错误
        if (status === 400) {
          // 检查是否是"订单已有待处理的退货申请"错误
          if (data.message && data.message.includes('已有待处理的退货申请')) {
            message.error('该订单已有待处理的退货申请，请等待处理完成');
            // 获取最新数据，确保UI状态更新
            fetchData();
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

  const orderColumns = [
    {
      title: '订单编号',
      dataIndex: 'orderNumber',
      key: 'orderNumber',
    },
    {
      title: '下单日期',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (text: string) => new Date(text).toLocaleString(),
    },
    {
      title: '商品数量',
      dataIndex: 'items',
      key: 'itemCount',
      render: (items: any[]) => items.reduce((sum, item) => sum + item.quantity, 0),
    },
    {
      title: '订单金额',
      dataIndex: 'actualAmount',
      key: 'actualAmount',
      render: (amount: number) => formatAmount(amount),
    },
    {
      title: '退货状态',
      key: 'returnStatus',
      render: (_: any, record: any) => {
        if (record.hasPendingReturn) {
          return <Tag color="orange">有待处理申请</Tag>;
        } else if (record.hasRejectedReturn) {
          return <Tag color="red">申请被拒绝</Tag>;
        } else if (record.items && Array.isArray(record.items) && 
            record.items.length > 0 && 
            record.items.every((item: any) => {
              return item.returnedQuantity && item.returnedQuantity >= item.quantity;
            })) {
          return <Tag color="green">已全部退货</Tag>;
        } else if (record.items && Array.isArray(record.items) && 
            record.items.some((item: any) => {
              return item.returnedQuantity && item.returnedQuantity > 0;
            })) {
          return <Tag color="blue">部分退货</Tag>;
        }
        return <Tag color="default">可申请退货</Tag>;
      }
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: any) => {
        // 检查订单中所有商品是否已全部退货
        const isFullyReturned = record.items && Array.isArray(record.items) && 
          record.items.length > 0 && 
          record.items.every((item: any) => {
            return item.returnedQuantity && item.returnedQuantity >= item.quantity;
          });
        
        // 检查是否有未处理或已批准的退货申请
        const hasPendingReturn = record.hasPendingReturn === true;
        
        // 检查是否有被拒绝的退货申请
        const hasRejectedReturn = record.hasRejectedReturn === true;
        
        return (
          <Space>
            <Button 
              type="link" 
              onClick={() => handleViewOrder(record.id)}
            >
              查看详情
            </Button>
            {hasPendingReturn ? (
              <Tag color="orange" style={{ padding: '5px 10px' }}>
                <InfoCircleOutlined style={{ marginRight: 5 }} />
                退货处理中
              </Tag>
            ) : (
              <Button 
                type="primary" 
                danger
                icon={<RollbackOutlined />}
                onClick={() => showReturnModal(record)}
                disabled={isFullyReturned}
                title={
                  isFullyReturned 
                    ? "所有商品已退货" 
                    : hasRejectedReturn
                        ? "重新申请退货"
                        : "申请退货"
                }
              >
                {isFullyReturned 
                  ? "已全部退货"  
                  : hasRejectedReturn
                      ? "重新申请"
                      : "申请退货"}
              </Button>
            )}
          </Space>
        );
      },
    },
  ];

  const returnColumns = [
    {
      title: '退货单号',
      dataIndex: 'returnNumber',
      key: 'returnNumber',
    },
    {
      title: '关联订单',
      dataIndex: 'sale',
      key: 'orderNumber',
      render: (sale: any) => sale?.orderNumber || '-',
    },
    {
      title: '申请日期',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (text: string) => new Date(text).toLocaleString(),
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
        const statusMap: {[key: string]: { color: string, text: string }} = {
          'pending': { color: 'orange', text: '待处理' },
          'approved': { color: 'green', text: '已批准' },
          'completed': { color: 'blue', text: '已完成' },
          'rejected': { color: 'red', text: '已拒绝' },
          'cancelled': { color: 'gray', text: '已取消' }
        };
        
        const { color, text } = statusMap[status] || { color: 'default', text: status };
        return <Tag color={color}>{text}</Tag>;
      },
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: any) => (
        <Button 
          type="link" 
          onClick={() => handleViewReturn(record.id)}
        >
          查看详情
        </Button>
      ),
    },
  ];

  // 导出退货记录
  const handleExportReturns = async () => {
    try {
      const user = AuthService.getCurrentUser();
      if (!user) {
        message.error('用户未登录');
        return;
      }
      
      const response = await axios.get('/api/export/returns', {
        responseType: 'blob',
        params: {
          memberId: user.id
        }
      });
      
      // 创建下载链接
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      
      // 设置文件名
      const filename = `我的退货记录_${new Date().toISOString().split('T')[0]}.csv`;
      link.setAttribute('download', filename);
      
      // 添加到文档并触发下载
      document.body.appendChild(link);
      link.click();
      
      // 清理
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      message.success('已将"我的退货记录"保存到您的下载文件夹');
    } catch (error) {
      console.error('导出退货记录失败:', error);
      message.error('导出退货记录失败');
    }
  };

  // 导出消费记录
  const handleExportSales = async () => {
    try {
      const user = AuthService.getCurrentUser();
      if (!user) {
        message.error('用户未登录');
        return;
      }
      
      const response = await axios.get('/api/export/member-sales', {
        responseType: 'blob',
        params: {
          memberId: user.id
        }
      });
      
      // 创建下载链接
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      
      // 设置文件名
      const filename = `我的消费记录_${new Date().toISOString().split('T')[0]}.csv`;
      link.setAttribute('download', filename);
      
      // 添加到文档并触发下载
      document.body.appendChild(link);
      link.click();
      
      // 清理
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      message.success('已将"我的消费记录"保存到您的下载文件夹');
    } catch (error) {
      console.error('导出消费记录失败:', error);
      message.error('导出消费记录失败');
    }
  };

  // 增加全选功能
  const selectAllItems = () => {
    if (!selectedOrder || !Array.isArray(selectedOrder.items)) return;
    
    const newSelectedItems = [];
    
    // 遍历所有商品，选择可退货的商品
    for (const item of selectedOrder.items) {
      // 计算可退数量
      const maxReturnQuantity = item.quantity - (item.returnedQuantity || 0);
      
      if (maxReturnQuantity > 0) {
        // 确保单价和金额是数值类型
        const unitPrice = typeof item.unitPrice === 'number' ? item.unitPrice : parseFloat(item.unitPrice || '0');
        const actualPrice = typeof item.actualPrice === 'number' ? item.actualPrice : parseFloat(item.actualPrice || '0');
        
        newSelectedItems.push({ 
          ...item, 
          returnQuantity: maxReturnQuantity,
          unitPrice,
          actualPrice
        });
      }
    }
    
    setSelectedItems(newSelectedItems);
  };

  // 添加表格分页变化处理函数
  const handleOrdersTableChange = (pagination: any) => {
    if (pagination.pageSize !== ordersPageSize) {
      setOrdersPageSize(pagination.pageSize);
      // 保存用户的分页偏好到 localStorage
      try {
        localStorage.setItem('customerAfterSaleOrdersPageSize', String(pagination.pageSize));
      } catch (e) {
        console.error('无法保存分页设置:', e);
      }
    }
  };
  
  const handleReturnsTableChange = (pagination: any) => {
    if (pagination.pageSize !== returnsPageSize) {
      setReturnsPageSize(pagination.pageSize);
      // 保存用户的分页偏好到 localStorage
      try {
        localStorage.setItem('customerAfterSaleReturnsPageSize', String(pagination.pageSize));
      } catch (e) {
        console.error('无法保存分页设置:', e);
      }
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '50px' }}>
        <Spin size="large" />
        <p>加载中...</p>
      </div>
    );
  }

  return (
    <div>
      <Button 
        type="link" 
        icon={<ArrowLeftOutlined />} 
        onClick={() => navigate('/customer')}
        style={{ marginBottom: 16, padding: 0 }}
      >
        返回会员中心
      </Button>
      
      <Title level={2}>售后服务</Title>
      <Divider />
      
      <Tabs 
        defaultActiveKey="orders"
        items={[
          {
            key: 'orders',
            label: '我的订单',
            children: (
              <Card>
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
                  columns={orderColumns}
                  dataSource={Array.isArray(orders) ? orders : []}
                  rowKey="id"
                  pagination={{ 
                    pageSize: ordersPageSize,
                    showSizeChanger: true,
                    pageSizeOptions: ['10', '20', '50'],
                    showTotal: (total) => `共 ${total} 条记录`
                  }}
                  onChange={handleOrdersTableChange}
                />
              </Card>
            )
          },
          {
            key: 'returns',
            label: '退货记录',
            children: (
              <Card>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
                  <Button
                    type="primary"
                    icon={<DownloadOutlined />}
                    onClick={handleExportReturns}
                  >
                    导出退货记录
                  </Button>
                </div>
                <Table
                  columns={returnColumns}
                  dataSource={Array.isArray(returns) ? returns : []}
                  rowKey="id"
                  pagination={{ 
                    pageSize: returnsPageSize,
                    showSizeChanger: true,
                    pageSizeOptions: ['10', '20', '50'],
                    showTotal: (total) => `共 ${total} 条记录`
                  }}
                  onChange={handleReturnsTableChange}
                />
              </Card>
            )
          }
        ]}
      />
      
      {/* 退货申请对话框 */}
      <Modal
        title="申请退货"
        open={returnModalVisible}
        onCancel={() => setReturnModalVisible(false)}
        footer={null}
        width={700}
      >
        {selectedOrder && (
          <Form form={form} layout="vertical" onFinish={handleSubmitReturn}>
            <div style={{ marginBottom: 16 }}>
              <Title level={5}>订单信息</Title>
              <p><strong>订单编号:</strong> {selectedOrder.orderNumber}</p>
              <p><strong>下单日期:</strong> {new Date(selectedOrder.createdAt).toLocaleString()}</p>
              <p><strong>订单金额:</strong> {formatAmount(selectedOrder.actualAmount)}</p>
            </div>
            
            <Divider />
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Title level={5} style={{ margin: 0 }}>选择退货商品</Title>
              <Button
                type="primary"
                size="small"
                onClick={selectAllItems}
                disabled={!selectedOrder || !Array.isArray(selectedOrder.items) || !selectedOrder.items.some((item: any) => (item.quantity - (item.returnedQuantity || 0)) > 0)}
              >
                全选可退商品
              </Button>
            </div>
            <List
              dataSource={selectedOrder && Array.isArray(selectedOrder.items) ? selectedOrder.items : []}
              renderItem={(item: any) => {
                // 计算可退数量
                const maxReturnQuantity = item.quantity - (item.returnedQuantity || 0);
                // 确保单价是数值类型
                const unitPrice = typeof item.unitPrice === 'number' ? item.unitPrice : parseFloat(item.unitPrice || '0');
                
                return (
                  <List.Item
                    actions={[
                      <InputNumber
                        min={0}
                        max={maxReturnQuantity}
                        defaultValue={0}
                        onChange={(value) => handleReturnItemSelect(item, value as number)}
                        style={{ width: 80 }}
                        disabled={maxReturnQuantity <= 0}
                      />
                    ]}
                  >
                    <List.Item.Meta
                      title={item.product?.name || '未知商品'}
                      description={
                        <>
                          <Text>单价: {formatAmount(unitPrice || 0)} × {item.quantity}</Text>
                          <br />
                          <Text type="secondary">可退数量: {maxReturnQuantity}</Text>
                        </>
                      }
                    />
                    <div>{formatAmount(item.actualPrice || 0)}</div>
                  </List.Item>
                );
              }}
            />
            
            {selectedItems.length > 0 && (
              <>
                <Divider />
                <div style={{ marginBottom: 16 }}>
                  <Title level={5}>退货明细</Title>
                  <List
                    dataSource={Array.isArray(selectedItems) ? selectedItems : []}
                    renderItem={(item: any) => {
                      // 确保单价和数量是数值类型
                      const unitPrice = typeof item.unitPrice === 'number' ? item.unitPrice : parseFloat(item.unitPrice || '0');
                      const actualPrice = typeof item.actualPrice === 'number' ? item.actualPrice : parseFloat(item.actualPrice || '0');
                      const quantity = item.quantity || 1;
                      const returnQuantity = item.returnQuantity || 0;
                      
                      // 计算折扣后的单价
                      const actualPricePerUnit = quantity > 0 ? actualPrice / quantity : 0;
                      // 使用折扣后的单价计算退款金额
                      const returnAmount = actualPricePerUnit * returnQuantity;
                      
                      return (
                        <List.Item>
                          <List.Item.Meta
                            title={item.product?.name || '未知商品'}
                            description={`退货数量: ${returnQuantity} × ${formatAmount(actualPricePerUnit || 0)} (折后单价)`}
                          />
                          <div>{formatAmount(returnAmount)}</div>
                        </List.Item>
                      );
                    }}
                  />
                  <div style={{ textAlign: 'right', marginTop: 16 }}>
                    <Text strong>退款总额: {formatAmount(calculateTotalReturnAmount())}</Text>
                  </div>
                </div>
              </>
            )}
            
            <Form.Item
              name="reason"
              label="退货原因"
              rules={[{ required: true, message: '请填写退货原因' }]}
            >
              <TextArea rows={4} placeholder="请详细描述退货原因" />
            </Form.Item>
            
            <Form.Item
              name="refundMethod"
              label="退款方式"
              initialValue="cash"
              rules={[{ required: true, message: '请选择退款方式' }]}
            >
              <Select placeholder="请选择退款方式">
                <Option value="cash">现金</Option>
                <Option value="card">银行卡</Option>
                <Option value="wechat">微信</Option>
                <Option value="alipay">支付宝</Option>
                {selectedOrder?.member && <Option value="balance">退回余额</Option>}
              </Select>
            </Form.Item>
            
            <Form.Item>
              <Button 
                type="primary" 
                htmlType="submit" 
                loading={submitting}
                disabled={selectedItems.length === 0}
                block
              >
                提交退货申请
              </Button>
            </Form.Item>
          </Form>
        )}
      </Modal>
    </div>
  );
};

export default CustomerAfterSale; 