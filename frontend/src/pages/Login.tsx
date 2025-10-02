import React, { useState, useEffect, CSSProperties, startTransition } from 'react';
import { Form, Input, Button, Card, message, Tabs, Typography, Checkbox, Row, Col, Divider, Space } from 'antd';
import { UserOutlined, LockOutlined, MailOutlined, IdcardOutlined, PhoneOutlined, HomeOutlined, SafetyOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { AuthService, RegisterData, ResetPasswordData } from '../services/auth.service';
import { LoginData } from '../types/auth';
import type { TabsProps } from 'antd';
import './Login.css';
import logo from '../assets/logo.png';
import { LegalLinks, AgreementModal, PrivacyModal } from './common';

// 直接导入图片资源
import bg1 from '../assets/images/photo-1507842217343-583bb7270b66.avif';
import bg2 from '../assets/images/2.jpg';
import bg3 from '../assets/images/3.jpg';
import bg4 from '../assets/images/R.jpg';

const { Title, Text } = Typography;

// 创建一个图片路径数组
// 注意：如果导入失败，将用默认值替代
const getBackgroundImages = () => {
  const images = [];
  
  try { images.push(bg1); } catch (e) { console.warn('Failed to load bg1'); }
  try { images.push(bg2); } catch (e) { console.warn('Failed to load bg2'); }
  try { images.push(bg3); } catch (e) { console.warn('Failed to load bg3'); }
  try { images.push(bg4); } catch (e) { console.warn('Failed to load bg4'); }
  
  // 如果没有任何图片成功导入，返回默认在线图片
  if (images.length === 0) {
    images.push('https://images.unsplash.com/photo-1507842217343-583bb7270b66?ixlib=rb-1.2.1&auto=format&fit=crop&w=2000&q=80');
  }
  
  return images;
};

// 获取背景图片列表
const backgroundImages = getBackgroundImages();

// 登录页面背景样式
const getLoginPageStyles = (backgroundImage: string): Record<string, CSSProperties> => ({
  container: {
    display: 'flex', 
    justifyContent: 'center', 
    alignItems: 'center', 
    height: '100vh',
    width: '100%',
    // 使用随机选择的背景图片，添加叠加层让文字更易读
    backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.6), rgba(0, 0, 0, 0.7)), url(${backgroundImage})`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
    backgroundAttachment: 'fixed',
    padding: '24px',
    animation: 'fadeIn 0.5s ease-in-out'
  },
  card: {
    width: 420,
    boxShadow: '0 10px 25px rgba(0, 0, 0, 0.3)',
    borderRadius: '12px',
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    backdropFilter: 'blur(8px)',
    animation: 'slideUp 0.5s ease-in-out',
  },
  cardBody: {
    padding: '32px'
  },
  header: {
    textAlign: 'center' as const, 
    marginBottom: 32
  },
  title: {
    margin: 0, 
    color: '#1890ff',
    fontWeight: 'bold'
  },
  button: {
    height: '46px', 
    borderRadius: '6px',
    background: 'linear-gradient(90deg, #1890ff 0%, #69c0ff 100%)',
    fontWeight: 'bold'
  },
  inputField: {
    borderRadius: '6px'
  }
});

const Login: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('login');
  const [loginForm] = Form.useForm();
  const [registerForm] = Form.useForm();
  const [resetForm] = Form.useForm();
  const [codeSending, setCodeSending] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [resetStep, setResetStep] = useState<'email' | 'reset'>('email');
  const navigate = useNavigate();
  
  // 随机选择背景图片
  const [randomBg, setRandomBg] = useState('');
  const [agreementVisible, setAgreementVisible] = useState(false);
  const [privacyVisible, setPrivacyVisible] = useState(false);
  
  useEffect(() => {
    try {
      // 从背景图片数组中随机选择一张
      if (backgroundImages.length > 0) {
        const randomIndex = Math.floor(Math.random() * backgroundImages.length);
        setRandomBg(backgroundImages[randomIndex]);
      }
    } catch (error) {
      console.error('设置背景图片时出错:', error);
      // 如果出错，使用默认背景
      setRandomBg('https://images.unsplash.com/photo-1507842217343-583bb7270b66?ixlib=rb-1.2.1&auto=format&fit=crop&w=2000&q=80');
    }
  }, []);

  // 检查是否已登录，如果已登录则根据角色跳转
  useEffect(() => {
    if (AuthService.isAuthenticated()) {
      const user = AuthService.getCurrentUser();
      // 使用 startTransition 平滑处理导航
      startTransition(() => {
        if (user && user.role === 'customer') {
          navigate('/customer', { replace: true });
        } else {
          navigate('/', { replace: true });
        }
      });
    }
  }, [navigate]);

  // 获取样式对象，使用随机选择的背景图片
  const loginPageStyles = getLoginPageStyles(randomBg);

  const onFinishLogin = async (values: LoginData) => {
    setLoading(true);
    try {
      const response = await AuthService.login(values);
      console.log('登录成功，响应数据:', response);
      message.success('登录成功');
      
      // 确保token和用户信息已经存储
      if (AuthService.isAuthenticated()) {
        console.log('认证成功，准备根据角色跳转');
        
        // 使用 startTransition 平滑处理导航
        const user = AuthService.getCurrentUser();
        startTransition(() => {
          if (user && user.role === 'customer') {
            navigate('/customer', { replace: true });
          } else {
            navigate('/', { replace: true });
          }
        });
      } else {
        console.error('登录成功但认证失败，token可能未正确存储');
        message.error('登录状态异常，请重试');
      }
    } catch (error: any) {
      console.error('登录失败:', error);
      
      // 提取错误消息，优先使用后端返回的具体错误消息
      let errorMessage = '登录失败，请检查网络连接';
      
      // 处理后端返回的错误消息
      if (error.name === 'AccountStatusError') {
        // 直接使用增强的错误对象中的消息
        errorMessage = error.message;
        console.log('捕获到AccountStatusError:', errorMessage);
        
        // 显示账号状态错误的特殊提示，但不加粗字体
        message.error({
          content: errorMessage,
          style: {
            marginTop: '20px'
          },
          duration: 5 // 显示更长时间
        });
      }
      else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
        console.log('从响应中提取错误消息:', errorMessage);
        
        // 检查是否包含会员状态相关的关键词
        const memberStatusKeywords = ['会员已', '已锁定', '已停用', '已过期', '待审核'];
        const isAccountStatusError = memberStatusKeywords.some(keyword => 
          errorMessage.includes(keyword)
        );
        
        // 对会员状态相关错误使用更长时间显示，但不加粗
        if (isAccountStatusError) {
          message.error({
            content: errorMessage,
            style: {
              marginTop: '20px'
            },
            duration: 5
          });
        } else {
          // 显示一般错误
          message.error({
            content: errorMessage,
            style: {
              marginTop: '20px'
            },
            duration: 4
          });
        }
      } else if (error.message) {
        errorMessage = error.message;
        message.error(errorMessage);
      } else {
        message.error(errorMessage);
      }
      
      // 针对特定错误进行焦点处理
      if (errorMessage === '用户不存在') {
        const usernameInput = document.getElementById('login_username');
        if (usernameInput) {
          (usernameInput as HTMLInputElement).focus();
        }
      }
      
      if (errorMessage === '密码错误') {
        const passwordInput = document.getElementById('login_password');
        if (passwordInput) {
          (passwordInput as HTMLInputElement).focus();
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const onFinishRegister = async (values: RegisterData) => {
    setLoading(true);
    try {
      // 调用注册API
      const response = await AuthService.register(values);
      console.log('注册成功，响应数据:', response);
      message.success(response.message || '注册申请已提交，请等待管理员审核');
      setActiveTab('login');
      registerForm.resetFields();
    } catch (error: any) {
      console.error('注册失败:', error);
      message.error(error.response?.data?.message || '注册失败，请检查网络连接');
    } finally {
      setLoading(false);
    }
  };

  // 发送验证码的函数
  const handleSendVerificationCode = async () => {
    try {
      // 获取邮箱地址
      const email = resetForm.getFieldValue('email');
      
      // 验证邮箱是否填写
      if (!email) {
        message.error('请先填写邮箱地址');
        return;
      }
      
      // 验证邮箱格式
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        message.error('请输入有效的邮箱地址');
        return;
      }
      
      setCodeSending(true);
      message.loading('正在发送验证码，请稍等...', 2);
      
      // 调用发送验证码的API
      const response = await AuthService.sendVerificationCode(email);
      
      message.success('验证码已发送至您的邮箱，请查收');
      
      // 开始倒计时
      setCountdown(60);
      const timer = setInterval(() => {
        setCountdown((prevCountdown) => {
          if (prevCountdown <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prevCountdown - 1;
        });
      }, 1000);

      // 如果是在第一步，发送验证码成功后切换到第二步
      if (resetStep === 'email') {
        setResetStep('reset');
      }
      
    } catch (error: any) {
      console.error('发送验证码失败:', error);
      
      // 显示更友好的错误信息
      if (error.message) {
        message.error(error.message);
      } else {
        message.error(error.response?.data?.message || '发送验证码失败，请稍后重试');
      }
    } finally {
      setCodeSending(false);
    }
  };

  const handleCheckEmail = () => {
    // 获取邮箱地址
    const email = resetForm.getFieldValue('email');
    
    // 验证邮箱是否填写和格式
    if (!email) {
      message.error('请先填写邮箱地址');
      return;
    }
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      message.error('请输入有效的邮箱地址');
      return;
    }

    handleSendVerificationCode();
  };

  const onFinishResetPassword = async (values: ResetPasswordData) => {
    setLoading(true);
    try {
      message.loading('正在验证并重置密码...', 1);
      
      // 调用重置密码API
      const response = await AuthService.resetPassword(values);
      console.log('重置密码成功，响应数据:', response);
      message.success(response.message || '密码已重置，请使用新密码登录');
      setActiveTab('login');
      resetForm.resetFields();
      setResetStep('email');
    } catch (error: any) {
      console.error('重置密码失败:', error);
      
      // 显示更友好的错误信息
      if (error.message && !error.response) {
        message.error(error.message);
      } else {
        message.error(error.response?.data?.message || '重置密码失败，请检查输入信息');
      }
    } finally {
      setLoading(false);
    }
  };

  // 返回到输入邮箱步骤
  const handleBackToEmail = () => {
    setResetStep('email');
  };

  // 显示/隐藏协议弹窗
  const showAgreement = (e: React.MouseEvent) => {
    e.preventDefault();
    setAgreementVisible(true);
  };
  
  const hideAgreement = () => {
    setAgreementVisible(false);
  };
  
  // 显示/隐藏隐私政策弹窗
  const showPrivacy = (e: React.MouseEvent) => {
    e.preventDefault();
    setPrivacyVisible(true);
  };
  
  const hidePrivacy = () => {
    setPrivacyVisible(false);
  };

  // 生成Tab项配置
  const tabItems: TabsProps['items'] = [
    {
      key: 'login',
      label: '登录',
      children: (
        <Form
          name="login"
          initialValues={{ remember: true }}
          onFinish={onFinishLogin}
          size="large"
        >
          <div style={{ marginBottom: 16 }}>
            <Text type="secondary">请使用手机号作为账号登录</Text>
          </div>
          
          <Form.Item
            name="username"
            rules={[{ required: true, message: '请输入手机号' }]}
          >
            <Input 
              prefix={<PhoneOutlined style={{ color: '#aaa' }} />} 
              placeholder="手机号" 
              style={loginPageStyles.inputField}
            />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[{ required: true, message: '请输入密码' }]}
          >
            <Input.Password 
              prefix={<LockOutlined style={{ color: '#aaa' }} />} 
              placeholder="密码" 
              style={loginPageStyles.inputField}
            />
          </Form.Item>

          <Form.Item>
            <Form.Item name="remember" valuePropName="checked" noStyle>
              <Checkbox>记住我</Checkbox>
            </Form.Item>

            <a 
              style={{ float: 'right' }} 
              onClick={() => setActiveTab('resetPassword')}
            >
              忘记密码?
            </a>
          </Form.Item>

          <Form.Item>
            <Button 
              type="primary" 
              htmlType="submit" 
              loading={loading} 
              block
              style={loginPageStyles.button}
            >
              登录
            </Button>
          </Form.Item>
          
          <div style={{ textAlign: 'center' }}>
            <Text type="secondary">
              还没有账号？<a onClick={() => setActiveTab('register')}>注册新用户</a>
            </Text>
          </div>

          <div style={{ textAlign: 'center', marginTop: '20px' }}>
            <LegalLinks className="login-legal-links" />
          </div>
        </Form>
      )
    },
    {
      key: 'register',
      label: '注册',
      children: (
        <Form
          form={registerForm}
          name="register"
          onFinish={onFinishRegister}
          size="large"
          scrollToFirstError
        >
          <Form.Item
            name="phone"
            rules={[
              { required: true, message: '请输入手机号' },
              { pattern: /^1[3-9]\d{9}$/, message: '请输入有效的手机号' }
            ]}
          >
            <Input 
              prefix={<PhoneOutlined style={{ color: '#aaa' }} />} 
              placeholder="手机号 (将作为登录账号)" 
              style={loginPageStyles.inputField}
            />
          </Form.Item>
          
          <Form.Item
            name="password"
            rules={[
              { required: true, message: '请输入密码' },
              { min: 6, message: '密码至少6个字符' }
            ]}
            hasFeedback
          >
            <Input.Password 
              prefix={<LockOutlined style={{ color: '#aaa' }} />} 
              placeholder="密码" 
              style={loginPageStyles.inputField}
            />
          </Form.Item>

          <Form.Item
            name="confirm"
            dependencies={['password']}
            hasFeedback
            rules={[
              { required: true, message: '请确认密码' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('password') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('两次输入的密码不一致'));
                },
              }),
            ]}
          >
            <Input.Password 
              prefix={<LockOutlined style={{ color: '#aaa' }} />} 
              placeholder="确认密码" 
              style={loginPageStyles.inputField}
            />
          </Form.Item>

          <Form.Item
            name="name"
            rules={[{ required: true, message: '请输入真实姓名' }]}
          >
            <Input 
              prefix={<UserOutlined style={{ color: '#aaa' }} />} 
              placeholder="真实姓名" 
              style={loginPageStyles.inputField}
            />
          </Form.Item>

          <Form.Item
            name="idNumber"
            rules={[
              { required: true, message: '请输入身份证号' },
              { pattern: /(^\d{15}$)|(^\d{18}$)|(^\d{17}(\d|X|x)$)/, message: '请输入有效的身份证号' }
            ]}
          >
            <Input 
              prefix={<IdcardOutlined style={{ color: '#aaa' }} />} 
              placeholder="身份证号" 
              style={loginPageStyles.inputField}
            />
          </Form.Item>

          <Form.Item
            name="email"
            rules={[
              { type: 'email', message: '请输入有效的邮箱' },
              { required: true, message: '请输入邮箱' }
            ]}
          >
            <Input 
              prefix={<MailOutlined style={{ color: '#aaa' }} />} 
              placeholder="邮箱" 
              style={loginPageStyles.inputField}
            />
          </Form.Item>

          <Form.Item
            name="address"
          >
            <Input 
              prefix={<HomeOutlined style={{ color: '#aaa' }} />} 
              placeholder="地址 (选填)" 
              style={loginPageStyles.inputField}
            />
          </Form.Item>

          <Form.Item
            name="agreement"
            valuePropName="checked"
            rules={[{ 
              validator: (_, value) => value ? Promise.resolve() : Promise.reject('请阅读并同意用户协议和隐私政策') 
            }]}
          >
            <Checkbox>
              我已阅读并同意 <a href="#" onClick={showAgreement}>用户协议</a> 和 <a href="#" onClick={showPrivacy}>隐私政策</a>
            </Checkbox>
          </Form.Item>

          <Form.Item>
            <Button 
              type="primary" 
              htmlType="submit" 
              loading={loading} 
              block
              style={loginPageStyles.button}
            >
              注册
            </Button>
          </Form.Item>
          
          <div style={{ textAlign: 'center' }}>
            <Text type="secondary">
              已有账号？<a onClick={() => setActiveTab('login')}>返回登录</a>
            </Text>
          </div>
        </Form>
      )
    },
    {
      key: 'resetPassword',
      label: '重置密码',
      children: (
        <div>
          {resetStep === 'email' ? (
            <Form
              form={resetForm}
              name="reset_step1"
              onFinish={handleCheckEmail}
              size="large"
            >
              <div style={{ marginBottom: 16 }}>
                <Text type="secondary">请输入您注册时使用的邮箱地址，我们将向您发送验证码</Text>
              </div>
              <Form.Item
                name="email"
                rules={[
                  { type: 'email', message: '请输入有效的邮箱地址' },
                  { required: true, message: '请输入您的邮箱地址' }
                ]}
              >
                <Input 
                  prefix={<MailOutlined style={{ color: '#aaa' }} />} 
                  placeholder="邮箱地址" 
                  style={loginPageStyles.inputField}
                />
              </Form.Item>
              <Form.Item>
                <Button 
                  type="primary" 
                  htmlType="submit" 
                  loading={loading}
                  block
                  style={loginPageStyles.button}
                >
                  获取验证码
                </Button>
                <div style={{ marginTop: 12, textAlign: 'center' }}>
                  <Button type="link" onClick={() => setActiveTab('login')}>返回登录</Button>
                </div>
              </Form.Item>
            </Form>
          ) : (
            <Form
              form={resetForm}
              name="reset_step2"
              onFinish={onFinishResetPassword}
              size="large"
            >
              <div style={{ marginBottom: 16 }}>
                <Text type="secondary">输入验证码和新密码。重置后请使用手机号作为用户名登录。</Text>
              </div>
              <Form.Item
                name="email"
                rules={[
                  { type: 'email', message: '请输入有效的邮箱地址' },
                  { required: true, message: '请输入您的邮箱地址' }
                ]}
              >
                <Input 
                  prefix={<MailOutlined style={{ color: '#aaa' }} />} 
                  placeholder="邮箱地址" 
                  style={loginPageStyles.inputField}
                  disabled
                />
              </Form.Item>
              
              <Form.Item
                name="verificationCode"
                rules={[{ required: true, message: '请输入验证码' }]}
              >
                <Input 
                  prefix={<SafetyOutlined style={{ color: '#aaa' }} />} 
                  placeholder="验证码" 
                  style={loginPageStyles.inputField}
                  addonAfter={
                    <Button 
                      type="text"
                      size="small"
                      onClick={handleSendVerificationCode}
                      disabled={countdown > 0 || codeSending}
                      style={{ padding: 0 }}
                    >
                      {countdown > 0 ? `${countdown}秒后重发` : '重新发送'}
                    </Button>
                  }
                />
              </Form.Item>
              
              <Form.Item
                name="newPassword"
                rules={[
                  { required: true, message: '请输入新密码' },
                  { min: 6, message: '密码至少6个字符' }
                ]}
                hasFeedback
              >
                <Input.Password 
                  prefix={<LockOutlined style={{ color: '#aaa' }} />} 
                  placeholder="新密码" 
                  style={loginPageStyles.inputField}
                />
              </Form.Item>
              
              <Form.Item
                name="confirmNewPassword"
                dependencies={['newPassword']}
                hasFeedback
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
                <Input.Password 
                  prefix={<LockOutlined style={{ color: '#aaa' }} />} 
                  placeholder="确认新密码" 
                  style={loginPageStyles.inputField}
                />
              </Form.Item>
              
              <Form.Item>
                <Button 
                  type="primary" 
                  htmlType="submit" 
                  loading={loading}
                  block
                  style={loginPageStyles.button}
                >
                  重置密码
                </Button>
                <div style={{ marginTop: 12, textAlign: 'center' }}>
                  <Button type="link" onClick={handleBackToEmail}>返回上一步</Button>
                  <Button type="link" onClick={() => setActiveTab('login')}>返回登录</Button>
                </div>
              </Form.Item>
            </Form>
          )}
        </div>
      )
    }
  ];

  return (
    <div style={loginPageStyles.container}>
      <Card 
        style={loginPageStyles.card}
        styles={{ body: loginPageStyles.cardBody }}
        variant="borderless"
      >
        <div style={loginPageStyles.header}>
          <Title level={2} style={loginPageStyles.title}>
            书店管理系统
          </Title>
          <Text type="secondary">与知识之海相遇，开启心灵之旅</Text>
        </div>
        
        <Tabs 
          activeKey={activeTab} 
          onChange={setActiveTab} 
          centered
          items={tabItems}
        />
        
        <Divider style={{ margin: '24px 0 16px' }}>
          <Text type="secondary">安全登录</Text>
        </Divider>
        
        <div style={{ textAlign: 'center', color: '#666', fontSize: '12px', marginTop: '16px' }}>
          &copy; {new Date().getFullYear()} 书店管理系统 版权所有
        </div>
      </Card>
      <AgreementModal visible={agreementVisible} onClose={hideAgreement} />
      <PrivacyModal visible={privacyVisible} onClose={hidePrivacy} />
    </div>
  );
};

export default Login; 