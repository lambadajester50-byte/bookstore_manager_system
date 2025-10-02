import React, { useState, useEffect } from 'react';
import { Table, Card, Typography, Button, Input, DatePicker, Space, Tag, Divider, Tooltip } from 'antd';
import { SearchOutlined, EyeOutlined, ArrowLeftOutlined, RollbackOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import axios from '../../utils/axios';
import { AuthService } from '../../services/auth.service';
import type { RangePickerProps } from 'antd/es/date-picker';
import dayjs from 'dayjs';

const { Title } = Typography;
const { RangePicker } = DatePicker;

// 格式化金额函数
const formatAmount = (amount: number | undefined): string => {
  if (amount === undefined || amount === null || isNaN(amount) || typeof amount !== 'number') return '¥0.00';
  return `¥${amount.toFixed(2)}`;
};

// 计算退货状态
const calculateReturnStatus = (orderItems: any[], returns?: any[]) => {
  if (!orderItems || !Array.isArray(orderItems) || orderItems.length === 0) {
    return { isFullyReturned: false, isPartiallyReturned: false, returnedPercentage: 0, hasPendingReturns: false };
  }

  let totalItems = 0;
  let returnedItems = 0;
  let hasPendingReturns = false;

  // 先统计订单中的商品数量和已退货数量
  orderItems.forEach(item => {
    totalItems += item.quantity;
    returnedItems += (item.returnedQuantity || 0);
  });

  // 检查是否有待处理的退货申请
  if (returns && Array.isArray(returns) && returns.length > 0) {
    hasPendingReturns = returns.some(r => r.status === 'pending');
    
    // 统计已批准但尚未体现在订单商品returnedQuantity中的退货数量
    returns.forEach(returnRecord => {
      if (['approved', 'completed'].includes(returnRecord.status) && Array.isArray(returnRecord.items)) {
        returnRecord.items.forEach((item: any) => {
          // 这里只是预防性添加，实际上大多数情况下returnedQuantity已经包含了这些数量
          if (item.quantity) {
            returnedItems += 0; // 这里设为0，因为正常情况下订单项中的returnedQuantity已经包含这些数量
          }
        });
      }
    });
  }

  const returnedPercentage = totalItems > 0 ? Math.round((returnedItems / totalItems) * 100) : 0;
  const isFullyReturned = returnedItems >= totalItems && totalItems > 0;
  const isPartiallyReturned = returnedItems > 0 && returnedItems < totalItems;

  return { isFullyReturned, isPartiallyReturned, returnedPercentage, hasPendingReturns };
};

const CustomerOrderList: React.FC = () => {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null);
  const navigate = useNavigate();
  const [tablePageSize, setTablePageSize] = useState<number>(10);

  useEffect(() => {
    fetchOrders();
    
    // 恢复用户的分页偏好
    try {
      const savedPageSize = localStorage.getItem('customerOrderListPageSize');
      if (savedPageSize) {
        const parsedSize = Number(savedPageSize);
        if (!isNaN(parsedSize) && parsedSize > 0) {
          setTablePageSize(parsedSize);
        }
      }
    } catch (e) {
      console.error('无法恢复分页设置:', e);
    }
  }, []);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const user = AuthService.getCurrentUser();
      
      if (!user || !user.id) {
        console.error('用户信息获取失败');
        return;
      }
      
      // 获取订单列表
      const response = await axios.get(`/api/sales/member/${user.id}`);
      let ordersData = response.data.data || [];
      
      // 获取退货记录
      try {
        const returnsResponse = await axios.get(`/api/returns/member/${user.id}`);
        const returnsData = returnsResponse.data.data || [];
        
        // 将退货记录关联到对应的订单
        if (Array.isArray(ordersData) && Array.isArray(returnsData)) {
          ordersData = ordersData.map(order => {
            // 找到当前订单的所有退货记录
            const orderReturns = returnsData.filter((r: any) => r.sale && r.sale.id === order.id);
            return {
              ...order,
              returns: orderReturns
            };
          });
        }
      } catch (returnsError) {
        console.error('获取退货记录失败:', returnsError);
      }
      
      setOrders(ordersData);
    } catch (error) {
      console.error('获取订单列表失败:', error);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  const handleViewOrder = (orderId: number) => {
    navigate(`/customer/orders/${orderId}`);
  };

  const handleDateChange: RangePickerProps['onChange'] = (dates) => {
    setDateRange(dates as [dayjs.Dayjs | null, dayjs.Dayjs | null] | null);
  };

  // 过滤订单数据
  const filteredOrders = orders.filter(order => {
    // 按订单号或金额搜索
    const matchesSearch = searchText === '' || 
      order.orderNumber.toLowerCase().includes(searchText.toLowerCase()) ||
      order.actualAmount.toString().includes(searchText);
    
    // 按日期范围过滤
    let matchesDateRange = true;
    if (dateRange && dateRange[0] && dateRange[1]) {
      const orderDate = dayjs(order.createdAt);
      matchesDateRange = orderDate.isAfter(dateRange[0].startOf('day')) && 
                         orderDate.isBefore(dateRange[1].endOf('day'));
    }
    
    return matchesSearch && matchesDateRange;
  });

  const columns = [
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
      sorter: (a: any, b: any) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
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
      sorter: (a: any, b: any) => a.actualAmount - b.actualAmount,
    },
    {
      title: '支付方式',
      dataIndex: 'paymentMethod',
      key: 'paymentMethod',
      render: (method: string, record: any) => {
        const methods = [];
        if (record.usedBalance && typeof record.usedBalance === 'number' && record.usedBalance > 0) {
          methods.push(`余额(¥${record.usedBalance.toFixed(2)})`);
        }
        
        const methodMap: {[key: string]: string} = {
          'cash': '现金',
          'alipay': '支付宝',
          'wechat': '微信',
          'card': '银行卡',
        };
        
        if (methods.length > 0 && record.paymentMethod !== 'balance') {
          methods.push(methodMap[record.paymentMethod] || record.paymentMethod);
          return methods.join(' + ');
        } else if (record.paymentMethod === 'balance') {
          return '余额';
        } else {
          return methodMap[record.paymentMethod] || record.paymentMethod;
        }
      },
    },
    {
      title: '备注',
      dataIndex: 'remark',
      key: 'remark',
      ellipsis: true,
      render: (remark: string) => {
        if (!remark) return '-';
        return remark.length > 20 ? (
          <Tooltip title={remark}>
            {remark.slice(0, 20)}...
          </Tooltip>
        ) : remark;
      }
    },
    {
      title: '退货状态',
      key: 'returnStatus',
      render: (_: any, record: any) => {
        const { isFullyReturned, isPartiallyReturned, returnedPercentage, hasPendingReturns } = 
          calculateReturnStatus(record.items, record.returns);
        
        if (hasPendingReturns) {
          return (
            <Tag color="blue">退货审核中</Tag>
          );
        } else if (isFullyReturned) {
          return (
            <Tag color="green" icon={<CheckCircleOutlined />}>已全部退货</Tag>
          );
        } else if (isPartiallyReturned) {
          return (
            <Tooltip title={`已退货${returnedPercentage}%`}>
              <Tag color="orange">部分退货</Tag>
            </Tooltip>
          );
        }
        
        // 如果没有退货记录，则显示"未退货"标签
        return <Tag color="default">未退货</Tag>;
      }
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: any) => {
        const { isFullyReturned, isPartiallyReturned, hasPendingReturns } = 
          calculateReturnStatus(record.items, record.returns);
        
        return (
          <Space>
            <Button 
              type="primary" 
              icon={<EyeOutlined />} 
              size="small"
              onClick={() => handleViewOrder(record.id)}
            >
              查看详情
            </Button>
            
            {!isFullyReturned && !hasPendingReturns && (
              <Tooltip title={hasPendingReturns ? "有待处理的退货申请" : ""}>
                <Button
                  type="primary"
                  ghost
                  icon={<RollbackOutlined />}
                  size="small"
                  onClick={() => handleViewOrder(record.id)}
                  disabled={hasPendingReturns}
                >
                  {isPartiallyReturned ? '继续退货' : '申请退货'}
                </Button>
              </Tooltip>
            )}
          </Space>
        );
      },
    },
  ];

  // 添加表格分页变化处理函数
  const handleTableChange = (pagination: any) => {
    if (pagination.pageSize !== tablePageSize) {
      setTablePageSize(pagination.pageSize);
      // 保存用户的分页偏好到 localStorage
      try {
        localStorage.setItem('customerOrderListPageSize', String(pagination.pageSize));
      } catch (e) {
        console.error('无法保存分页设置:', e);
      }
    }
  };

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
      
      <Title level={2}>我的订单</Title>
      <Divider />
      
      <Card>
        <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
          <Space>
            <Input
              placeholder="搜索订单号或金额"
              value={searchText}
              onChange={e => setSearchText(e.target.value)}
              style={{ width: 200 }}
              prefix={<SearchOutlined />}
              allowClear
            />
            <RangePicker onChange={handleDateChange} />
          </Space>
        </div>
        
        <Table
          columns={columns}
          dataSource={Array.isArray(filteredOrders) ? filteredOrders : []}
          rowKey="id"
          loading={loading}
          pagination={{ 
            pageSize: tablePageSize, 
            showSizeChanger: true,
            pageSizeOptions: ['10', '20', '50', '100'],
            showTotal: (total) => `共 ${total} 条记录`
          }}
          onChange={handleTableChange}
        />
      </Card>
    </div>
  );
};

export default CustomerOrderList; 