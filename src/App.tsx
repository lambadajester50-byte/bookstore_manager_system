import React, { useEffect, useState, useMemo, Suspense } from 'react';
import { Layout, Spin } from 'antd';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, Outlet } from 'react-router-dom';
import { CSSTransition } from 'react-transition-group';

import SideMenu from './components/SideMenu';
import HeaderBar from './components/HeaderBar';
import { AuthService } from './services/auth.service';
import './styles/adminTransition.css';
import CustomerLayout from './components/CustomerLayout';

const { Content, Sider } = Layout;

// 懒加载页面组件
const Login = React.lazy(() => import('./pages/Login'));
const Home = React.lazy(() => import('./pages/Home'));
const Products = React.lazy(() => import('./pages/products/Products'));
const SaleCreate = React.lazy(() => import('./pages/sales/SaleCreate'));
const SaleHistory = React.lazy(() => import('./pages/sales/SaleHistory'));
const SaleDetail = React.lazy(() => import('./pages/sales/SaleDetail'));
const Members = React.lazy(() => import('./pages/members/Members'));
const MemberCreate = React.lazy(() => import('./pages/members/MemberCreate'));
const MemberStats = React.lazy(() => import('./pages/members/MemberStats'));
const ReturnsList = React.lazy(() => import('./pages/returns/ReturnsList'));
const ReturnsApproval = React.lazy(() => import('./pages/returns/ReturnsApproval'));
const NotAuthorized = React.lazy(() => import('./pages/errors/NotAuthorized'));
const NotFound = React.lazy(() => import('./pages/errors/NotFound'));

// 客户端页面
const CustomerHome = React.lazy(() => import('./pages/customer/CustomerHome'));
const CustomerPurchase = React.lazy(() => import('./pages/customer/CustomerPurchase'));
const CustomerOrders = React.lazy(() => import('./pages/customer/CustomerOrders'));
const CustomerOrderDetail = React.lazy(() => import('./pages/customer/CustomerOrderDetail'));
const CustomerAfterSale = React.lazy(() => import('./pages/customer/CustomerAfterSale'));
const CustomerRecharge = React.lazy(() => import('./pages/customer/CustomerRecharge'));

// 检查用户是否已认证
const isAuthenticated = () => {
  return !!AuthService.getCurrentUser();
};

// 获取用户角色
const getUserRole = () => {
  const user = AuthService.getCurrentUser();
  return user ? user.role : null;
};

// 受保护的路由组件
const ProtectedRoute = ({ children }) => {
  console.log('进入受保护路由检查');
  if (!isAuthenticated()) {
    console.log('未认证，重定向到登录');
    return <Navigate to="/login" replace />;
  }
  
  // 检查是否是管理员或销售员
  const role = getUserRole();
  if (role !== 'admin' && role !== 'salesperson') {
    console.log('既不是管理员也不是销售员，无权访问');
    return <Navigate to="/not-authorized" replace />;
  }
  
  console.log('已认证且有权限，显示内容');
  return children;
};

// 专门针对管理员的路由
const AdminProtectedRoute = ({ children }) => {
  console.log('进入管理员权限路由检查');
  if (!isAuthenticated()) {
    console.log('未认证，重定向到登录');
    return <Navigate to="/login" replace />;
  }
  
  const role = getUserRole();
  if (role !== 'admin') {
    console.log('非管理员，无权访问');
    return <Navigate to="/not-authorized" replace />;
  }
  
  console.log('已认证且是管理员，显示内容');
  return children;
};

// 顾客专用路由
const CustomerProtectedRoute = ({ children }) => {
  console.log('进入顾客权限路由检查');
  if (!isAuthenticated()) {
    console.log('未认证，重定向到登录');
    return <Navigate to="/login" replace />;
  }
  
  const role = getUserRole();
  if (role !== 'customer') {
    console.log('非顾客，无权访问');
    return <Navigate to="/not-authorized" replace />;
  }
  
  console.log('已认证顾客，显示顾客内容');
  return <CustomerLayout>{children}</CustomerLayout>;
};

// 登录路由
const LoginRoute = () => {
  console.log('进入登录路由组件');
  if (isAuthenticated()) {
    console.log('已认证，根据角色重定向');
    const role = getUserRole();
    if (role === 'customer') {
      return <Navigate to="/customer" replace />;
    } else {
      return <Navigate to="/" replace />;
    }
  }
  
  console.log('未认证，显示登录页');
  return <Login />;
};

// 全局页面过渡动画组件
const GlobalPageTransition = React.memo(() => {
  const location = useLocation();
  const [previousLocation, setPreviousLocation] = useState(location);
  const [transition, setTransition] = useState({
    inProp: false,
    locationKey: location.key
  });

  useEffect(() => {
    // 只有当路径变化时才触发动画
    if (location.key !== previousLocation.key) {
      // 先退出当前页面
      setTransition({
        inProp: false,
        locationKey: previousLocation.key
      });
      
      // 设置短暂延迟后显示新页面
      const timer = setTimeout(() => {
        setPreviousLocation(location);
        setTransition({
          inProp: true,
          locationKey: location.key
        });
      }, 150); // 更快的过渡时间
      
      return () => clearTimeout(timer);
    } else if (!transition.inProp) {
      // 初始进入时设置为true
      setTransition({
        inProp: true,
        locationKey: location.key
      });
    }
  }, [location, previousLocation, transition.inProp]);

  return (
    <CSSTransition
      in={transition.inProp}
      timeout={450} // 更自然的过渡时间
      classNames="admin-page-transition"
      unmountOnExit
    >
      <div className="global-page-transition" style={{ position: 'absolute', width: '100%', height: '100%' }}>
        {location.pathname === previousLocation.pathname && (
          <Outlet />
        )}
      </div>
    </CSSTransition>
  );
});

