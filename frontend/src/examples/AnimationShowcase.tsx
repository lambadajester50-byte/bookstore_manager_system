import React, { useState, useRef, useEffect } from 'react';
import { 
  Card, 
  Row, 
  Col, 
  Typography, 
  Divider, 
  Space,
  Avatar,
  Badge,
  Button,
  Alert,
  Radio,
  Tag
} from 'antd';
import { 
  HeartOutlined, 
  HeartFilled, 
  ShoppingOutlined, 
  ShoppingFilled,
  BellOutlined,
  BellFilled,
  SmileOutlined,
  SmileFilled,
  UserOutlined,
  SettingOutlined,
  LoadingOutlined,
  RightOutlined
} from '@ant-design/icons';
import RippleButton from '../components/RippleButton';
import AnimatedIcon from '../components/AnimatedIcon';
import PageContent from '../components/PageContent';
import '../styles/customerLayout.css';

const { Title, Text, Paragraph } = Typography;

/**
 * 动画效果展示组件
 * 
 * 用于展示项目中的各种动画效果和自定义组件
 */
const AnimationShowcase: React.FC = () => {
  const [rippleColor, setRippleColor] = useState('rgba(24, 144, 255, 0.35)');
  
  // 不同类型的动画效果
  const animationTypes = ['pulse', 'bounce', 'shake', 'rotate', 'zoom'];
  
  // 用于页面切换动画的状态
  const [animationType, setAnimationType] = useState<'fade' | 'slide-up' | 'slide-down' | 'slide-left' | 'slide-right' | 'zoom'>('fade');
  const [showPreview, setShowPreview] = useState(true);
  const [previewKey, setPreviewKey] = useState(0);
  
  // 触发页面预览动画重新加载
  const refreshPreview = () => {
    setShowPreview(false);
    setTimeout(() => {
      setPreviewKey(prev => prev + 1);
      setShowPreview(true);
    }, 10);
  };

  // 变更动画类型并刷新预览
  const changeAnimationType = (type: 'fade' | 'slide-up' | 'slide-down' | 'slide-left' | 'slide-right' | 'zoom') => {
    setAnimationType(type);
    refreshPreview();
  };

  return (
    <div className="animation-showcase">
      <Typography.Title level={2}>动画效果展示</Typography.Title>
      <Typography.Paragraph>
        本页面展示系统中各种动画效果和交互组件的使用方法和效果
      </Typography.Paragraph>

      <Divider orientation="left">按钮动画效果</Divider>
      <Card className="customer-content" style={{ marginBottom: 24 }}>
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <Paragraph>
            波纹按钮在点击时会产生类似水波纹的动画效果，提供更好的视觉反馈。
          </Paragraph>
          
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} md={8} lg={6}>
              <RippleButton type="primary">主要按钮</RippleButton>
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <RippleButton>默认按钮</RippleButton>
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <RippleButton type="dashed">虚线按钮</RippleButton>
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <RippleButton danger>危险按钮</RippleButton>
            </Col>
          </Row>
          
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} md={8} lg={6}>
              <RippleButton type="primary" shape="round">圆角按钮</RippleButton>
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <RippleButton type="primary" shape="circle" icon={<UserOutlined />} />
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <RippleButton type="primary" icon={<ShoppingOutlined />}>带图标按钮</RippleButton>
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <RippleButton 
                type="primary" 
                rippleColor="rgba(255, 0, 0, 0.35)"
              >自定义波纹颜色</RippleButton>
            </Col>
          </Row>
        </Space>
      </Card>
      
      <Divider orientation="left">动画图标 AnimatedIcon</Divider>
      <Card className="customer-content" style={{ marginBottom: 24 }}>
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <Paragraph>
            动画图标组件可以在悬停或点击时展示特定的动画效果，增强用户交互体验。
          </Paragraph>
          
          <Row gutter={[24, 24]}>
            {animationTypes.map((type) => (
              <Col key={type} xs={24} sm={12} md={8} lg={4}>
                <Card 
                  styles={{ 
                    body: { 
                      display: 'flex', 
                      flexDirection: 'column',
                      alignItems: 'center', 
                      justifyContent: 'center',
                      padding: '16px 8px'
                    }
                  }}
                >
                  <AnimatedIcon
                    icon={<HeartOutlined style={{ fontSize: 32 }} />}
                    activeIcon={<HeartFilled style={{ fontSize: 32, color: '#ff4d4f' }} />}
                    effect={type as any}
                    tooltip={`${type} 效果`}
                    style={{ marginBottom: 8 }}
                  />
                  <Text>{type} 效果</Text>
                </Card>
              </Col>
            ))}
          </Row>
          
          <Divider orientation="center">不同图标类型</Divider>
          
          <Row gutter={[24, 24]}>
            <Col xs={24} sm={8} md={6} lg={4}>
              <AnimatedIcon
                icon={<BellOutlined style={{ fontSize: 32 }} />}
                activeIcon={<BellFilled style={{ fontSize: 32, color: '#faad14' }} />}
                effect="shake"
                tooltip="消息通知"
              />
            </Col>
            <Col xs={24} sm={8} md={6} lg={4}>
              <AnimatedIcon
                icon={<ShoppingOutlined style={{ fontSize: 32 }} />}
                activeIcon={<ShoppingFilled style={{ fontSize: 32, color: '#1890ff' }} />}
                effect="bounce"
                tooltip="购物车"
              />
            </Col>
            <Col xs={24} sm={8} md={6} lg={4}>
              <AnimatedIcon
                icon={<SmileOutlined style={{ fontSize: 32 }} />}
                activeIcon={<SmileFilled style={{ fontSize: 32, color: '#52c41a' }} />}
                effect="pulse"
                tooltip="满意度"
              />
            </Col>
            <Col xs={24} sm={8} md={6} lg={4}>
              <AnimatedIcon
                icon={<SettingOutlined style={{ fontSize: 32 }} />}
                effect="rotate"
                tooltip="设置"
              />
            </Col>
            <Col xs={24} sm={8} md={6} lg={4}>
              <AnimatedIcon
                icon={<LoadingOutlined style={{ fontSize: 32 }} />}
                effect="zoom"
                tooltip="加载中"
              />
            </Col>
            <Col xs={24} sm={8} md={6} lg={4}>
              <AnimatedIcon
                icon={<UserOutlined style={{ fontSize: 32 }} />}
                tooltip="用户"
                className="animated-icon-highlight"
              />
            </Col>
          </Row>
        </Space>
      </Card>
      
      <Divider orientation="left">CSS 特效展示</Divider>
      <Card className="customer-content" style={{ marginBottom: 24 }}>
        <Row gutter={[24, 24]}>
          <Col xs={24} sm={12} md={8}>
            <Card title="渐变文本" styles={{ body: { textAlign: 'center', padding: 24 } }}>
              <Title level={3} className="gradient-text">
                渐变标题文字
              </Title>
              <Paragraph className="gradient-text" style={{ fontSize: 16 }}>
                这是使用CSS实现的渐变文本效果
              </Paragraph>
            </Card>
          </Col>
          
          <Col xs={24} sm={12} md={8}>
            <Card 
              title="卡片悬浮效果" 
              className="customer-content"
              styles={{ body: { textAlign: 'center', padding: 24 } }}
            >
              <Title level={4}>悬停查看效果</Title>
              <Paragraph>
                将鼠标悬停在卡片上，会出现立体悬浮效果和阴影变化
              </Paragraph>
            </Card>
          </Col>
          
          <Col xs={24} sm={12} md={8}>
            <Card title="徽标动画" styles={{ body: { textAlign: 'center', padding: 24 } }}>
              <Space size="large">
                <Badge count={5}>
                  <Avatar shape="square" size="large" icon={<UserOutlined />} />
                </Badge>
                <Badge count={0} showZero>
                  <Avatar shape="square" size="large" icon={<UserOutlined />} />
                </Badge>
                <Badge dot>
                  <Avatar shape="square" size="large" icon={<UserOutlined />} />
                </Badge>
              </Space>
            </Card>
          </Col>
        </Row>
      </Card>
      
      <Divider orientation="left">页面切换动画</Divider>
      <Typography.Paragraph>
        系统提供了多种页面切换动画效果，可以通过PageContent组件轻松实现。下面是各种动画效果的展示:
      </Typography.Paragraph>
      
      <Row gutter={[16, 16]}>
        <Col span={12}>
          <Card title="动画类型选择" variant="borderless">
            <Space direction="vertical" style={{ width: '100%' }}>
              <Typography.Text strong>选择一种动画效果：</Typography.Text>
              <Radio.Group 
                value={animationType} 
                onChange={(e) => changeAnimationType(e.target.value)}
                buttonStyle="solid"
              >
                <Space direction="vertical" style={{ width: '100%' }}>
                  <Radio.Button value="fade">淡入淡出 (Fade)</Radio.Button>
                  <Radio.Button value="slide-up">向上滑入 (Slide Up)</Radio.Button>
                  <Radio.Button value="slide-down">向下滑入 (Slide Down)</Radio.Button>
                  <Radio.Button value="slide-left">向左滑入 (Slide Left)</Radio.Button>
                  <Radio.Button value="slide-right">向右滑入 (Slide Right)</Radio.Button>
                  <Radio.Button value="zoom">缩放 (Zoom)</Radio.Button>
                </Space>
              </Radio.Group>
              <div style={{ marginTop: 16 }}>
                <Button 
                  type="primary" 
                  icon={<RightOutlined />}
                  onClick={refreshPreview}
                >
                  重新播放动画
                </Button>
              </div>
              <Alert 
                message="使用方法" 
                description={
                  <Typography.Text code>
                    {'<PageContent animation="' + animationType + '">页面内容</PageContent>'}
                  </Typography.Text>
                }
                type="info" 
                showIcon 
              />
            </Space>
          </Card>
        </Col>
        <Col span={12}>
          <Card title="动画效果预览" variant="borderless">
            {showPreview && (
              <div key={previewKey} style={{ minHeight: 300 }}>
                <PageContent animation={animationType}>
                  <Card>
                    <Typography.Title level={4}>页面内容示例</Typography.Title>
                    <Typography.Paragraph>
                      这是一个使用 <Tag color="blue">{animationType}</Tag> 动画效果的页面内容示例。
                      切换不同的动画类型或点击"重新播放动画"按钮来查看效果。
                    </Typography.Paragraph>
                    <div style={{ marginTop: 20 }}>
                      <Row gutter={[16, 16]}>
                        <Col span={8}>
                          <Card size="small" hoverable>
                            <ShoppingOutlined style={{ fontSize: 24, color: '#1890ff' }} />
                            <Typography.Text strong>产品列表</Typography.Text>
                          </Card>
                        </Col>
                        <Col span={8}>
                          <Card size="small" hoverable>
                            <HeartOutlined style={{ fontSize: 24, color: '#ff4d4f' }} />
                            <Typography.Text strong>收藏夹</Typography.Text>
                          </Card>
                        </Col>
                        <Col span={8}>
                          <Card size="small" hoverable>
                            <AnimatedIcon 
                              icon={<HeartFilled style={{ fontSize: 24, color: '#52c41a' }} />}
                              effect="pulse"
                            />
                            <Typography.Text strong>动态图标</Typography.Text>
                          </Card>
                        </Col>
                      </Row>
                    </div>
                  </Card>
                </PageContent>
              </div>
            )}
          </Card>
        </Col>
      </Row>

      <div style={{ marginTop: '50px' }}>
        <Typography.Paragraph type="secondary">
          请在实际应用中根据页面内容和交互需求选择合适的动画效果，避免过度使用影响用户体验。
        </Typography.Paragraph>
      </div>
    </div>
  );
};

export default AnimationShowcase; 