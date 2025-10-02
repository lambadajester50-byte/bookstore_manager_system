import React, { useState, useEffect, startTransition } from 'react';
import { Menu, Badge, Typography, Avatar, Tooltip } from 'antd';
import type { MenuProps } from 'antd';
import { useNavigate, useLocation } from 'react-router-dom';
import { routes } from '../router/config';
import { AuthService } from '../services/auth.service';
import { ReturnService } from '../services/return.service';
import { MemberService } from '../services/member.service';
import { BookOutlined, ShoppingCartOutlined, ReadOutlined, BulbOutlined, FireOutlined, ThunderboltOutlined } from '@ant-design/icons';
import './sideMenuNew.css';
import '../styles/adminTransition.css';
import eventBus, { EventTypes } from '../utils/eventBus';
import AnimatedIcon from './AnimatedIcon';
import FloatingBookIcon from './FloatingBookIcon';
import { useNavigation } from '../hooks/useNavigation';

// 动画类型枚举
type AnimationType = 'pulse' | 'color' | 'rainbow' | 'none';

// 从本地存储获取当前动画类型，或使用默认值
const getSavedAnimationType = (): AnimationType => {
  const saved = localStorage.getItem('titleAnimationType');
  if (saved && ['pulse', 'color', 'rainbow', 'none'].includes(saved)) {
    return saved as AnimationType;
  }
  return 'pulse';
};

// 定义菜单项类型
type MenuItem = Required<MenuProps>['items'][number];
const { Title } = Typography;

