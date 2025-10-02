import React, { useState, useEffect, startTransition, Suspense } from 'react';
import {
    Form,
    Input,
    InputNumber,
    Select,
    Button,
    Card,
    Space,
    message,
    Spin,
    Skeleton,
    Avatar,
    Typography,
    Row,
    Col,
    Tooltip,
    Divider,
    Alert,
    Switch,
    Tag
} from 'antd';
import { 
    UserOutlined, 
    IdcardOutlined, 
    PhoneOutlined, 
    MailOutlined, 
    HomeOutlined, 
    TagOutlined, 
    CalendarOutlined, 
    WalletOutlined, 
    TrophyOutlined,
    SaveOutlined,
    RollbackOutlined,
    QuestionCircleOutlined,
    LockOutlined
} from '@ant-design/icons';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Member, MemberGroup } from '../../types/member';
import { MemberService } from '../../services/member.service';
import { MemberGroupService } from '../../services/memberGroup.service';
import dayjs from 'dayjs';

// 添加全局样式
import './MemberForm.css';

// 修改懒加载导入方式，使用命名导入
const BreadcrumbNav = React.lazy(() => import('../../components/BreadcrumbNav').then(module => ({ default: module.BreadcrumbNav })));

const { Option } = Select;
const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

// 添加样式常量
const styles = {
    container: {
        padding: '24px',
        background: '#f5f5f5',
        minHeight: 'calc(100vh - 64px - 48px)',
    },
    formSection: {
        marginBottom: '24px',
        backgroundColor: '#fff',
        boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
        borderRadius: '8px',
        padding: '24px 32px',
    },
    sectionTitle: {
        borderBottom: '1px solid #f0f0f0',
        padding: '0 0 16px',
        marginBottom: '24px',
    },
    formItemIcon: {
        color: '#1890ff',
        marginRight: '8px',
    },
    card: {
        borderRadius: '8px',
        boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
    },
    formTitle: {
        fontWeight: 500,
        marginBottom: '24px',
    },
    helpText: {
        fontSize: '13px',
        color: 'rgba(0, 0, 0, 0.45)',
        marginBottom: '24px',
    },
    memberAvatar: {
        backgroundColor: '#1890ff',
        fontSize: '36px',
        marginBottom: '16px',
    },
    form: {
        maxWidth: '100%',
        margin: '0 auto',
    },
    buttonGroup: {
        textAlign: 'center' as const,
        marginTop: '32px',
    }
};

