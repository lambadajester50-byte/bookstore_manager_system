import React, { useState, useEffect } from 'react';
import { Card, List, Button, Typography, Divider, Row, Col, Input, Select, Badge, Modal, Form, InputNumber, message, Spin, Tag, Checkbox, Image } from 'antd';
import { ArrowLeftOutlined, ShoppingCartOutlined, SearchOutlined, BookOutlined, DollarOutlined, FileImageOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import axios from '../../utils/axios';
import { AuthService } from '../../services/auth.service';
import './CustomerPurchase.css'; // 导入自定义样式

const { Title, Text } = Typography;
const { Option } = Select;
const { confirm } = Modal;

// 格式化金额函数
const formatAmount = (amount: number | undefined | string): string => {
  if (amount === undefined || amount === null) return '¥0.00';
  
  // 如果是字符串，尝试转换为数字
  if (typeof amount === 'string') {
    amount = parseFloat(amount);
  }
  
  // 检查是否是有效数字
  if (isNaN(amount) || typeof amount !== 'number') return '¥0.00';
  
  // 确保有两位小数
  return `¥${amount.toFixed(2)}`;
};

interface Product {
  id: number;
  code: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  description: string;
  status: string;
  author?: string;
  publisher?: string;
  imageUrl?: string;
}

interface CartItem {
  product: Product;
  quantity: number;
}

const CustomerPurchase: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [checkoutVisible, setCheckoutVisible] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<string>('cash');
  const [useBalance, setUseBalance] = useState(false);
  const [memberInfo, setMemberInfo] = useState<any>(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [remark, setRemark] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(18);
  const [totalProducts, setTotalProducts] = useState<number>(0);
  const [form] = Form.useForm();
  const navigate = useNavigate();

  // 获取商品和会员信息
  useEffect(() => {
    const fetchData = async () => {
      try {
        // 获取商品列表
        const productsResponse = await axios.get('/api/products');
        const activeProducts = productsResponse.data.data.filter(
          (product: Product) => product.status === 'active' && product.stock > 0
        );
        setProducts(activeProducts);
        setFilteredProducts(activeProducts);
        
        // 获取会员信息
        const user = AuthService.getCurrentUser();
        if (user && user.id) {
          const memberResponse = await axios.get(`/api/members/${user.id}`);
          const memberData = memberResponse.data.data;
          
          // 确保余额是数字类型
          if (memberData && memberData.balance !== undefined) {
            memberData.balance = typeof memberData.balance === 'string' 
              ? parseFloat(memberData.balance) 
              : memberData.balance;
            
            // 设置会员信息状态
            setMemberInfo(memberData);
            console.log('会员余额:', memberData.balance);
          } else {
            console.error('会员余额无效:', memberData?.balance);
          }
        }
      } catch (error) {
        console.error('获取数据失败:', error);
        message.error('获取数据失败');
      } finally {
        setLoading(false);
      }
    };
    
    fetchData();
  }, []);

  // 过滤商品
  useEffect(() => {
    let result = [...products];
    
    // 按类别过滤
    if (category !== 'all') {
      result = result.filter(product => product.category === category);
    }
    
    // 按搜索文本过滤
    if (searchText) {
      const lowerCaseSearch = searchText.toLowerCase();
      result = result.filter(
        product => 
          product.name.toLowerCase().includes(lowerCaseSearch) || 
          product.code.toLowerCase().includes(lowerCaseSearch) ||
          (product.author && product.author.toLowerCase().includes(lowerCaseSearch)) ||
          (product.publisher && product.publisher.toLowerCase().includes(lowerCaseSearch))
      );
    }
    
    setTotalProducts(result.length);
    setFilteredProducts(result);
  }, [products, category, searchText]);

  // 添加商品到购物车
  const addToCart = (product: Product) => {
    // 检查是否还有库存
    if (product.stock <= 0) {
      message.error(`《${product.name}》库存不足`);
      return;
    }

    setCart(prevCart => {
      const existingItem = prevCart.find(item => item.product.id === product.id);
      
      if (existingItem) {
        // 如果商品已在购物车中，增加数量
        return prevCart.map(item => 
          item.product.id === product.id 
            ? { ...item, quantity: item.quantity + 1 } 
            : item
        );
      } else {
        // 否则添加新商品
        return [...prevCart, { product, quantity: 1 }];
      }
    });
    
    // 更新本地显示的商品库存
    setProducts(prevProducts => 
      prevProducts.map(p => 
        p.id === product.id 
          ? { ...p, stock: p.stock - 1 } 
          : p
      )
    );
    
    // 同样更新过滤后的商品列表
    setFilteredProducts(prevFiltered => 
      prevFiltered.map(p => 
        p.id === product.id 
          ? { ...p, stock: p.stock - 1 } 
          : p
      )
    );
    
    message.success(`已添加《${product.name}》到购物车`);
  };

  // 从购物车移除商品
  const removeFromCart = (productId: number) => {
    // 获取要移除的商品及数量
    const itemToRemove = cart.find(item => item.product.id === productId);
    if (!itemToRemove) return;

    const quantityToRestore = itemToRemove.quantity;
    
    // 移除购物车中的商品
    setCart(prevCart => prevCart.filter(item => item.product.id !== productId));
    
    // 恢复商品库存
    setProducts(prevProducts => 
      prevProducts.map(p => 
        p.id === productId 
          ? { ...p, stock: p.stock + quantityToRestore } 
          : p
      )
    );
    
    // 同样更新过滤后的商品列表
    setFilteredProducts(prevFiltered => 
      prevFiltered.map(p => 
        p.id === productId 
          ? { ...p, stock: p.stock + quantityToRestore } 
          : p
      )
    );
  };

  // 更新购物车中商品数量
  const updateQuantity = (productId: number, quantity: number) => {
    // 获取当前购物车中的商品
    const currentItem = cart.find(item => item.product.id === productId);
    if (!currentItem) return;
    
    const currentQuantity = currentItem.quantity;
    
    // 如果新数量小于等于0，从购物车移除
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    
    // 查找原始商品以获取库存信息
    const product = products.find(p => p.id === productId);
    if (!product) return;
    
    // 计算库存差额
    const quantityDiff = quantity - currentQuantity;
    
    // 检查库存是否足够
    if (quantityDiff > 0 && product.stock < quantityDiff) {
      message.error(`《${product.name}》库存不足`);
      return;
    }
    
    // 更新购物车
    setCart(prevCart => 
      prevCart.map(item => 
        item.product.id === productId 
          ? { ...item, quantity } 
          : item
      )
    );
    
    // 更新商品库存
    setProducts(prevProducts => 
      prevProducts.map(p => 
        p.id === productId 
          ? { ...p, stock: p.stock - quantityDiff } 
          : p
      )
    );
    
    // 同样更新过滤后的商品列表
    setFilteredProducts(prevFiltered => 
      prevFiltered.map(p => 
        p.id === productId 
          ? { ...p, stock: p.stock - quantityDiff } 
          : p
      )
    );
  };

  // 计算购物车总金额
  const calculateTotal = () => {
    return cart.reduce((total, item) => total + (item.product.price * item.quantity), 0);
  };

  // 计算折扣后金额
  const calculateDiscountedTotal = () => {
    const total = calculateTotal();
    const discount = memberInfo?.group?.discount || 1;
    return total * discount;
  };

  // 计算可获得的积分
  const calculatePoints = () => {
    const discountedTotal = calculateDiscountedTotal();
    const pointsRate = memberInfo?.group?.pointsRate || 1;
    return Math.floor(discountedTotal * pointsRate);
  };

  // 检查商品是否在购物车中
  const isInCart = (productId: number): boolean => {
    return cart.some(item => item.product.id === productId);
  };

  // 提交订单
  const handleSubmitOrder = async () => {
    try {
      setCheckoutLoading(true);
      
      const user = AuthService.getCurrentUser();
      if (!user || !user.id) {
        message.error('用户信息获取失败，请重新登录');
        return;
      }
      
      // 计算金额
      const totalAmount = calculateTotal();
      const discountAmount = totalAmount - calculateDiscountedTotal();
      const actualAmount = calculateDiscountedTotal();
      
      console.log('订单金额计算:', {
        totalAmount,
        discountAmount,
        actualAmount,
        memberBalance: memberInfo?.balance
      });
      
      // 检查余额是否足够，如果不足则使用其他支付方式
      let usedBalanceAmount = 0;
      let finalPaymentMethod = paymentMethod;
      
      if (useBalance) {
        if (memberInfo?.balance >= actualAmount) {
          // 余额足够，全部使用余额支付
          usedBalanceAmount = actualAmount;
          finalPaymentMethod = 'balance';
        } else if (memberInfo?.balance > 0) {
          // 余额不足，但可以部分抵扣
          usedBalanceAmount = memberInfo.balance;
          
          // 如果选择了余额支付但余额不足，需要提示用户选择其他支付方式
          if (paymentMethod === 'balance') {
            message.error('余额不足，请选择其他支付方式支付剩余金额');
            setCheckoutLoading(false);
            return;
          }
          
          finalPaymentMethod = paymentMethod; // 剩余部分使用选择的支付方式
        }
      }
      
      // 确保所有数值都是数字类型
      const orderData = {
        memberId: user.id,
        items: cart.map(item => ({
          productId: item.product.id,
          quantity: item.quantity,
          unitPrice: Number(item.product.price),
        })),
        totalAmount: Number(totalAmount),
        discountAmount: Number(discountAmount),
        actualAmount: Number(actualAmount),
        usedBalance: Number(usedBalanceAmount),
        paymentMethod: finalPaymentMethod,
        remark: remark.trim(),
      };
      
      console.log('提交订单数据:', orderData);
      
      // 创建订单
      const response = await axios.post('/api/sales', orderData);
      
      message.success('订单创建成功');
      setCart([]);
      setCheckoutVisible(false);
      setRemark('');
      
      // 跳转到订单详情页
      navigate(`/customer/orders/${response.data.data.id}`);
    } catch (error) {
      console.error('创建订单失败:', error);
      message.error('创建订单失败');
    } finally {
      setCheckoutLoading(false);
    }
  };

  // 显示结账确认对话框
  const showCheckoutConfirm = () => {
    if (cart.length === 0) {
      message.error('购物车为空');
      return;
    }
    
    setCheckoutVisible(true);
  };

  // 渲染商品类别标签
  const renderCategoryTag = (category: string) => {
    const categoryMap: {[key: string]: { color: string, text: string }} = {
      'literature': { color: 'blue', text: '文学' },
      'technology': { color: 'green', text: '科技' },
      'education': { color: 'purple', text: '教育' },
      'economics': { color: 'orange', text: '经济' },
      'life': { color: 'cyan', text: '生活' },
    };
    
    const { color, text } = categoryMap[category] || { color: 'default', text: category };
    return <Tag color={color}>{text}</Tag>;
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
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Title level={2} style={{ margin: 0 }}>商品购买</Title>
        <div>
          <Badge count={cart.reduce((total, item) => total + item.quantity, 0)} showZero={false} style={{ marginRight: 8 }}>
            <ShoppingCartOutlined style={{ fontSize: 24, color: '#1890ff' }} />
          </Badge>
          <Text style={{ marginLeft: 8 }}>总计: {formatAmount(calculateDiscountedTotal())}</Text>
        </div>
      </div>
      <Divider />
      
      <Row gutter={24}>
        <Col span={18}>
          <Card 
            title="商品列表" 
            extra={<Text type="secondary">第 {currentPage} 页 / 共 {Math.ceil(totalProducts / pageSize)} 页</Text>}
          >
            <div style={{ marginBottom: 16 }}>
              <Row gutter={16}>
                <Col span={12}>
                  <Input
                    placeholder="搜索商品名称或编码"
                    prefix={<SearchOutlined />}
                    value={searchText}
                    onChange={e => setSearchText(e.target.value)}
                    allowClear
                  />
                </Col>
                <Col span={12}>
                  <Select
                    style={{ width: '100%' }}
                    value={category}
                    onChange={value => setCategory(value)}
                  >
                    <Option value="all">全部类别</Option>
                    <Option value="literature">文学</Option>
                    <Option value="technology">科技</Option>
                    <Option value="education">教育</Option>
                    <Option value="economics">经济</Option>
                    <Option value="life">生活</Option>
                  </Select>
                </Col>
              </Row>
            </div>
            
            {/* 分页产品列表 */}
            <List
              grid={{ gutter: 16, column: 3 }}
              dataSource={filteredProducts.slice((currentPage - 1) * pageSize, currentPage * pageSize)}
              renderItem={product => (
                <List.Item>
                  <Card
                    hoverable
                    size="small"
                    title={
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', maxWidth: '85%' }}>
                          <span style={{ marginRight: 8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.9em' }}>
                            {product.name}
                          </span>
                          {renderCategoryTag(product.category)}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                          <span style={{ marginRight: 4, fontSize: 12 }}>库存:</span>
                          <Badge 
                            count={product.stock} 
                            overflowCount={999} 
                            showZero 
                            style={{ backgroundColor: product.stock > 0 ? '#52c41a' : '#f5222d' }}
                          />
                        </div>
                      </div>
                    }
                    className="product-card"
                    style={{ 
                      borderColor: isInCart(product.id) ? '#52c41a' : undefined,
                      boxShadow: isInCart(product.id) ? '0 0 8px #52c41a' : undefined,
                      borderRadius: '8px',
                      overflow: 'hidden'
                    }}
                  >
                    {/* 商品图片区域 - 优化为更适合竖向书籍图片的显示比例 */}
                    <div style={{ marginBottom: 16, textAlign: 'center', height: 200, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                      {product.imageUrl ? (
                        <Image
                          src={product.imageUrl}
                          alt={product.name}
                          style={{ maxWidth: '100%', maxHeight: 200, objectFit: 'contain' }}
                        />
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', color: '#ccc' }}>
                          <FileImageOutlined style={{ fontSize: 64 }} />
                          <span style={{ marginTop: 8 }}>暂无图片</span>
                        </div>
                      )}
                    </div>
                    
                    <div style={{ marginBottom: 8 }}>
                      <Text type="secondary">编码: {product.code}</Text>
                    </div>
                    {product.author && (
                      <div style={{ marginBottom: 8 }}>
                        <Text type="secondary">作者: {product.author}</Text>
                      </div>
                    )}
                    {product.publisher && (
                      <div style={{ marginBottom: 8 }}>
                        <Text type="secondary">出版社: {product.publisher}</Text>
                      </div>
                    )}
                    <div style={{ marginBottom: 8 }}>
                      <Text strong style={{ fontSize: 16, color: '#f50' }}>
                        {formatAmount(product.price)}
                      </Text>
                    </div>
                    <div style={{ marginBottom: 16 }}>
                      <Text ellipsis={{ tooltip: product.description }}>
                        {product.description || '暂无描述'}
                      </Text>
                    </div>
                    <Button 
                      type={isInCart(product.id) ? "default" : "primary"}
                      block 
                      icon={<ShoppingCartOutlined />}
                      onClick={() => addToCart(product)}
                      disabled={product.stock <= 0}
                      style={{
                        background: isInCart(product.id) ? undefined : '#1890ff',
                        borderColor: isInCart(product.id) ? undefined : '#1890ff',
                        transition: 'all 0.3s'
                      }}
                    >
                      {isInCart(product.id) ? "再买一本" : "加入购物车"}
                    </Button>
                  </Card>
                </List.Item>
              )}
              pagination={{
                current: currentPage,
                pageSize: pageSize,
                total: totalProducts,
                onChange: (page) => {
                  setCurrentPage(page);
                  // 滚动到页面顶部
                  window.scrollTo({
                    top: 0,
                    behavior: 'smooth'
                  });
                },
                showSizeChanger: false,
                showTotal: (total) => `共 ${total} 个商品`
              }}
            />
          </Card>
        </Col>
        
        <Col span={6}>
          <div style={{ 
            position: 'fixed', 
            top: '84px', 
            width: 'calc(25% - 24px)', 
            right: '24px',
            zIndex: 10
          }}>
            {/* 先显示会员信息，防止被购物车遮挡 */}
            {memberInfo && (
              <Card 
                style={{ 
                  marginBottom: 8,
                  zIndex: 9,
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                  borderRadius: '8px'
                }}
              >
                <Row gutter={8}>
                  <Col span={12}>
                    <p><strong>会员等级:</strong> {memberInfo?.group?.name || '普通会员'}</p>
                  </Col>
                  <Col span={12}>
                    <p><strong>折扣率:</strong> {((memberInfo?.group?.discount || 1) * 100).toFixed(0)}%</p>
                  </Col>
                </Row>
                <Row gutter={8}>
                  <Col span={12}>
                    <p><strong>账户余额:</strong> {formatAmount(memberInfo?.balance)}</p>
                  </Col>
                  <Col span={12}>
                    <p><strong>积分:</strong> {memberInfo?.points || 0}</p>
                  </Col>
                </Row>
              </Card>
            )}
            
            <Card 
              title="购物车"
              style={{ 
                boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                borderRadius: '8px',
                width: '100%'
              }}
              extra={
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <div style={{ 
                    marginRight: 15, 
                    position: 'relative',
                    width: 25,
                    height: 25,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    <ShoppingCartOutlined style={{ fontSize: 20 }} />
                    {cart.length > 0 && (
                      <div style={{
                        position: 'absolute',
                        top: -10,
                        right: -10,
                        backgroundColor: '#f5222d',
                        color: 'white',
                        borderRadius: '50%',
                        width: 18,
                        height: 18,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 12
                      }}>
                        {cart.reduce((total, item) => total + item.quantity, 0)}
                      </div>
                    )}
                  </div>
                  <Button 
                    type="link" 
                    danger 
                    disabled={cart.length === 0}
                    onClick={() => setCart([])}
                    style={{ padding: '0 5px' }}
                  >
                    清空
                  </Button>
                </div>
              }
            >
              {cart.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '20px 0' }}>
                  <Text type="secondary">购物车为空</Text>
                </div>
              ) : (
                <>
                  <div style={{ 
                    maxHeight: 'calc(100vh - 520px)', 
                    overflowY: 'auto',
                    border: '1px solid #f0f0f0',
                    borderRadius: '4px',
                    padding: '0 4px',
                    marginBottom: '8px',
                    fontSize: '0.9em'
                  }}>
                    <List
                      itemLayout="horizontal"
                      dataSource={cart}
                      renderItem={item => (
                        <List.Item
                          actions={[
                            <Button 
                              type="link" 
                              danger 
                              onClick={() => removeFromCart(item.product.id)}
                            >
                              删除
                            </Button>
                          ]}
                        >
                          <List.Item.Meta
                            title={item.product.name}
                            description={`单价: ${formatAmount(item.product.price)}`}
                          />
                          <div>
                            <InputNumber
                              min={1}
                              max={item.product.stock}
                              value={item.quantity}
                              onChange={value => updateQuantity(item.product.id, value as number)}
                              style={{ width: 50 }}
                            />
                          </div>
                        </List.Item>
                      )}
                    />
                  </div>
                  
                  <div style={{ marginTop: 8 }}>
                    <Row>
                      <Col span={12}>商品总额:</Col>
                      <Col span={12} style={{ textAlign: 'right' }}>
                        {formatAmount(calculateTotal())}
                      </Col>
                    </Row>
                    {memberInfo?.group?.discount !== 1 && (
                      <>
                        <Row>
                          <Col span={12}>会员折扣:</Col>
                          <Col span={12} style={{ textAlign: 'right' }}>
                            {((1 - (memberInfo?.group?.discount || 1)) * 100).toFixed(0)}%
                          </Col>
                        </Row>
                        <Row>
                          <Col span={12}>折后金额:</Col>
                          <Col span={12} style={{ textAlign: 'right', fontWeight: 'bold' }}>
                            {formatAmount(calculateDiscountedTotal())}
                          </Col>
                        </Row>
                      </>
                    )}
                    <Row>
                      <Col span={12}>可获积分:</Col>
                      <Col span={12} style={{ textAlign: 'right', color: '#52c41a' }}>
                        {calculatePoints()}
                      </Col>
                    </Row>
                  </div>
                  
                  <Button 
                    type="primary" 
                    block 
                    icon={<DollarOutlined />}
                    onClick={showCheckoutConfirm}
                    style={{ marginTop: 12, height: '40px', fontSize: '16px' }}
                  >
                    结算
                  </Button>
                </>
              )}
            </Card>
          </div>
        </Col>
      </Row>
      
      {/* 结账确认对话框 */}
      <Modal
        title="确认订单"
        open={checkoutVisible}
        onCancel={() => setCheckoutVisible(false)}
        footer={null}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmitOrder}>
          <div style={{ marginBottom: 16 }}>
            <Title level={5}>订单明细</Title>
            <div style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid #f0f0f0', borderRadius: '4px', padding: '0 4px', marginBottom: '8px' }}>
              <List
                size="small"
                dataSource={cart}
                renderItem={item => (
                  <List.Item>
                    <List.Item.Meta
                      title={item.product.name}
                      description={`单价: ${formatAmount(item.product.price)} × ${item.quantity}`}
                    />
                    <div>{formatAmount(item.product.price * item.quantity)}</div>
                  </List.Item>
                )}
              />
            </div>
            
            <Divider />
            
            <Row>
              <Col span={12}>商品总额:</Col>
              <Col span={12} style={{ textAlign: 'right' }}>
                {formatAmount(calculateTotal())}
              </Col>
            </Row>
            {memberInfo?.group?.discount !== 1 && (
              <>
                <Row>
                  <Col span={12}>会员折扣:</Col>
                  <Col span={12} style={{ textAlign: 'right' }}>
                    {((1 - (memberInfo?.group?.discount || 1)) * 100).toFixed(0)}%
                  </Col>
                </Row>
                <Row>
                  <Col span={12}>折后金额:</Col>
                  <Col span={12} style={{ textAlign: 'right', fontWeight: 'bold' }}>
                    {formatAmount(calculateDiscountedTotal())}
                  </Col>
                </Row>
              </>
            )}
            <Row>
              <Col span={12}>可获积分:</Col>
              <Col span={12} style={{ textAlign: 'right', color: '#52c41a' }}>
                {calculatePoints()}
              </Col>
            </Row>
          </div>
          
          <Form.Item label="订单备注">
            <Input.TextArea
              placeholder="请输入订单备注信息（选填）"
              value={remark}
              onChange={e => setRemark(e.target.value)}
              maxLength={200}
              showCount
              rows={3}
              style={{ resize: 'none' }}
            />
          </Form.Item>
          
          <Form.Item label="支付方式">
            {memberInfo?.balance > 0 && (
              <Form.Item>
                <Button
                  type={useBalance ? 'primary' : 'default'}
                  onClick={() => setUseBalance(!useBalance)}
                  style={{ marginRight: 8, marginBottom: 8 }}
                  disabled={memberInfo?.balance < calculateDiscountedTotal()}
                >
                  使用余额支付 ({formatAmount(memberInfo?.balance)})
                  {memberInfo?.balance < calculateDiscountedTotal() && " (余额不足)"}
                </Button>
              </Form.Item>
            )}
            
            {(!useBalance || memberInfo?.balance < calculateDiscountedTotal()) && (
              <>
                {memberInfo?.balance > 0 && memberInfo?.balance < calculateDiscountedTotal() && (
                  <div style={{ marginBottom: 10 }}>
                    <Checkbox 
                      checked={useBalance} 
                      onChange={(e) => setUseBalance(e.target.checked)}
                    >
                      使用余额抵扣部分金额 ({formatAmount(memberInfo?.balance)})
                    </Checkbox>
                  </div>
                )}
                <Select
                  style={{ width: '100%' }}
                  value={paymentMethod}
                  onChange={value => setPaymentMethod(value)}
                >
                  <Option value="cash">现金</Option>
                  <Option value="alipay">支付宝</Option>
                  <Option value="wechat">微信</Option>
                  <Option value="card">银行卡</Option>
                </Select>
              </>
            )}
          </Form.Item>
          
          <Form.Item>
            <Button 
              type="primary" 
              htmlType="submit" 
              loading={checkoutLoading} 
              block
              style={{ height: '40px', fontSize: '16px', fontWeight: 'bold' }}
            >
              确认支付 {formatAmount(calculateDiscountedTotal())}
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default CustomerPurchase; 