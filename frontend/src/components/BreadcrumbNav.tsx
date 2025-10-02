import React, { startTransition, useCallback } from 'react';
import { Breadcrumb } from 'antd';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { HomeOutlined } from '@ant-design/icons';

interface BreadcrumbItem {
  path: string;
  name: string;
  icon?: React.ReactNode;
}

interface BreadcrumbNavProps {
  items?: BreadcrumbItem[];
  currentPageName?: string;
  showHomeItem?: boolean;
}

const pathMap: Record<string, string> = {
  'sales': '订单管理',
  'members': '会员管理',
  'products': '商品管理',
  'returns': '退货管理',
  'reports': '报表管理',
  'settings': '系统设置',
  'create': '创建订单',
  'stats': '统计',
  'purchase': '消费统计',
  'new': '新增',
  'edit': '编辑',
  'detail': '详情',
  'approval': '审批'
};

export const BreadcrumbNav: React.FC<BreadcrumbNavProps> = ({ 
  items, 
  currentPageName,
  showHomeItem = true
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const pathSnippets = location.pathname.split('/').filter(i => i);
  
  let breadcrumbNavItems: BreadcrumbItem[] = [];
  
  // 首页项
  const homeItem = {
    path: '/',
    name: '首页',
    icon: <HomeOutlined />
  };
  
  // 如果提供了自定义项目，则使用它们
  if (items && items.length > 0) {
    // 检查第一项是否是首页
    const firstItemIsHome = items[0].path === '/' && (items[0].name === '首页' || items[0].name === 'Home');
    
    // 如果需要显示首页且第一项不是首页，则添加首页项
    if (showHomeItem && !firstItemIsHome) {
      breadcrumbNavItems.push(homeItem);
    }
    
    // 添加用户提供的项目
    breadcrumbNavItems = [...breadcrumbNavItems, ...items];
  } else {
    // 自动根据路径生成面包屑
    if (showHomeItem) {
      breadcrumbNavItems.push(homeItem);
    }
    
    // 根据当前路径自动生成
    let url = '';
    for (let i = 0; i < pathSnippets.length; i++) {
      const snippet = pathSnippets[i];
      url += `/${snippet}`;
      
      // 如果是最后一个片段且提供了当前页面名称，则使用它
      if (i === pathSnippets.length - 1 && currentPageName) {
        breadcrumbNavItems.push({
          path: url,
          name: currentPageName
        });
      } else {
        breadcrumbNavItems.push({
          path: url,
          name: pathMap[snippet] || snippet
        });
      }
    }
  }
  
  // 使用 startTransition 处理导航，平滑切换
  const handleNavigation = useCallback((path: string) => {
    // 如果点击的是当前路径，不进行导航
    if (path === location.pathname) {
      return;
    }
    
    // 使用 startTransition 使导航切换更平滑
    startTransition(() => {
      navigate(path);
    });
  }, [navigate, location.pathname]);
  
  // 转换为Ant Design v5的Breadcrumb items格式
  const antdBreadcrumbItems = breadcrumbNavItems.map((item, index) => {
    const isLastItem = index === breadcrumbNavItems.length - 1;
    
    // 创建标题内容，包括图标和文本
    const titleContent = (
      <>
        {item.icon && item.icon}
        {item.icon && ' '}
        {item.name}
      </>
    );
    
    return {
      key: item.path,
      title: isLastItem 
        ? titleContent 
        : (
          <a
            onClick={(e) => {
              e.preventDefault();
              handleNavigation(item.path);
            }}
            href={item.path}
            style={{ cursor: 'pointer' }}
          >
            {titleContent}
          </a>
        )
    };
  });
  
  return (
    <Breadcrumb 
      style={{ margin: '16px 0' }}
      items={antdBreadcrumbItems}
    />
  );
}; 