const SideMenu: React.FC = () => {
  const navigate = useNavigate();
  const smoothNavigate = useNavigation();
  const location = useLocation();
  const userRole = AuthService.getCurrentUser()?.role || '';
  const userName = AuthService.getCurrentUser()?.username || '';
  
  // 添加状态管理待处理项数量
  const [pendingReturns, setPendingReturns] = useState(0);
  const [pendingMembers, setPendingMembers] = useState(0);
  
  // 添加导航菜单展开项的状态
  const [openKeys, setOpenKeys] = useState<string[]>([]);
  
  // 添加动画效果的状态控制
  const [bookHovered, setBookHovered] = useState(false);
  const [titleAnimating, setTitleAnimating] = useState(false);
  const [sparkleActive, setSparkleActive] = useState(false);
  // 控制是否使用覆盖动画效果
  const [useShimmerEffect, setUseShimmerEffect] = useState(false);
  // 控制动画类型，从本地存储获取初始值
  const [animationType, setAnimationType] = useState<AnimationType>(getSavedAnimationType());
  
  // 监听本地存储变化，同步动画类型
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'titleAnimationType' && e.newValue) {
        if (['pulse', 'color', 'rainbow', 'none'].includes(e.newValue)) {
          setAnimationType(e.newValue as AnimationType);
        }
      }
    };
    
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);
  
  // 获取当前应用的动画类名
  const getAnimationClassName = () => {
    if (!titleAnimating && animationType !== 'rainbow') return '';
    
    switch (animationType) {
      case 'pulse':
        return 'title-pulse-color';
      case 'color':
        return 'title-color-change';
      case 'rainbow':
        return 'title-rainbow';
      default:
        return '';
    }
  };
  
  // 处理导航到首页的方法，使用平滑导航
  const handleHomeNavigation = () => {
    smoothNavigate('/');
  };
  
  // 定期触发标题动画效果，仅在非rainbow模式下启用
  useEffect(() => {
    // 彩虹模式下不需要定时器，因为它是持续动画
    if (animationType === 'rainbow') return;
    
    const interval = setInterval(() => {
      if (animationType !== 'none') {
        setTitleAnimating(true);
        setSparkleActive(true);
        
        setTimeout(() => {
          setTitleAnimating(false);
          setSparkleActive(false);
        }, 2000);
      }
    }, 15000); // 每15秒触发一次动画效果
    
    // 组件初始化时也触发一次动画
    if (animationType === 'pulse' || animationType === 'color') {
      setTitleAnimating(true);
      setSparkleActive(true);
      setTimeout(() => {
        setTitleAnimating(false);
        setSparkleActive(false);
      }, 2000);
    }
    
    return () => clearInterval(interval);
  }, [animationType]);
  
  // 根据当前路径自动设置展开的菜单项
  useEffect(() => {
    const currentPath = location.pathname;
    
    // 检查当前路径是否属于某个子菜单
    if (currentPath.includes('/members')) {
      setOpenKeys(['members-group']);
    } else if (currentPath.includes('/returns')) {
      setOpenKeys(['returns-group']);
    } else if ((currentPath.includes('/sales') && !currentPath.includes('/sales/create')) || 
               currentPath.includes('/sales/product-stats')) {
      // 当路径包含/sales但不包含/sales/create时，或者路径是书籍销售统计时，展开销售管理菜单
      setOpenKeys(['sales-group']);
    } else {
      // 如果不是子菜单路径，则关闭所有展开的菜单
      setOpenKeys([]);
    }
  }, [location.pathname]);
  
  // 获取待处理项数量的函数，抽取为独立函数以便多处调用
  const fetchPendingCounts = async () => {
    try {
      // 只有管理员或操作员才能获取待处理退货申请
      if (userRole === 'admin' || userRole === 'operator') {
        // 获取待处理退货申请
        const returns = await ReturnService.getPendingReturns();
        setPendingReturns(Array.isArray(returns) ? returns.length : 0);
      }
      
      // 如果是管理员，获取待审核会员
      if (userRole === 'admin') {
        const members = await MemberService.getPendingMembers();
        setPendingMembers(Array.isArray(members) ? members.length : 0);
      }
    } catch (error) {
      console.error('获取待处理项数量失败:', error);
      // 出错时将数量设置为0，避免显示无效的badge
      setPendingReturns(0);
      setPendingMembers(0);
    }
  };
  
  // 获取待处理项数量 - 定时轮询
  useEffect(() => {
    // 只有当用户是管理员或操作员时才执行查询
    if (userRole === 'admin' || userRole === 'operator') {
      fetchPendingCounts();
      
      // 设置定时器，每隔1分钟刷新一次数据，作为备份机制
      const timer = setInterval(fetchPendingCounts, 1 * 60 * 1000);
      
      return () => clearInterval(timer);
    }
  }, [userRole]);
  
  // 监听事件总线上的相关事件，实时更新通知
  useEffect(() => {
    // 如果不是管理员或操作员，不需要监听
    if (userRole !== 'admin' && userRole !== 'operator') return;
    
    // 订阅待处理项刷新事件
    const handlePendingCountsRefresh = () => {
      fetchPendingCounts();
    };
    
    // 订阅会员状态变更事件
    const handleMemberStatusChanged = () => {
      if (userRole === 'admin') {
        // 只刷新会员数据
        MemberService.getPendingMembers()
          .then(members => {
            setPendingMembers(Array.isArray(members) ? members.length : 0);
          })
          .catch(error => {
            console.error('获取待审核会员数量失败:', error);
          });
      }
    };
    
    // 订阅退货审核事件
    const handleReturnReviewed = () => {
      if (userRole === 'admin' || userRole === 'operator') {
        // 只刷新退货数据
        ReturnService.getPendingReturns()
          .then(returns => {
            setPendingReturns(Array.isArray(returns) ? returns.length : 0);
          })
          .catch(error => {
            console.error('获取待处理退货数量失败:', error);
          });
      }
    };
    
    // 订阅退货创建事件
    const handleReturnCreated = () => {
      if (userRole === 'admin' || userRole === 'operator') {
        handleReturnReviewed();
      }
    };
    
    // 注册事件监听
    eventBus.subscribe(EventTypes.PENDING_COUNTS_REFRESH, handlePendingCountsRefresh);
    eventBus.subscribe(EventTypes.MEMBER_STATUS_CHANGED, handleMemberStatusChanged);
    eventBus.subscribe(EventTypes.MEMBER_APPROVED, handleMemberStatusChanged);
    eventBus.subscribe(EventTypes.MEMBER_REJECTED, handleMemberStatusChanged);
    eventBus.subscribe(EventTypes.RETURN_REVIEWED, handleReturnReviewed);
    eventBus.subscribe(EventTypes.RETURN_CREATED, handleReturnCreated);
    
    // 组件卸载时清理事件监听
    return () => {
      eventBus.unsubscribe(EventTypes.PENDING_COUNTS_REFRESH, handlePendingCountsRefresh);
      eventBus.unsubscribe(EventTypes.MEMBER_STATUS_CHANGED, handleMemberStatusChanged);
      eventBus.unsubscribe(EventTypes.MEMBER_APPROVED, handleMemberStatusChanged);
      eventBus.unsubscribe(EventTypes.MEMBER_REJECTED, handleMemberStatusChanged);
      eventBus.unsubscribe(EventTypes.RETURN_REVIEWED, handleReturnReviewed);
      eventBus.unsubscribe(EventTypes.RETURN_CREATED, handleReturnCreated);
    };
  }, [userRole]);

  // 处理菜单展开/关闭事件
  const handleOpenChange: MenuProps['onOpenChange'] = (keys) => {
    setOpenKeys(keys);
  };

  // 根据用户角色过滤菜单项
  const filteredRoutes = routes.filter(route => {
    // 隐藏在菜单中的路由不显示
    if (route.meta?.hideInMenu) return false;
    
    // 会员管理相关路由只对管理员显示
    if (route.path.includes('/members') && userRole !== 'admin') return false;
    
    // 处理adminOnly属性，标记为adminOnly的路由只对管理员显示
    if (route.meta?.adminOnly && userRole !== 'admin') return false;
    
    // 销售员隐藏特定菜单项
    if (route.meta?.operatorHidden && userRole === 'operator') return false;
    
    // 其他路由对管理员和销售员都显示
    return true;
  });

  const handleMenuClick = (e: { key: string }) => {
    // 如果点击的是当前路径，不进行导航
    if (e.key === location.pathname) {
      return;
    }
    
    // 使用平滑导航
    smoothNavigate(e.key);
  };

  // 创建主菜单项
  const createMenuItems = (): MenuItem[] => {
    // 保存过滤后的路由，除了一级菜单项
    const mainRoutes = filteredRoutes.filter(route => 
      !route.path.includes('/returns') && 
      !route.path.includes('/members') && 
      !route.path.includes('/sales/operators') &&
      !route.path.includes('/sales/my-sales') &&
      !route.path.includes('/sales/product-stats') &&
      route.path !== '/sales'
    );
    
    // 将所有主菜单项转换为菜单项格式
    const allMenuItems: MenuItem[] = [];
    
    // 首页始终位于最前面
    const homeRoute = mainRoutes.find(r => r.path === '/');
    if (homeRoute) {
      allMenuItems.push({
        key: homeRoute.path,
        icon: homeRoute.meta?.icon,
        label: homeRoute.meta?.title,
      });
    }
    
    // 书籍销售（创建订单）- 作为独立的主菜单项
    const saleCreateRoute = mainRoutes.find(r => r.path === '/sales/create');
    if (saleCreateRoute) {
      allMenuItems.push({
        key: saleCreateRoute.path,
        icon: saleCreateRoute.meta?.icon,
        label: <span>{saleCreateRoute.meta?.title}<span style={{ color: '#52c41a', marginLeft: '4px' }}>•</span></span>,
        className: 'sale-create-menu-item',
      });
    }
    
    // 商品管理
    const productsRoute = mainRoutes.find(r => r.path === '/products');
    if (productsRoute) {
      allMenuItems.push({
        key: productsRoute.path,
        icon: productsRoute.meta?.icon,
        label: productsRoute.meta?.title,
      });
    }
    
    // 销售管理子菜单 - 不包含创建订单
    const salesItems: MenuItem[] = [];
    
    // 销售员统计（仅管理员可见）
    if (userRole === 'admin') {
      salesItems.push({
        key: '/sales/operators',
        label: '销售员统计',
      });
    }
    
    // 书籍销售统计（仅管理员可见）
    if (userRole === 'admin') {
      salesItems.push({
        key: '/sales/product-stats',
        label: '书籍销售统计',
      });
    }
    
    // 我的销售记录（所有销售人员都可见）
    salesItems.push({
      key: '/sales/my-sales',
      label: '我的销售记录',
    });
    
    // 订单列表
    salesItems.push({
      key: '/sales',
      label: '订单管理',
    });
    
    // 如果有销售相关子菜单，则添加销售管理菜单组
    if (salesItems.length > 0) {
      allMenuItems.push({
        key: 'sales-group',
        icon: routes.find(r => r.path === '/sales')?.meta?.icon || <ShoppingCartOutlined />,
        label: '销售管理',
        children: salesItems,
      });
    }
    
    // 会员管理（如果是管理员）
    if (userRole === 'admin') {
      // 会员管理子菜单
      const memberItems: MenuItem[] = [
        {
          key: '/members',
          label: (
            <span>
              会员列表
              {pendingMembers > 0 && 
                <Badge count={pendingMembers} size="small" offset={[5, 0]} style={{ marginLeft: 8 }} />
              }
            </span>
          ),
        },
        {
          key: '/members/stats/purchase',
          label: '会员消费统计',
        }
      ];
      
      // 添加会员管理菜单组
      allMenuItems.push({
        key: 'members-group',
        icon: routes.find(r => r.path === '/members')?.meta?.icon,
        label: (
          <span>
            会员管理
            {pendingMembers > 0 && 
              <Badge dot style={{ marginLeft: 5 }} />
            }
          </span>
        ),
        children: memberItems,
      });
    }
    
    // 添加退货管理菜单组
    const returnItems: MenuItem[] = [
      {
        key: '/returns',
        label: '退货记录',
      },
      {
        key: '/returns/approval',
        label: (
          <span>
            退货审核
            {pendingReturns > 0 && 
              <Badge count={pendingReturns} size="small" offset={[5, 0]} style={{ marginLeft: 8 }} />
            }
          </span>
        ),
      }
    ];
    
    allMenuItems.push({
      key: 'returns-group',
      icon: routes.find(r => r.path === '/returns')?.meta?.icon,
      label: (
        <span>
          退货管理
          {pendingReturns > 0 && 
            <Badge dot style={{ marginLeft: 5 }} />
          }
        </span>
      ),
      children: returnItems,
    });
    
    // 添加剩余的主路由（除了已添加的）
    mainRoutes.forEach(route => {
      if (route.path !== '/' && route.path !== '/products' && route.path !== '/sales/create') {
        allMenuItems.push({
          key: route.path,
          icon: route.meta?.icon,
          label: route.meta?.title,
        });
      }
    });
    
    // 简化实现，直接返回原始菜单项，移除动画相关代码
    return allMenuItems;
  };

  // 渲染动画化的侧边栏标题区域
  const renderAnimatedHeader = () => {
    return (
      <div className="side-menu-header">
        <div 
          className={`logo-container ${bookHovered ? 'logo-bounce' : ''}`}
          style={{ 
            position: 'relative', 
            display: 'inline-block',
            cursor: 'pointer',
            marginBottom: '10px'
          }}
          onMouseEnter={() => setBookHovered(true)}
          onMouseLeave={() => setBookHovered(false)}
          onClick={handleHomeNavigation}
        >
          <FloatingBookIcon size={50} onClick={handleHomeNavigation} />
          {sparkleActive && (
            <div className="sparkle-container" style={{
              position: 'absolute',
              top: '-10px',
              right: '-10px',
              animation: 'rotate-icon 2s linear infinite',
            }}>
              <FireOutlined style={{ color: '#ffeb3b', fontSize: '16px' }} />
            </div>
          )}
        </div>
        <div className="animated-title-container" style={{ position: 'relative', overflow: 'hidden' }}>
          <Title 
            level={4} 
            className={`animated-title ${getAnimationClassName()}`}
            style={{ 
              margin: '0 0 12px 0', 
              background: animationType !== 'rainbow' ? 'linear-gradient(45deg, #ffffff, #a0cfff, #ffffff)' : undefined,
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              textShadow: titleAnimating && animationType !== 'rainbow' ? '0 0 10px rgba(255,255,255,0.5)' : 'none',
              transition: 'all 0.5s ease',
              cursor: 'pointer',
              backgroundSize: '200% 200%',
              fontWeight: 600
            }}
            onClick={handleHomeNavigation}
          >
            知识书店管理系统
          </Title>
          {titleAnimating && useShimmerEffect && animationType !== 'rainbow' && (
            <div className="title-shimmer" style={{
              position: 'absolute',
              top: 0,
              left: '-100%',
              width: '100%',
              height: '100%',
              background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.6), transparent)',
              animation: 'shimmer 2s ease-in-out'
            }}></div>
          )}
        </div>
        <div className="side-menu-slogan">
          <span 
            style={{ 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              fontSize: '14px',
              opacity: 0.9,
              color: 'white',
              fontWeight: 500
            }}
          >
            <BulbOutlined style={{ marginRight: '5px' }} /> 知识传播 智慧共享
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="side-menu-container">
      {renderAnimatedHeader()}
      <Menu
        className="custom-side-menu"
        mode="inline"
        theme="light"
        items={createMenuItems()}
        selectedKeys={[location.pathname]}
        openKeys={openKeys}
        onOpenChange={handleOpenChange}
        onClick={handleMenuClick}
        style={{ borderRight: 0 }}
      />
      <div className="side-menu-footer">
        <span>© 2025 知识书店</span>
        <span>版权所有</span>
        
        <span>Your Name</span>
        <span>技术支持</span>
      </div>
    </div>
  );
};

export default SideMenu;