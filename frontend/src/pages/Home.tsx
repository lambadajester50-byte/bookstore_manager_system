import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { Card, Row, Col, Statistic, Spin, Table, DatePicker, Button, Typography, Divider, message, Space, Badge } from 'antd';
import { 
  UserOutlined, 
  RollbackOutlined, 
  BookOutlined, 
  ShoppingOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  CalendarOutlined,
  PlusOutlined,
  AreaChartOutlined,
  SearchOutlined
} from '@ant-design/icons';
import { DashboardService, DashboardData } from '../services/dashboard.service';
import { formatAmount } from '../utils/format';
import dayjs from 'dayjs';
import { BreadcrumbNav } from '../components/BreadcrumbNav';
import { useNavigate, useLocation } from 'react-router-dom';
import { AuthService } from '../services/auth.service';
import { startTransition } from 'react';
import { MemberService } from '../services/member.service';
import eventBus, { EventTypes } from '../utils/eventBus';
import { smoothNavigate, navigateToReturnsApproval } from '../utils/navigation';

// 导入背景图片
import bg1 from '../assets/images/photo-1507842217343-583bb7270b66.avif';
import bg2 from '../assets/images/2.jpg';
import bg3 from '../assets/images/3.jpg';
import bg4 from '../assets/images/R.jpg';
import bg5 from '../assets/images/4.jpg';
import bg6 from '../assets/images/5.jpg';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

// 创建背景图片数组
const backgroundImages = [bg1, bg2, bg3, bg4, bg5, bg6];

// 使用sessionStorage存储和获取仪表盘数据的函数
const saveDashboardData = (data: DashboardData) => {
  try {
    sessionStorage.setItem('dashboardData', JSON.stringify({
      data,
      timestamp: Date.now()
    }));
  } catch (error) {
    console.error('保存仪表盘数据到sessionStorage失败:', error);
  }
};

const getSavedDashboardData = (): { data: DashboardData | null, timestamp: number } => {
  try {
    const savedData = sessionStorage.getItem('dashboardData');
    if (savedData) {
      return JSON.parse(savedData);
    }
  } catch (error) {
    console.error('从sessionStorage获取仪表盘数据失败:', error);
  }
  return { data: null, timestamp: 0 };
};

