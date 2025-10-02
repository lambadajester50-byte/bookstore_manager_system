import React, { useEffect, useState, startTransition, useTransition, useCallback, useMemo } from 'react';
import { Layout, Spin } from 'antd';
import { useRoutes, useLocation, useNavigate } from 'react-router-dom';
import routes from './router';
import SideMenu from './components/SideMenu';
import HeaderBar from './components/HeaderBar';
import { AuthService } from './services/auth.service';
import './styles/adminTransition.css';

const { Content, Sider } = Layout;

// 定义页面布局样式
const styles = {
  appContainer: {
    minHeight: '100vh',
    background: '#f8fafc',
  },
  layoutContent: {
    margin: '0 0 0 200px',
    transition: 'all 0.5s cubic-bezier(0.645, 0.045, 0.355, 1)',
  },
  content: {
    padding: '24px',
    background: '#f8fafc',
    minHeight: 'calc(100vh - 64px)',
    transition: 'all 0.4s cubic-bezier(0.645, 0.045, 0.355, 1)',
  },
  contentInner: {
    background: '#fff',
    padding: '24px',
    borderRadius: '8px',
    minHeight: '280px',
    boxShadow: '0 1px 8px rgba(0, 0, 0, 0.05)',
    transition: 'all 0.4s cubic-bezier(0.645, 0.045, 0.355, 1)',
  },
  sider: {
    position: 'fixed' as const,
    left: 0,
    height: '100vh',
    zIndex: 100,
    overflow: 'auto',
    boxShadow: '0 0 10px rgba(0, 0, 0, 0.05)',
    transition: 'all 0.4s cubic-bezier(0.645, 0.045, 0.355, 1)',
  },
  loadingContainer: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    height: '100vh',
    background: '#f8fafc',
  }
};

// 定义全局CSS，用于页面过渡动画
const GlobalPageTransition = () => {
  useEffect(() => {
    // 添加全局页面过渡样式
    const style = document.createElement('style');
    style.innerHTML = `
      .page-enter {
        opacity: 0;
        transform: scale(0.98);
        filter: blur(3px);
      }
      .page-enter-active {
        opacity: 1;
        transform: scale(1);
        filter: blur(0);
        transition: opacity 0.4s, transform 0.4s, filter 0.4s;
      }
      .page-exit {
        opacity: 1;
      }
      .page-exit-active {
        opacity: 0;
        transform: scale(1.02);
        transition: opacity 0.3s, transform 0.3s;
      }
    `;
    document.head.appendChild(style);
    
    return () => {
      document.head.removeChild(style);
    };
  }, []);
  
  return null;
};

