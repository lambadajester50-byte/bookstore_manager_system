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
    Descriptions,
    Divider,
    Modal,
    Result,
    Radio,
    Row,
    Col,
    Tag
} from 'antd';
import { useParams, useNavigate } from 'react-router-dom';
import { Member, RechargeData, TransactionLog } from '../../types/member';
import { MemberService } from '../../services/member.service';
import { BreadcrumbNav } from '../../components/BreadcrumbNav';
import { formatAmount } from '../../utils/format';

const { Option } = Select;
const { TextArea } = Input;

// 预设充值金额选项
const PRESET_AMOUNTS = [100, 200, 500, 1000, 2000];

// 添加formatNumber函数
const formatNumber = (num: number | string | undefined) => {
    if (num === undefined || num === null) return '0.00';
    
    // 如果输入是字符串，移除货币符号并转换为数字
    const numValue = typeof num === 'string' 
        ? parseFloat(num.replace(/[^0-9.-]+/g, ''))
        : num;
    
    if (isNaN(numValue)) return '0.00';
    
    return numValue.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
};

const MemberRecharge: React.FC = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);
    const [member, setMember] = useState<Member | null>(null);
    const [confirmModalVisible, setConfirmModalVisible] = useState(false);
    const [rechargeData, setRechargeData] = useState<RechargeData | null>(null);
    const [successModalVisible, setSuccessModalVisible] = useState(false);
    const [updatedMember, setUpdatedMember] = useState<Member | null>(null);
    const [transaction, setTransaction] = useState<TransactionLog | null>(null);
    const [countdown, setCountdown] = useState(3);
    const [selectedAmount, setSelectedAmount] = useState<number | null>(null);

    useEffect(() => {
        loadMember();
    }, [id]);

    useEffect(() => {
        let timer: NodeJS.Timeout;
        if (successModalVisible && countdown > 0) {
            timer = setTimeout(() => {
                setCountdown(countdown - 1);
            }, 1000);
        } else if (successModalVisible && countdown === 0) {
            handleSuccessModalClose();
        }
        return () => {
            if (timer) clearTimeout(timer);
        };
    }, [successModalVisible, countdown]);

    const loadMember = async () => {
        try {
            setLoading(true);
            if (!id) {
                message.error('会员ID无效');
                navigate('/members');
                return;
            }
            const data = await MemberService.getMember(Number(id));
            
            // 确保 member 的 balance 是数字类型
            const memberWithNumberBalance = {
                ...data,
                balance: typeof data.balance === 'string' 
                    ? parseFloat(data.balance) 
                    : data.balance
            };
            
            console.log('加载会员信息:', memberWithNumberBalance);
            setMember(memberWithNumberBalance);
        } catch (error) {
            console.error('加载会员信息失败:', error);
            message.error('加载会员信息失败');
            navigate('/members');
        } finally {
            setLoading(false);
        }
    };

    const handleFormSubmit = (values: RechargeData) => {
        setRechargeData(values);
        setConfirmModalVisible(true);
    };

    const handleConfirmRecharge = async () => {
        if (!rechargeData || !id) return;
        
        try {
            setLoading(true);
            console.log('充值前余额:', member?.balance, typeof member?.balance);
            
            const result = await MemberService.rechargeMember(Number(id), rechargeData);
            console.log('充值响应数据:', result);
            
            if (result && result.member && typeof result.member.balance !== 'undefined') {
                // 确保 updatedMember 的 balance 是数字类型
                const updatedMemberWithNumberBalance = {
                    ...result.member,
                    balance: typeof result.member.balance === 'string' 
                        ? parseFloat(result.member.balance) 
                        : result.member.balance
                };
                
                console.log('处理后的会员数据:', updatedMemberWithNumberBalance);
                console.log('交易记录数据:', result.transaction);
                console.log('充值记录数据:', result.recharge);
                
                // 保存交易记录
                setTransaction(result.transaction);
                
                // 直接更新当前member状态，而不是重新加载
                setMember(updatedMemberWithNumberBalance);
                setUpdatedMember(updatedMemberWithNumberBalance);
                
                setConfirmModalVisible(false);
                setSuccessModalVisible(true);
                setCountdown(3);
            } else {
                console.error('充值接口返回数据缺少必要字段:', result);
                message.error('充值数据异常，请刷新页面重试');
                setConfirmModalVisible(false);
            }
        } catch (error) {
            console.error('充值失败:', error);
            message.error('充值失败');
            setConfirmModalVisible(false);
        } finally {
            setLoading(false);
        }
    };

    const handleSuccessModalClose = () => {
        setSuccessModalVisible(false);
        navigate(`/members/${id}`);
    };

    const handlePresetAmountClick = (amount: number) => {
        setSelectedAmount(amount);
        form.setFieldsValue({ amount });
    };

    if (!member) {
        return <Card loading={true} />;
    }

    const getPaymentMethodText = (method: string) => {
        const methods = {
            cash: '现金',
            card: '银行卡',
            wechat: '微信',
            alipay: '支付宝'
        };
        return methods[method as keyof typeof methods] || method;
    };

    const breadcrumbItems = [
        {
            path: '/members',
            name: '会员管理'
        },
        {
            path: `/members/${id}`,
            name: `会员详情 (${member.name})`
        },
        {
            path: `/members/${id}/recharge`,
            name: '会员充值'
        }
    ];

    return (
        <>
            <BreadcrumbNav items={breadcrumbItems} showHomeItem={true} />
            <Card title="会员充值">
                <Descriptions title="会员信息" bordered column={2}>
                    <Descriptions.Item label="会员编号">{member.id}</Descriptions.Item>
                    <Descriptions.Item label="会员姓名">{member.name}</Descriptions.Item>
                    <Descriptions.Item label="手机号码">{member.phone}</Descriptions.Item>
                    <Descriptions.Item label="电子邮箱">{member.email}</Descriptions.Item>
                    <Descriptions.Item label="会员组">{member.group?.name || '-'}</Descriptions.Item>
                    <Descriptions.Item label="会员状态">
                        <Tag color={
                            member.status === 'normal' ? 'green' :
                            member.status === 'locked' ? 'red' :
                            member.status === 'expired' ? 'orange' : 'blue'
                        }>
                            {member.status === 'normal' ? '正常' :
                             member.status === 'locked' ? '停用' :
                             member.status === 'expired' ? '过期' : '待审核'}
                        </Tag>
                    </Descriptions.Item>
                    <Descriptions.Item label="账户余额">{formatAmount(member.balance || 0)}</Descriptions.Item>
                    <Descriptions.Item label="积分">{typeof member.points === 'number' ? member.points : parseInt(member.points || '0')}</Descriptions.Item>
                    <Descriptions.Item label="有效期">{member.validUntil ? new Date(member.validUntil).toLocaleDateString() : '永久'}</Descriptions.Item>
                    <Descriptions.Item label="备注" span={3}>{member.remark}</Descriptions.Item>
                </Descriptions>

                <Divider />

                <Form
                    form={form}
                    layout="vertical"
                    onFinish={handleFormSubmit}
                    initialValues={{
                        paymentMethod: 'cash'
                    }}
                >
                    <Row gutter={16}>
                        <Col span={12}>
                            <Form.Item
                                label="充值金额"
                                name="amount"
                                rules={[
                                    { required: true, message: '请输入充值金额' },
                                    { type: 'number', min: 0.01, message: '充值金额必须大于0' }
                                ]}
                            >
                                <InputNumber
                                    style={{ width: '100%' }}
                                    precision={2}
                                    min={0.01}
                                    step={100}
                                    placeholder="请输入充值金额"
                                />
                            </Form.Item>
                        </Col>
                        <Col span={12}>
                            <Form.Item
                                label="支付方式"
                                name="paymentMethod"
                                rules={[{ required: true, message: '请选择支付方式' }]}
                            >
                                <Select placeholder="请选择支付方式">
                                    <Option value="cash">现金</Option>
                                    <Option value="card">刷卡</Option>
                                    <Option value="wechat">微信</Option>
                                    <Option value="alipay">支付宝</Option>
                                </Select>
                            </Form.Item>
                        </Col>
                    </Row>

                    <Row gutter={16}>
                        <Col span={24}>
                            <Form.Item
                                label="备注"
                                name="remark"
                            >
                                <TextArea rows={4} placeholder="请输入备注信息" />
                            </Form.Item>
                        </Col>
                    </Row>

                    <Row gutter={16}>
                        <Col span={24}>
                            <Form.Item label="快捷金额">
                                <Space wrap>
                                    {PRESET_AMOUNTS.map(amount => (
                                        <Button
                                            key={amount}
                                            type={selectedAmount === amount ? 'primary' : 'default'}
                                            onClick={() => handlePresetAmountClick(amount)}
                                        >
                                            {formatAmount(amount)}
                                        </Button>
                                    ))}
                                </Space>
                            </Form.Item>
                        </Col>
                    </Row>

                    <Form.Item>
                        <Space>
                            <Button type="primary" htmlType="submit" loading={loading}>
                                确认充值
                            </Button>
                            <Button onClick={() => navigate(`/members/${id}`)}>
                                取消
                            </Button>
                        </Space>
                    </Form.Item>
                </Form>

                {/* 确认充值弹窗 */}
                <Modal
                    title="确认充值"
                    open={confirmModalVisible}
                    onOk={handleConfirmRecharge}
                    onCancel={() => setConfirmModalVisible(false)}
                    confirmLoading={loading}
                >
                    <Descriptions bordered>
                        <Descriptions.Item label="会员姓名">{member?.name}</Descriptions.Item>
                        <Descriptions.Item label="当前余额">{formatAmount(member?.balance || 0)}</Descriptions.Item>
                    </Descriptions>
                    <p>您确定要为会员 <strong>{member.name}</strong> 充值以下金额吗？</p>
                    {rechargeData && (
                        <Descriptions column={1} bordered>
                            <Descriptions.Item label="充值金额">¥{rechargeData.amount.toFixed(2)}</Descriptions.Item>
                            <Descriptions.Item label="支付方式">{getPaymentMethodText(rechargeData.paymentMethod)}</Descriptions.Item>
                            {rechargeData.remark && (
                                <Descriptions.Item label="备注">{rechargeData.remark}</Descriptions.Item>
                            )}
                        </Descriptions>
                    )}
                </Modal>

                {/* 充值成功弹窗 */}
                <Modal
                    title="充值成功"
                    open={successModalVisible}
                    footer={[
                        <Button key="back" type="primary" onClick={handleSuccessModalClose}>
                            返回会员详情 ({countdown}秒)
                        </Button>
                    ]}
                    closable={false}
                >
                    <Result
                        status="success"
                        title="充值成功"
                        subTitle={`已成功为会员 ${member?.name} 充值`}
                    />
                    {member && rechargeData && (
                        <Descriptions column={1} bordered>
                            <Descriptions.Item label="充值前余额">
                                ¥{formatNumber(transaction?.balanceBefore || (member.balance - rechargeData.amount))}
                            </Descriptions.Item>
                            <Descriptions.Item label="充值金额">
                                ¥{rechargeData?.amount ? rechargeData.amount.toFixed(2) : '0.00'}
                            </Descriptions.Item>
                            <Descriptions.Item label="当前余额">
                                <span style={{ color: '#52c41a', fontWeight: 'bold' }}>
                                    ¥{formatNumber(member.balance)}
                                </span>
                            </Descriptions.Item>
                            <Descriptions.Item label="当前积分">{member.points}</Descriptions.Item>
                        </Descriptions>
                    )}
                </Modal>
            </Card>
        </>
    );
};

export default MemberRecharge;