// 使用React.memo优化Home组件，避免不必要的重新渲染
const HomePage = () => {
  const [loading, setLoading] = useState(false);
  const [initialLoadDone, setInitialLoadDone] = useState(false);
  const [dashboardData, setDashboardData] = useState<DashboardData>({
    todaySales: 0,
    totalProducts: 0,
    totalMembers: 0,
    totalReturns: 0,
    lowStockProducts: [],
    recentSales: [],
    recentReturns: [],
    salesTrend: 0
  });
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs, dayjs.Dayjs]>([
    dayjs().subtract(7, 'day'),
    dayjs()
  ]);
  // 添加随机背景状态
  const [randomBg, setRandomBg] = useState('');
  
  const navigate = useNavigate();
  const currentUser = AuthService.getCurrentUser();
  const isAdmin = currentUser?.role === 'admin';
  const hasMounted = useRef(false);
  const location = useLocation();

  // 添加待审核会员计数
  const [pendingMembersCount, setPendingMembersCount] = useState(0);

  // 先定义 loadDashboardData 函数和 loadPendingMembersCount 函数，避免引用顺序问题
  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await DashboardService.getDashboardData();
      
      // 确保数据有效性
      if (!data) {
        throw new Error('获取仪表盘数据失败');
      }

      // 确保数值类型正确
      data.todaySales = Number(data.todaySales) || 0;
      data.salesTrend = Number(data.salesTrend) || 0;
      
      // 确保数组类型正确
      data.lowStockProducts = Array.isArray(data.lowStockProducts) ? data.lowStockProducts : [];
      data.recentSales = Array.isArray(data.recentSales) ? data.recentSales : [];
      data.recentReturns = Array.isArray(data.recentReturns) ? data.recentReturns : [];
      
      setDashboardData(data);
      // 缓存数据到sessionStorage
      saveDashboardData(data);
      setInitialLoadDone(true);
    } catch (error) {
      console.error('加载仪表盘数据失败:', error);
      message.error('加载仪表盘数据失败，请刷新重试');
    } finally {
      setLoading(false);
    }
  }, []);

  // 加载待审核会员数量
  const loadPendingMembersCount = async () => {
    try {
      const members = await MemberService.getPendingMembers();
      setPendingMembersCount(Array.isArray(members) ? members.length : 0);
    } catch (error) {
      console.error('获取待审核会员数量失败:', error);
      setPendingMembersCount(0);
    }
  };

  // 在组件挂载时随机选择背景图片，并从sessionStorage获取可能的缓存数据
  useEffect(() => {
    if (hasMounted.current) return;
    hasMounted.current = true;

    try {
      // 获取随机背景
      const savedBg = sessionStorage.getItem('homepageBackground');
      if (savedBg) {
        setRandomBg(savedBg);
      } else {
        const randomIndex = Math.floor(Math.random() * backgroundImages.length);
        const newBg = backgroundImages[randomIndex];
        setRandomBg(newBg);
        sessionStorage.setItem('homepageBackground', newBg);
      }

      // 检查是否有缓存的仪表盘数据
      const { data: cachedData, timestamp } = getSavedDashboardData();
      const now = Date.now();
      const fiveMinutesInMs = 5 * 60 * 1000;
      
      // 如果缓存数据存在且不超过5分钟，则使用缓存数据
      if (cachedData && (now - timestamp) < fiveMinutesInMs) {
        console.log('使用缓存的仪表盘数据');
        setDashboardData(cachedData);
        setInitialLoadDone(true);
      } else {
        // 否则加载新数据
        loadDashboardData();
      }
      
      // 如果是管理员，加载待审核会员数量
      if (isAdmin) {
        loadPendingMembersCount();
      }
    } catch (error) {
      console.error('初始化首页失败:', error);
      loadDashboardData();
    }
  }, [loadDashboardData, isAdmin]);

  // 添加事件监听，在相关事件发生时刷新数据
  useEffect(() => {
    // 订阅事件
    const handleDashboardRefresh = () => {
      console.log('收到仪表盘刷新事件，正在刷新数据...');
      loadDashboardData();
    };
    
    const handlePendingCountsRefresh = () => {
      console.log('收到待处理项刷新事件，正在刷新数据...');
      if (isAdmin) {
        loadPendingMembersCount();
      }
    };
    
    const handleMemberStatusChanged = () => {
      if (isAdmin) {
        loadPendingMembersCount();
      }
    };
    
    const handleSaleCompleted = () => {
      loadDashboardData();
    };
    
    const handleReturnCreated = () => {
      loadDashboardData();
    };
    
    // 注册事件监听
    eventBus.subscribe(EventTypes.DASHBOARD_REFRESH, handleDashboardRefresh);
    eventBus.subscribe(EventTypes.PENDING_COUNTS_REFRESH, handlePendingCountsRefresh);
    eventBus.subscribe(EventTypes.MEMBER_APPROVED, handleMemberStatusChanged);
    eventBus.subscribe(EventTypes.MEMBER_REJECTED, handleMemberStatusChanged);
    eventBus.subscribe(EventTypes.MEMBER_STATUS_CHANGED, handleMemberStatusChanged);
    eventBus.subscribe(EventTypes.SALE_COMPLETED, handleSaleCompleted);
    eventBus.subscribe(EventTypes.RETURN_CREATED, handleReturnCreated);
    eventBus.subscribe(EventTypes.RETURN_REVIEWED, handleReturnCreated);
    
    // 组件卸载时清理事件监听
    return () => {
      eventBus.unsubscribe(EventTypes.DASHBOARD_REFRESH, handleDashboardRefresh);
      eventBus.unsubscribe(EventTypes.PENDING_COUNTS_REFRESH, handlePendingCountsRefresh);
      eventBus.unsubscribe(EventTypes.MEMBER_APPROVED, handleMemberStatusChanged);
      eventBus.unsubscribe(EventTypes.MEMBER_REJECTED, handleMemberStatusChanged);
      eventBus.unsubscribe(EventTypes.MEMBER_STATUS_CHANGED, handleMemberStatusChanged);
      eventBus.unsubscribe(EventTypes.SALE_COMPLETED, handleSaleCompleted);
      eventBus.unsubscribe(EventTypes.RETURN_CREATED, handleReturnCreated);
      eventBus.unsubscribe(EventTypes.RETURN_REVIEWED, handleReturnCreated);
    };
  }, [isAdmin, loadDashboardData]);

  const handleDateRangeChange = useCallback((dates: any) => {
    if (dates && dates.length === 2) {
      setDateRange([dates[0], dates[1]]);
    }
  }, []);

  const handleRefresh = useCallback(() => {
    loadDashboardData();
    if (isAdmin) {
      loadPendingMembersCount();
    }
    
    // 同时发布刷新事件，通知其他组件一并刷新
    eventBus.publish(EventTypes.DASHBOARD_REFRESH);
    eventBus.publish(EventTypes.PENDING_COUNTS_REFRESH);
  }, [loadDashboardData, isAdmin]);

  // 获取待处理退货数量
  const pendingReturnsCount = useMemo(() => 
    dashboardData.recentReturns.filter(item => item.status === 'pending').length, 
    [dashboardData.recentReturns]
  );

  // 获取库存不足商品数量
  const lowStockCount = useMemo(() => 
    dashboardData.lowStockProducts.length, 
    [dashboardData.lowStockProducts]
  );

  // 处理导航，使用useCallback避免不必要的重新创建
  const handleNavigate = useCallback((path: string) => {
    // 使用特殊处理导航到退货审核页面
    if (path === '/returns/approval') {
      navigateToReturnsApproval(navigate);
    } else if (path === '/returns') {
      // 对于'/returns'路径，也可以使用平滑导航到退货审核页面
      navigateToReturnsApproval(navigate);
    } else {
      smoothNavigate(navigate, path);
    }
  }, [navigate]);

  // 表格操作列中的导航优化
  const createLinkRenderer = useCallback((basePath: string) => {
    return (_: any, record: any) => (
      <Button 
        type="link" 
        onClick={() => handleNavigate(`${basePath}${record.id}`)}
        style={{ padding: 0 }}
      >
        查看
      </Button>
    );
  }, [handleNavigate]);

  const lowStockColumns = useMemo(() => [
    {
      title: '商品名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '商品编码',
      dataIndex: 'code',
      key: 'code',
    },
    {
      title: '当前库存',
      dataIndex: 'stock',
      key: 'stock',
    },
    {
      title: '警戒库存',
      dataIndex: 'alertStock',
      key: 'alertStock',
    }
  ], []);

  const recentSalesColumns = useMemo(() => [
    {
      title: '订单号',
      dataIndex: 'orderNumber',
      key: 'orderNumber',
    },
    {
      title: '会员',
      dataIndex: ['member', 'name'],
      key: 'memberName',
      render: (text: string, record: any) => record.member ? record.member.name : '非会员',
    },
    {
      title: '总金额',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      render: (amount: number) => formatAmount(amount),
    },
    {
      title: '折扣金额',
      dataIndex: 'discountAmount',
      key: 'discountAmount',
      render: (amount: number) => formatAmount(amount),
    },
    {
      title: '实付金额',
      dataIndex: 'actualAmount',
      key: 'actualAmount',
      render: (amount: number) => formatAmount(amount),
    },
    {
      title: '支付方式',
      dataIndex: 'paymentMethod',
      key: 'paymentMethod',
      render: (method: string, record: any) => {
        const methods = [];
        if (record.usedBalance > 0) {
          methods.push(`余额(¥${Number(record.usedBalance).toFixed(2)})`);
        }
        if (method !== 'balance') {
          methods.push({
            cash: '现金',
            card: '刷卡',
            wechat: '微信',
            alipay: '支付宝'
          }[method] || method);
        }
        return methods.join(' + ');
      }
    },
    {
      title: '时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: string) => dayjs(date).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: '操作',
      key: 'action',
      render: createLinkRenderer('/sales/')
    }
  ], [createLinkRenderer]);

  const recentReturnsColumns = useMemo(() => [
    {
      title: '退货单号',
      dataIndex: 'returnNumber',
      key: 'returnNumber',
    },
    {
      title: '关联订单',
      dataIndex: ['sale', 'orderNumber'],
      key: 'saleOrderNumber',
    },
    {
      title: '退款金额',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      render: (amount: number) => formatAmount(amount),
    },
    {
      title: '时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: string) => dayjs(date).format('YYYY-MM-DD HH:mm'),
    },
    {
      title: '操作',
      key: 'action',
      render: createLinkRenderer('/returns/')
    }
  ], [createLinkRenderer]);

  // 如果正在首次加载且没有缓存数据，显示加载状态
  if (loading && !initialLoadDone) {
    return (
      <div style={{ textAlign: 'center', padding: '50px' }}>
        <Spin size="large" />
      </div>
    );
  }

  // 创建背景样式
  const containerStyle = {
    position: 'relative' as const,
    minHeight: 'calc(100vh - 64px - 48px)',
    backgroundImage: randomBg ? `url(${randomBg})` : 'none',
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundAttachment: 'fixed',
    padding: '24px'
  };

  const overlayStyle = {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.52)',
    backdropFilter: 'blur(2px)',
    zIndex: 0
  };

  const contentStyle = {
    position: 'relative' as const,
    zIndex: 1
  };

  return (
    <div style={containerStyle}>
      <div style={overlayStyle}></div>
      <div style={contentStyle} className="home-container">
        <BreadcrumbNav currentPageName="仪表盘" />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <Title level={2}>销售工作台</Title>
          <div>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => handleNavigate('/sales/create')} style={{ marginRight: 16 }}>
              创建订单
            </Button>
            <Button onClick={handleRefresh}>刷新数据</Button>
          </div>
        </div>
        
        {/* 销售员工作快捷入口 */}
        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
          <Col span={6}>
            <Card 
              hoverable 
              onClick={() => handleNavigate('/sales/create')}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ textAlign: 'center' }}>
                <ShoppingOutlined style={{ fontSize: 36, color: '#1890ff', marginBottom: 8 }} />
                <Title level={4}>创建销售</Title>
                <Text>处理新的销售订单</Text>
              </div>
            </Card>
          </Col>
          <Col span={6}>
            <Card 
              hoverable 
              onClick={() => handleNavigate('/returns/approval')}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ textAlign: 'center' }}>
                <RollbackOutlined style={{ fontSize: 36, color: '#ff4d4f', marginBottom: 8 }} />
                <Title level={4}>处理退货</Title>
                <Text>查看和处理退货申请</Text>
                {pendingReturnsCount > 0 && (
                  <Badge count={pendingReturnsCount} style={{ marginLeft: 8 }} />
                )}
              </div>
            </Card>
          </Col>
          {isAdmin && (
            <Col span={6}>
              <Card 
                hoverable 
                onClick={() => handleNavigate('/members')}
                style={{ cursor: 'pointer' }}
              >
                <div style={{ textAlign: 'center' }}>
                  <UserOutlined style={{ fontSize: 36, color: '#722ed1', marginBottom: 8 }} />
                  <Title level={4}>会员管理</Title>
                  <Text>会员服务和充值</Text>
                  {pendingMembersCount > 0 && (
                    <Badge count={pendingMembersCount} style={{ marginLeft: 8 }} />
                  )}
                </div>
              </Card>
            </Col>
          )}
          <Col span={isAdmin ? 6 : 12}>
            <Card 
              hoverable 
              onClick={() => handleNavigate('/products')}
              style={{ cursor: 'pointer' }}
            >
              <div style={{ textAlign: 'center' }}>
                <BookOutlined style={{ fontSize: 36, color: '#13c2c2', marginBottom: 8 }} />
                <Title level={4}>商品查询</Title>
                <Text>浏览库存和价格</Text>
                {lowStockCount > 0 && (
                  <Badge count={lowStockCount} style={{ marginLeft: 8 }} />
                )}
              </div>
            </Card>
          </Col>
        </Row>
        
        <Row gutter={16}>
          <Col span={8}>
            <Card>
              <Statistic
                title="今日销售额"
                value={dashboardData.todaySales}
                precision={2}
                valueStyle={{ color: dashboardData.salesTrend >= 0 ? '#3f8600' : '#cf1322' }}
                prefix="¥"
                formatter={(value) => {
                  // 确保value是数字并且转换为带有2位小数的字符串，不添加货币符号
                  // Statistic组件的prefix属性已经添加了¥符号
                  const numValue = typeof value === 'number' ? value : parseFloat(String(value));
                  return isNaN(numValue) ? '0.00' : numValue.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
                }}
                suffix={
                  <span style={{ fontSize: '14px', marginLeft: '8px' }}>
                    {dashboardData.salesTrend >= 0 ? (
                      <ArrowUpOutlined style={{ color: '#3f8600' }} />
                    ) : (
                      <ArrowDownOutlined style={{ color: '#cf1322' }} />
                    )}
                    {Math.abs(dashboardData.salesTrend).toFixed(2)}%
                  </span>
                }
              />
            </Card>
          </Col>
          <Col span={8}>
            <Card>
              <Statistic
                title="待处理退货"
                value={pendingReturnsCount}
                valueStyle={{ color: '#ff4d4f' }}
                prefix={<RollbackOutlined />}
              />
            </Card>
          </Col>
          <Col span={8}>
            <Card>
              <Statistic
                title="库存不足商品"
                value={lowStockCount}
                valueStyle={{ color: '#faad14' }}
                prefix={<BookOutlined />}
              />
            </Card>
          </Col>
        </Row>
        
        <Row gutter={16} style={{ marginTop: 24 }}>
          <Col span={24}>
            <Card 
              title={
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <ShoppingOutlined style={{ marginRight: 8 }} />
                  <span>今日销售订单</span>
                </div>
              }
              extra={
                <a onClick={() => handleNavigate('/sales')} style={{ cursor: 'pointer' }}>
                  查看全部 <SearchOutlined />
                </a>
              }
            >
              <Table 
                dataSource={dashboardData.recentSales}
                columns={recentSalesColumns} 
                pagination={false}
                rowKey="id"
                size="small"
                locale={{ emptyText: '暂无销售记录' }}
              />
            </Card>
          </Col>
        </Row>
        
        <Row gutter={16} style={{ marginTop: 24 }}>
          <Col span={12}>
            <Card 
              title={
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <RollbackOutlined style={{ marginRight: 8 }} />
                  <span>待处理退货</span>
                  {pendingReturnsCount > 0 && (
                    <Badge count={pendingReturnsCount} style={{ marginLeft: 8 }} />
                  )}
                </div>
              }
              extra={
                <a onClick={() => handleNavigate('/returns/approval')} style={{ cursor: 'pointer' }}>
                  查看全部 <SearchOutlined />
                </a>
              }
            >
              <Table 
                dataSource={dashboardData.recentReturns.filter(item => item.status === 'pending')}
                columns={recentReturnsColumns} 
                pagination={false}
                rowKey="id"
                size="small"
                locale={{ emptyText: '暂无待处理退货' }}
              />
            </Card>
          </Col>
          
          <Col span={12}>
            <Card 
              title={
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <BookOutlined style={{ marginRight: 8 }} />
                  <span>库存不足商品</span>
                  {lowStockCount > 0 && (
                    <Badge count={lowStockCount} style={{ marginLeft: 8 }} />
                  )}
                </div>
              }
              extra={
                <a onClick={() => handleNavigate('/products')} style={{ cursor: 'pointer' }}>
                  查看全部 <SearchOutlined />
                </a>
              }
            >
              {lowStockCount > 0 ? (
                <Table 
                  dataSource={dashboardData.lowStockProducts}
                  columns={lowStockColumns} 
                  pagination={false}
                  rowKey="id"
                  size="small"
                />
              ) : (
                <div style={{ textAlign: 'center', padding: '20px' }}>
                  <Text type="success">所有商品库存充足</Text>
                </div>
              )}
            </Card>
          </Col>
        </Row>
        
        <Row style={{ marginTop: 24 }}>
          <Col span={24}>
            <Card 
              title={
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <CalendarOutlined style={{ marginRight: 8 }} />
                  <span>销售员工作提示</span>
                </div>
              }
            >
              <div style={{ padding: '0 16px' }}>
                <Title level={4}>销售操作指南</Title>
                <Divider />
                <Row gutter={16}>
                  <Col span={8}>
                    <Title level={5}>销售流程</Title>
                    <ul>
                      <li>使用顶部导航创建新销售订单</li>
                      <li>输入会员信息获取折扣</li>
                      <li>添加商品到购物车</li>
                      <li>选择支付方式完成交易</li>
                    </ul>
                  </Col>
                  <Col span={8}>
                    <Title level={5}>退货处理</Title>
                    <ul>
                      <li>查看待处理退货申请</li>
                      <li>审核退货理由</li>
                      <li>确认退货商品</li>
                      <li>选择退款方式</li>
                    </ul>
                  </Col>
                  <Col span={8}>
                    <Title level={5}>会员服务</Title>
                    <ul>
                      <li>查询会员信息</li>
                      <li>办理会员充值</li>
                      <li>积分和余额调整</li>
                      <li>查看消费历史</li>
                    </ul>
                  </Col>
                </Row>
              </div>
            </Card>
          </Col>
        </Row>
      </div>
    </div>
  );
};

// 使用React.memo包装组件导出
export default React.memo(HomePage); 