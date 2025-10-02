import React, { startTransition, useState } from 'react';
import { Layout, Button, Typography, Avatar, Dropdown, message, Tooltip, Modal, Form, Input } from 'antd';
import { LogoutOutlined, UserOutlined, DownOutlined, HighlightOutlined, LockOutlined, EditOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import type { MenuProps } from 'antd';
import { AuthService } from '../services/auth.service';
import '../styles/adminTransition.css';
import AnimatedIcon from './AnimatedIcon';
import FloatingBookIcon from './FloatingBookIcon';
import { useNavigation } from '../hooks/useNavigation';

const { Header } = Layout;
const { Text, Title } = Typography;

// 祝福语列表
const blessings = [
    "愿你的生活如书页般精彩纷呈！",
    "知识的海洋里，愿你扬帆远航！",
    "书香伴你，智慧相随！",
    "阅读点亮智慧，知识创造未来！",
    "愿你在书海中寻找到心灵的宁静！",
    "以书为友，以智慧为伴！",
    "愿知识的种子在你心中生根发芽！",
    "好读书，读好书，愿你满载而归！",
    "愿你在知识的殿堂里找到无限可能！",
    "书是人类进步的阶梯，愿你攀登不止！"
];

// 随机获取一条祝福语
const getRandomBlessing = () => {
    const randomIndex = Math.floor(Math.random() * blessings.length);
    return blessings[randomIndex];
};

interface HeaderBarProps {
    style?: React.CSSProperties;
}

const HeaderBar: React.FC<HeaderBarProps> = ({ style }) => {
    const navigate = useNavigate();
    const smoothNavigate = useNavigation();
    const [form] = Form.useForm();
    
    // 个人信息修改弹窗状态
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [loading, setLoading] = useState(false);
    
    // 处理导航到首页的方法，使用平滑导航
    const handleHomeNavigation = () => {
        smoothNavigate('/');
    };
    
    // 显示随机祝福语
    const showRandomBlessing = () => {
        message.success(getRandomBlessing());
    };
    
    const handleLogout = () => {
        AuthService.logout(false);
        startTransition(() => {
            navigate('/login', { replace: true });
        });
    };
    
    const userInfo = JSON.parse(localStorage.getItem('user') || '{}');
    const username = userInfo.username || '未登录';
    const userRole = userInfo.role || '';
    const userId = userInfo.id || '';
    
    // 打开修改信息弹窗
    const showUserInfoModal = () => {
        form.setFieldsValue({
            username: username,
            oldPassword: '',
            newPassword: '',
            confirmPassword: ''
        });
        setIsModalVisible(true);
    };
    
    // 关闭弹窗
    const handleCancel = () => {
        setIsModalVisible(false);
        form.resetFields();
    };
    
    // 提交修改
    const handleUpdateUserInfo = async () => {
        try {
            const values = await form.validateFields();
            
            // 验证两次密码输入是否一致
            if (values.newPassword !== values.confirmPassword) {
                message.error('两次输入的新密码不一致！');
                return;
            }
            
            setLoading(true);
            
            // 构建请求数据
            const updateData: any = {
                id: userId
            };
            
            // 如果有修改用户名
            if (values.username && values.username !== username) {
                updateData.username = values.username;
            }
            
            // 如果有修改密码，则添加密码字段
            if (values.oldPassword && values.newPassword) {
                updateData.oldPassword = values.oldPassword;
                updateData.password = values.newPassword;
            }
            
            // 如果没有任何需要更新的数据
            if (!updateData.username && !updateData.password) {
                message.info('没有修改任何信息');
                setIsModalVisible(false);
                return;
            }
            
            // 调用API更新用户信息
            try {
                const response = await AuthService.updateUserInfo(updateData);
                
                if (response && response.success) {
                    message.success('个人信息更新成功！');
                    
                    // 关闭弹窗
                    setIsModalVisible(false);
                    
                    // 如果用户名已更改，刷新页面以应用更改
                    if (updateData.username && updateData.username !== username) {
                        window.location.reload();
                    }
                }
            } catch (error: any) {
                if (error.response?.data?.message) {
                    message.error(`更新失败: ${error.response.data.message}`);
                } else {
                    message.error('更新个人信息失败，请稍后重试！');
                }
            }
        } catch (error) {
            console.error('表单验证失败:', error);
        } finally {
            setLoading(false);
        }
    };
    
    // 角色显示中文
    const roleMap: Record<string, string> = {
        'admin': '管理员',
        'operator': '销售员',
        'customer': '客户',
        '': '未知角色'
    };
    
    // 根据用户角色获取头像颜色
    const getAvatarColor = (role: string): string => {
        switch (role) {
            case 'admin':
                return '#722ed1'; // 紫色 - 管理员
            case 'operator':
                return '#13c2c2'; // 青色 - 销售员
            case 'customer':
                return '#52c41a'; // 绿色 - 客户
            default:
                return '#1890ff'; // 蓝色 - 默认
        }
    };
    
    const items: MenuProps['items'] = [
        {
            key: '1',
            icon: <EditOutlined style={{ color: getAvatarColor(userRole), fontSize: '16px', transform: 'none' }} />,
            label: (
                <span style={{ 
                    color: getAvatarColor(userRole), 
                    fontWeight: 500,
                    paddingLeft: '2px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    transform: 'none',
                    fontSize: '14px'
                }}>修改个人信息</span>
            ),
            className: 'admin-menu-item',
            onClick: showUserInfoModal
        },
        {
            type: 'divider',
        },
        {
            key: '2',
            icon: <LogoutOutlined style={{ color: '#ff4d4f', fontSize: '16px', transform: 'none' }} />,
            label: (
                <span style={{ 
                    color: '#ff4d4f', 
                    fontWeight: 500,
                    paddingLeft: '2px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    transform: 'none',
                    fontSize: '14px'
                }}>退出登录</span>
            ),
            className: 'admin-menu-item',
            onClick: handleLogout
        },
    ];
    
    const baseStyle: React.CSSProperties = { 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between', 
        padding: '0 24px',
        background: 'linear-gradient(90deg, #67b9ff, #6d8dff)',
        color: 'white',
        boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
        height: '64px',
        zIndex: 1000
    };
    
    // 合并传入的style和基础style
    const mergedStyle = { ...baseStyle, ...style };
    
    return (
        <>
            <Header 
                className="admin-header" 
                style={{ 
                    ...mergedStyle,
                    boxShadow: '0 1px 8px rgba(0, 0, 0, 0.05)',
                    transition: 'all 0.3s cubic-bezier(0.645, 0.045, 0.355, 1)',
                    position: 'sticky',
                    top: 0,
                    zIndex: 10
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center' }}>
                    <div style={{ 
                        marginRight: '14px', 
                        display: 'flex', 
                        alignItems: 'center', 
                        height: '64px',
                        position: 'relative',
                        top: '0px'
                    }}>
                        <FloatingBookIcon size={30} onClick={handleHomeNavigation} />
                    </div>
                    <div 
                        className="animated-title-wrapper" 
                        style={{ 
                            position: 'relative', 
                            overflow: 'hidden',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            height: '64px'
                        }}
                        onClick={handleHomeNavigation}
                    >
                        <Title 
                            level={4} 
                            style={{ 
                                margin: 0, 
                                color: 'white',
                                fontWeight: 500,
                                position: 'relative',
                                transition: 'all 0.3s ease'
                            }}
                        >
                            知识书店
                        </Title>
                    </div>
                    <Tooltip title="点击获取祝福语">
                        <div 
                            style={{ 
                                cursor: 'pointer', 
                                padding: '8px', 
                                margin: '-8px',
                                borderRadius: '4px',
                                transition: 'background-color 0.3s',
                                display: 'flex',
                                alignItems: 'center',
                                height: '64px'
                            }}
                            onClick={showRandomBlessing}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.1)';
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.backgroundColor = 'transparent';
                            }}
                        >
                            <AnimatedIcon 
                                icon={<HighlightOutlined style={{ fontSize: '24px', marginLeft: '12px' }} />}
                                effect='shake'
                            />
                        </div>
                    </Tooltip>
                </div>
                <div>
                    <Dropdown 
                        menu={{ items }} 
                        placement="bottomRight" 
                        trigger={['hover']}
                        getPopupContainer={() => document.body}
                        overlayStyle={{ 
                            minWidth: '150px',
                            boxShadow: '0 6px 16px -8px rgba(0,0,0,0.08), 0 9px 28px 0 rgba(0,0,0,0.05), 0 12px 48px 16px rgba(0,0,0,0.03)'
                        }} 
                        overlayClassName="admin-dropdown"
                        popupRender={(menu) => (
                            <div style={{ borderRadius: '8px', overflow: 'hidden' }}>
                                {menu}
                            </div>
                        )}
                    >
                        <div className="admin-icon" style={{ 
                            cursor: 'pointer', 
                            display: 'flex', 
                            alignItems: 'center',
                            height: '64px',
                            padding: '0 8px',
                            borderRadius: '4px',
                            transition: 'background-color 0.3s ease',
                            minWidth: '120px',
                            transform: 'none !important'
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.1)';
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = 'transparent';
                        }}
                        >
                            <Avatar 
                                style={{ 
                                    marginRight: '8px', 
                                    backgroundColor: getAvatarColor(userRole),
                                    color: '#fff'
                                }} 
                                icon={<UserOutlined />} 
                            />
                            <Text style={{ 
                                color: 'white', 
                                marginRight: '8px',
                                fontWeight: 500
                            }}>
                                {username}
                                <span style={{ 
                                    fontSize: '12px', 
                                    color: 'rgba(255, 255, 255, 0.85)',
                                    marginLeft: '8px',
                                    backgroundColor: 'rgba(255, 255, 255, 0.2)',
                                    padding: '1px 6px',
                                    borderRadius: '10px'
                                }}>
                                    {roleMap[userRole]}
                                </span>
                            </Text>
                            <DownOutlined style={{ color: 'white', fontSize: '12px' }} />
                        </div>
                    </Dropdown>
                </div>
            </Header>
            
            {/* 个人信息修改弹窗 */}
            <Modal
                title={
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                        <UserOutlined style={{ color: getAvatarColor(userRole), marginRight: '8px', fontSize: '18px' }} />
                        <span>修改个人信息</span>
                    </div>
                }
                open={isModalVisible}
                onCancel={handleCancel}
                footer={[
                    <Button key="cancel" onClick={handleCancel}>
                        取消
                    </Button>,
                    <Button 
                        key="submit" 
                        type="primary" 
                        loading={loading}
                        onClick={handleUpdateUserInfo}
                    >
                        保存修改
                    </Button>
                ]}
                maskClosable={false}
                destroyOnHidden={true}
            >
                <Form
                    form={form}
                    layout="vertical"
                    initialValues={{ username }}
                >
                    <Form.Item
                        name="username"
                        label="用户名"
                        rules={[
                            { required: true, message: '请输入用户名!' },
                            { min: 3, message: '用户名至少3个字符!' },
                            { max: 20, message: '用户名最多20个字符!' }
                        ]}
                    >
                        <Input prefix={<UserOutlined />} placeholder="用户名" />
                    </Form.Item>
                    
                    <div style={{ marginBottom: '16px', color: '#666', fontSize: '13px' }}>
                        如需修改密码，请填写以下信息；如不修改，请留空
                    </div>
                    
                    <Form.Item
                        name="oldPassword"
                        label="当前密码"
                        rules={[
                            { 
                                validator: (_, value) => {
                                    const newPassword = form.getFieldValue('newPassword');
                                    if (newPassword && !value) {
                                        return Promise.reject(new Error('修改密码时需要输入当前密码'));
                                    }
                                    return Promise.resolve();
                                }
                            }
                        ]}
                    >
                        <Input.Password 
                            prefix={<LockOutlined />} 
                            placeholder="当前密码" 
                            autoComplete="off"
                        />
                    </Form.Item>
                    
                    <Form.Item
                        name="newPassword"
                        label="新密码"
                        rules={[
                            { 
                                validator: (_, value) => {
                                    const oldPassword = form.getFieldValue('oldPassword');
                                    if (oldPassword && !value) {
                                        return Promise.reject(new Error('输入当前密码后，需要设置新密码'));
                                    }
                                    if (value && value.length < 6) {
                                        return Promise.reject(new Error('密码至少6个字符'));
                                    }
                                    return Promise.resolve();
                                }
                            }
                        ]}
                    >
                        <Input.Password 
                            prefix={<LockOutlined />} 
                            placeholder="新密码" 
                            autoComplete="new-password"
                        />
                    </Form.Item>
                    
                    <Form.Item
                        name="confirmPassword"
                        label="确认新密码"
                        dependencies={['newPassword']}
                        rules={[
                            ({ getFieldValue }) => ({
                                validator(_, value) {
                                    if (getFieldValue('newPassword') && !value) {
                                        return Promise.reject(new Error('请确认新密码'));
                                    }
                                    if (getFieldValue('newPassword') && getFieldValue('newPassword') !== value) {
                                        return Promise.reject(new Error('两次输入的密码不一致'));
                                    }
                                    return Promise.resolve();
                                },
                            }),
                        ]}
                    >
                        <Input.Password 
                            prefix={<LockOutlined />} 
                            placeholder="确认新密码" 
                            autoComplete="new-password"
                        />
                    </Form.Item>
                </Form>
            </Modal>
        </>
    );
};

export default HeaderBar; 