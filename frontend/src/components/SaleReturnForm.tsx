import React, { useState, useEffect } from 'react';
import { 
    Form, InputNumber, Select, Input, 
    Table, Button, Space, message, Alert, Card,
    Typography, Divider, Badge, Tag
} from 'antd';
import { 
    ShoppingCartOutlined, 
    RollbackOutlined, 
    DollarOutlined, 
    InfoCircleOutlined,
    CheckCircleOutlined,
    CloseCircleOutlined
} from '@ant-design/icons';
import { Sale, SaleItem } from '../types/sale';
import { ReturnFormData, ReturnItemFormData } from '../types/return';
import { ReturnService } from '../services/return.service';
import { formatAmount } from '../utils/format';

const { Text } = Typography;
const { TextArea } = Input;
const { Option } = Select;

interface SaleReturnFormProps {
    sale: Sale;
    visible: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

const SaleReturnForm: React.FC<SaleReturnFormProps> = ({
    sale,
    visible,
    onClose,
    onSuccess
}) => {
    const [loading, setLoading] = useState(false);
    const [selectedItems, setSelectedItems] = useState<ReturnItemFormData[]>([]);
    const [form] = Form.useForm();
    
    // 重置表单和选中项
    useEffect(() => {
        if (visible) {
            form.resetFields();
            setSelectedItems([]);
        }
    }, [visible, form]);

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            if (selectedItems.length === 0) {
                message.error('请选择要退货的商品');
                return;
            }

            setLoading(true);

            // 准备退货数据
            const returnData: ReturnFormData = {
                saleId: sale.id,
                items: selectedItems,
                refundMethod: values.refundMethod,
                reason: values.reason
            };

            // 提交退货申请
            await ReturnService.create(returnData);
            message.success('退货申请已提交，请等待审核');
            onSuccess();
        } catch (error: any) {
            console.error('提交退货申请失败:', error);
            message.error(error.response?.data?.message || '提交退货申请失败');
        } finally {
            setLoading(false);
        }
    };

    const handleClose = () => {
        form.resetFields();
        setSelectedItems([]);
        onClose();
    };

    const handleQuantityChange = (saleItemId: number, quantity: number | null) => {
        if (!quantity || quantity <= 0) {
            // 如果数量为0或负数，从选中项中移除
            setSelectedItems(prev => prev.filter(item => item.saleItemId !== saleItemId));
            return;
        }

        const saleItem = sale.items.find(item => item.id === saleItemId);
        if (!saleItem) return;

        const maxQuantity = saleItem.quantity - (saleItem.returnedQuantity || 0);
        const validQuantity = Math.min(quantity, maxQuantity);

        // 更新或添加选中项
        setSelectedItems(prev => {
            const existingIndex = prev.findIndex(item => item.saleItemId === saleItemId);
            if (existingIndex >= 0) {
                const updated = [...prev];
                updated[existingIndex] = { ...updated[existingIndex], quantity: validQuantity };
                return updated;
            } else {
                return [...prev, { saleItemId, quantity: validQuantity }];
            }
        });
    };

    // 添加全选功能
    const selectAllItems = () => {
        const newSelectedItems: ReturnItemFormData[] = [];
        
        // 遍历所有商品，选择可退货的商品
        sale.items.forEach(item => {
            const availableQuantity = item.quantity - (item.returnedQuantity || 0);
            if (availableQuantity > 0) {
                newSelectedItems.push({
                    saleItemId: item.id,
                    quantity: availableQuantity
                });
            }
        });
        
        setSelectedItems(newSelectedItems);
    };

    const calculateTotalAmount = (items: ReturnItemFormData[], sale: Sale) => {
        return items.reduce((total, item) => {
            const saleItem = sale.items.find(si => si.id === item.saleItemId);
            if (!saleItem) return total;
            
            const itemPrice = (saleItem.actualPrice / saleItem.quantity) * item.quantity;
            return total + itemPrice;
        }, 0);
    };

    const getSelectedQuantity = (saleItemId: number) => {
        const item = selectedItems.find(item => item.saleItemId === saleItemId);
        return item ? item.quantity : 0;
    };

    const getItemStatusTag = (record: SaleItem) => {
        const returnedQuantity = record.returnedQuantity || 0;
        
        if (returnedQuantity >= record.quantity) {
            return <Tag color="red" icon={<CloseCircleOutlined />}>已全部退货</Tag>;
        }
        
        if (returnedQuantity > 0) {
            return <Tag color="orange" icon={<InfoCircleOutlined />}>已退 {returnedQuantity} 件</Tag>;
        }
        
        return <Tag color="green" icon={<CheckCircleOutlined />}>可退货</Tag>;
    };

    const columns = [
        {
            title: '商品名称',
            dataIndex: ['product', 'name'],
            key: 'name',
            render: (text: string, record: SaleItem) => (
                <Space>
                    <Text>{text}</Text>
                    {getItemStatusTag(record)}
                </Space>
            )
        },
        {
            title: '作者',
            dataIndex: ['product', 'author'],
            key: 'author',
            render: (text: string) => text || '-',
        },
        {
            title: '出版社',
            dataIndex: ['product', 'publisher'],
            key: 'publisher',
            render: (text: string) => text || '-',
        },
        {
            title: '单价',
            dataIndex: 'unitPrice',
            key: 'unitPrice',
            render: (price: number) => formatAmount(price)
        },
        {
            title: '购买数量',
            dataIndex: 'quantity',
            key: 'quantity'
        },
        {
            title: '已退数量',
            dataIndex: 'returnedQuantity',
            key: 'returnedQuantity',
            render: (qty: number) => qty || 0
        },
        {
            title: '可退数量',
            key: 'availableQuantity',
            render: (_: any, record: SaleItem) => {
                const availableQty = record.quantity - (record.returnedQuantity || 0);
                return availableQty > 0 ? availableQty : 0;
            }
        },
        {
            title: '退货数量',
            key: 'returnQuantity',
            render: (_: any, record: SaleItem) => {
                const availableQty = record.quantity - (record.returnedQuantity || 0);
                return (
                    <InputNumber
                        min={0}
                        max={availableQty}
                        value={getSelectedQuantity(record.id)}
                        onChange={(value) => handleQuantityChange(record.id, value)}
                        disabled={availableQty <= 0}
                        style={{ width: 80 }}
                    />
                );
            }
        }
    ];

    const totalReturnAmount = calculateTotalAmount(selectedItems, sale);
    const hasSelectedItems = selectedItems.length > 0;

    return (
        <div>
            <Alert
                message="退货申请说明"
                description={
                    <div>
                        <p>1. 请选择需要退货的商品和数量</p>
                        <p>2. 填写退货原因和退款方式</p>
                        <p>3. 提交后，您的退货申请将由管理员审核</p>
                        <p>4. 审核通过后，系统将自动处理退款</p>
                    </div>
                }
                type="info"
                showIcon
                style={{ marginBottom: 16 }}
            />

            <Card title={
                <Space>
                    <ShoppingCartOutlined />
                    <span>选择退货商品</span>
                    <Button 
                        type="primary" 
                        size="small" 
                        onClick={selectAllItems}
                        disabled={!sale.items.some(item => (item.quantity - (item.returnedQuantity || 0)) > 0)}
                    >
                        全选可退商品
                    </Button>
                </Space>
            }>
                <Table
                    columns={columns}
                    dataSource={sale && Array.isArray(sale.items) ? sale.items : []}
                    rowKey="id"
                    pagination={false}
                    rowClassName={(record) => {
                        const availableQty = record.quantity - (record.returnedQuantity || 0);
                        return availableQty <= 0 ? 'disabled-row' : '';
                    }}
                />
            </Card>

            <Divider />

            <Form
                form={form}
                layout="vertical"
                initialValues={{
                    refundMethod: 'cash',
                    reason: ''
                }}
            >
                <Card title={
                    <Space>
                        <DollarOutlined />
                        <span>退款信息</span>
                    </Space>
                }>
                    <div style={{ marginBottom: 16 }}>
                        <Badge status="processing" text={
                            <Text strong>
                                退款金额: {formatAmount(totalReturnAmount)}
                            </Text>
                        } />
                    </div>

                    <Form.Item
                        name="refundMethod"
                        label="退款方式"
                        rules={[{ required: true, message: '请选择退款方式' }]}
                    >
                        <Select style={{ width: 200 }}>
                            <Option value="cash">现金</Option>
                            <Option value="card">银行卡</Option>
                            <Option value="wechat">微信</Option>
                            <Option value="alipay">支付宝</Option>
                            {sale.member && (
                                <Option value="balance">退回余额</Option>
                            )}
                        </Select>
                    </Form.Item>

                    <Form.Item
                        name="reason"
                        label="退货原因"
                        rules={[{ required: true, message: '请填写退货原因' }]}
                    >
                        <TextArea rows={4} placeholder="请详细说明退货原因" />
                    </Form.Item>
                </Card>

                <div style={{ marginTop: 16, textAlign: 'right' }}>
                    <Space>
                        <Button onClick={handleClose}>取消</Button>
                        <Button
                            type="primary"
                            icon={<RollbackOutlined />}
                            onClick={handleSubmit}
                            loading={loading}
                            disabled={!hasSelectedItems}
                        >
                            提交退货申请
                        </Button>
                    </Space>
                </div>
            </Form>

            <style>{`
                .disabled-row {
                    background-color: #f5f5f5;
                    color: #d9d9d9;
                }
            `}</style>
        </div>
    );
};

export default SaleReturnForm; 