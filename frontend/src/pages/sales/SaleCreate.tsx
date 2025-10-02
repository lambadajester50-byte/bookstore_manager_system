import React, { useState, useEffect, Suspense, useRef, useCallback } from 'react';
import {
  Card,
  Form,
  Input,
  Button,
  Table,
  Space,
  InputNumber,
  Select,
  Divider,
  Row,
  Col,
  Typography,
  message,
  Modal,
  Descriptions,
  Tag,
  AutoComplete,
  Result,
  Spin,
  Checkbox,
  Empty,
  Drawer,
  Badge,
  Alert,
  Tooltip,
  Tabs,
  List,
  Avatar,
  Radio
} from 'antd';
import { DeleteOutlined, PlusOutlined, SearchOutlined, ShoppingCartOutlined, QuestionCircleOutlined, BookOutlined, MinusOutlined, CheckCircleOutlined, UserOutlined, WalletOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { Product } from '../../types/product';
import { Member } from '../../types/member';
import { ProductService } from '../../services/product.service';
import { MemberService } from '../../services/member.service';
import { SaleService } from '../../services/sale.service';
import { formatAmount } from '../../utils/format';
import { BreadcrumbNav } from '../../components/BreadcrumbNav';
import { AuthService } from '../../services/auth.service';
import eventBus, { EventTypes } from '../../utils/eventBus';

const { Option } = Select;
const { Title, Text } = Typography;

interface CartItem {
  product: Product;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  discountAmount: number;
  actualPrice: number;
}

// 添加自定义防抖hook
const useDebounce = (value: boolean, delay: number) => {
  const [debouncedValue, setDebouncedValue] = useState(value);
  
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    
    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);
  
  return debouncedValue;
};

// 添加一个新的内部组件用于处理购物车按钮的悬停效果
const CartActionButton: React.FC<{
  product: Product;
  cartItem: CartItem;
  updateQuantity: (productId: number, quantity: number) => void;
}> = ({ product, cartItem, updateQuantity }) => {
  const [isMouseOver, setIsMouseOver] = useState(false);
  // 使用防抖函数处理悬停状态，减少状态快速切换
  const isHovering = useDebounce(isMouseOver, 100);
  
  // 使用样式提升悬停检测区域
  const containerStyle = {
    display: 'inline-block',
    padding: '8px',  // 增加padding扩大悬停检测区域
    margin: '-8px',  // 使用负margin抵消padding对布局的影响
    borderRadius: '4px',
    transition: 'all 0.2s ease-in-out'
  };
  
  // 添加动画相关的样式
  const animationStyles = `
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(5px); }
      to { opacity: 1; transform: translateY(0); }
    }
    
    @keyframes fadeOut {
      from { opacity: 1; transform: translateY(0); }
      to { opacity: 0; transform: translateY(5px); }
    }
    
    .cart-button-controls {
      animation: fadeIn 0.2s ease-in-out;
      display: flex;
      align-items: center;
      justify-content: space-between;
      min-width: 100px;
    }
    
    .cart-button-added {
      animation: fadeIn 0.2s ease-in-out;
    }
  `;
  
  // 计算已添加按钮和加减控件应该有相同的宽度
  const buttonWidth = 120;
  
  return (
    <>
      <style>{animationStyles}</style>
      <div 
        onMouseEnter={() => setIsMouseOver(true)}
        onMouseLeave={() => setIsMouseOver(false)}
        style={containerStyle}
      >
        {isHovering ? (
          <div className="cart-button-controls" style={{ width: `${buttonWidth}px` }}>
            <Button 
              type="default"
              size="small"
              onClick={(e) => {
                e.stopPropagation();
                updateQuantity(product.id, Math.max(0, cartItem.quantity - 1));
              }}
            >
              <MinusOutlined />
            </Button>
            <span style={{ margin: '0 8px', fontWeight: 'bold', minWidth: '30px', textAlign: 'center' }}>{cartItem.quantity}</span>
            <Button 
              type="default"
              size="small"
              onClick={(e) => {
                e.stopPropagation();
                updateQuantity(product.id, cartItem.quantity + 1);
              }}
              disabled={product.stock <= cartItem.quantity}
            >
              <PlusOutlined />
            </Button>
          </div>
        ) : (
          <div className="cart-button-added" style={{ width: `${buttonWidth}px` }}>
            <Button 
              type="default"
              icon={<ShoppingCartOutlined />}
              style={{
                backgroundColor: '#f6ffed',
                borderColor: '#52c41a',
                color: '#52c41a',
                width: '100%'
              }}
            >
              已添加 ({cartItem.quantity})
            </Button>
          </div>
        )}
      </div>
    </>
  );
};

