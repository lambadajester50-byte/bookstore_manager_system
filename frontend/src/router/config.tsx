import React from 'react';
import { Spin } from 'antd';
import { HomeOutlined, ShoppingCartOutlined, RollbackOutlined, UserOutlined, ShoppingOutlined, BookOutlined, WalletOutlined, CustomerServiceOutlined, BarChartOutlined, PlayCircleOutlined, ShopOutlined, ContainerOutlined, GiftOutlined } from '@ant-design/icons';

// 路由元数据类型定义
export interface RouteMetaType {
    title: string;
    icon?: React.ReactNode;
    hideInMenu?: boolean;
    adminOnly?: boolean;
    operatorHidden?: boolean;
    public?: boolean; // 添加public属性，表示是否为公共页面
}

// 为"书籍销售"创建一个自定义图标组件，增加间距版
const SaleBookIcon = () => (
  <span className="custom-sale-icon" style={{ marginRight: '6px' }}>
    <ShopOutlined style={{ fontSize: '16px', color: '#1890ff' }} />
  </span>
);

// 一致的加载占位符组件
const LoadingPlaceholder = () => (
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
        width: '300px',
        height: '200px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <div>页面加载中...</div>
      </div>
    </Spin>
  </div>
);

const LazyHome = React.lazy(() => import('../pages/Home'));

// 管理员和操作员路由
export const routes = [
    {
        path: '/',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(LazyHome)}
        </React.Suspense>,
        meta: {
            title: '首页',
            icon: <HomeOutlined />,
        },
    },
    {
        path: '/sales/create',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/sales/SaleCreate')))}
        </React.Suspense>,
        meta: {
            title: '书籍销售',
            icon: <SaleBookIcon />,
        },
    },
    {
        path: '/products',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/products/ProductList')))}
        </React.Suspense>,
        meta: {
            title: '商品管理',
            icon: <ShoppingOutlined />,
        },
    },
    {
        path: '/products/:id',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/products/ProductForm')))}
        </React.Suspense>,
        meta: {
            title: '商品详情',
            hideInMenu: true,
        },
    },
    {
        path: '/members',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/members/MemberList')))}
        </React.Suspense>,
        meta: {
            title: '会员管理',
            icon: <UserOutlined />,
            adminOnly: true,
        },
    },
    {
        path: '/members/new',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/members/MemberForm')))}
        </React.Suspense>,
        meta: {
            title: '新增会员',
            hideInMenu: true,
            adminOnly: true,
        },
    },
    {
        path: '/members/:id',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/members/MemberForm')))}
        </React.Suspense>,
        meta: {
            title: '会员详情',
            hideInMenu: true,
            adminOnly: true,
        },
    },
    {
        path: '/members/:id/recharge',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/members/MemberRecharge')))}
        </React.Suspense>,
        meta: {
            title: '会员充值',
            hideInMenu: true,
            adminOnly: true,
        },
    },
    {
        path: '/member-groups',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/members/MemberGroupList')))}
        </React.Suspense>,
        meta: {
            title: '会员等级管理',
            hideInMenu: true,
            adminOnly: true,
        },
    },
    {
        path: '/members/stats/purchase',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/members/MemberPurchaseStats')))}
        </React.Suspense>,
        meta: {
            title: '会员消费统计',
            icon: <BarChartOutlined />,
            adminOnly: true,
        },
    },
    {
        path: '/members/stats/books/:memberId',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/members/MemberBookStats')))}
        </React.Suspense>,
        meta: {
            title: '会员购书详情',
            hideInMenu: true,
            adminOnly: true,
        },
    },
    {
        path: '/returns',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/returns/ReturnList')))}
        </React.Suspense>,
        meta: {
            title: '退货管理',
            icon: <RollbackOutlined />,
        },
    },
    {
        path: '/returns/approval',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/returns/ReturnApproval')))}
        </React.Suspense>,
        meta: {
            title: '退货审核',
            hideInMenu: false,
        },
    },
    {
        path: '/returns/:id',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/returns/ReturnDetail')))}
        </React.Suspense>,
        meta: {
            title: '退货详情',
            hideInMenu: true,
        },
    },
    {
        path: '/sales',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/SaleList')))}
        </React.Suspense>,
        meta: {
            title: '订单管理',
            icon: <ShoppingCartOutlined />,
        },
    },
    {
        path: '/sales/:id',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/SaleDetail')))}
        </React.Suspense>,
        meta: {
            title: '订单详情',
            hideInMenu: true,
        },
    },
    {
        path: '/sales/product-stats',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/reports/ProductSalesReport')))}
        </React.Suspense>,
        meta: {
            title: '书籍销售统计',
            icon: <BarChartOutlined />,
            adminOnly: true,
        },
    },
    {
        path: '/animation-showcase',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../examples/AnimationShowcase')))}
        </React.Suspense>,
        meta: {
            title: '动画效果展示',
            icon: <PlayCircleOutlined />,
            operatorHidden: true,
        },
    },
    {
        path: '/sales/operators',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/sales/OperatorStatsPage')))}
        </React.Suspense>,
        meta: {
            title: '销售员统计',
            icon: <BarChartOutlined />,
            adminOnly: true,
        },
    },
    {
        path: '/sales/operator/:id',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/sales/OperatorDetailPage')))}
        </React.Suspense>,
        meta: {
            title: '销售员详情',
            hideInMenu: true,
            adminOnly: true,
        },
    },
    {
        path: '/sales/my-sales',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/sales/OperatorSales')))}
        </React.Suspense>,
        meta: {
            title: '我的销售记录',
            icon: <ContainerOutlined />,
        },
    },
];

