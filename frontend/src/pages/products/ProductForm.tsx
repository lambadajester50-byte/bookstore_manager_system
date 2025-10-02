import React, { useState, useEffect } from 'react';
import {
    Form,
    Input,
    InputNumber,
    Select,
    Button,
    Card,
    Space,
    message,
    Divider,
    Table,
    Modal,
    DatePicker,
    Upload,
    Image
} from 'antd';
import { useParams, useNavigate } from 'react-router-dom';
import { Product, ProductFormData, StockLog } from '../../types/product';
import { ProductService } from '../../services/product.service';
import dayjs from 'dayjs';
import { BreadcrumbNav } from '../../components/BreadcrumbNav';
import { UploadOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons';

const { Option } = Select;
const { TextArea } = Input;

// 创建一个扩展的产品接口，允许 publishDate 为 dayjs 对象
interface ProductWithDayjs extends Omit<Product, 'publishDate'> {
    publishDate?: string | any; // 允许 publishDate 为 string 或 dayjs 对象
}

const ProductForm: React.FC = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);
    const [stockLogs, setStockLogs] = useState<StockLog[]>([]);
    const [adjustModalVisible, setAdjustModalVisible] = useState(false);
    const [adjustForm] = Form.useForm();
    const [imageUrl, setImageUrl] = useState<string>('');
    const [uploading, setUploading] = useState(false);

    const isEdit = id !== 'new';
    const title = isEdit ? '编辑商品' : '新增商品';

    useEffect(() => {
        if (isEdit) {
            loadProduct();
            loadStockLogs();
        }
    }, [id]);

    const loadProduct = async () => {
        try {
            setLoading(true);
            const product = await ProductService.getProduct(Number(id));
            
            // 创建一个扩展的产品对象
            const productWithDayjs: ProductWithDayjs = { ...product };
            
            // 如果有出版日期，转换为dayjs对象
            if (productWithDayjs.publishDate) {
                productWithDayjs.publishDate = dayjs(productWithDayjs.publishDate);
            }
            
            // 设置图片URL
            if (product.imageUrl) {
                setImageUrl(product.imageUrl);
            }
            
            form.setFieldsValue(productWithDayjs);
        } catch (error) {
            console.error('加载商品信息失败:', error);
            message.error('加载商品信息失败');
        } finally {
            setLoading(false);
        }
    };

    const loadStockLogs = async () => {
        try {
            const logs = await ProductService.getProductStockLogs(Number(id));
            setStockLogs(logs);
        } catch (error) {
            console.error('加载库存记录失败:', error);
            message.error('加载库存记录失败');
        }
    };

    const handleSubmit = async (values: ProductFormData) => {
        try {
            setLoading(true);
            
            // 创建一个新的提交数据对象
            const submitData: ProductFormData = { ...values };
            
            // 如果有出版日期，转换为字符串
            if (submitData.publishDate && dayjs.isDayjs(submitData.publishDate)) {
                submitData.publishDate = submitData.publishDate.format('YYYY-MM-DD');
            }
            
            if (isEdit) {
                await ProductService.updateProduct(Number(id), submitData);
                message.success('商品更新成功');
            } else {
                await ProductService.createProduct(submitData);
                message.success('商品创建成功');
                navigate('/products');
            }
        } catch (error) {
            console.error(isEdit ? '更新商品失败:' : '创建商品失败:', error);
            message.error(isEdit ? '更新商品失败' : '创建商品失败');
        } finally {
            setLoading(false);
        }
    };

    const handleAdjustStock = async (values: { quantity: number; type: 'in' | 'out'; remark?: string }) => {
        try {
            if (!values.quantity || values.quantity <= 0) {
                message.error('请输入有效的调整数量');
                return;
            }

            if (!values.type) {
                message.error('请选择调整类型');
                return;
            }

            const result = await ProductService.adjustStock(Number(id), {
                quantity: Number(values.quantity),
                type: values.type,
                remark: values.remark || ''
            });
            
            message.success('库存调整成功');
            setAdjustModalVisible(false);
            adjustForm.resetFields();
            loadProduct();
            loadStockLogs();
        } catch (error: any) {
            console.error('库存调整失败:', error);
            message.error(error.message || '库存调整失败');
        }
    };

    // 处理图片上传
    const handleUpload = async (file: File) => {
        try {
            setUploading(true);
            const url = await ProductService.uploadImage(Number(id), file);
            setImageUrl(url);
            message.success('图片上传成功');
            return url;
        } catch (error) {
            console.error('图片上传失败:', error);
            message.error('图片上传失败');
            return '';
        } finally {
            setUploading(false);
        }
    };

    // 处理图片删除
    const handleDeleteImage = async () => {
        try {
            setUploading(true);
            await ProductService.deleteImage(Number(id));
            setImageUrl('');
            message.success('图片删除成功');
        } catch (error) {
            console.error('图片删除失败:', error);
            message.error('图片删除失败');
        } finally {
            setUploading(false);
        }
    };

    const stockLogColumns = [
        {
            title: '操作类型',
            dataIndex: 'type',
            key: 'type',
            render: (type: string) => ({
                in: '入库',
                out: '出库',
                sale: '销售',
                return: '退货'
            }[type] || type)
        },
        {
            title: '数量',
            dataIndex: 'quantity',
            key: 'quantity',
            render: (quantity: number, record: StockLog) => {
                const isPositive = ['in', 'return'].includes(record.type);
                return (
                    <span style={{ color: isPositive ? '#52c41a' : '#f5222d' }}>
                        {isPositive ? '+' : '-'}
                        {Math.abs(quantity)}
                    </span>
                );
            }
        },
        {
            title: '操作前库存',
            dataIndex: 'beforeStock',
            key: 'beforeStock'
        },
        {
            title: '操作后库存',
            dataIndex: 'afterStock',
            key: 'afterStock'
        },
        {
            title: '操作员',
            dataIndex: ['operator', 'username'],
            key: 'operator'
        },
        {
            title: '关联订单',
            dataIndex: 'relatedOrder',
            key: 'relatedOrder',
            render: (order: string) => order || '-'
        },
        {
            title: '原因',
            dataIndex: 'remark',
            key: 'remark',
            render: (remark: string) => remark || '-'
        },
        {
            title: '操作时间',
            dataIndex: 'createdAt',
            key: 'createdAt',
            render: (date: string) => dayjs(date).format('YYYY-MM-DD HH:mm:ss')
        }
    ];

    const breadcrumbItems = [
        {
            path: '/products',
            name: '商品管理'
        },
        {
            path: isEdit ? `/products/${id}` : '/products/new',
            name: title
        }
    ];

    return (
        <div style={{ padding: '20px' }}>
            <BreadcrumbNav items={breadcrumbItems} showHomeItem={true} />
            <Card title={title}>
                <Form
                    form={form}
                    layout="vertical"
                    onFinish={handleSubmit}
                    style={{ maxWidth: 800 }}
                >
                    <Divider orientation="left">基本信息</Divider>
                    
                    <Form.Item
                        name="name"
                        label="书籍名称"
                        rules={[{ required: true, message: '请输入书籍名称' }]}
                    >
                        <Input />
                    </Form.Item>

                    <Form.Item
                        name="code"
                        label="书籍编码"
                        rules={[{ required: true, message: '请输入书籍编码' }]}
                    >
                        <Input disabled={isEdit} />
                    </Form.Item>

                    <Form.Item
                        name="category"
                        label="书籍类别"
                        rules={[{ required: true, message: '请选择书籍类别' }]}
                    >
                        <Select allowClear>
                            <Option value="literature">文学</Option>
                            <Option value="technology">科技</Option>
                            <Option value="education">教育</Option>
                            <Option value="economics">经济</Option>
                            <Option value="life">生活</Option>
                            <Option value="other">其他</Option>
                        </Select>
                    </Form.Item>

                    <Form.Item
                        name="author"
                        label="作者"
                    >
                        <Input />
                    </Form.Item>

                    <Form.Item
                        name="publisher"
                        label="出版社"
                    >
                        <Input />
                    </Form.Item>

                    <Form.Item
                        name="publishDate"
                        label="出版日期"
                    >
                        <DatePicker style={{ width: '100%' }} />
                    </Form.Item>

                    <Form.Item
                        name="isbn"
                        label="ISBN"
                    >
                        <Input />
                    </Form.Item>

                    <Divider orientation="left">商品图片</Divider>
                    
                    {isEdit ? (
                        <div style={{ marginBottom: '20px' }}>
                            {imageUrl ? (
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                    <Image 
                                        src={imageUrl} 
                                        alt="商品图片" 
                                        style={{ maxWidth: '100%', maxHeight: '300px', marginBottom: '10px' }} 
                                    />
                                    <Space>
                                        <Upload
                                            accept="image/*"
                                            showUploadList={false}
                                            beforeUpload={(file) => {
                                                handleUpload(file);
                                                return false;
                                            }}
                                            disabled={uploading}
                                        >
                                            <Button icon={<UploadOutlined />} loading={uploading}>
                                                更换图片
                                            </Button>
                                        </Upload>
                                        <Button 
                                            danger 
                                            icon={<DeleteOutlined />} 
                                            onClick={handleDeleteImage}
                                            disabled={uploading}
                                        >
                                            删除图片
                                        </Button>
                                    </Space>
                                </div>
                            ) : (
                                <Upload
                                    accept="image/*"
                                    showUploadList={false}
                                    beforeUpload={(file) => {
                                        handleUpload(file);
                                        return false;
                                    }}
                                    disabled={uploading}
                                >
                                    <Button icon={<UploadOutlined />} loading={uploading}>
                                        上传图片
                                    </Button>
                                </Upload>
                            )}
                        </div>
                    ) : (
                        <Form.Item
                            label="商品图片"
                            extra="创建商品后可上传图片"
                        >
                            <Button icon={<UploadOutlined />} disabled>
                                上传图片
                            </Button>
                        </Form.Item>
                    )}

                    <Divider orientation="left">价格与库存</Divider>

                    <Form.Item
                        name="price"
                        label="售价"
                        rules={[{ required: true, message: '请输入售价' }]}
                    >
                        <InputNumber
                            min={0}
                            precision={2}
                            style={{ width: '100%' }}
                            prefix="¥"
                        />
                    </Form.Item>

                    <Form.Item
                        name="costPrice"
                        label="成本价"
                    >
                        <InputNumber
                            min={0}
                            precision={2}
                            style={{ width: '100%' }}
                            prefix="¥"
                        />
                    </Form.Item>

                    <Form.Item
                        name="unit"
                        label="单位"
                        initialValue="本"
                    >
                        <Input />
                    </Form.Item>

                    {!isEdit && (
                        <Form.Item
                            name="stock"
                            label="初始库存"
                            initialValue={0}
                        >
                            <InputNumber min={0} style={{ width: '100%' }} />
                        </Form.Item>
                    )}

                    <Form.Item
                        name="alertStock"
                        label="库存预警值"
                    >
                        <InputNumber min={0} style={{ width: '100%' }} />
                    </Form.Item>

                    <Form.Item
                        name="description"
                        label="书籍描述"
                    >
                        <TextArea rows={4} />
                    </Form.Item>

                    <Form.Item>
                        <Space>
                            <Button type="primary" htmlType="submit" loading={loading}>
                                {isEdit ? '保存' : '创建'}
                            </Button>
                            <Button onClick={() => navigate('/products')}>
                                取消
                            </Button>
                            {isEdit && (
                                <Button type="primary" onClick={() => setAdjustModalVisible(true)}>
                                    调整库存
                                </Button>
                            )}
                        </Space>
                    </Form.Item>
                </Form>
            </Card>

            {isEdit && (
                <>
                    <Divider />
                    <Card title="库存变动记录">
                        <Table
                            columns={stockLogColumns}
                            dataSource={stockLogs}
                            rowKey="id"
                        />
                    </Card>
                </>
            )}

            <Modal
                title="调整库存"
                open={adjustModalVisible}
                onCancel={() => setAdjustModalVisible(false)}
                footer={null}
            >
                <Form
                    form={adjustForm}
                    layout="vertical"
                    onFinish={handleAdjustStock}
                >
                    <Form.Item
                        name="type"
                        label="操作类型"
                        rules={[{ required: true, message: '请选择操作类型' }]}
                    >
                        <Select>
                            <Option value="in">入库</Option>
                            <Option value="out">出库</Option>
                        </Select>
                    </Form.Item>

                    <Form.Item
                        name="quantity"
                        label="数量"
                        rules={[
                            { required: true, message: '请输入数量' },
                            { type: 'number', min: 1, message: '数量必须大于0' }
                        ]}
                    >
                        <InputNumber min={1} style={{ width: '100%' }} />
                    </Form.Item>

                    <Form.Item
                        name="remark"
                        label="原因"
                    >
                        <TextArea rows={4} />
                    </Form.Item>

                    <Form.Item>
                        <Space>
                            <Button type="primary" htmlType="submit">
                                确认
                            </Button>
                            <Button onClick={() => setAdjustModalVisible(false)}>
                                取消
                            </Button>
                        </Space>
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    );
};

export default ProductForm; 