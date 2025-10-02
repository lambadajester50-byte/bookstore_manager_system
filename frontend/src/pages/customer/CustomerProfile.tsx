import React, { useState, useEffect } from 'react';
import { Card, Form, Input, Button, message, Typography, Divider, Row, Col, Spin, Modal } from 'antd';
import { ArrowLeftOutlined, UserOutlined, PhoneOutlined, MailOutlined, HomeOutlined, LockOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { AuthService } from '../../services/auth.service';
import axios from '../../utils/axios';

const { Title, Text } = Typography;

const CustomerProfile: React.FC = () => {
  const [form] = Form.useForm();
  const [passwordForm] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [memberInfo, setMemberInfo] = useState<any>(null);
  const [changePasswordVisible, setChangePasswordVisible] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchMemberInfo = async () => {
      try {
        const user = AuthService.getCurrentUser();
        if (user && user.id) {
          const response = await axios.get(`/api/members/${user.id}`);
          const memberData = response.data.data;
          setMemberInfo(memberData);
          
          // 设置表单初始值
          form.setFieldsValue({
            name: memberData.name,
            phone: memberData.phone,
            email: memberData.email,
            address: memberData.address,
          });
        }
      } catch (error) {
        console.error('获取会员信息失败:', error);
        message.error('获取会员信息失败');
      } finally {
        setLoading(false);
      }
    };

    fetchMemberInfo();
  }, [form]);

  const handleSubmit = async (values: any) => {
    try {
      setSubmitting(true);
      const user = AuthService.getCurrentUser();
      
      if (!user || !user.id) {
        message.error('用户信息获取失败，请重新登录');
        return;
      }
      
      // 使用新的接口路径
      await axios.patch(`/api/members/${user.id}/profile`, values);
      message.success('个人信息更新成功');
      
      // 更新本地存储的会员信息
      const updatedMember = { ...memberInfo, ...values };
      localStorage.setItem('member', JSON.stringify(updatedMember));
      setMemberInfo(updatedMember);
      
      // 如果手机号更改，需要更新用户名
      if (values.phone && values.phone !== memberInfo.phone) {
        try {
          // 修改用户的用户名为新手机号
          await axios.post('/api/auth/update-username', { newUsername: values.phone });
          // 更新当前用户信息
          const currentUser = AuthService.getCurrentUser();
          if (currentUser) {
            currentUser.username = values.phone;
            localStorage.setItem('user', JSON.stringify(currentUser));
          }
          message.success('手机号更新成功，请下次使用新手机号登录');
        } catch (error) {
          console.error('更新登录用户名失败:', error);
          message.error('更新登录用户名失败，可能影响下次登录');
        }
      }
    } catch (error) {
      console.error('更新会员信息失败:', error);
      message.error('更新会员信息失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangePassword = async (values: any) => {
    try {
      setChangingPassword(true);
      const { currentPassword, newPassword, confirmPassword } = values;
      
      if (newPassword !== confirmPassword) {
        message.error('两次输入的密码不一致');
        return;
      }
      
      await axios.post('/api/auth/change-password', { 
        currentPassword, 
        newPassword 
      });
      
      message.success('密码修改成功');
      setChangePasswordVisible(false);
      passwordForm.resetFields();
    } catch (error: any) {
      console.error('修改密码失败:', error);
      if (error.response?.data?.message) {
        message.error(error.response.data.message);
      } else {
        message.error('修改密码失败');
      }
    } finally {
      setChangingPassword(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '50px' }}>
        <Spin size="large" />
        <p>加载中...</p>
      </div>
    );
  }

  return (
    <div>
      <Button 
        type="link" 
        icon={<ArrowLeftOutlined />} 
        onClick={() => navigate('/customer')}
        style={{ marginBottom: 16, padding: 0 }}
      >
        返回会员中心
      </Button>
      
      <Title level={2}>个人信息</Title>
      <Divider />
      
      <Row gutter={24}>
        <Col span={16}>
          <Card title="基本信息">
            <Form
              form={form}
              layout="vertical"
              onFinish={handleSubmit}
              initialValues={{
                name: memberInfo?.name || '',
                phone: memberInfo?.phone || '',
                email: memberInfo?.email || '',
                address: memberInfo?.address || '',
              }}
            >
              <Form.Item
                name="name"
                label="姓名"
                rules={[{ required: true, message: '请输入姓名' }]}
              >
                <Input prefix={<UserOutlined />} placeholder="请输入姓名" />
              </Form.Item>
              
              <Form.Item
                name="phone"
                label="手机号码"
                rules={[
                  { required: true, message: '请输入手机号码' },
                  { pattern: /^1[3-9]\d{9}$/, message: '请输入有效的手机号码' }
                ]}
              >
                <Input prefix={<PhoneOutlined />} placeholder="请输入手机号码" />
              </Form.Item>
              
              <Form.Item
                name="email"
                label="电子邮箱"
                rules={[
                  { type: 'email', message: '请输入有效的电子邮箱' }
                ]}
              >
                <Input prefix={<MailOutlined />} placeholder="请输入电子邮箱" />
              </Form.Item>
              
              <Form.Item
                name="address"
                label="地址"
              >
                <Input.TextArea placeholder="请输入地址" rows={3} />
              </Form.Item>
              
              <Form.Item>
                <Button type="primary" htmlType="submit" loading={submitting}>
                  保存修改
                </Button>
              </Form.Item>
            </Form>
          </Card>
        </Col>
        
        <Col span={8}>
          <Card title="会员信息">
            <p><strong>会员ID:</strong> {memberInfo?.id}</p>
            <p><strong>会员等级:</strong> {memberInfo?.group?.name || '普通会员'}</p>
            <p><strong>账户余额:</strong> ¥{memberInfo?.balance && typeof memberInfo.balance === 'number' ? memberInfo.balance.toFixed(2) : '0.00'}</p>
            <p><strong>积分:</strong> {memberInfo?.points || 0}</p>
            <p><strong>有效期至:</strong> {memberInfo?.validUntil ? new Date(memberInfo.validUntil).toLocaleDateString() : '永久'}</p>
            <p><strong>状态:</strong> {
              memberInfo?.status === 'normal' ? '正常' : 
              memberInfo?.status === 'locked' ? '锁定' : 
              memberInfo?.status === 'expired' ? '已过期' : '未知'
            }</p>
            
            <Divider />
            
            <Row gutter={16}>
              <Col span={12}>
                <Button 
                  type="primary" 
                  block 
                  onClick={() => navigate('/customer/recharge')}
                >
                  账户充值
                </Button>
              </Col>
              
              <Col span={12}>
                <Button 
                  type="default" 
                  block 
                  icon={<LockOutlined />}
                  onClick={() => setChangePasswordVisible(true)}
                >
                  修改密码
                </Button>
              </Col>
            </Row>
          </Card>
        </Col>
      </Row>

      {/* 修改密码对话框 */}
      <Modal
        title="修改密码"
        open={changePasswordVisible}
        onCancel={() => setChangePasswordVisible(false)}
        footer={null}
      >
        <Form
          form={passwordForm}
          layout="vertical"
          onFinish={handleChangePassword}
        >
          <Form.Item
            name="currentPassword"
            label="当前密码"
            rules={[{ required: true, message: '请输入当前密码' }]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="请输入当前密码" />
          </Form.Item>
          
          <Form.Item
            name="newPassword"
            label="新密码"
            rules={[{ required: true, message: '请输入新密码' }]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="请输入新密码" />
          </Form.Item>
          
          <Form.Item
            name="confirmPassword"
            label="确认新密码"
            rules={[
              { required: true, message: '请确认新密码' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('newPassword') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('两次输入的密码不一致'));
                },
              }),
            ]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="请确认新密码" />
          </Form.Item>
          
          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Button onClick={() => setChangePasswordVisible(false)} style={{ marginRight: 8 }}>
              取消
            </Button>
            <Button type="primary" htmlType="submit" loading={changingPassword}>
              确认修改
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default CustomerProfile; 