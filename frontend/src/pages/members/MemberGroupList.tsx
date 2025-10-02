import React, { useState, useEffect } from 'react';
import {
    Table,
    Button,
    Space,
    Card,
    message,
    Popconfirm,
    Modal,
    Form,
    Input,
    InputNumber
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { MemberGroup } from '../../types/member';
import { MemberGroupService } from '../../services/memberGroup.service';
import { formatPercent } from '../../utils/format';
import { BreadcrumbNav } from '../../components/BreadcrumbNav';

const MemberGroupList: React.FC = () => {
    const [groups, setGroups] = useState<MemberGroup[]>([]);
    const [loading, setLoading] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [modalTitle, setModalTitle] = useState('');
    const [form] = Form.useForm();
    const [editingId, setEditingId] = useState<number | null>(null);

    const loadData = async () => {
        try {
            setLoading(true);
            const data = await MemberGroupService.getMemberGroups();
            setGroups(data);
        } catch (error) {
            console.error('加载会员组失败:', error);
            message.error('加载会员组失败');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const handleAdd = () => {
        setModalTitle('新增会员等级');
        setEditingId(null);
        form.resetFields();
        setModalVisible(true);
    };

    const handleEdit = (record: MemberGroup) => {
        setModalTitle('编辑会员等级');
        setEditingId(record.id);
        form.setFieldsValue({
            ...record,
            discount: record.discount * 100 // 转换为百分比显示
        });
        setModalVisible(true);
    };

    const handleDelete = async (id: number) => {
        try {
            await MemberGroupService.deleteMemberGroup(id);
            message.success('会员等级删除成功');
            loadData();
        } catch (error) {
            console.error('删除会员等级失败:', error);
            message.error('删除会员等级失败');
        }
    };

    const handleModalOk = async () => {
        try {
            const values = await form.validateFields();
            // 将百分比转换为小数
            values.discount = values.discount / 100;

            if (editingId === null) {
                await MemberGroupService.createMemberGroup(values);
                message.success('会员等级创建成功');
            } else {
                await MemberGroupService.updateMemberGroup(editingId, values);
                message.success('会员等级更新成功');
            }
            setModalVisible(false);
            
            // 强制重新加载会员组列表
            await loadData();
        } catch (error) {
            console.error('保存会员等级失败:', error);
            message.error('保存会员等级失败');
        }
    };

    const columns = [
        {
            title: '等级名称',
            dataIndex: 'name',
            key: 'name',
        },
        {
            title: '折扣率',
            dataIndex: 'discount',
            key: 'discount',
            render: (rate: number) => formatPercent(rate, 0)
        },
        {
            title: '描述',
            dataIndex: 'description',
            key: 'description',
            render: (text: string) => text || '-'
        },
        {
            title: '操作',
            key: 'action',
            render: (_: any, record: MemberGroup) => (
                <Space size="middle">
                    <Button
                        type="link"
                        icon={<EditOutlined />}
                        onClick={() => handleEdit(record)}
                    >
                        编辑
                    </Button>
                    <Popconfirm
                        title="确定要删除该会员等级吗?"
                        onConfirm={() => handleDelete(record.id)}
                        okText="确定"
                        cancelText="取消"
                    >
                        <Button
                            type="link"
                            danger
                            icon={<DeleteOutlined />}
                        >
                            删除
                        </Button>
                    </Popconfirm>
                </Space>
            ),
        },
    ];

    const breadcrumbItems = [
        {
            path: '/members',
            name: '会员管理'
        },
        {
            path: '/member-groups',
            name: '会员等级管理'
        }
    ];

    return (
        <>
            <BreadcrumbNav items={breadcrumbItems} />
            <Card 
                title="会员等级管理"
                extra={
                    <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        onClick={handleAdd}
                    >
                        新增等级
                    </Button>
                }
            >
                <Table
                    columns={columns}
                    dataSource={groups}
                    rowKey="id"
                    loading={loading}
                />

                <Modal
                    title={modalTitle}
                    open={modalVisible}
                    onOk={handleModalOk}
                    onCancel={() => setModalVisible(false)}
                    destroyOnHidden
                >
                    <Form
                        form={form}
                        layout="vertical"
                    >
                        <Form.Item
                            name="name"
                            label="等级名称"
                            rules={[{ required: true, message: '请输入等级名称' }]}
                        >
                            <Input />
                        </Form.Item>

                        <Form.Item
                            name="discount"
                            label="折扣率 (%)"
                            rules={[
                                { required: true, message: '请输入折扣率' },
                                { type: 'number', min: 1, max: 100, message: '折扣率必须在1-100之间' }
                            ]}
                        >
                            <InputNumber min={1} max={100} style={{ width: '100%' }} />
                        </Form.Item>

                        <Form.Item
                            name="pointsRate"
                            label="积分比例"
                            rules={[
                                { required: true, message: '请输入积分比例' },
                                { type: 'number', min: 0, message: '积分比例不能为负数' }
                            ]}
                        >
                            <InputNumber min={0} step={0.1} style={{ width: '100%' }} />
                        </Form.Item>

                        <Form.Item
                            name="description"
                            label="描述"
                        >
                            <Input.TextArea rows={4} />
                        </Form.Item>
                    </Form>
                </Modal>
            </Card>
        </>
    );
};

export default MemberGroupList; 