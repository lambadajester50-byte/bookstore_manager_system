import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Typography, Table, Tag, Button, Statistic, Divider, Space } from 'antd';
import { ShoppingOutlined, CreditCardOutlined, GiftOutlined, HistoryOutlined, UserOutlined, ShoppingCartOutlined, CustomerServiceOutlined, WalletOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { AuthService } from '../../services/auth.service';
import { LegalLinks } from '../common';
import axios from '../../utils/axios';

const { Title, Text } = Typography;

// 格式化金额函数
const formatAmount = (amount: number | undefined): string => {
  if (amount === undefined || amount === null || isNaN(amount) || typeof amount !== 'number') return '¥0.00';
  return `¥${amount.toFixed(2)}`;
};

const CustomerHome: React.FC = () => {
  const [memberInfo, setMemberInfo] = useState<any>(null);
  const [orderHistory, setOrderHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  
  useEffect(() => {
    const fetchData = async () => {
      try {
        const user = AuthService.getCurrentUser();
        if (user && user.id) {
          // 获取会员信息
          const memberResponse = await axios.get(`/api/members/${user.id}`);
          setMemberInfo(memberResponse.data.data);
          
          // 获取订单历史
          const ordersResponse = await axios.get(`/api/sales/member/${user.id}`);
          setOrderHistory(ordersResponse.data.data);
        }
      } catch (error) {
        console.error('获取数据失败:', error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchData();
  }, []);
  
  const columns = [
    {
      title: '订单编号',
      dataIndex: 'orderNumber',
      key: 'orderNumber',
      width: '20%',
    },
    {
      title: '日期',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (text: string) => new Date(text).toLocaleString(),
      width: '25%',
    },
    {
      title: '金额',
      dataIndex: 'actualAmount',
      key: 'actualAmount',
      render: (amount: number) => formatAmount(amount),
      width: '15%',
    },
    {
      title: '支付方式',
      dataIndex: 'paymentMethod',
      key: 'paymentMethod',
      render: (method: string, record: any) => {
        const methods = [];
        if (record.usedBalance && typeof record.usedBalance === 'number' && record.usedBalance > 0) {
          methods.push(`余额(¥${record.usedBalance.toFixed(2)})`);
        }
        
        const methodMap: {[key: string]: string} = {
          'cash': '现金',
          'alipay': '支付宝',
          'wechat': '微信',
          'card': '银行卡',
        };
        
        if (methods.length > 0 && record.paymentMethod !== 'balance') {
          methods.push(methodMap[record.paymentMethod] || record.paymentMethod);
          return methods.join(' + ');
        } else if (record.paymentMethod === 'balance') {
          return '余额';
        } else {
          return methodMap[record.paymentMethod] || record.paymentMethod;
        }
      },
      width: '20%',
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: any) => (
        <Button type="link" onClick={() => navigate(`/customer/orders/${record.id}`)}>
          查看详情
        </Button>
      ),
      width: '15%',
    },
  ];
  
  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 'calc(100vh - 64px)' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '18px', color: '#1890ff', marginBottom: '16px' }}>加载中...</div>
        </div>
      </div>
    );
  }
  
  return (
    <div style={{ 
      display: 'flex', 
      flexDirection: 'column', 
      minHeight: 'calc(100vh - 64px)',
      background: 'white'
    }}>
      <div style={{ flex: 1, padding: '24px 32px' }}>
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center', 
          marginBottom: '24px',
          background: 'white',
          padding: '16px 24px',
          borderRadius: '8px',
          boxShadow: '0 2px 6px rgba(0,0,0,0.05)'
        }}>
          <Title level={2} style={{ margin: 0 }}>会员中心</Title>
          <Space size="middle">
            <Button 
              type="primary" 
              icon={<ShoppingCartOutlined />} 
              onClick={() => navigate('/customer/purchase')}
              size="large"
            >
              去购物
            </Button>
            <Button 
              icon={<UserOutlined />}
              onClick={() => navigate('/customer/profile')}
              size="large"
            >
              会员资料
            </Button>
          </Space>
        </div>
        
        <Row gutter={[24, 24]}>
          {/* 会员信息和特权合并为一行 */}
          <Col span={24}>
            <Row gutter={[24, 24]}>
              {/* 会员信息卡片 */}
              <Col xs={24} sm={24} md={8} lg={8} xl={6}>
                <Card 
                  title={<span style={{ fontSize: '18px', fontWeight: 'bold' }}>会员信息</span>} 
                  variant="borderless" 
                  className="card-with-shadow"
                  style={{ 
                    boxShadow: '0 4px 12px rgba(0,0,0,0.08)', 
                    borderRadius: '12px',
                    height: '100%'
                  }}
                  styles={{ 
                    header: { 
                      borderBottom: '1px solid #f0f0f0',
                      padding: '16px 24px'
                    },
                    body: { padding: '24px' } 
                  }}
                >
                  {memberInfo && (
                    <>
                      <div style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        marginBottom: '24px',
                        padding: '0 0 20px 0',
                        borderBottom: '1px dashed #f0f0f0'
                      }}>
                        <div style={{ 
                          width: '70px', 
                          height: '70px', 
                          borderRadius: '50%', 
                          background: 'linear-gradient(135deg, #1890ff 0%, #36cfc9 100%)', 
                          display: 'flex', 
                          alignItems: 'center', 
                          justifyContent: 'center',
                          color: 'white',
                          fontSize: '32px',
                          flexShrink: 0,
                          boxShadow: '0 4px 8px rgba(24,144,255,0.3)'
                        }}>
                          <UserOutlined />
                        </div>
                        <div style={{ marginLeft: '20px' }}>
                          <Title level={3} style={{ margin: 0, fontSize: '20px' }}>{memberInfo.name}</Title>
                          <Text type="secondary" style={{ fontSize: '15px' }}>
                            会员等级: {memberInfo.group?.name || '普通会员'}
                          </Text>
                        </div>
                      </div>
                      <Row gutter={[16, 16]}>
                        <Col span={12}>
                          <Statistic
                            title={<span style={{ fontSize: '15px', color: '#555' }}>账户余额</span>}
                            value={memberInfo.balance}
                            precision={2}
                            prefix="¥"
                            valueStyle={{ color: '#1890ff', fontWeight: 'bold', fontSize: '20px' }}
                          />
                          <Button 
                            type="link" 
                            size="small" 
                            onClick={() => navigate('/customer/transactions')}
                            style={{ padding: '0', marginTop: '4px' }}
                          >
                            查看交易记录
                          </Button>
                        </Col>
                        <Col span={12}>
                          <Statistic
                            title={<span style={{ fontSize: '15px', color: '#555' }}>积分</span>}
                            value={memberInfo.points}
                            valueStyle={{ color: '#52c41a', fontWeight: 'bold', fontSize: '20px' }}
                          />
                          <Button 
                            type="link" 
                            size="small" 
                            onClick={() => navigate('/customer/points')}
                            style={{ padding: '0', marginTop: '4px' }}
                          >
                            查看积分记录
                          </Button>
                        </Col>
                      </Row>
                      <div style={{ 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        marginTop: '24px', 
                        gap: '12px' 
                      }}>
                        <Button 
                          type="primary" 
                          style={{ flex: 1, height: '40px' }}
                          icon={<WalletOutlined />}
                          onClick={() => navigate('/customer/recharge')}
                        >
                          充值
                        </Button>
                        <Button 
                          style={{ flex: 1, height: '40px' }}
                          icon={<UserOutlined />}
                          onClick={() => navigate('/customer/profile')}
                        >
                          资料
                        </Button>
                      </div>
                    </>
                  )}
                </Card>
              </Col>
              
              {/* 会员特权卡片 */}
              <Col xs={24} sm={24} md={16} lg={16} xl={18}>
                <Card 
                  title={<span style={{ fontSize: '18px', fontWeight: 'bold' }}>会员特权</span>} 
                  variant="borderless" 
                  style={{ 
                    boxShadow: '0 4px 12px rgba(0,0,0,0.08)', 
                    borderRadius: '12px',
                    height: '100%'
                  }}
                  styles={{ 
                    header: { 
                      borderBottom: '1px solid #f0f0f0',
                      padding: '16px 24px'
                    },
                    body: { padding: '24px' } 
                  }}
                >
                  <Row gutter={[24, 24]} style={{ height: 'calc(100% - 24px)' }}>
                    <Col xs={24} sm={8}>
                      <Card 
                        hoverable 
                        style={{ 
                          height: '100%',
                          borderRadius: '8px',
                          boxShadow: '0 2px 8px rgba(114,46,209,0.15)',
                          transition: 'all 0.3s ease'
                        }}
                        styles={{ body: { padding: '20px', height: '100%' } }}
                        className="privilege-card discount-card"
                      >
                        <div style={{ textAlign: 'center' }}>
                          <div style={{ 
                            width: '60px', 
                            height: '60px', 
                            borderRadius: '50%', 
                            background: 'rgba(114,46,209,0.1)', 
                            display: 'flex', 
                            alignItems: 'center', 
                            justifyContent: 'center',
                            margin: '0 auto 16px auto',
                            transition: 'transform 0.3s ease, background 0.3s ease'
                          }}
                          className="icon-wrapper"
                          >
                            <ShoppingOutlined style={{ fontSize: '24px', color: '#722ed1', transition: 'transform 0.3s ease' }} className="privilege-icon" />
                          </div>
                          <Statistic 
                            title={<div style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '8px' }}>专属折扣</div>} 
                            value={memberInfo?.group?.discount ? `${(memberInfo.group.discount * 100).toFixed(0)}%` : '100%'}
                            valueStyle={{ color: '#722ed1', fontSize: '28px' }}
                          />
                          <div style={{ marginTop: 12, color: '#666' }}>全场商品专属折扣</div>
                        </div>
                      </Card>
                    </Col>
                    <Col xs={24} sm={8}>
                      <Card 
                        hoverable 
                        style={{ 
                          height: '100%',
                          borderRadius: '8px',
                          boxShadow: '0 2px 8px rgba(235,47,150,0.15)',
                          transition: 'all 0.3s ease'
                        }}
                        styles={{ body: { padding: '20px', height: '100%' } }}
                        className="privilege-card birthday-card"
                      >
                        <div style={{ textAlign: 'center' }}>
                          <div style={{ 
                            width: '60px', 
                            height: '60px', 
                            borderRadius: '50%', 
                            background: 'rgba(235,47,150,0.1)', 
                            display: 'flex', 
                            alignItems: 'center', 
                            justifyContent: 'center',
                            margin: '0 auto 16px auto',
                            transition: 'transform 0.3s ease, background 0.3s ease'
                          }}
                          className="icon-wrapper"
                          >
                            <GiftOutlined style={{ fontSize: '24px', color: '#eb2f96', transition: 'transform 0.3s ease' }} className="privilege-icon" />
                          </div>
                          <Statistic 
                            title={<div style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '8px' }}>生日礼遇</div>} 
                            value="礼品券"
                            valueStyle={{ color: '#eb2f96', fontSize: '28px' }}
                          />
                          <div style={{ marginTop: 12, color: '#666' }}>生日当月专属优惠</div>
                        </div>
                      </Card>
                    </Col>
                    <Col xs={24} sm={8}>
                      <Card 
                        hoverable 
                        style={{ 
                          height: '100%',
                          borderRadius: '8px',
                          boxShadow: '0 2px 8px rgba(82,196,26,0.15)',
                          transition: 'all 0.3s ease'
                        }}
                        styles={{ body: { padding: '20px', height: '100%' } }}
                        className="privilege-card points-card"
                      >
                        <div style={{ textAlign: 'center' }}>
                          <div style={{ 
                            width: '60px', 
                            height: '60px', 
                            borderRadius: '50%', 
                            background: 'rgba(82,196,26,0.1)', 
                            display: 'flex', 
                            alignItems: 'center', 
                            justifyContent: 'center',
                            margin: '0 auto 16px auto',
                            transition: 'transform 0.3s ease, background 0.3s ease'
                          }}
                          className="icon-wrapper"
                          >
                            <CreditCardOutlined style={{ fontSize: '24px', color: '#52c41a', transition: 'transform 0.3s ease' }} className="privilege-icon" />
                          </div>
                          <Statistic 
                            title={<div style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '8px' }}>积分奖励</div>} 
                            value={memberInfo?.group?.pointsRate || 1}
                            valueStyle={{ color: '#52c41a', fontSize: '28px' }}
                            suffix="倍"
                          />
                          <div style={{ marginTop: 12, color: '#666' }}>会员积分加速累积</div>
                        </div>
                      </Card>
                    </Col>
                  </Row>
                </Card>
              </Col>
            </Row>
          </Col>
          
          {/* 订单历史卡片 */}
          <Col span={24}>
            <Card 
              title={
                <div style={{ fontSize: '18px', fontWeight: 'bold' }}>
                  <HistoryOutlined /> 订单历史
                </div>
              }
              extra={
                <Button type="primary" onClick={() => navigate('/customer/orders')}>
                  查看全部
                </Button>
              }
              style={{ 
                boxShadow: '0 4px 12px rgba(0,0,0,0.08)', 
                borderRadius: '12px'
              }}
              styles={{ 
                header: { 
                  borderBottom: '1px solid #f0f0f0',
                  padding: '16px 24px'
                },
                body: { padding: '16px 24px' } 
              }}
              variant="borderless"
            >
              <Table 
                columns={columns} 
                dataSource={orderHistory.slice(0, 5)} 
                rowKey="id" 
                size="middle"
                pagination={false}
                style={{ marginBottom: '12px' }}
              />
              {orderHistory.length > 5 && (
                <div style={{ textAlign: 'center', marginTop: '16px' }}>
                  <Button 
                    type="link" 
                    onClick={() => navigate('/customer/orders')}
                    style={{ fontSize: '15px' }}
                  >
                    查看更多订单 <span style={{ fontSize: '12px' }}>(共 {orderHistory.length} 条记录)</span>
                  </Button>
                </div>
              )}
            </Card>
          </Col>
        </Row>
        
        <Row gutter={24} style={{ marginTop: '32px', marginBottom: '24px' }}>
          <Col span={24}>
            <div style={{ 
              display: 'flex', 
              justifyContent: 'center', 
              gap: '32px',
              background: 'white',
              padding: '24px',
              borderRadius: '12px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
            }}>
              <Button 
                type="primary" 
                icon={<ShoppingCartOutlined />} 
                size="large"
                onClick={() => navigate('/customer/purchase')}
                style={{ 
                  minWidth: '180px', 
                  height: '50px', 
                  borderRadius: '8px', 
                  fontSize: '16px',
                  background: 'linear-gradient(to right, #1890ff, #36cfc9)'
                }}
              >
                去购物
              </Button>
              <Button 
                icon={<CustomerServiceOutlined />} 
                size="large"
                onClick={() => navigate('/customer/after-sale')}
                style={{ 
                  minWidth: '180px', 
                  height: '50px', 
                  borderRadius: '8px', 
                  fontSize: '16px' 
                }}
              >
                售后服务
              </Button>
            </div>
          </Col>
        </Row>
      </div>
      
      {/* 版权和协议链接 - 直接放在最外层容器底部 */}
      <div style={{ 
        textAlign: 'center', 
        padding: '16px 0', 
        borderTop: '1px solid #e8e8e8',
        background: 'white', 
        marginTop: 'auto' 
      }}>
        <LegalLinks />
        <div style={{ color: '#999', fontSize: '13px', marginTop: '12px' }}>
          &copy; {new Date().getFullYear()} 书店会员系统 版权所有
        </div>
      </div>
    </div>
  );
};

export default CustomerHome; 