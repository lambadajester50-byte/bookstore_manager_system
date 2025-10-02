import React, { useState, useEffect } from 'react';
import {
    Table,
    Button,
    Input,
    Select,
    Space,
    Card,
    Tag,
    message,
    Popconfirm,
    Switch,
    Tooltip,
    Image
} from 'antd';
import { SearchOutlined, PlusOutlined, EditOutlined, StopOutlined, CheckCircleOutlined, DownloadOutlined, FileImageOutlined } from '@ant-design/icons';
import { Product } from '../../types/product';
import { ProductService } from '../../services/product.service';
import { useNavigate } from 'react-router-dom';
import { formatAmount } from '../../utils/format';
import { BreadcrumbNav } from '../../components/BreadcrumbNav';
import axios from '../../utils/axios';
import { useNavigation } from '../../hooks/useNavigation';

const { Option } = Select;

const ProductList: React.FC = () => {
    const navigate = useNavigate();
    const navigateTo = useNavigation();
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState<string>();
    const [status, setStatus] = useState<string>();
    const [showLowStock, setShowLowStock] = useState(false);

    const loadProducts = async () => {
        try {
            setLoading(true);
            const data = await ProductService.getProducts({
                search,
                category,
                status,
                lowStock: showLowStock
            });
            setProducts(data);
        } catch (error) {
            console.error('加载商品列表失败:', error);
            message.error('加载商品列表失败');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadProducts();
    }, [search, category, status, showLowStock]);

    const handleToggleStatus = async (id: number, currentStatus: string) => {
        try {
            const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
            await ProductService.toggleProductStatus(id, newStatus);
            message.success(`商品已${newStatus === 'active' ? '启用' : '停用'}`);
            loadProducts();
        } catch (error) {
            console.error('更改商品状态失败:', error);
            message.error('更改商品状态失败');
        }
    };

    // 导出商品列表
    const handleExportProducts = async () => {
        try {
            const response = await axios.get('/api/export/products', {
                responseType: 'blob',
                params: {
                    search,
                    category,
                    status
                }
            });
            
            // 创建下载链接
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            
            // 设置文件名
            const filename = `商品列表_${new Date().toISOString().split('T')[0]}.csv`;
            link.setAttribute('download', filename);
            
            // 添加到文档并触发下载
            document.body.appendChild(link);
            link.click();
            
            // 清理
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            
            message.success('已将"商品列表"保存到您的下载文件夹');
        } catch (error) {
            console.error('导出商品列表失败:', error);
            message.error('导出商品列表失败');
        }
    };

    const columns = [
        {
            title: '图片',
            key: 'image',
            width: 80,
            render: (_: any, record: Product) => (
                record.imageUrl ? (
                    <Image 
                        src={record.imageUrl} 
                        alt={record.name}
                        width={50}
                        height={50}
                        style={{ objectFit: 'cover' }}
                        placeholder={
                            <div style={{ 
                                display: 'flex', 
                                justifyContent: 'center', 
                                alignItems: 'center',
                                width: 50,
                                height: 50,
                                backgroundColor: '#f5f5f5' 
                            }}>
                                <FileImageOutlined style={{ fontSize: 24, color: '#bfbfbf' }} />
                            </div>
                        }
                    />
                ) : (
                    <div style={{ 
                        display: 'flex', 
                        justifyContent: 'center', 
                        alignItems: 'center',
                        width: 50,
                        height: 50,
                        backgroundColor: '#f5f5f5' 
                    }}>
                        <FileImageOutlined style={{ fontSize: 24, color: '#bfbfbf' }} />
                    </div>
                )
            )
        },
        {
            title: '书籍编码',
            dataIndex: 'code',
            key: 'code',
        },
        {
            title: '书籍名称',
            dataIndex: 'name',
            key: 'name',
            render: (text: string, record: Product) => (
                <Tooltip title={record.description}>
                    <span>{text}</span>
                </Tooltip>
            )
        },
        {
            title: '作者',
            dataIndex: 'author',
            key: 'author',
            render: (text: string) => text || '-'
        },
        {
            title: '出版社',
            dataIndex: 'publisher',
            key: 'publisher',
            render: (text: string) => text || '-'
        },
        {
            title: '类别',
            dataIndex: 'category',
            key: 'category',
            render: (category: string) => {
                const categoryMap: Record<string, string> = {
                    literature: '文学',
                    technology: '科技',
                    education: '教育',
                    economics: '经济',
                    life: '生活',
                    other: '其他'
                };
                return categoryMap[category] || category || '-';
            }
        },
        {
            title: '售价',
            dataIndex: 'price',
            key: 'price',
            render: (price: any) => formatAmount(price)
        },
        {
            title: '库存',
            dataIndex: 'stock',
            key: 'stock',
            render: (stock: number, record: Product) => (
                <span style={{ color: record.alertStock && stock <= record.alertStock ? '#ff4d4f' : 'inherit' }}>
                    {stock} {record.unit || '本'}
                </span>
            )
        },
        {
            title: '状态',
            dataIndex: 'status',
            key: 'status',
            render: (status: string) => (
                <Tag color={status === 'active' ? 'green' : 'red'}>
                    {status === 'active' ? '正常' : '停用'}
                </Tag>
            )
        },
        {
            title: '操作',
            key: 'action',
            render: (_: any, record: Product) => (
                <Space size="middle">
                    <Button
                        type="link"
                        icon={<EditOutlined />}
                        onClick={() => navigateTo(`/products/${record.id}`)}
                    >
                        编辑
                    </Button>
                    <Popconfirm
                        title={`确定要${record.status === 'active' ? '停用' : '启用'}该商品吗?`}
                        onConfirm={() => handleToggleStatus(record.id, record.status)}
                        okText="确定"
                        cancelText="取消"
                    >
                        <Button
                            type="link"
                            danger={record.status === 'active'}
                            icon={record.status === 'active' ? <StopOutlined /> : <CheckCircleOutlined />}
                        >
                            {record.status === 'active' ? '停用' : '启用'}
                        </Button>
                    </Popconfirm>
                </Space>
            ),
        },
    ];

    return (
        <>
            <BreadcrumbNav currentPageName="商品管理" />
            <Card title="商品列表" extra={
                <Space style={{ marginBottom: 16 }} size="middle">
                    <Button
                        type="primary"
                        icon={<DownloadOutlined />}
                        onClick={handleExportProducts}
                    >
                        导出商品
                    </Button>
                    <Input
                        placeholder="搜索书籍名称、编码或作者"
                        prefix={<SearchOutlined />}
                        style={{ width: 250 }}
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                    <Select
                        style={{ width: 120 }}
                        placeholder="书籍类别"
                        allowClear
                        value={category}
                        onChange={setCategory}
                    >
                        <Option value="literature">文学</Option>
                        <Option value="technology">科技</Option>
                        <Option value="education">教育</Option>
                        <Option value="economics">经济</Option>
                        <Option value="life">生活</Option>
                        <Option value="other">其他</Option>
                    </Select>
                    <Select
                        style={{ width: 120 }}
                        placeholder="商品状态"
                        allowClear
                        value={status}
                        onChange={setStatus}
                    >
                        <Option value="active">正常</Option>
                        <Option value="inactive">停用</Option>
                    </Select>
                    <span>
                        显示库存预警：
                        <Switch
                            checked={showLowStock}
                            onChange={setShowLowStock}
                        />
                    </span>
                    <Space>
                        <Button 
                            type="primary" 
                            icon={<PlusOutlined />} 
                            onClick={() => navigateTo('/products/new')}
                        >
                            新增书籍
                        </Button>
                    </Space>
                </Space>
            }>
                <Table
                    columns={columns}
                    dataSource={Array.isArray(products) ? products : []}
                    rowKey="id"
                    loading={loading}
                />
            </Card>
        </>
    );
};

export default ProductList; 