const MemberForm: React.FC = () => {
    const { id } = useParams<{ id?: string }>();
    const navigate = useNavigate();
    const location = useLocation();
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);
    const [memberGroups, setMemberGroups] = useState<MemberGroup[]>([]);
    const [member, setMember] = useState<Member | null>(null);
    const [initialLoading, setInitialLoading] = useState(true);
    const [useCustomPassword, setUseCustomPassword] = useState(false);
    const [showExpirationAlert, setShowExpirationAlert] = useState(false);
    const [renewalSuccess, setRenewalSuccess] = useState(false);
    const [renewalLoading, setRenewalLoading] = useState(false);

    // 解析URL查询参数
    const searchParams = new URLSearchParams(location.search);
    const isExpiredRenewal = searchParams.get('expired') === 'true';

    // 直接在这里确定是否为编辑模式
    const isEdit = id !== undefined && id !== 'new';
    
    // 将原始ID存储为组件的状态，这样我们可以确保它不会意外更改
    const [memberId] = useState<string | undefined>(id);
    
    // 添加id的数值形式作为状态，这样我们可以确保只计算一次
    const [memberIdNumber] = useState<number | null>(() => {
        if (!id || id === 'new') return null;
        const parsed = parseInt(id, 10);
        return isNaN(parsed) ? null : parsed;
    });

    const title = isEdit ? (isExpiredRenewal ? '会员续期' : '编辑会员') : '新增会员';

    // 修复面包屑导航
    const breadcrumbItems = [
        {
            path: '/members',
            name: '会员管理'
        },
        {
            path: isEdit ? `/members/${id}` : '/members/new',
            name: isEdit ? (isExpiredRenewal ? '会员续期' : '编辑会员') : '新增会员'
        }
    ];

    useEffect(() => {
        loadMemberGroups();
        
        if (isEdit) {
            // 只有在有效的会员ID时才加载数据
            if (memberIdNumber !== null) {
                loadMember();
            } else {
                console.error('处于编辑模式但没有有效的会员ID');
                message.error('无效的会员ID');
                navigate('/members');
            }
        } else {
            setInitialLoading(false);
        }

        // 如果是会员续期，显示相关提示
        if (isExpiredRenewal) {
            setShowExpirationAlert(true);
        }
    }, []);  // 设为空数组，确保只执行一次

    const loadMember = async () => {
        try {
            setInitialLoading(true);
            
            // 只有当有有效的会员ID时才尝试加载
            if (memberIdNumber !== null) {
                const memberData = await MemberService.getMember(memberIdNumber);
                
                const formattedData = {
                    ...memberData,
                    validUntil: memberData.validUntil ? dayjs(memberData.validUntil).format('YYYY-MM-DD') : undefined,
                    groupId: memberData.group ? memberData.group.id : undefined
                };
                
                startTransition(() => {
                    setMember(memberData);
                    form.setFieldsValue(formattedData);
                    
                    // 如果是会员续期，自动设置新的有效期（当前日期加一年）
                    if (isExpiredRenewal) {
                        const newValidUntil = dayjs().add(1, 'year').format('YYYY-MM-DD');
                        form.setFieldsValue({ validUntil: newValidUntil });
                        
                        // 延迟一点执行，确保表单已经渲染完成
                        setTimeout(() => {
                            try {
                                const validUntilInput = document.querySelector('input[name="validUntil"]');
                                if (validUntilInput) {
                                    (validUntilInput as HTMLElement).focus();
                                }
                            } catch (e) {
                                console.error('无法聚焦到有效期输入框', e);
                            }
                        }, 500);
                    }
                });
            } else {
                console.error('无效的会员ID，无法加载会员信息');
                message.error('无法加载会员信息');
                navigate('/members');
            }
        } catch (error) {
            console.error('加载会员信息失败:', error);
            message.error('加载会员信息失败');
        } finally {
            setInitialLoading(false);
        }
    };

    const loadMemberGroups = async () => {
        try {
            const groups = await MemberGroupService.getMemberGroups();
            setMemberGroups(groups);
        } catch (error) {
            console.error('加载会员组失败:', error);
            message.error('加载会员组失败');
        }
    };

    // 完全重写 handleSubmit 函数
    const handleSubmit = async (values: any) => {
        try {
            setLoading(true);
            
            // 格式化会员有效期
            if (values.validUntil) {
                values.validUntil = dayjs(values.validUntil).format('YYYY-MM-DD');
            }
            
            let result;
            
            if (isEdit) {
                // 检查积分是否已经更改
                const pointsChanged = member && values.points !== undefined && values.points !== member.points;
                
                // 如果积分改变了，添加备注说明这是管理员调整
                if (pointsChanged) {
                    const pointsDiff = values.points - (member?.points || 0); // 计算积分变化值
                    const pointsData = {
                        points: pointsDiff, // 发送积分变化值，而不是设置值
                        reason: `管理员手动调整积分，从 ${member?.points || 0} 调整为 ${values.points}`
                    };
                    
                    try {
                        // 调用积分调整API
                        await MemberService.adjustPoints(Number(memberIdNumber), pointsData);
                        message.success('积分调整成功');
                        
                        // 不需要再单独更新积分，因为积分已经通过API调整了
                        delete values.points;
                    } catch (error) {
                        console.error('积分调整失败:', error);
                        message.error('积分调整失败');
                        // 如果积分调整失败，不继续进行会员信息更新
                        setLoading(false);
                        return;
                    }
                }
                
                // 如果是过期会员续期，同时更新会员状态为正常
                if (isExpiredRenewal) {
                    values.status = 'normal';
                }
                
                // 更新会员信息
                result = await MemberService.updateMember(Number(memberIdNumber), values);
                
                if (isExpiredRenewal) {
                    message.success('会员续期成功，会员状态已更新为正常');
                    // 自动返回会员列表，提升用户体验
                    setTimeout(() => {
                        navigate('/members');
                    }, 1500);
                } else {
                    message.success('会员信息更新成功');
                }
            } else {
                // 创建新会员
                result = await MemberService.createMember(values);
                message.success('会员创建成功');
                
                // 显示登录提示信息，包含默认密码信息
                if (!useCustomPassword) {
                    message.info(`会员账号已创建，登录账号为手机号，默认密码为身份证后六位：${values.idNumber.substring(values.idNumber.length - 6)}`);
                } else {
                    message.info('会员账号已创建，登录账号为手机号，密码已设置为您输入的自定义密码');
                }
                
                navigate(`/members/${result.id}`);
            }
        } catch (error) {
            console.error('提交会员表单失败:', error);
            message.error('操作失败，请检查表单数据后重试');
        } finally {
            setLoading(false);
        }
    };

    // 添加一键续期功能
    const handleOneClickRenewal = async () => {
        try {
            setRenewalLoading(true);
            
            // 设置一年有效期（从当前日期起）
            const newValidUntilDate = dayjs().add(1, 'year').toDate(); // 生成 Date 对象
            const newValidUntilString = dayjs().add(1, 'year').format('YYYY-MM-DD'); // 用于表单显示
            
            // 准备更新数据 - 确保类型正确
            const renewalData = {
                validUntil: newValidUntilDate,  // 使用 Date 对象
                status: 'normal' as 'normal' | 'locked' | 'expired' | 'pending'
            };
            
            // 直接调用API更新会员
            if (memberIdNumber !== null) {
                await MemberService.updateMember(memberIdNumber, renewalData);
                
                // 更新成功
                setRenewalSuccess(true);
                message.success('会员续期成功，会员状态已恢复正常！');
                
                // 更新表单显示，保持界面一致性
                form.setFieldsValue({ 
                    validUntil: newValidUntilString,  // 表单显示用字符串
                    status: 'normal'
                });
                
                // 两秒后自动返回会员列表
                setTimeout(() => {
                    navigate('/members');
                }, 2000);
            } else {
                message.error('无效的会员ID，无法完成续期');
            }
        } catch (error) {
            console.error('会员续期失败:', error);
            message.error('会员续期失败，请稍后重试');
        } finally {
            setRenewalLoading(false);
        }
    };

    const renderForm = () => (
        <Form
            form={form}
            layout="vertical"
            onFinish={handleSubmit}
            initialValues={{
                status: 'normal',
                points: 0,
                balance: 0,
                validUntil: isEdit ? undefined : dayjs().add(3, 'year').format('YYYY-MM-DD')
            }}
            style={styles.form}
        >
            {/* 如果是会员续期，显示提示信息 */}
            {showExpirationAlert && !renewalSuccess && (
                <Alert
                    message="会员续期"
                    description="该会员已过期，请更新会员有效期并提交表单，系统将自动将会员状态恢复为正常。您可以点击右侧按钮一键设置一年有效期并保存。"
                    type="warning"
                    showIcon
                    style={{ marginBottom: 24 }}
                    action={
                        <Button 
                            size="small" 
                            type="primary"
                            onClick={handleOneClickRenewal}
                            loading={renewalLoading}
                        >
                            一键续期一年
                        </Button>
                    }
                />
            )}

            {/* 显示续期成功的提示 */}
            {renewalSuccess && (
                <Alert
                    message="续期成功"
                    description="会员已成功续期一年，状态已恢复正常。正在返回会员列表..."
                    type="success"
                    showIcon
                    style={{ marginBottom: 24 }}
                />
            )}

            {/* 会员基本信息 */}
            <Card
                title={<Title level={4} style={{margin: 0}}>会员基本信息</Title>}
                style={{marginBottom: 24}}
                variant="borderless"
                className="card-shadow"
            >
                <Row gutter={[24, 16]}>
                    <Col xs={24} sm={24} md={12}>
                        <Form.Item
                            name="name"
                            label={<span><UserOutlined style={styles.formItemIcon} /> 会员姓名</span>}
                            rules={[{ required: true, message: '请输入会员姓名' }]}
                        >
                            <Input placeholder="请输入会员姓名" size="large" />
                        </Form.Item>
                    </Col>
                    <Col xs={24} sm={24} md={12}>
                        <Form.Item
                            name="idNumber"
                            label={<span><IdcardOutlined style={styles.formItemIcon} /> 身份证号</span>}
                            rules={[
                                { required: true, message: '请输入身份证号' },
                                { pattern: /(^\d{15}$)|(^\d{18}$)|(^\d{17}(\d|X|x)$)/, message: '请输入有效的身份证号' }
                            ]}
                        >
                            <Input placeholder="请输入身份证号" size="large" />
                        </Form.Item>
                    </Col>
                    <Col xs={24} sm={24} md={12}>
                        <Form.Item
                            name="phone"
                            label={<span><PhoneOutlined style={styles.formItemIcon} /> 手机号</span>}
                            rules={[
                                { required: true, message: '请输入手机号' },
                                { pattern: /^1[3-9]\d{9}$/, message: '请输入有效的手机号' }
                            ]}
                        >
                            <Input placeholder="请输入手机号" size="large" />
                        </Form.Item>
                    </Col>
                    <Col xs={24} sm={24} md={12}>
                        <Form.Item
                            name="email"
                            label={<span><MailOutlined style={styles.formItemIcon} /> 邮箱</span>}
                            rules={[
                                { required: true, message: '请输入邮箱地址' },
                                { type: 'email', message: '请输入有效的邮箱格式' }
                            ]}
                        >
                            <Input placeholder="请输入邮箱地址" size="large" />
                        </Form.Item>
                    </Col>
                    <Col span={24}>
                        <Form.Item
                            name="address"
                            label={<span><HomeOutlined style={styles.formItemIcon} /> 地址</span>}
                        >
                            <Input.TextArea rows={2} placeholder="请输入详细地址（选填）" />
                        </Form.Item>
                    </Col>
                </Row>
            </Card>

            {/* 会员等级信息 */}
            <Card
                title={<Title level={4} style={{margin: 0}}>会员等级信息</Title>}
                style={{marginBottom: 24}}
                variant="borderless"
                className="card-shadow"
            >
                <Row gutter={[24, 16]}>
                    <Col xs={24} sm={24} md={12}>
                        <Form.Item
                            name="groupId"
                            label={<span><TagOutlined style={styles.formItemIcon} /> 会员等级</span>}
                            rules={[{ required: true, message: '请选择会员等级' }]}
                        >
                            <Select placeholder="请选择会员等级" size="large">
                                {memberGroups.map(group => (
                                    <Option key={group.id} value={group.id}>
                                        {group.name} (折扣: {group.discount * 100}%)
                                    </Option>
                                ))}
                            </Select>
                        </Form.Item>
                    </Col>
                    <Col xs={24} sm={24} md={12}>
                        <Form.Item
                            name="validUntil"
                            label={
                                <span>
                                    <CalendarOutlined style={styles.formItemIcon} /> 有效期至
                                    <Tooltip title="会员的有效期限，默认为三年后">
                                        <QuestionCircleOutlined style={{ marginLeft: 8 }} />
                                    </Tooltip>
                                </span>
                            }
                            rules={[{ required: true, message: '请选择有效期' }]}
                        >
                            <Input 
                                type="date" 
                                size="large"
                            />
                        </Form.Item>
                    </Col>
                </Row>
            </Card>

            {/* 账户初始设置 - 仅新增模式 */}
            {!isEdit && (
                <Card
                    title={<Title level={4} style={{margin: 0}}>账户初始设置</Title>}
                    style={{marginBottom: 24}}
                    variant="borderless"
                    className="card-shadow"
                >
                    <Row gutter={[24, 16]}>
                        <Col xs={24} sm={24} md={12}>
                            <Form.Item
                                name="balance"
                                label={<span><WalletOutlined style={styles.formItemIcon} /> 初始余额</span>}
                            >
                                <InputNumber
                                    min={0}
                                    precision={2}
                                    style={{ width: '100%' }}
                                    prefix="¥"
                                    placeholder="请输入初始余额"
                                    size="large"
                                />
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={24} md={12}>
                            <Form.Item
                                name="points"
                                label={<span><TrophyOutlined style={styles.formItemIcon} /> 初始积分</span>}
                            >
                                <InputNumber 
                                    min={0} 
                                    style={{ width: '100%' }} 
                                    placeholder="请输入初始积分"
                                    size="large"
                                />
                            </Form.Item>
                        </Col>
                    </Row>
                    <Paragraph style={styles.helpText}>
                        注意: 初始余额和积分一旦设置成功后，只能通过充值和积分调整来变更。
                    </Paragraph>
                    
                    {/* 密码设置部分 */}
                    <Divider orientation="left">账号密码设置</Divider>
                    <Alert
                        message="密码提示"
                        description="默认情况下，系统会使用身份证号后六位作为初始密码。您也可以选择手动设置密码。"
                        type="info"
                        showIcon
                        style={{ marginBottom: 16 }}
                    />
                    
                    <Row gutter={[24, 16]}>
                        <Col span={24}>
                            <div style={{ display: 'flex', alignItems: 'center', marginBottom: 16 }}>
                                <Switch 
                                    checked={useCustomPassword}
                                    onChange={(checked) => setUseCustomPassword(checked)}
                                />
                                <span style={{ marginLeft: 8 }}>
                                    {useCustomPassword ? '使用默认密码（身份证后六位）' : '使用自定义密码'}
                                </span>
                            </div>
                        </Col>
                        
                        {useCustomPassword && (
                            <Col span={24}>
                                <Form.Item
                                    name="password"
                                    label={<span><LockOutlined style={styles.formItemIcon} /> 自定义密码</span>}
                                    rules={[
                                        { required: useCustomPassword, message: '请输入密码' },
                                        { min: 6, message: '密码长度不能少于6位' }
                                    ]}
                                >
                                    <Input.Password placeholder="请输入自定义密码" size="large" />
                                </Form.Item>
                            </Col>
                        )}
                    </Row>
                </Card>
            )}

            {/* 积分调整 - 仅编辑模式 */}
            {isEdit && (
                <Card
                    title={<Title level={4} style={{margin: 0}}>积分调整</Title>}
                    style={{marginBottom: 24}}
                    variant="borderless"
                    className="card-shadow"
                >
                    <Row>
                        <Col span={24}>
                            <Form.Item
                                name="points"
                                label={<span><TrophyOutlined style={styles.formItemIcon} /> 调整后积分</span>}
                            >
                                <InputNumber 
                                    style={{ width: '100%' }} 
                                    placeholder="请输入调整后的积分" 
                                    size="large"
                                />
                            </Form.Item>
                            <Paragraph style={styles.helpText}>
                                当前积分为 <Text strong>{member?.points || 0}</Text>。调整后的积分将覆盖原有积分，并记录为一次积分调整操作。
                            </Paragraph>
                        </Col>
                    </Row>
                </Card>
            )}

            {/* 提交按钮 */}
            <div style={styles.buttonGroup}>
                <Space size="large">
                    <Button 
                        type="primary" 
                        htmlType="submit" 
                        loading={loading} 
                        size="large"
                        icon={<SaveOutlined />}
                    >
                        {isEdit ? '保存会员信息' : '创建会员'}
                    </Button>
                    <Button 
                        onClick={() => navigate('/members')} 
                        size="large"
                        icon={<RollbackOutlined />}
                    >
                        返回列表
                    </Button>
                </Space>
            </div>
        </Form>
    );

    return (
        <div style={styles.container}>
            <Suspense fallback={<Spin />}>
                <BreadcrumbNav items={breadcrumbItems} showHomeItem={true} />
            </Suspense>
            
            {initialLoading ? (
                <Card style={styles.card}>
                    <Skeleton active avatar paragraph={{ rows: 8 }} />
                </Card>
            ) : (
                <>
                    {/* 页面标题区 */}
                    <Row gutter={16} style={{ marginBottom: '24px' }}>
                        <Col span={24}>
                            <Card style={styles.card}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <div style={{ display: 'flex', alignItems: 'center' }}>
                                        <Avatar size={64} icon={<UserOutlined />} style={{
                                            ...styles.memberAvatar,
                                            backgroundColor: isExpiredRenewal ? '#faad14' : isEdit ? '#1890ff' : '#52c41a' // 续期、编辑和新增用不同颜色区分
                                        }} />
                                        <div style={{ marginLeft: '16px' }}>
                                            <Title level={2} style={{ margin: 0 }}>
                                                {isExpiredRenewal ? '会员续期' : (isEdit ? '编辑会员' : '新增会员')}
                                                {isExpiredRenewal && <Tag color="warning" style={{ marginLeft: 12 }}>已过期</Tag>}
                                            </Title>
                                            <Text type="secondary">
                                                {isExpiredRenewal 
                                                    ? `为 ${member?.name || '会员'} 进行有效期续期并恢复正常状态`
                                                    : (isEdit ? '更新会员信息并管理会员账户' : '创建新会员并设置初始信息')}
                                            </Text>
                                        </div>
                                    </div>
                                    <Space size="middle">
                                        <Button icon={<RollbackOutlined />} onClick={() => navigate('/members')}>
                                            返回列表
                                        </Button>
                                        {isEdit && memberIdNumber && (
                                            <Button 
                                                type="primary" 
                                                icon={<WalletOutlined />}
                                                onClick={() => navigate(`/members/${memberIdNumber}/recharge`)}
                                            >
                                                会员充值
                                            </Button>
                                        )}
                                    </Space>
                                </div>
                            </Card>
                        </Col>
                    </Row>

                    {/* 会员表单 */}
                    <div className="member-form-container">
                        {renderForm()}
                    </div>
                </>
            )}
        </div>
    );
};

export default MemberForm; 