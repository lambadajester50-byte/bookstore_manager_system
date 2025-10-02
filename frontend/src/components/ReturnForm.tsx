import React, { useState, useEffect } from 'react';
import { 
    Form, InputNumber, Select, Input, 
    Table, Button, Space, message, Alert, Card,
    Typography, Divider, Badge, Tag, Tooltip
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

const { Title, Text } = Typography;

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

interface ReturnFormProps {
    sale: Sale;
    visible: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

const ReturnForm: React.FC<ReturnFormProps> = ({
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
            const data: ReturnFormData = {
                saleId: sale.id,
                items: selectedItems,
                refundMethod: values.refundMethod,
                reason: values.reason
            };

            await ReturnService.create(data);
            message.success('退货成功');
            onSuccess();
            handleClose();
        } catch (error: any) {
            message.error(error.response?.data?.message || '退货失败');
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
        if (quantity === null) return;
        
        const newItems = [...selectedItems];
        const index = newItems.findIndex(item => item.saleItemId === saleItemId);
        
        if (index === -1 && quantity > 0) {
            newItems.push({ saleItemId, quantity });
        } else if (index !== -1) {
            if (quantity > 0) {
                newItems[index].quantity = quantity;
            } else {
                newItems.splice(index, 1);
            }
        }

        setSelectedItems(newItems);
    };

    const calculateTotalAmount = (items: ReturnItemFormData[], sale: Sale) => {
        return items.reduce((sum, item) => {
            const saleItem = sale.items.find((si: SaleItem) => si.id === item.saleItemId);
            if (!saleItem) return sum;
            const itemTotal = item.quantity * saleItem.unitPrice;
            const discount = (saleItem.discountAmount / saleItem.quantity) * item.quantity;
            return sum + (itemTotal - discount);
        }, 0);
    };

    // 获取当前选中的退货数量
    const getSelectedQuantity = (saleItemId: number) => {
        const item = selectedItems.find(item => item.saleItemId === saleItemId);
        return item ? item.quantity : 0;
    };

    // 获取商品状态标签
    const getItemStatusTag = (record: SaleItem) => {
        const max = record.quantity - (record.returnedQuantity ?? 0);
        if (max <= 0) {
            return <Tag color="red">已全部退货</Tag>;
        }
        if (record.returnedQuantity && record.returnedQuantity > 0) {
            return <Tag color="orange">已部分退货</Tag>;
        }
        return null;
    };

    const columns = [
        {
            title: '商品名称',
            dataIndex: ['product', 'name'],
            key: 'name',
            render: (text: string, record: SaleItem) => (
                <Space>
                    <Text strong>{text}</Text>
                    {getItemStatusTag(record)}
                </Space>
            ),
        },
        {
            title: '商品编码',
            dataIndex: ['product', 'code'],
            key: 'code',
            width: 120,
        },
        {
            title: '购买数量',
            dataIndex: 'quantity',
            key: 'quantity',
            width: 100,
            render: (quantity: number) => (
                <Badge count={quantity} showZero color="#108ee9" overflowCount={999} />
            ),
        },
        {
            title: '已退数量',
            dataIndex: 'returnedQuantity',
            key: 'returnedQuantity',
            width: 100,
            render: (value: number) => (
                <Badge count={value || 0} showZero color={value ? "#f50" : "#d9d9d9"} overflowCount={999} />
            ),
        },
        {
            title: '可退数量',
            key: 'availableQuantity',
            width: 100,
            render: (_: any, record: SaleItem) => {
                const available = record.quantity - (record.returnedQuantity ?? 0);
                return (
                    <Badge 
                        count={available} 
                        showZero 
                        color={available > 0 ? "#52c41a" : "#d9d9d9"} 
                        overflowCount={999} 
                    />
                );
            },
        },
        {
            title: '退货数量',
            dataIndex: 'quantity',
            key: 'returnQuantity',
            width: 150,
            render: (_: any, record: SaleItem) => {
                const max = record.quantity - (record.returnedQuantity ?? 0);
                if (max <= 0) return <Text type="secondary">无可退数量</Text>;

                const selectedQuantity = getSelectedQuantity(record.id);
                
                return (
                    <Space>
                        <InputNumber
                            min={0}
                            max={max}
                            value={selectedQuantity}
                            onChange={(value) => handleQuantityChange(record.id, value)}
                            style={{ width: '100px' }}
                        />
                        {selectedQuantity > 0 && (
                            <CheckCircleOutlined style={{ color: '#52c41a' }} />
                        )}
                    </Space>
                );
            },
        },
        {
            title: '单价',
            dataIndex: 'unitPrice',
            key: 'unitPrice',
            width: 120,
            render: (price: number) => (
                <Text type="secondary">{formatAmount(price)}</Text>
            ),
        },
        {
            title: '折扣金额',
            dataIndex: 'discountAmount',
            key: 'discountAmount',
            width: 120,
            render: (amount: number) => (
                <Text type="secondary">{formatAmount(amount)}</Text>
            ),
        },
    ];

    const refundAmount = calculateTotalAmount(selectedItems, sale);
    const totalSelectedQuantity = selectedItems.reduce((sum, item) => sum + item.quantity, 0);

    return (
        <div style={{ maxHeight: '80vh', overflow: 'auto' }}>
            <Alert
                message={
                    <Space>
                        <InfoCircleOutlined />
                        <Text strong>退货操作说明</Text>
                    </Space>
                }
                description={
                    <ul style={{ margin: 0, paddingLeft: 20 }}>
                        <li>请选择要退货的商品和数量</li>
                        <li>退款金额将根据商品单价和折扣自动计算</li>
                        <li>会员退货可以选择退回余额</li>
                    </ul>
                }
                type="info"
                showIcon
                style={{ marginBottom: 16 }}
            />

            <Form
                form={form}
                layout="vertical"
            >
                <Space style={{ width: '100%' }} direction="vertical" size="middle">
                    <Card 
                        size="small" 
                        title={
                            <Space>
                                <DollarOutlined />
                                <span>退款信息</span>
                            </Space>
                        }
                        bordered
                    >
                        <Form.Item
                            name="refundMethod"
                            label="退款方式"
                            rules={[{ required: true, message: '请选择退款方式' }]}
                            initialValue="cash"
                            tooltip="选择退款的方式，会员可以选择退回余额"
                        >
                            <Select>
                                <Select.Option value="cash">现金</Select.Option>
                                {sale.member && (
                                    <Select.Option value="balance">余额</Select.Option>
                                )}
                            </Select>
                        </Form.Item>

                        <Form.Item
                            name="reason"
                            label="退货原因"
                            rules={[{ required: true, message: '请输入退货原因' }]}
                            tooltip="请详细描述退货原因，以便于后续处理"
                        >
                            <Input.TextArea rows={4} placeholder="请输入详细的退货原因..." />
                        </Form.Item>
                    </Card>

                    <Card 
                        size="small" 
                        title={
                            <Space>
                                <ShoppingCartOutlined />
                                <span>商品信息</span>
                            </Space>
                        }
                        bordered
                    >
                        <Table
                            columns={columns}
                            dataSource={sale && Array.isArray(sale.items) ? sale.items : []}
                            rowKey="id"
                            pagination={false}
                            size="small"
                            rowClassName={(record) => {
                                const selectedItem = selectedItems.find(item => item.saleItemId === record.id);
                                return selectedItem ? 'ant-table-row-selected' : '';
                            }}
                        />
                    </Card>

                    <Card 
                        size="small"
                        bordered
                        style={{ backgroundColor: '#f9f9f9' }}
                    >
                        <Space size="large" style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Space>
                                <RollbackOutlined style={{ color: '#1890ff' }} />
                                <Text>已选商品：</Text>
                                <Text strong>{selectedItems.length}</Text>
                                <Text>件</Text>
                                <Divider type="vertical" />
                                <Text>退货数量：</Text>
                                <Text strong>{totalSelectedQuantity}</Text>
                                <Text>个</Text>
                            </Space>
                            <Space>
                                <Text>退款总金额：</Text>
                                <Text style={{ color: '#f50', fontSize: 18, fontWeight: 'bold' }}>
                                    {formatAmount(refundAmount)}
                                </Text>
                            </Space>
                        </Space>
                    </Card>
                    
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                        <Button 
                            onClick={handleClose}
                            icon={<CloseCircleOutlined />}
                        >
                            取消
                        </Button>
                        <Button 
                            type="primary" 
                            onClick={handleSubmit} 
                            loading={loading}
                            disabled={selectedItems.length === 0}
                            icon={<CheckCircleOutlined />}
                        >
                            提交退货
                        </Button>
                    </div>
                </Space>
            </Form>
        </div>
    );
};

export default ReturnForm; 