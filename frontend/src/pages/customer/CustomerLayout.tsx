import React from 'react';
import { Layout } from 'antd';
import { UserService } from '../../services/user.service';
import { clearSession, getSession } from '../../utils/cookie';
import { LegalLinks } from '../common';

const { Footer: AntFooter } = Layout;

const Footer = () => {
  return (
    <AntFooter style={{ textAlign: 'center', padding: '12px 50px' }}>
      <div style={{ marginBottom: '8px' }}>
        <LegalLinks className="customer-legal-links" />
      </div>
      <div>图书销售管理系统 ©2023</div>
    </AntFooter>
  );
};

export default Footer; 