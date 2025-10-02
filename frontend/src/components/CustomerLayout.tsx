import React, { useEffect, startTransition, useState } from 'react';
import { Layout, Menu, Typography, Avatar, Dropdown } from 'antd';
import type { MenuProps } from 'antd';
import { 
  HomeOutlined, 
  ShoppingOutlined, 
  WalletOutlined, 
  UserOutlined,
  LogoutOutlined,
  ShoppingCartOutlined,
  CustomerServiceOutlined
} from '@ant-design/icons';
import { useNavigate, useLocation } from 'react-router-dom';
import { AuthService } from '../services/auth.service';
import { PageContent } from './PageContent';
import AnimatedIcon from './AnimatedIcon';
import RippleButton from './RippleButton';
import FunNotification from './FunNotification';
// 导入客户布局样式
import '../styles/customerLayout.css';

const { Header, Content, Footer } = Layout;
const { Title } = Typography;

interface CustomerLayoutProps {
  children: React.ReactNode;
}

const CustomerLayout: React.FC<CustomerLayoutProps> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = AuthService.getCurrentUser();
  // 添加悬停菜单状态
  const [hoveredMenu, setHoveredMenu] = useState<string | null>(null);

  useEffect(() => {
    // 检查是否是客户角色
    if (!user || user.role !== 'customer') {
      navigate('/login');
    }
  }, [user, navigate]);

  const menuItems = [
    {
      key: '/customer',
      icon: <HomeOutlined />,
      label: '会员中心',
    },
    {
      key: '/customer/purchase',
      icon: <ShoppingCartOutlined />,
      label: '商品购买',
    },
    {
      key: '/customer/orders',
      icon: <ShoppingOutlined />,
      label: '我的订单',
    },
    {
      key: '/customer/after-sale',
      icon: <CustomerServiceOutlined />,
      label: '售后服务',
    },
    {
      key: '/customer/recharge',
      icon: <WalletOutlined />,
      label: '账户充值',
    },
  ];

  const handleMenuClick = (e: { key: string }) => {
    // 使用startTransition进行平滑导航
    startTransition(() => {
      navigate(e.key);
    });
  };

  const handleLogout = () => {
    // 调用AuthService的logout方法，传入false表示不使用内部重定向
    AuthService.logout(false);
    // 使用startTransition进行平滑导航
    startTransition(() => {
      navigate('/login', { replace: true });
    });
  };

  // 根据当前页面路径确定动画类型
  const getAnimationType = () => {
    if (location.pathname.includes('/profile')) {
      return 'slide-left';
    } else if (location.pathname.includes('/purchase')) {
      return 'slide-up';
    } else if (location.pathname.includes('/orders')) {
      return 'slide-right';
    } else if (location.pathname.includes('/after-sale')) {
      return 'zoom';
    } else if (location.pathname.includes('/recharge')) {
      return 'slide-down';
    }
    return 'fade';
  };
  
  // 根据菜单项确定应用的动画效果
  const getMenuItemEffect = (key: string) => {
    if (key === '/customer') return 'pulse';
    if (key === '/customer/purchase') return 'bounce';
    if (key === '/customer/orders') return 'shake';
    if (key === '/customer/after-sale') return 'rotate';
    if (key === '/customer/recharge') return 'zoom';
    return 'pulse';
  };

  // 定义下拉菜单，使用 MenuProps 类型
  const dropdownMenu: { items: MenuProps['items'] } = {
    items: [
      {
        key: 'profile',
        icon: <UserOutlined style={{ color: '#1890ff' }} />,
        label: (
          <span style={{ color: '#1890ff', fontWeight: 500 }}>个人信息</span>
        ),
        className: 'customer-menu-item',
        onClick: () => {
          // 使用startTransition进行平滑导航
          startTransition(() => {
            navigate('/customer/profile');
          });
        }
      },
      {
        type: 'divider'
      },
      {
        key: 'logout',
        icon: <LogoutOutlined style={{ color: '#ff4d4f' }} />,
        label: (
          <span style={{ color: '#ff4d4f', fontWeight: 500 }}>退出登录</span>
        ),
        className: 'customer-menu-item',
        onClick: handleLogout
      }
    ]
  };

  // 生成带动画图标的菜单项
  const generateMenuItems = () => {
    return menuItems.map(item => ({
      ...item,
      className: hoveredMenu === item.key ? 'hovered-menu-item' : '',
      onMouseEnter: () => setHoveredMenu(item.key),
      onMouseLeave: () => setHoveredMenu(null),
      icon: (
        <AnimatedIcon 
          icon={item.icon} 
          effect={hoveredMenu === item.key ? getMenuItemEffect(item.key) : undefined}
        />
      )
    }));
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header className="customer-header" style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between',
        padding: '0 24px',
        background: '#fff',
        position: 'fixed',
        zIndex: 1000,
        width: '100%',
        top: 0
      }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <Title level={3} style={{ margin: 0, marginRight: 48 }} className="gradient-text">
            书店会员系统
          </Title>
          <Menu
            mode="horizontal"
            selectedKeys={[location.pathname]}
            items={generateMenuItems()}
            onClick={handleMenuClick}
            style={{ border: 'none', flex: 1 }}
            className="customer-menu"
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <FunNotification style={{ marginRight: 16 }} />
          <Dropdown 
            menu={dropdownMenu} 
            placement="bottomRight"
            trigger={['hover']}
            getPopupContainer={(triggerNode) => triggerNode.parentNode as HTMLElement}
          >
            <div className="customer-avatar-button" style={{ 
              height: 64, 
              cursor: 'pointer', 
              display: 'flex', 
              alignItems: 'center', 
              padding: '0 16px',
              borderRadius: '4px',
              transition: 'background-color 0.3s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = 'rgba(24, 144, 255, 0.1)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
            >
              <Avatar 
                icon={<UserOutlined />} 
                style={{ 
                  marginRight: 8,
                  backgroundColor: '#52c41a',
                  color: '#fff'
                }} 
              />
              <span style={{ fontWeight: 500 }}>
                {user?.realName || '会员用户'}
                <span style={{ 
                  fontSize: '12px', 
                  color: 'rgba(0, 0, 0, 0.65)',
                  marginLeft: '8px',
                  backgroundColor: 'rgba(82, 196, 26, 0.15)',
                  padding: '1px 6px',
                  borderRadius: '10px'
                }}>
                  会员
                </span>
              </span>
            </div>
          </Dropdown>
        </div>
      </Header>
      <Content style={{ padding: '24px', background: '#f0f2f5', marginTop: 64 }}>
        <PageContent 
          animation={getAnimationType()}
          className="customer-content"
          style={{ 
            background: '#fff', 
            padding: 24, 
            borderRadius: 4,
            minHeight: 'calc(100vh - 64px - 48px - 69px)'
          }}
        >
          {children}
        </PageContent>
      </Content>
      <Footer className="customer-footer" style={{ 
        textAlign: 'center', 
        padding: '16px 50px'
      }}>
        <div className="fade-page-enter-active">
          书店会员系统 ©{new Date().getFullYear()} 版权所有
        </div>
      </Footer>
    </Layout>
  );
};

export default CustomerLayout; 