// 客户路由
export const customerRoutes = [
    {
        path: '/customer',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/customer/CustomerHome')))}
        </React.Suspense>,
        meta: {
            title: '会员中心',
            icon: <HomeOutlined />,
        },
    },
    {
        path: '/customer/orders',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/customer/CustomerOrderList')))}
        </React.Suspense>,
        meta: {
            title: '我的订单',
            icon: <ShoppingCartOutlined />,
        },
    },
    {
        path: '/customer/orders/:id',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/customer/CustomerOrderDetail')))}
        </React.Suspense>,
        meta: {
            title: '订单详情',
            hideInMenu: true,
        },
    },
    {
        path: '/customer/recharge',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/customer/CustomerRecharge')))}
        </React.Suspense>,
        meta: {
            title: '账户充值',
            icon: <WalletOutlined />,
        },
    },
    {
        path: '/customer/purchase',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/customer/CustomerPurchase')))}
        </React.Suspense>,
        meta: {
            title: '商品购买',
            icon: <ShoppingOutlined />,
        },
    },
    {
        path: '/customer/after-sale',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/customer/CustomerAfterSale')))}
        </React.Suspense>,
        meta: {
            title: '售后服务',
            icon: <CustomerServiceOutlined />,
        },
    },
    {
        path: '/customer/returns/:id',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/customer/CustomerReturnDetail')))}
        </React.Suspense>,
        meta: {
            title: '退货详情',
            hideInMenu: true,
        },
    },
    {
        path: '/customer/profile',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/customer/CustomerProfile')))}
        </React.Suspense>,
        meta: {
            title: '个人信息',
            icon: <UserOutlined />,
        },
    },
    {
        path: '/customer/transactions',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/customer/CustomerTransactions')))}
        </React.Suspense>,
        meta: {
            title: '交易记录',
            icon: <ContainerOutlined />,
        },
    },
    {
        path: '/customer/points',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../pages/customer/CustomerPointsLogs')))}
        </React.Suspense>,
        meta: {
            title: '积分记录',
            icon: <GiftOutlined />,
        },
    },
    {
        path: '/customer/animation',
        element: <React.Suspense fallback={<LoadingPlaceholder />}>
            {React.createElement(React.lazy(() => import('../examples/AnimationShowcase')))}
        </React.Suspense>,
        meta: {
            title: '动画效果展示',
            icon: <PlayCircleOutlined />,
            operatorHidden: true,
        },
    }
]; 