// 应用样式
const styles = {
  appContainer: {
    minHeight: '100vh',
  },
  layoutContent: {
    padding: '0 16px',
    marginTop: 64,
  },
  contentInner: {
    background: '#fff',
    padding: 24,
    margin: '24px 0',
    minHeight: 280,
    borderRadius: 6,
    boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
  },
  sider: {
    overflow: 'auto',
    height: '100vh',
    position: 'fixed',
    left: 0,
    top: 0,
    bottom: 0,
    zIndex: 10,
  },
  loadingContainer: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    height: '100vh',
    width: '100%',
    background: '#f0f2f5',
  },
};

// 主应用组件
function App() {
  const [isLoading, setIsLoading] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [startPageTransition, setFade] = useState({
    fadeIn: true,
    key: Math.random(),
  });

  const isLoginPage = window.location.pathname === '/login';
  const isCustomerPage = window.location.pathname.startsWith('/customer');

  // 全局Suspense加载时的回调
  const handlePending = () => {
    setIsPending(true);
    // 设置最小加载时间，避免闪烁
    setTimeout(() => {
      setIsPending(false);
    }, 300);
  };

  // 显示加载状态
  if (isLoading && !isLoginPage) {
    return (
      <div className="admin-loading" style={{
        ...styles.loadingContainer
      }}>
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '24px'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '80px',
            height: '80px',
            borderRadius: '50%',
            background: 'rgba(255, 255, 255, 0.8)',
            boxShadow: '0 6px 16px rgba(24, 144, 255, 0.12)'
          }}>
            <Spin size="large" />
          </div>
          <div 
            className="admin-loading-text"
            style={{
              fontSize: '18px',
              fontWeight: 500,
              padding: '8px 24px',
              borderRadius: '24px',
              background: 'rgba(255, 255, 255, 0.8)',
              boxShadow: '0 4px 12px rgba(24, 144, 255, 0.1)'
            }}
          >
            加载中...
          </div>
        </div>
      </div>
    );
  }

  // 渲染路由
  const renderElement = (element) => {
    // 登录页不使用布局
    if (isLoginPage) {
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
            style={styles.sider}
            theme="dark"
            width={240}
            collapsible
            breakpoint="lg"
          >
            <SideMenu />
          </Sider>
          <Layout style={{ marginLeft: 240 }}>
            <HeaderBar />
            <Content 
              style={styles.layoutContent}
              className={isPending ? 'admin-content admin-content-exit-active' : 'admin-content admin-content-enter-active'}
            >
              <div style={styles.contentInner}>
                {element}
              </div>
            </Content>
          </Layout>
        </Layout>
      </>
    );
  };

  return (
    <Router>
      <Suspense fallback={
        <div style={styles.loadingContainer}>
          <Spin size="large" tip="页面加载中..." />
        </div>
      }>
        <Routes>
          {/* 登录页面 */}
          <Route path="/login" element={<LoginRoute />} />
          
          {/* 管理员和销售员共享的路由 */}
          <Route path="/" element={
            <ProtectedRoute>
              {renderElement(<Home />)}
            </ProtectedRoute>
          } />
          
          <Route path="/products" element={
            <ProtectedRoute>
              {renderElement(<Products />)}
            </ProtectedRoute>
          } />
          
          <Route path="/sales/create" element={
            <ProtectedRoute>
              {renderElement(<SaleCreate />)}
            </ProtectedRoute>
          } />
          
          <Route path="/sales/history" element={
            <ProtectedRoute>
              {renderElement(<SaleHistory />)}
            </ProtectedRoute>
          } />
          
          <Route path="/sales/detail/:saleId" element={
            <ProtectedRoute>
              {renderElement(<SaleDetail />)}
            </ProtectedRoute>
          } />
          
          <Route path="/returns" element={
            <ProtectedRoute>
              {renderElement(<ReturnsList />)}
            </ProtectedRoute>
          } />
          
          <Route path="/returns/approval" element={
            <ProtectedRoute>
              {renderElement(<ReturnsApproval />)}
            </ProtectedRoute>
          } />
          
          {/* 仅管理员可访问的路由 */}
          <Route path="/members" element={
            <AdminProtectedRoute>
              {renderElement(<Members />)}
            </AdminProtectedRoute>
          } />
          
          <Route path="/members/create" element={
            <AdminProtectedRoute>
              {renderElement(<MemberCreate />)}
            </AdminProtectedRoute>
          } />
          
          <Route path="/members/stats/purchase" element={
            <AdminProtectedRoute>
              {renderElement(<MemberStats />)}
            </AdminProtectedRoute>
          } />
          
          {/* 顾客路由 */}
          <Route path="/customer" element={
            <CustomerProtectedRoute>
              <CustomerHome />
            </CustomerProtectedRoute>
          } />
          
          <Route path="/customer/purchase" element={
            <CustomerProtectedRoute>
              <CustomerPurchase />
            </CustomerProtectedRoute>
          } />
          
          <Route path="/customer/orders" element={
            <CustomerProtectedRoute>
              <CustomerOrders />
            </CustomerProtectedRoute>
          } />
          
          <Route path="/customer/order/:orderId" element={
            <CustomerProtectedRoute>
              <CustomerOrderDetail />
            </CustomerProtectedRoute>
          } />
          
          <Route path="/customer/after-sale" element={
            <CustomerProtectedRoute>
              <CustomerAfterSale />
            </CustomerProtectedRoute>
          } />
          
          <Route path="/customer/recharge" element={
            <CustomerProtectedRoute>
              <CustomerRecharge />
            </CustomerProtectedRoute>
          } />
          
          {/* 错误页面 */}
          <Route path="/not-authorized" element={<NotAuthorized />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </Router>
  );
}

export default App; 