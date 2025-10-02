import React, { useEffect, startTransition } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { routes, customerRoutes, RouteMetaType } from './config';
import { AuthService } from '../services/auth.service';
import CustomerLayout from '../components/CustomerLayout';
import { Spin } from 'antd';
import { smoothRedirect } from '../utils/navigation';

// 自定义加载占位符，提供更好的用户体验
const LoadingFallback = () => (
  <div style={{ 
    display: 'flex', 
    justifyContent: 'center', 
    alignItems: 'center', 
    height: '100%', 
    minHeight: '300px',
    padding: '20px'
  }}>
    <Spin size="large">
      <div style={{ 
        padding: '50px', 
        textAlign: 'center',
        background: 'rgba(0, 0, 0, 0.05)',
        borderRadius: '4px',
        marginBottom: '20px',
        height: '300px',
        width: '300px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <div>加载中...</div>
      </div>
    </Spin>
  </div>
);

// 懒加载组件
const Login = React.lazy(() => import('../pages/Login'));

// 检查是否已登录
const isAuthenticated = () => {
  const authenticated = AuthService.isAuthenticated();
  console.log('认证状态检查:', authenticated);
  return authenticated;
};

// 获取当前用户角色
const getUserRole = () => {
  const user = AuthService.getCurrentUser();
  return user?.role || '';
};

// 受保护的路由 - 管理员和操作员
const ProtectedRoute = ({ children, meta }: { children: React.ReactNode, meta?: RouteMetaType }) => {
  console.log('进入受保护路由组件');
   
  // 检查认证状态
  if (!isAuthenticated()) {
    console.log('未认证，重定向到登录页面');
    // 使用平滑重定向代替直接修改window.location
    smoothRedirect('/login', true, true);
    // 返回加载组件，等待重定向完成
    return <LoadingFallback />;
  }
  
  const role = getUserRole();
  if (role === 'customer') {
    console.log('客户用户，重定向到客户首页');
    return <Navigate to="/customer" replace />;
  }
  
  // 检查是否是管理员才可访问的路由
  if (meta?.adminOnly && role !== 'admin') {
    console.log('非管理员用户尝试访问管理员专属页面，重定向到首页');
    return <Navigate to="/" replace />;
  }
  
  console.log('已认证，显示受保护内容');
  return <>{children}</>;
};

// 受保护的客户路由
const CustomerProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  console.log('进入客户受保护路由组件');
  if (!isAuthenticated()) {
    console.log('未认证，重定向到登录页面');
    // 使用平滑重定向
    smoothRedirect('/login', true, true);
    // 返回加载组件，等待重定向完成
    return <LoadingFallback />;
  }
  
  const role = getUserRole();
  if (role !== 'customer') {
    console.log('非客户用户，重定向到管理首页');
    return <Navigate to="/" replace />;
  }
  
  console.log('已认证客户，显示客户内容');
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
  console.log('未认证，显示登录页面');
  return (
    <React.Suspense fallback={<LoadingFallback />}>
      <Login />
    </React.Suspense>
  );
};

// 合并所有路由
const allRoutes = [
  {
    path: '/login',
    element: <LoginRoute />
  },
  // 管理员和操作员路由
  ...routes.map(route => {
    return {
      ...route,
      element: (
        <ProtectedRoute meta={route.meta}>
          {route.element}
        </ProtectedRoute>
      ),
    };
  }),
  // 客户路由
  ...customerRoutes.map(route => ({
    ...route,
    element: (
      <CustomerProtectedRoute>
        {route.element}
      </CustomerProtectedRoute>
    ),
  })),
  // 默认路由 - 根据角色重定向
  {
    path: '*',
    element: (
      <React.Suspense fallback={<LoadingFallback />}>
        {(() => {
          if (!isAuthenticated()) {
            return <Navigate to="/login" replace />;
          }
          const role = getUserRole();
          if (role === 'customer') {
            return <Navigate to="/customer" replace />;
          }
          return <Navigate to="/" replace />;
        })()}
      </React.Suspense>
    ),
  },
];

export default allRoutes; 