const SaleCreate: React.FC = () => {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [searchText, setSearchText] = useState('');
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [memberSearchText, setMemberSearchText] = useState('');
  const [confirmModalVisible, setConfirmModalVisible] = useState(false);
  const [successModalVisible, setSuccessModalVisible] = useState(false);
  const [useBalance, setUseBalance] = useState(false);
  const [usedBalance, setUsedBalance] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [cartDrawerVisible, setCartDrawerVisible] = useState(false);
  const [productPageSize, setProductPageSize] = useState<number>(8);
  const [tableKey, setTableKey] = useState<number>(0);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>('cash');

  // 移除未使用的状态变量
  const [createdSale, setCreatedSale] = useState<any>(null);

  // 初始化表单值
  useEffect(() => {
    form.setFieldsValue({
      paymentMethod: selectedPaymentMethod
    });
  }, [form, selectedPaymentMethod]);

  // 检查登录状态
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      message.error('请先登录');
      navigate('/login');
    }
  }, [navigate]);

  // 计算总金额、折扣金额和实际金额
  const totalAmount = cartItems.reduce((sum, item) => sum + item.totalPrice, 0);
  const discountAmount = cartItems.reduce((sum, item) => sum + item.discountAmount, 0);
  const actualAmount = totalAmount - discountAmount;
  
  // 应付金额（实际金额减去使用的余额）
  const amountToPay = Math.max(0, actualAmount - usedBalance);
  
  // 实付金额（显示用）- 应该始终显示实际金额，即使全部用余额支付
  const finalAmount = actualAmount;

  // 加载商品列表
  useEffect(() => {
    const loadProducts = async () => {
      try {
        setLoading(true);
        const data = await ProductService.getAll();
        setProducts(data.filter(p => p.status === 'active' && p.stock > 0));
      } catch (error) {
        console.error('加载商品失败:', error);
        message.error('加载商品失败');
      } finally {
        setLoading(false);
      }
    };
    loadProducts();
  }, []);

  // 搜索商品
  const handleSearch = async () => {
    if (!searchText.trim()) {
      message.warning('请输入搜索内容');
      return;
    }

    setLoading(true);
    try {
      const data = await ProductService.search(searchText);
      setProducts(data.filter(p => p.status === 'active' && p.stock > 0));
      // 保持当前分页设置，无需重置页码
    } catch (error) {
      console.error('搜索商品失败:', error);
      message.error('搜索商品失败');
    } finally {
      setLoading(false);
    }
  };

  // 显示全部商品
  const handleShowAll = async () => {
    setLoading(true);
    try {
      const data = await ProductService.getAll();
      setProducts(data.filter(p => p.status === 'active' && p.stock > 0));
      setSearchText('');
      // 保持当前分页设置，无需重置页码
    } catch (error) {
      console.error('加载商品失败:', error);
      message.error('加载商品失败');
    } finally {
      setLoading(false);
    }
  };

  // 搜索会员
  const handleMemberSearch = async (value: string) => {
    if (value.length < 2) return;
    
    try {
      const data = await MemberService.search(value);
      
      // 只显示状态正常的会员，前端再次过滤确保安全
      setMembers(data.filter((m: Member) => m.status === 'normal'));
    } catch (error) {
      console.error('搜索会员失败:', error);
    }
  };

  // 选择会员
  const handleMemberSelect = async (value: string) => {
    try {
      const memberId = parseInt(value);
      const member = await MemberService.getMember(memberId);
      setSelectedMember(member);
      
      // 在表单中设置会员ID
      form.setFieldsValue({ memberId: member.id });
      
      // 设置搜索框显示为会员手机号
      setMemberSearchText(member.phone || '');
      
      // 重新计算购物车中商品的折扣
      if (member && member.group) {
        const discount = member.group.discount;
        const updatedCartItems = cartItems.map(item => ({
          ...item,
          discountAmount: parseFloat((item.totalPrice * (1 - discount)).toFixed(2)),
          actualPrice: parseFloat((item.totalPrice * discount).toFixed(2))
        }));
        setCartItems(updatedCartItems);
      }
    } catch (error) {
      console.error('获取会员信息失败:', error);
      message.error('获取会员信息失败');
    }
  };

  // 处理会员查询文本变化
  const handleMemberSearchTextChange = (value: string) => {
    setMemberSearchText(value);
    // 如果清空了查询框，也清空会员信息
    if (!value) {
      setSelectedMember(null);
      
      // 重置购物车中的折扣
      const updatedCartItems = cartItems.map(item => ({
        ...item,
        discountAmount: 0,
        actualPrice: item.totalPrice
      }));
      setCartItems(updatedCartItems);
    }
  };

  // 添加商品到购物车
  const addToCart = (product: Product) => {
    // 检查库存
    if (product.stock <= 0) {
      message.error(`${product.name} 库存不足`);
      return;
    }

    // 检查是否已在购物车中
    const existingItem = cartItems.find(item => item.product.id === product.id);
    if (existingItem) {
      // 如果已在购物车中，增加数量
      if (existingItem.quantity >= product.stock) {
        message.warning(`${product.name} 库存不足，无法继续添加`);
        return;
      }

      const updatedQuantity = existingItem.quantity + 1;
      const updatedTotalPrice = product.price * updatedQuantity;
      
      let discountAmount = 0;
      let actualPrice = updatedTotalPrice;
      
      // 如果有会员，计算折扣
      if (selectedMember && selectedMember.group) {
        discountAmount = parseFloat((updatedTotalPrice * (1 - selectedMember.group.discount)).toFixed(2));
        actualPrice = parseFloat((updatedTotalPrice * selectedMember.group.discount).toFixed(2));
      }

      const updatedCartItems = cartItems.map(item => 
        item.product.id === product.id 
          ? { 
              ...item, 
              quantity: updatedQuantity, 
              totalPrice: updatedTotalPrice,
              discountAmount,
              actualPrice
            } 
          : item
      );
      
      setCartItems(updatedCartItems);
    } else {
      // 如果不在购物车中，添加新项目
      let discountAmount = 0;
      let actualPrice = product.price;
      
      // 如果有会员，计算折扣
      if (selectedMember && selectedMember.group) {
        discountAmount = parseFloat((product.price * (1 - selectedMember.group.discount)).toFixed(2));
        actualPrice = parseFloat((product.price * selectedMember.group.discount).toFixed(2));
      }

      const newItem: CartItem = {
        product,
        quantity: 1,
        unitPrice: product.price,
        totalPrice: product.price,
        discountAmount,
        actualPrice
      };
      
      setCartItems([...cartItems, newItem]);
    }
  };

  // 更新购物车中商品数量
  const updateQuantity = (productId: number, quantity: number) => {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    if (quantity <= 0) {
      // 如果数量为0或负数，从购物车中移除
      setCartItems(cartItems.filter(item => item.product.id !== productId));
      return;
    }

    if (quantity > product.stock) {
      message.warning(`${product.name} 库存不足，最多可添加 ${product.stock} 件`);
      quantity = product.stock;
    }

    const updatedTotalPrice = product.price * quantity;
    
    let discountAmount = 0;
    let actualPrice = updatedTotalPrice;
    
    // 如果有会员，计算折扣
    if (selectedMember && selectedMember.group) {
      discountAmount = parseFloat((updatedTotalPrice * (1 - selectedMember.group.discount)).toFixed(2));
      actualPrice = parseFloat((updatedTotalPrice * selectedMember.group.discount).toFixed(2));
    }

    const updatedCartItems = cartItems.map(item => 
      item.product.id === productId 
        ? { 
            ...item, 
            quantity, 
            totalPrice: updatedTotalPrice,
            discountAmount,
            actualPrice
          } 
        : item
    );
    
    setCartItems(updatedCartItems);
  };

  // 从购物车中移除商品
  const removeFromCart = (productId: number) => {
    setCartItems(cartItems.filter(item => item.product.id !== productId));
  };

  // 处理余额支付变更
  const handleBalanceChange = (checked: boolean) => {
    setUseBalance(checked);
    if (!checked) {
      // 取消使用余额
      setUsedBalance(0);
      // 当取消使用余额时，恢复默认支付方式为现金
      form.setFieldsValue({ paymentMethod: 'cash' });
      // 强制更新selectedPaymentMethod状态，以确保界面同步更新
      setSelectedPaymentMethod('cash');
    } else if (selectedMember) {
      // 默认使用全部余额，但不超过实际金额
      const maxBalance = Math.min(selectedMember.balance, actualAmount);
      setUsedBalance(parseFloat(maxBalance.toFixed(2)));
      
      // 如果余额不足以支付全部金额，需要选择其他支付方式
      if (maxBalance < actualAmount) {
        // 不修改支付方式，让用户自行选择，但默认为现金
        form.setFieldsValue({ paymentMethod: 'cash' });
        setSelectedPaymentMethod('cash');
      } else {
        // 余额足够，自动设置为余额支付，但不在表单中显示
        // 在内部状态中保存支付方式为'balance'，但不更新表单显示
        setSelectedPaymentMethod('balance');
        form.setFieldsValue({ paymentMethod: 'balance' });
      }
    }
  };

  // 处理使用余额金额变更
  const handleUsedBalanceChange = (value: number | null) => {
    if (value === null) {
      setUsedBalance(0);
      return;
    }

    if (!selectedMember) return;

    // 确保不超过会员余额和实际金额
    const maxBalance = Math.min(selectedMember.balance, actualAmount);
    if (value > maxBalance) {
      message.warning(`最多可使用余额 ${formatAmount(maxBalance)}`);
      setUsedBalance(maxBalance);
    } else {
      setUsedBalance(value);
      
      // 根据当前余额使用情况更新支付方式
      // 如果余额足够全额支付，自动设置为余额支付
      if (value >= actualAmount) {
        setSelectedPaymentMethod('balance');
        form.setFieldsValue({ paymentMethod: 'balance' });
      } else if (selectedPaymentMethod === 'balance') {
        // 如果余额不足全额支付，且之前选择了余额支付，则改为现金支付
        setSelectedPaymentMethod('cash');
        form.setFieldsValue({ paymentMethod: 'cash' });
      }
    }
  };

  // 提交订单
  const handleSubmit = (values: any) => {
    if (cartItems.length === 0) {
      message.error('请至少添加一件商品');
      return;
    }

    // 检查支付方式和余额使用情况
    const paymentMethod = values.paymentMethod;
    if (useBalance && usedBalance > 0 && amountToPay > 0 && paymentMethod === 'balance') {
      message.error('余额不足，请选择其他支付方式支付剩余金额');
      return;
    }

    setConfirmModalVisible(true);
  };

  // 确认提交订单
  const handleConfirmSubmit = async () => {
    if (cartItems.length === 0) return;

    setLoading(true);
    try {
      // 获取当前选择的支付方式
      let paymentMethod = form.getFieldValue('paymentMethod');
      
      // 当会员选择使用余额且余额足够全额支付时，一定使用余额支付
      if (selectedMember && useBalance && usedBalance >= actualAmount) {
        paymentMethod = 'balance';
        console.log('余额足够支付全部金额，自动设置支付方式为余额支付');
      }
      
      console.log('提交订单前获取的支付方式:', paymentMethod);
      const remark = form.getFieldValue('remark');

      // 检查是否选择了支付方式
      if (!paymentMethod) {
        message.error('请选择支付方式');
        setLoading(false);
        return;
      }

      // 检查支付方式和余额使用情况
      if (selectedMember && useBalance && usedBalance > 0 && amountToPay > 0 && paymentMethod === 'balance') {
        message.error('余额不足，请选择其他支付方式支付剩余金额');
        setLoading(false);
        return;
      }

      const saleData = {
        memberId: selectedMember?.id || null,
        items: cartItems.map(item => ({
          productId: item.product.id,
          quantity: item.quantity
        })),
        paymentMethod,
        usedBalance: (selectedMember && useBalance) ? usedBalance : 0,
        remark
      };

      console.log('向后端提交的订单数据:', saleData);

      const result = await SaleService.create(saleData);
      console.log('后端返回的订单数据:', result);
      
      // 发布销售完成事件，通知其他组件刷新数据
      eventBus.publish(EventTypes.SALE_COMPLETED, result.id);
      // 同时通知刷新仪表盘数据
      eventBus.publish(EventTypes.DASHBOARD_REFRESH);
      // 如果有会员，可能影响会员积分和余额，通知刷新相关数据
      if (selectedMember) {
        eventBus.publish(EventTypes.MEMBER_STATUS_CHANGED, selectedMember.id);
      }
      
      setCreatedSale(result);
      setConfirmModalVisible(false);
      setSuccessModalVisible(true);
    } catch (error) {
      console.error('创建销售订单失败:', error);
      message.error('创建销售订单失败');
    } finally {
      setLoading(false);
    }
  };

  // 商品列表列定义
  const productColumns = [
    {
      title: '商品编码',
      dataIndex: ['code'],
      key: 'code',
      width: '10%',
    },
    {
      title: '商品名称',
      dataIndex: 'name',
      key: 'name',
      width: '25%',
      render: (name: string, record: Product) => (
        <div>
          <div style={{ fontWeight: 'bold' }}>{name}</div>
          <div style={{ fontSize: '12px', color: '#999' }}>
            {record.author && `作者：${record.author}`}
            {record.publisher && ` | 出版社：${record.publisher}`}
          </div>
        </div>
      )
    },
    {
      title: '分类',
      dataIndex: 'category',
      key: 'category',
      width: '10%',
      render: (category: string) => {
        const categories: Record<string, {text: string}> = {
          'literature': {text: '文学'},
          'technology': {text: '科技'},
          'education': {text: '教育'},
          'economics': {text: '经管'},
          'life': {text: '生活'},
          'other': {text: '其他'}
        };
        const { text } = categories[category] || {text: category};
        return <span>{text}</span>;
      }
    },
    {
      title: '单价',
      dataIndex: 'price',
      key: 'price',
      width: '10%',
      render: (price: number) => (
        <span style={{ color: '#f50', fontWeight: 'bold' }}>{formatAmount(price)}</span>
      )
    },
    {
      title: '库存',
      dataIndex: 'stock',
      key: 'stock',
      width: '10%',
      render: (stock: number, record: Product) => {
        // 计算实际显示的库存，减去购物车中的数量
        const cartItem = cartItems.find(item => item.product.id === record.id);
        const cartQuantity = cartItem ? cartItem.quantity : 0;
        const availableStock = stock - cartQuantity;
        
        let color = 'green';
        let text = '充足';
        
        if (availableStock <= 5) {
          color = 'red';
          text = '紧张';
        } else if (availableStock <= 20) {
          color = 'orange';
          text = '适中';
        }
        
        return (
          <Space>
            <Badge count={availableStock} showZero style={{ backgroundColor: availableStock > 0 ? '#52c41a' : '#ff4d4f' }} />
            <Tag color={color}>{text}</Tag>
          </Space>
        );
      }
    },
    {
      title: '操作',
      key: 'action',
      width: '15%',
      render: (_: any, record: Product) => {
        const isInCart = cartItems.some(item => item.product.id === record.id);
        const cartItem = cartItems.find(item => item.product.id === record.id);
        
        if (isInCart && cartItem) {
          return (
            <CartActionButton 
              product={record} 
              cartItem={cartItem} 
              updateQuantity={updateQuantity} 
            />
          );
        }
        
        return (
          <Button 
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => addToCart(record)}
            disabled={record.stock <= 0}
          >
            添加
          </Button>
        );
      },
    },
  ];

  // 购物车列表列定义
  const cartColumns = [
    {
      title: '商品名称',
      dataIndex: ['product', 'name'],
      key: 'name',
      width: '30%',
      ellipsis: true
    },
    {
      title: '单价',
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      width: '15%',
      render: (price: number) => formatAmount(price)
    },
    {
      title: '数量',
      dataIndex: 'quantity',
      key: 'quantity',
      width: '15%',
      render: (_: any, record: CartItem) => (
        <div className="quantity-control">
          <Button
            type="default"
            size="small"
            icon={<MinusOutlined />}
            onClick={() => updateQuantity(record.product.id, Math.max(1, record.quantity - 1))}
          />
          <span className="quantity-value">{record.quantity}</span>
          <Button
            type="default"
            size="small"
            icon={<PlusOutlined />}
            onClick={() => updateQuantity(record.product.id, record.quantity + 1)}
            disabled={record.product.stock <= record.quantity}
          />
        </div>
      )
    },
    {
      title: '金额',
      dataIndex: 'totalPrice',
      key: 'totalPrice',
      width: '15%',
      render: (price: number) => formatAmount(price)
    },
    {
      title: '折扣',
      dataIndex: 'discountAmount',
      key: 'discountAmount',
      width: '15%',
      render: (amount: number) => amount > 0 ? formatAmount(amount) : '-'
    },
    {
      title: '操作',
      key: 'action',
      width: '10%',
      render: (_: any, record: CartItem) => (
        <Button 
          danger 
          icon={<DeleteOutlined />} 
          onClick={() => removeFromCart(record.product.id)}
          size="small"
        />
      ),
    },
  ];

  const handleCategoryFilter = (value: string | null) => {
    setCategoryFilter(value);
  };

  // 修改商品列表的过滤逻辑
  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchText.toLowerCase()) ||
      p.code.toLowerCase().includes(searchText.toLowerCase());
    const matchesCategory = !categoryFilter || p.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  // 处理商品表格分页变化
  const handleProductTableChange = (pagination: any, filters: any, sorter: any) => {
    console.log('分页变化:', pagination);
    
    // 更新当前页码大小状态
    if (pagination.pageSize !== productPageSize) {
      setProductPageSize(pagination.pageSize);
      console.log('每页显示记录数已更改为:', pagination.pageSize);
      
      // 存储用户的分页偏好到localStorage
      try {
        localStorage.setItem('productPageSize', String(pagination.pageSize));
      } catch (e) {
        console.error('无法保存分页设置:', e);
      }
    }
  };

  // 在组件加载时恢复用户的分页偏好
  useEffect(() => {
    try {
      const savedPageSize = localStorage.getItem('productPageSize');
      if (savedPageSize) {
        const parsedSize = Number(savedPageSize);
        if (!isNaN(parsedSize) && parsedSize > 0) {
          setProductPageSize(parsedSize);
          console.log('已从本地存储恢复分页设置:', parsedSize);
        }
      }
    } catch (e) {
      console.error('无法恢复分页设置:', e);
    }
  }, []);

  // 添加一个useEffect钩子，监听产品列表变化，确保在数据加载完成后保持分页设置
  useEffect(() => {
    // 当products数组变化时，使用唯一key强制Table组件更新但保持分页设置
    console.log(`产品列表已更新，共 ${products.length} 个产品`);
    setTableKey(prev => prev + 1);
  }, [products]);

  // 添加组件挂载后的副作用
  useEffect(() => {
    // 创建固定购物车按钮
    const createFixedCartButton = () => {
      // 检查是否已存在固定按钮，避免重复创建
      if (document.getElementById('fixed-cart-button')) return;
      
      // 创建固定购物车按钮的容器
      const fixedCartBtn = document.createElement('div');
      fixedCartBtn.id = 'fixed-cart-button';
      fixedCartBtn.style.position = 'fixed';
      fixedCartBtn.style.right = '30px';
      fixedCartBtn.style.bottom = '100px';
      fixedCartBtn.style.zIndex = '1000';
      fixedCartBtn.style.display = 'flex';
      fixedCartBtn.style.flexDirection = 'column';
      fixedCartBtn.style.alignItems = 'center';
      fixedCartBtn.style.transition = 'all 0.3s ease-in-out, transform 0.5s cubic-bezier(0.68, -0.55, 0.27, 1.55)';
      
      // 添加购物车按钮HTML，使用更浅的颜色和调整徽章位置
      fixedCartBtn.innerHTML = `
        <div class="fixed-cart-badge" style="position: absolute; top: -12px; right: -12px; background: #ff4d4f; color: white; border-radius: 12px; min-width: 24px; height: 24px; display: flex; justify-content: center; align-items: center; font-size: 13px; font-weight: bold; box-shadow: 0 2px 5px rgba(0,0,0,0.2); transform: scale(0); transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1); z-index: 2;">${cartItems.reduce((sum, item) => sum + item.quantity, 0)}</div>
        <button class="fixed-cart-button" style="width: 65px; height: 65px; border-radius: 12px; display: flex; justify-content: center; align-items: center; background: linear-gradient(145deg, #40a9ff, #1890ff); border: none; color: white; cursor: pointer; box-shadow: 0 4px 12px rgba(24, 144, 255, 0.3); transition: all 0.3s ease;">
          <svg viewBox="0 0 24 24" width="30" height="30" fill="white">
            <path d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49c.08-.14.12-.31.12-.48 0-.55-.45-1-1-1H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z"/>
          </svg>
        </button>
        <div style="margin-top: 8px; background-color: rgba(255,255,255,0.95); padding: 4px 10px; border-radius: 5px; box-shadow: 0 2px 6px rgba(0,0,0,0.1); font-weight: bold; font-size: 14px; color: #1890ff;">购物车</div>
      `;
      
      // 添加点击事件
      fixedCartBtn.addEventListener('click', () => {
        setCartDrawerVisible(true);
        
        // 添加点击动画效果
        const button = fixedCartBtn.querySelector('.fixed-cart-button') as HTMLElement;
        if (button) {
          button.style.transform = 'scale(0.92)';
          setTimeout(() => {
            button.style.transform = 'scale(1)';
          }, 150);
        }
      });
      
      // 添加悬停效果
      fixedCartBtn.addEventListener('mouseenter', () => {
        const button = fixedCartBtn.querySelector('.fixed-cart-button') as HTMLElement;
        if (button) {
          button.style.boxShadow = '0 6px 16px rgba(24, 144, 255, 0.5)';
          button.style.transform = 'translateY(-5px)';
          // 更浅的悬停颜色
          button.style.background = 'linear-gradient(145deg, #69c0ff, #40a9ff)';
        }
      });
      
      fixedCartBtn.addEventListener('mouseleave', () => {
        const button = fixedCartBtn.querySelector('.fixed-cart-button') as HTMLElement;
        if (button) {
          button.style.boxShadow = '0 4px 12px rgba(24, 144, 255, 0.3)';
          button.style.transform = 'translateY(0)';
          // 恢复原始渐变色
          button.style.background = 'linear-gradient(145deg, #40a9ff, #1890ff)';
        }
      });
      
      // 将按钮添加到body
      document.body.appendChild(fixedCartBtn);
      
      // 添加初始动画
      setTimeout(() => {
        fixedCartBtn.style.transform = 'scale(1)';
        const badge = fixedCartBtn.querySelector('.fixed-cart-badge') as HTMLElement;
        if (badge && cartItems.length > 0) {
          badge.style.transform = 'scale(1)';
        }
      }, 100);
    };

    // 创建固定购物车按钮
    createFixedCartButton();

    // 更新购物车数量显示
    const updateCartBadge = () => {
      const badge = document.querySelector('.fixed-cart-badge') as HTMLElement;
      const fixedCartBtn = document.getElementById('fixed-cart-button') as HTMLElement;
      
      if (badge) {
        const itemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
        badge.textContent = itemCount.toString();
        
        if (itemCount > 0) {
          // 添加动画效果
          badge.style.transform = 'scale(0)';
          setTimeout(() => {
            badge.style.transform = 'scale(1.2)';
            setTimeout(() => {
              badge.style.transform = 'scale(1)';
            }, 150);
          }, 10);
        } else {
          badge.style.transform = 'scale(0)';
        }
      }
      
      // 如果购物车抽屉打开，隐藏按钮
      if (fixedCartBtn) {
        if (cartDrawerVisible) {
          fixedCartBtn.style.opacity = '0';
          fixedCartBtn.style.transform = 'scale(0.8) translateX(50px)';
          fixedCartBtn.style.pointerEvents = 'none';
        } else {
          fixedCartBtn.style.opacity = '1';
          fixedCartBtn.style.transform = 'scale(1) translateX(0)';
          fixedCartBtn.style.pointerEvents = 'auto';
          
          // 添加入场动画
          const button = fixedCartBtn.querySelector('.fixed-cart-button') as HTMLElement;
          if (button) {
            button.style.transform = 'scale(1.05)';
            setTimeout(() => {
              button.style.transform = 'scale(1)';
            }, 200);
          }
        }
      }
    };

    // 每次购物车商品变化时更新数量显示
    updateCartBadge();
    
    // 监听购物车抽屉状态变化
    const drawerStatusCheck = () => {
      updateCartBadge();
    };
    
    // 添加抽屉状态变化监听
    drawerStatusCheck();

    // 组件卸载时移除固定按钮
    return () => {
      const fixedCartBtn = document.getElementById('fixed-cart-button');
      if (fixedCartBtn) {
        document.body.removeChild(fixedCartBtn);
      }
    };
  }, [cartItems, cartDrawerVisible, setCartDrawerVisible]);

  // 在确认订单时设置表单字段
  const showConfirmModal = () => {
    // 确保表单有正确的支付方式
    form.setFieldsValue({
      paymentMethod: selectedPaymentMethod,
    });
    setCartDrawerVisible(false);
    setConfirmModalVisible(true);
  };

  return (
    <>
      <style>
        {`
          .sale-create-container {
            padding: 24px;
            background: #f0f2f5;
            min-height: 100vh;
          }

          .sale-create-card {
            box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
          }

          .member-info-card {
            background: #fff;
            border-radius: 8px;
            margin-bottom: 16px;
          }

          .member-detail-card {
            background: #f8f9fa;
            border-radius: 8px;
          }

          .member-name {
            font-size: 18px;
            font-weight: 500;
            color: #1f1f1f;
            margin-bottom: 8px;
          }

          .member-level {
            display: flex;
            align-items: center;
            gap: 8px;
            margin-bottom: 8px;
          }

          .discount-rate {
            color: #666;
            font-size: 14px;
          }

          .member-balance {
            display: flex;
            align-items: center;
            gap: 8px;
          }

          .member-balance .label {
            color: #666;
          }

          .member-balance .value {
            font-size: 16px;
            font-weight: 500;
            color: #1890ff;
          }

          .member-stats-card {
            background: #fff;
            border-radius: 8px;
          }

          .stat-item {
            text-align: center;
            padding: 8px;
          }

          .stat-label {
            color: #666;
            font-size: 14px;
            margin-bottom: 4px;
          }

          .stat-value {
            color: #1f1f1f;
            font-size: 16px;
            font-weight: 500;
          }

          .product-search-card {
            background: #fff;
            border-radius: 8px;
            margin-top: 16px;
          }

          .cart-trigger {
            display: none; /* 隐藏原有的购物车按钮 */
          }

          .cart-drawer-content {
            display: flex;
            flex-direction: column;
            height: 100%;
            padding: 0;
          }

          .cart-items-container {
            flex: 1;
            overflow-y: auto;
            padding: 16px;
            background: #f8f9fa;
          }

          .cart-item {
            background: white;
            border-radius: 8px;
            padding: 12px;
            margin-bottom: 12px;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
            transition: all 0.3s;
          }
          
          .cart-item:hover {
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
          }

          .cart-item-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-bottom: 8px;
          }

          .cart-item-title {
            font-weight: 500;
            flex: 1;
            margin-right: 16px;
          }

          .cart-item-subtitle {
            color: #666;
            font-size: 12px;
            margin-top: 4px;
          }

          .cart-item-price {
            text-align: right;
          }

          .cart-item-controls {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-top: 8px;
          }

          .cart-summary {
            background: white;
            padding: 16px;
            border-top: 1px solid #f0f0f0;
          }

          .cart-summary-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 8px;
          }

          .cart-summary-label {
            color: #666;
          }

          .cart-summary-value {
            font-weight: 500;
          }

          .cart-summary-total {
            margin-top: 16px;
            padding-top: 16px;
            border-top: 1px dashed #f0f0f0;
          }

          .cart-actions {
            padding: 16px;
            background: white;
            border-top: 1px solid #f0f0f0;
          }
          
          /* 添加的新样式 */
          .cart-item-row {
            background-color: #f6ffed;
          }
          
          .cart-item-row:hover td {
            background-color: #e6f7ff !important;
          }
          
          .ant-table-row-selected td {
            background-color: #e6f7ff !important;
          }

          /* 添加购物车数量控制相关样式 */
          .cart-item-quantity-control {
            display: flex;
            align-items: center;
          }
          
          .cart-item-quantity-control .quantity-value {
            margin: 0 8px;
            font-weight: bold;
            min-width: 30px;
            text-align: center;
          }
        `}
      </style>
      <div className="sales-create-page">
        <BreadcrumbNav items={[
          {
            path: '/',
            name: '首页'
          },
          {
            path: '/sales',
            name: '订单管理'
          },
          {
            path: '/create',
            name: '创建订单'
          }
        ]} />
        <Card
          title={
            <Space>
              <ShoppingCartOutlined />
              <span>创建销售订单</span>
            </Space>
          }
          className="sale-create-card"
        >
          <Form form={form} layout="vertical" name="saleCreateForm">
            <Row gutter={24}>
              <Col span={24}>
                <div className="section-header">
                  <Title level={5}>会员信息</Title>
                  {!selectedMember && <Text type="secondary">非会员购买无法获得积分和折扣</Text>}
                </div>
                
                <Form.Item name="memberId" label="会员" required={false} hidden>
                  <Input />
                </Form.Item>
                <Form.Item label="会员" required={false}>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <AutoComplete
                      value={memberSearchText}
                      options={members.map(member => ({
                        value: member.id.toString(),
                        label: `${member.name} (${member.phone})`,
                        key: member.id.toString()
                      }))}
                      onSearch={handleMemberSearch}
                      onChange={handleMemberSearchTextChange}
                      onSelect={handleMemberSelect}
                      placeholder="输入会员手机号或姓名搜索（可选）"
                      style={{ width: '100%' }}
                    />
                    {memberSearchText && (
                      <Button 
                        icon={<DeleteOutlined />} 
                        onClick={() => {
                          setMemberSearchText('');
                          setSelectedMember(null);
                          // 重置购物车中的折扣
                          const updatedCartItems = cartItems.map(item => ({
                            ...item,
                            discountAmount: 0,
                            actualPrice: item.totalPrice
                          }));
                          setCartItems(updatedCartItems);
                          setUseBalance(false);
                          setUsedBalance(0);
                        }}
                        title="清除会员"
                      />
                    )}
                  </div>
                </Form.Item>

                {selectedMember && (
                  <Row gutter={[16, 16]}>
                    <Col span={8}>
                      <Card size="small" className="member-detail-card">
                        <Space direction="vertical" style={{ width: '100%' }}>
                          <div className="member-name">{selectedMember.name}</div>
                          <div className="member-level">
                            <Tag color="blue">{selectedMember.group?.name || '普通会员'}</Tag>
                            <span className="discount-rate">
                              折扣率: {(selectedMember.group?.discount || 1) * 100}%
                            </span>
                          </div>
                          <div className="member-balance">
                            <span className="label">余额:</span>
                            <span className="value">{formatAmount(selectedMember.balance)}</span>
                          </div>
                        </Space>
                      </Card>
                    </Col>
                    <Col span={16}>
                      <Card size="small" className="member-stats-card">
                        <Row gutter={16}>
                          <Col span={8}>
                            <div className="stat-item">
                              <div className="stat-label">手机号</div>
                              <div className="stat-value">{selectedMember.phone}</div>
                            </div>
                          </Col>
                          <Col span={8}>
                            <div className="stat-item">
                              <div className="stat-label">积分</div>
                              <div className="stat-value">{selectedMember.points || 0}</div>
                            </div>
                          </Col>
                          <Col span={8}>
                            <div className="stat-item">
                              <div className="stat-label">注册时间</div>
                              <div className="stat-value">
                                {new Date(selectedMember.createdAt).toLocaleDateString()}
                              </div>
                            </div>
                          </Col>
                        </Row>
                      </Card>
                    </Col>
                  </Row>
                )}

                <Divider style={{ margin: '16px 0' }} />

                <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <Space>
                    <BookOutlined />
                    <Title level={5} style={{ margin: 0 }}>商品选择</Title>
                    <Tag color="blue">商品总数: {products.length}</Tag>
                  </Space>
                  <Button 
                    type="primary" 
                    icon={<ShoppingCartOutlined />}
                    onClick={() => setCartDrawerVisible(true)}
                    disabled={cartItems.length === 0}
                  >
                    购物车 ({cartItems.reduce((sum, item) => sum + item.quantity, 0)})
                  </Button>
                </div>
                
                <Space direction="vertical" style={{ width: '100%' }}>
                  <Row gutter={16} align="middle">
                    <Col flex="auto">
                      <Input
                        placeholder="输入商品名称或编码搜索"
                        value={searchText}
                        onChange={e => setSearchText(e.target.value)}
                        prefix={<SearchOutlined />}
                        allowClear
                      />
                    </Col>
                    <Col>
                      <Select
                        placeholder="商品分类"
                        style={{ width: 120 }}
                        allowClear
                        onChange={handleCategoryFilter}
                      >
                        <Option value="literature">文学</Option>
                        <Option value="technology">科技</Option>
                        <Option value="education">教育</Option>
                        <Option value="economics">经管</Option>
                        <Option value="life">生活</Option>
                      </Select>
                    </Col>
                    <Col>
                      <Button type="primary" onClick={handleSearch} icon={<SearchOutlined />}>
                        搜索
                      </Button>
                    </Col>
                    <Col>
                      <Button onClick={handleShowAll}>全部</Button>
                    </Col>
                  </Row>
                  <Table
                    key={`product-table-${tableKey}`}
                    columns={productColumns}
                    dataSource={filteredProducts}
                    rowKey="id"
                    pagination={{ 
                      pageSize: productPageSize,
                      showSizeChanger: true,
                      pageSizeOptions: ['8', '12', '24', '36'],
                      showTotal: (total) => `共 ${total} 条记录`,
                    }}
                    onChange={handleProductTableChange}
                    size="small"
                    rowClassName={(record) => cartItems.some(item => item.product.id === record.id) ? 'cart-item-row' : ''}
                    locale={{ emptyText: <Empty description="未找到商品" /> }}
                  />
                </Space>
              </Col>
            </Row>
          </Form>

          {/* 购物车抽屉 */}
          <Drawer
            title={
              <Space>
                <ShoppingCartOutlined />
                <span>购物车</span>
                {cartItems.length > 0 && (
                  <Tag color="blue">共 {cartItems.reduce((sum, item) => sum + item.quantity, 0)} 件商品</Tag>
                )}
              </Space>
            } 
            placement="right"
            width={420}
            onClose={() => setCartDrawerVisible(false)}
            open={cartDrawerVisible}
            styles={{ body: { padding: 0 } }}
          >
            <div className="cart-drawer-content">
              {cartItems.length > 0 ? (
                <>
                  <div className="cart-items-container">
                    {cartItems.map(item => (
                      <div key={item.product.id} className="cart-item">
                        <div className="cart-item-header">
                          <div className="cart-item-title">
                            {item.product.name}
                            <div className="cart-item-subtitle">
                              {item.product.author && `作者：${item.product.author}`}
                              {item.product.publisher && ` | 出版社：${item.product.publisher}`}
                            </div>
                          </div>
                          <Button 
                            type="text" 
                            danger 
                            icon={<DeleteOutlined />}
                            onClick={() => removeFromCart(item.product.id)}
                          />
                        </div>
                        <div className="cart-item-price">
                          <Space direction="vertical" align="end">
                            <Text type="secondary">单价：{formatAmount(item.unitPrice)}</Text>
                            {item.discountAmount > 0 && (
                              <Text type="danger">优惠：-{formatAmount(item.discountAmount)}</Text>
                            )}
                            <Text strong>小计：{formatAmount(item.actualPrice)}</Text>
                          </Space>
                        </div>
                        <div className="cart-item-controls">
                          <div>
                            <Text type="secondary">库存：{item.product.stock}</Text>
                          </div>
                          <div className="cart-item-quantity-control">
                            <Button
                              type="default"
                              size="small"
                              icon={<MinusOutlined />}
                              onClick={() => updateQuantity(item.product.id, Math.max(1, item.quantity - 1))}
                            />
                            <span className="quantity-value">{item.quantity}</span>
                            <Button
                              type="default"
                              size="small"
                              icon={<PlusOutlined />}
                              onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                              disabled={item.product.stock <= item.quantity}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="cart-summary">
                    <div className="cart-summary-row">
                      <span className="cart-summary-label">商品总额</span>
                      <span className="cart-summary-value">{formatAmount(totalAmount)}</span>
                    </div>
                    {discountAmount > 0 ? (
                      <div className="cart-summary-row">
                        <span className="cart-summary-label">折扣金额</span>
                        <span className="cart-summary-value" style={{ color: '#ff4d4f' }}>
                          -{formatAmount(discountAmount)}
                        </span>
                      </div>
                    ) : !selectedMember && (
                      <div className="cart-summary-row">
                        <span className="cart-summary-label">折扣金额</span>
                        <div className="discount-value-container">
                          <span>无折扣</span>
                        </div>
                      </div>
                    )}
                    {useBalance && selectedMember && (
                      <div className="cart-summary-row">
                        <span className="cart-summary-label">使用余额</span>
                        <span className="cart-summary-value" style={{ color: '#52c41a' }}>
                          -{formatAmount(usedBalance)}
                        </span>
                      </div>
                    )}
                    <div className="cart-summary-row cart-summary-total">
                      <span className="cart-summary-label">应付金额</span>
                      <Text strong style={{ fontSize: '18px', color: '#1890ff' }}>
                        {formatAmount(amountToPay)}
                      </Text>
                    </div>
                    {!selectedMember && (
                      <Alert 
                        message="非会员购买" 
                        description="当前为非会员购买，将不享受会员折扣和积分"
                        type="info" 
                        showIcon 
                        style={{ marginTop: '16px' }}
                      />
                    )}
                  </div>
                  
                  <div style={{ padding: '16px', background: 'white', borderTop: '1px solid #f0f0f0' }}>
                    <Form.Item 
                      name="remark" 
                      label="订单备注" 
                      style={{ marginBottom: '8px' }}
                    >
                      <Input.TextArea 
                        rows={2} 
                        placeholder="请输入订单备注信息（可选）" 
                        onChange={e => form.setFieldsValue({ remark: e.target.value })}
                        maxLength={200}
                        showCount
                      />
                    </Form.Item>
                  </div>
                  
                  <div className="cart-actions">
                    <Space direction="vertical" style={{ width: '100%' }} size="middle">
                      <Button
                        type="primary"
                        icon={<ShoppingCartOutlined />}
                        onClick={showConfirmModal}
                        disabled={cartItems.length === 0}
                        block
                        size="large"
                      >
                        提交订单
                      </Button>
                      <Button
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() => {
                          Modal.confirm({
                            title: '清空购物车',
                            content: '确定要清空购物车吗？',
                            onOk: () => {
                              setCartItems([]);
                              message.success('购物车已清空');
                            }
                          });
                        }}
                        block
                      >
                        清空购物车
                      </Button>
                    </Space>
                  </div>
                </>
              ) : (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="购物车是空的"
                  style={{ margin: '32px 0' }}
                >
                  <Button type="primary" onClick={() => {
                    setCartDrawerVisible(false);
                    setSearchText('');
                  }}>
                    去选购商品
                  </Button>
                </Empty>
              )}
            </div>
          </Drawer>

          {/* 购物车触发按钮 - 保留但隐藏 */}
          <div className="cart-trigger">
            <Badge 
              count={cartItems.reduce((sum, item) => sum + item.quantity, 0)} 
              offset={[-5, 5]} 
              style={{ fontSize: '16px', boxShadow: '0 2px 6px rgba(0,0,0,0.2)' }}
            >
              <Button
                type="primary"
                className="cart-trigger-button"
                onClick={() => setCartDrawerVisible(true)}
              >
                <ShoppingCartOutlined style={{ fontSize: '28px' }} />
              </Button>
            </Badge>
            <span className="cart-trigger-text">购物车</span>
          </div>

          {/* 确认订单弹窗 */}
          <Modal
            title="确认订单"
            open={confirmModalVisible}
            onOk={handleConfirmSubmit}
            onCancel={() => setConfirmModalVisible(false)}
            confirmLoading={loading}
            width={500}
          >
            <Form form={form}>
              <Space direction="vertical" style={{ width: '100%' }} size="large">
                <Descriptions column={1} bordered>
                  <Descriptions.Item label="商品数量">{cartItems.reduce((sum, item) => sum + item.quantity, 0)} 件</Descriptions.Item>
                  <Descriptions.Item label="商品总额">{formatAmount(totalAmount)}</Descriptions.Item>
                  {discountAmount > 0 && (
                    <Descriptions.Item label="折扣金额">{formatAmount(discountAmount)}</Descriptions.Item>
                  )}
                  <Descriptions.Item label="实付金额">
                    <Text strong>{formatAmount(finalAmount)}</Text>
                  </Descriptions.Item>
                  {selectedMember && useBalance && usedBalance > 0 && (
                    <>
                      <Descriptions.Item label="使用余额">{formatAmount(usedBalance)}</Descriptions.Item>
                      <Descriptions.Item label="应付金额">
                        <Text type={amountToPay === 0 ? "success" : undefined}>{formatAmount(amountToPay)}</Text>
                      </Descriptions.Item>
                    </>
                  )}
                  {!selectedMember && (
                    <Descriptions.Item label="客户类型">
                      <Tag color="default">非会员</Tag>
                    </Descriptions.Item>
                  )}
                </Descriptions>

                {/* 支付方式根据余额使用情况显示或隐藏 */}
                {!(selectedMember && useBalance && amountToPay === 0) && (
                  <Form.Item name="paymentMethod" label="支付方式" required>
                    <Select 
                      placeholder="选择支付方式" 
                      onChange={(value) => {
                        console.log('支付方式变更为:', value);
                        setSelectedPaymentMethod(value);
                      }}
                    >
                      <Option value="cash">现金</Option>
                      <Option value="card">银行卡</Option>
                      <Option value="wechat">微信</Option>
                      <Option value="alipay">支付宝</Option>
                    </Select>
                  </Form.Item>
                )}

                {/* 订单备注输入框，始终显示 */}
                <Form.Item name="remark" label="订单备注">
                  <Input.TextArea 
                    rows={2} 
                    placeholder="请输入订单备注信息（可选）" 
                    maxLength={200}
                    showCount
                    defaultValue={form.getFieldValue('remark')}
                    onChange={(e) => form.setFieldsValue({ remark: e.target.value })}
                  />
                </Form.Item>

                {selectedMember && selectedMember.balance > 0 && (
                  <Space>
                    <Checkbox 
                      checked={useBalance}
                      onChange={(e) => handleBalanceChange(e.target.checked)}
                    >
                      使用余额
                    </Checkbox>
                    {useBalance && (
                      <InputNumber
                        min={0}
                        max={Math.min(selectedMember.balance, actualAmount)}
                        value={usedBalance}
                        onChange={handleUsedBalanceChange}
                        formatter={value => `¥ ${value}`}
                        disabled={amountToPay === 0}
                      />
                    )}
                  </Space>
                )}
              </Space>
            </Form>
          </Modal>

          {/* 订单成功弹窗 */}
          <Modal
            title="订单创建成功"
            open={successModalVisible}
            footer={[
              <Button key="view" type="primary" onClick={() => navigate(`/sales/${createdSale?.id}`)}>
                查看订单详情
              </Button>,
              <Button key="new" onClick={() => {
                setSuccessModalVisible(false);
                setCartItems([]);
                form.resetFields();
                setSelectedMember(null);
                setUseBalance(false);
                setUsedBalance(0);
              }}>
                继续创建订单
              </Button>
            ]}
            closable={false}
          >
            {createdSale && (
              <>
                <Result
                  status="success"
                  title="订单创建成功"
                  subTitle={`订单号: ${createdSale.orderNumber}`}
                />
                <Descriptions column={1} bordered>
                  <Descriptions.Item label="交易类型">
                    {createdSale.memberId ? (
                      <Tag color="blue">会员交易</Tag>
                    ) : (
                      <Tag color="default">非会员交易</Tag>
                    )}
                  </Descriptions.Item>
                  <Descriptions.Item label="商品数量">{createdSale.items?.reduce((sum: any, item: any) => sum + item.quantity, 0) || 0} 件</Descriptions.Item>
                  <Descriptions.Item label="商品总额">{formatAmount(createdSale.totalAmount)}</Descriptions.Item>
                  {createdSale.discountAmount > 0 && (
                    <Descriptions.Item label="折扣金额">{formatAmount(createdSale.discountAmount)}</Descriptions.Item>
                  )}
                  {createdSale.usedBalance > 0 && (
                    <Descriptions.Item label="使用余额">{formatAmount(createdSale.usedBalance)}</Descriptions.Item>
                  )}
                  <Descriptions.Item label="实付金额">
                    <Text strong>{formatAmount(createdSale.actualAmount)}</Text>
                  </Descriptions.Item>
                  {createdSale.earnedPoints > 0 && (
                    <Descriptions.Item label="获得积分">{createdSale.earnedPoints}</Descriptions.Item>
                  )}
                  {/* 在订单成功弹窗中显示备注 */}
                  {createdSale.remark && (
                    <Descriptions.Item label="订单备注">{createdSale.remark}</Descriptions.Item>
                  )}
                </Descriptions>
              </>
            )}
          </Modal>
        </Card>
      </div>
    </>
  );
};

export default SaleCreate; 