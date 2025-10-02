import React, { useState, useEffect } from 'react';
import { Card, Form, InputNumber, Button, Typography, Divider, Radio, message, Modal, Result, Spin, Row, Col, Tag } from 'antd';
import { ArrowLeftOutlined, WalletOutlined, CreditCardOutlined, DollarOutlined, UserOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import axios from '../../utils/axios';
import { AuthService } from '../../services/auth.service';

const { Title, Text } = Typography;
const { Group: RadioGroup } = Radio;

// 格式化金额函数
const formatMoney = (amount: number | undefined | string): string => {
  if (amount === undefined || amount === null) return '0.00';
  
  // 如果是字符串，尝试转换为数字
  if (typeof amount === 'string') {
    amount = parseFloat(amount);
  }
  
  // 检查是否是有效数字
  if (isNaN(amount) || typeof amount !== 'number') return '0.00';
  
  // 确保有两位小数
  return amount.toFixed(2);
};

const CustomerRecharge: React.FC = () => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [memberInfo, setMemberInfo] = useState<any>(null);
  const [paymentMethod, setPaymentMethod] = useState<string>('alipay');
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [rechargeAmount, setRechargeAmount] = useState<number>(100);
  const [successVisible, setSuccessVisible] = useState(false);
  const [formMounted, setFormMounted] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchMemberInfo = async () => {
      try {
        const user = AuthService.getCurrentUser();
        if (user && user.id) {
          const response = await axios.get(`/api/members/${user.id}`);
          const memberData = response.data.data;
          
          // 确保余额是数字类型
          if (memberData && memberData.balance !== undefined) {
            memberData.balance = typeof memberData.balance === 'string' 
              ? parseFloat(memberData.balance) 
              : memberData.balance;
            
            console.log('会员余额:', memberData.balance);
            setMemberInfo(memberData);
          } else {
            console.error('会员余额无效:', memberData?.balance);
            setMemberInfo(memberData);
          }
        }
      } catch (error) {
        console.error('获取会员信息失败:', error);
        message.error('获取会员信息失败');
      } finally {
        setLoading(false);
        // 标记加载完成，表单可以安全初始化
        setFormMounted(true);
      }
    };

    fetchMemberInfo();
  }, []);

  // 在表单挂载后设置初始值
  useEffect(() => {
    if (formMounted) {
      // 表单已挂载，安全设置字段值
      form.setFieldsValue({ amount: 100 });
    }
  }, [form, formMounted]);

  const handleSubmit = (values: any) => {
    const amount = values.amount;
    if (!amount || amount <= 0) {
      message.error('请输入有效的充值金额');
      return;
    }
    
    // 确保 rechargeAmount 状态与表单值一致
    setRechargeAmount(amount);
    setConfirmVisible(true);
  };

  const handleConfirmRecharge = async () => {
    try {
      setSubmitting(true);
      const user = AuthService.getCurrentUser();
      
      if (!user || !user.id) {
        message.error('用户信息获取失败，请重新登录');
        return;
      }
      
      // 准备充值数据
      const rechargeData = {
        amount: Number(rechargeAmount),
        paymentMethod,
      };
      
      console.log('提交充值数据:', rechargeData);
      
      // 修改充值请求的 API 路径
      await axios.post(`/api/members/${user.id}/recharge`, rechargeData);
      
      // 更新会员信息
      const response = await axios.get(`/api/members/${user.id}`);
      setMemberInfo(response.data.data);
      
      // 关闭确认对话框，显示成功结果
      setConfirmVisible(false);
      setSuccessVisible(true);
      
      // 重置表单
      form.resetFields();
    } catch (error) {
      console.error('充值失败:', error);
      message.error('充值失败，请稍后重试');
      setConfirmVisible(false);
    } finally {
      setSubmitting(false);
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
      
      <Title level={2}>账户充值</Title>
      <Divider />
      
      <Row gutter={24}>
        <Col span={16}>
          <Card 
            title={<span style={{ fontSize: '18px' }}><WalletOutlined style={{ color: '#1890ff', marginRight: 8 }} />充值金额</span>}
            style={{ boxShadow: '0 4px 8px rgba(0,0,0,0.1)', borderRadius: '8px' }}
          >
            <Form
              form={form}
              layout="vertical"
              onFinish={handleSubmit}
              initialValues={{ amount: 100 }}
              onValuesChange={(_, values) => {
                if (values.amount) {
                  setRechargeAmount(values.amount);
                }
              }}
            >
              <Form.Item
                name="amount"
                label={<span style={{ fontSize: '16px' }}>充值金额</span>}
                rules={[
                  { required: true, message: '请输入充值金额' },
                  { type: 'number', min: 1, message: '充值金额必须大于0' }
                ]}
              >
                <InputNumber
                  style={{ width: '100%', height: '50px', fontSize: '18px' }}
                  prefix="¥"
                  precision={2}
                  step={50}
                  min={1}
                  placeholder="请输入充值金额"
                  onChange={(value) => {
                    if (value) {
                      setRechargeAmount(value as number);
                    }
                  }}
                />
              </Form.Item>
              
              <div style={{ marginBottom: 24 }}>
                <Text>快速选择：</Text>
                <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap' }}>
                  <Button 
                    style={{ 
                      marginRight: 12, 
                      marginBottom: 12, 
                      width: '100px', 
                      height: '45px', 
                      borderRadius: '6px',
                      background: rechargeAmount === 50 ? '#e6f7ff' : undefined,
                      borderColor: rechargeAmount === 50 ? '#1890ff' : undefined,
                    }} 
                    onClick={() => {
                      const newAmount = 50;
                      form.setFieldsValue({ amount: newAmount });
                      setRechargeAmount(newAmount);
                    }}
                  >
                    ¥50
                  </Button>
                  <Button 
                    style={{ 
                      marginRight: 12, 
                      marginBottom: 12, 
                      width: '100px', 
                      height: '45px', 
                      borderRadius: '6px',
                      background: rechargeAmount === 100 ? '#e6f7ff' : undefined,
                      borderColor: rechargeAmount === 100 ? '#1890ff' : undefined,
                    }}
                    onClick={() => {
                      const newAmount = 100;
                      form.setFieldsValue({ amount: newAmount });
                      setRechargeAmount(newAmount);
                    }}
                  >
                    ¥100
                  </Button>
                  <Button 
                    style={{ 
                      marginRight: 12, 
                      marginBottom: 12, 
                      width: '100px', 
                      height: '45px', 
                      borderRadius: '6px',
                      background: rechargeAmount === 200 ? '#e6f7ff' : undefined,
                      borderColor: rechargeAmount === 200 ? '#1890ff' : undefined,
                    }}
                    onClick={() => {
                      const newAmount = 200;
                      form.setFieldsValue({ amount: newAmount });
                      setRechargeAmount(newAmount);
                    }}
                  >
                    ¥200
                  </Button>
                  <Button 
                    style={{ 
                      marginRight: 12, 
                      marginBottom: 12, 
                      width: '100px', 
                      height: '45px', 
                      borderRadius: '6px',
                      background: rechargeAmount === 500 ? '#e6f7ff' : undefined,
                      borderColor: rechargeAmount === 500 ? '#1890ff' : undefined,
                    }}
                    onClick={() => {
                      const newAmount = 500;
                      form.setFieldsValue({ amount: newAmount });
                      setRechargeAmount(newAmount);
                    }}
                  >
                    ¥500
                  </Button>
                  <Button 
                    style={{ 
                      marginRight: 12, 
                      marginBottom: 12, 
                      width: '100px', 
                      height: '45px', 
                      borderRadius: '6px',
                      background: rechargeAmount === 1000 ? '#e6f7ff' : undefined,
                      borderColor: rechargeAmount === 1000 ? '#1890ff' : undefined,
                    }}
                    onClick={() => {
                      const newAmount = 1000;
                      form.setFieldsValue({ amount: newAmount });
                      setRechargeAmount(newAmount);
                    }}
                  >
                    ¥1000
                  </Button>
                </div>
              </div>
              
              <Form.Item label={<span style={{ fontSize: '16px' }}>支付方式</span>}>
                <RadioGroup value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
                  <div style={{ display: 'flex', flexWrap: 'wrap' }}>
                    <Radio 
                      value="alipay" 
                      style={{ 
                        width: '48%', 
                        height: '60px', 
                        marginRight: '2%', 
                        marginBottom: '10px',
                        border: paymentMethod === 'alipay' ? '2px solid #1890ff' : '1px solid #d9d9d9',
                        borderRadius: '8px',
                        padding: '10px',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center' }}>
                        <CreditCardOutlined style={{ color: '#1677FF', fontSize: '24px', marginRight: '8px' }} /> 
                        <span style={{ fontSize: '16px' }}>支付宝</span>
                      </div>
                    </Radio>
                    <Radio 
                      value="wechat" 
                      style={{ 
                        width: '48%', 
                        height: '60px', 
                        marginBottom: '10px',
                        border: paymentMethod === 'wechat' ? '2px solid #1890ff' : '1px solid #d9d9d9',
                        borderRadius: '8px',
                        padding: '10px',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center' }}>
                        <CreditCardOutlined style={{ color: '#07C160', fontSize: '24px', marginRight: '8px' }} /> 
                        <span style={{ fontSize: '16px' }}>微信支付</span>
                      </div>
                    </Radio>
                    <Radio 
                      value="card" 
                      style={{ 
                        width: '48%', 
                        height: '60px', 
                        marginRight: '2%',
                        border: paymentMethod === 'card' ? '2px solid #1890ff' : '1px solid #d9d9d9',
                        borderRadius: '8px',
                        padding: '10px',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center' }}>
                        <CreditCardOutlined style={{ color: '#F59A23', fontSize: '24px', marginRight: '8px' }} /> 
                        <span style={{ fontSize: '16px' }}>银行卡</span>
                      </div>
                    </Radio>
                    <Radio 
                      value="cash" 
                      style={{ 
                        width: '48%', 
                        height: '60px',
                        border: paymentMethod === 'cash' ? '2px solid #1890ff' : '1px solid #d9d9d9',
                        borderRadius: '8px',
                        padding: '10px',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center' }}>
                        <DollarOutlined style={{ color: '#52C41A', fontSize: '24px', marginRight: '8px' }} /> 
                        <span style={{ fontSize: '16px' }}>现金</span>
                      </div>
                    </Radio>
                  </div>
                </RadioGroup>
              </Form.Item>
              
              <Form.Item>
                <Button 
                  type="primary" 
                  htmlType="submit" 
                  icon={<WalletOutlined />} 
                  size="large"
                  style={{ height: '50px', width: '100%', fontSize: '16px', borderRadius: '8px' }}
                >
                  立即充值
                </Button>
              </Form.Item>
            </Form>
          </Card>
        </Col>
        
        <Col span={8}>
          <Card 
            title={<span style={{ fontSize: '18px' }}><UserOutlined style={{ color: '#1890ff', marginRight: 8 }} />账户信息</span>}
            style={{ boxShadow: '0 4px 8px rgba(0,0,0,0.1)', borderRadius: '8px' }}
          >
            {memberInfo && (
              <>
                <div style={{ textAlign: 'center', marginBottom: '20px' }}>
                  <div style={{ 
                    width: '80px', 
                    height: '80px', 
                    borderRadius: '50%', 
                    background: '#1890ff', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    margin: '0 auto',
                    color: 'white',
                    fontSize: '36px'
                  }}>
                    <UserOutlined />
                  </div>
                  <Title level={4} style={{ marginTop: '16px', marginBottom: '4px' }}>{memberInfo.name}</Title>
                </div>
                
                <Divider />
                
                <div style={{ padding: '0 10px' }}>
                  <Row style={{ marginBottom: '16px' }}>
                    <Col span={12}><Text strong>会员等级:</Text></Col>
                    <Col span={12} style={{ textAlign: 'right' }}>
                      <Tag color="blue">{memberInfo?.group?.name || '普通会员'}</Tag>
                    </Col>
                  </Row>
                  
                  <Row style={{ marginBottom: '16px' }}>
                    <Col span={12}><Text strong>当前余额:</Text></Col>
                    <Col span={12} style={{ textAlign: 'right', color: '#1890ff', fontWeight: 'bold', fontSize: '16px' }}>
                      ¥{memberInfo?.balance && typeof memberInfo.balance === 'number' ? formatMoney(memberInfo.balance) : '0.00'}
                    </Col>
                  </Row>
                  
                  <Row>
                    <Col span={12}><Text strong>当前积分:</Text></Col>
                    <Col span={12} style={{ textAlign: 'right', color: '#52c41a', fontWeight: 'bold' }}>
                      {memberInfo?.points || 0}
                    </Col>
                  </Row>
                </div>
                
                <Divider />
                
                <div>
                  <Text type="secondary">
                    充值说明：
                    <ul style={{ paddingLeft: '20px', marginTop: '8px' }}>
                      <li>充值金额将实时到账</li>
                      <li>充值无手续费</li>
                      <li>如有问题请联系客服</li>
                    </ul>
                  </Text>
                </div>
              </>
            )}
          </Card>
        </Col>
      </Row>
      
      {/* 充值确认对话框 */}
      <Modal
        title="确认充值"
        open={confirmVisible}
        onCancel={() => setConfirmVisible(false)}
        footer={[
          <Button key="back" onClick={() => setConfirmVisible(false)}>
            取消
          </Button>,
          <Button 
            key="submit" 
            type="primary" 
            loading={submitting} 
            onClick={handleConfirmRecharge}
          >
            确认支付
          </Button>,
        ]}
      >
        <div style={{ textAlign: 'center', padding: '20px 0' }}>
          <Title level={3}>¥{formatMoney(rechargeAmount)}</Title>
          <p>请确认充值金额和支付方式</p>
          <p>
            <strong>支付方式：</strong> 
            {paymentMethod === 'alipay' ? '支付宝' : 
             paymentMethod === 'wechat' ? '微信支付' : 
             paymentMethod === 'card' ? '银行卡' : '现金'}
          </p>
        </div>
      </Modal>
      
      {/* 充值成功结果 */}
      <Modal
        open={successVisible}
        footer={null}
        onCancel={() => setSuccessVisible(false)}
        width={500}
      >
        <Result
          status="success"
          title="充值成功"
          subTitle={`已成功充值 ¥${formatMoney(rechargeAmount)}，当前账户余额 ¥${memberInfo?.balance && typeof memberInfo.balance === 'number' ? formatMoney(memberInfo.balance) : '0.00'}`}
          extra={[
            <Button 
              type="primary" 
              key="console" 
              onClick={() => {
                setSuccessVisible(false);
                navigate('/customer');
              }}
            >
              返回会员中心
            </Button>,
            <Button 
              key="buy" 
              onClick={() => {
                setSuccessVisible(false);
                navigate('/customer/purchase');
              }}
            >
              去购物
            </Button>,
          ]}
        />
      </Modal>
    </div>
  );
};

export default CustomerRecharge; 