const App: React.FC = () => {
  const element = useRoutes(routes);
  const location = useLocation();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [isPending, startPageTransition] = useTransition();
  const [fadeIn, setFadeIn] = useState(true);
  
  // 记录上一个路径，用于避免不必要的重定向
  const [previousPath, setPreviousPath] = useState('');
  
  // 用于页面过渡效果的状态
  const [prevLocation, setPrevLocation] = useState(location);
  
  // 当路由变化时，添加页面过渡效果
  useEffect(() => {
    if (location !== prevLocation) {
      setFadeIn(false);
      // 短暂延迟后开始淡入新页面
      const timer = setTimeout(() => {
        setPrevLocation(location);
        setFadeIn(true);
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [location, prevLocation]);
  
  // 安全地获取用户角色
  const getUserRole = useCallback(() => {
    try {
      return AuthService.getCurrentUser()?.role || '';
    } catch (error) {
      console.error('获取用户角色失败:', error);
      return '';
    }
  }, []);

  // 检查是否在登录页面或客户页面
  const isLoginPage = location.pathname === '/login';
  const isCustomerPage = location.pathname.startsWith('/customer');
  const isPublicPage = location.pathname === '/agreement' || location.pathname === '/privacy';
  
  // 获取用户角色
  const userRole = getUserRole();
  const isCustomer = userRole === 'customer';

  // 检查认证状态
  useEffect(() => {
    if (location.pathname === previousPath) {
      return; // 如果路径没有变化，不进行重复检查
    }
    
    let isMounted = true;
    
    const checkAuth = async () => {
      try {
        setIsLoading(true);
        
        // 使用setTimeout让浏览器有机会渲染Loading组件
        setTimeout(() => {
          if (!isMounted) return;
          
          try {
            // 公共页面不进行认证检查
            if (isPublicPage) {
              // 直接跳过认证检查
              setPreviousPath(location.pathname);
              setIsLoading(false);
              return;
            }
            
            // 如果不在登录页面且未认证，则跳转到登录页面
            if (!isLoginPage && !AuthService.isAuthenticated()) {
              console.log('未认证，跳转到登录页面');
              startTransition(() => {
                navigate('/login', { replace: true });
              });
            }
            // 如果在登录页面且已认证，则根据角色跳转
            else if (isLoginPage && AuthService.isAuthenticated()) {
              console.log('已认证，根据角色跳转');
              startTransition(() => {
                if (isCustomer) {
                  navigate('/customer', { replace: true });
                } else {
                  navigate('/', { replace: true });
                }
              });
            }
            // 如果是客户角色但访问的不是客户页面，则跳转到客户首页
            else if (isCustomer && !isCustomerPage && !isLoginPage) {
              console.log('客户角色访问非客户页面，跳转到客户首页');
              startTransition(() => {
                navigate('/customer', { replace: true });
              });
            }
            // 如果不是客户角色但访问的是客户页面，则跳转到管理首页
            else if (!isCustomer && isCustomerPage) {
              console.log('非客户角色访问客户页面，跳转到管理首页');
              startTransition(() => {
                navigate('/', { replace: true });
              });
            }
            // 如果是销售人员但尝试访问会员管理页面，则重定向到首页
            else if (userRole === 'operator' && location.pathname.includes('/members')) {
              console.log('销售人员尝试访问会员管理页面，重定向到首页');
              startTransition(() => {
                navigate('/', { replace: true });
              });
            }
            
            // 更新前一个路径
            setPreviousPath(location.pathname);
          } catch (error) {
            console.error('身份验证或导航失败:', error);
          } finally {
            if (isMounted) {
              setIsLoading(false);
            }
          }
        }, 0);
      } catch (error) {
        console.error('身份验证检查失败:', error);
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };
    
    checkAuth();
    
    return () => {
      isMounted = false;
    };
  }, [isLoginPage, isCustomerPage, isCustomer, navigate, location.pathname, previousPath, userRole]);

  // 显示加载状态
  if (isLoading && !isLoginPage) {
    return (
      <div className="admin-loading" style={{
        ...styles.loadingContainer,
        background: 'linear-gradient(135deg, #f5f7fa 0%, #e4ecfb 100%)'
      }}>
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '16px'
        }}>
          <Spin size="large" />
          <div style={{
            fontSize: '16px',
            color: '#1890ff',
            fontWeight: 500,
            background: 'rgba(255, 255, 255, 0.8)',
            padding: '4px 16px',
            borderRadius: '20px',
            boxShadow: '0 2px 8px rgba(24, 144, 255, 0.15)'
          }}>
            加载中...
          </div>
        </div>
      </div>
    );
  }

  // 登录页面直接渲染
  if (isLoginPage || isPublicPage) {
    return element;
  }
  
  // 客户页面由CustomerLayout处理
  if (isCustomerPage) {
    return element;
  }

  // 管理员和操作员页面使用管理布局
  return (
    <>
      <GlobalPageTransition />
      <Layout style={styles.appContainer}>
        <Sider 
          width={200} 
          theme="dark"
          style={{
            ...styles.sider,
            transform: isPending ? 'translateX(-5px)' : 'translateX(0)',
          }}
        >
          <SideMenu />
        </Sider>
        <Layout style={styles.layoutContent}>
          <HeaderBar />
          <Content style={styles.content}>
            <div 
              style={{
                ...styles.contentInner,
                opacity: fadeIn ? 1 : 0,
                transform: fadeIn ? 'scale(1)' : 'scale(0.98)',
                filter: fadeIn ? 'blur(0)' : 'blur(3px)',
                transition: 'opacity 0.4s ease, transform 0.4s ease, filter 0.4s ease',
                boxShadow: fadeIn 
                  ? '0 2px 8px rgba(0, 0, 0, 0.08)' 
                  : '0 1px 3px rgba(0, 0, 0, 0.05)',
              }}
            >
              {element}
            </div>
          </Content>
        </Layout>
      </Layout>
    </>
  );
}

export default App; 