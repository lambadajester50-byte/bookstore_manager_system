import React from 'react';
import { Layout } from 'antd';

const { Content } = Layout;

/**
 * 公共页面布局组件
 * 用于展示用户协议、隐私政策等公共页面
 * 不包含系统的导航栏、侧边栏等元素
 */
const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Content>
        {children}
      </Content>
    </Layout>
  );
};

export default PublicLayout; 