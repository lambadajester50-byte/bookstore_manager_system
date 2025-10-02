import React, { useState, useEffect, useCallback } from 'react';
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
    Badge,
    Modal,
    Tabs,
    Avatar,
    Typography,
    Statistic,
    Alert,
    Radio,
    Tooltip,
    Row,
    Col
} from 'antd';
import { SearchOutlined, PlusOutlined, EditOutlined, StopOutlined, CheckCircleOutlined, WalletOutlined, TrophyOutlined, BankOutlined, UserOutlined, DownloadOutlined } from '@ant-design/icons';
import { Member, MemberGroup, PointsLog, TransactionLog } from '../../types/member';
import { MemberService } from '../../services/member.service';
import { MemberGroupService } from '../../services/memberGroup.service';
import { useNavigate } from 'react-router-dom';
import { formatAmount } from '../../utils/format';
import { BreadcrumbNav } from '../../components/BreadcrumbNav';
import axios from '../../utils/axios';
import eventBus, { EventTypes } from '../../utils/eventBus';

const { Option } = Select;
const { Text } = Typography;

const MemberList: React.FC = () => {
    const navigate = useNavigate();
    const [members, setMembers] = useState<Member[]>([]);
    const [memberGroups, setMemberGroups] = useState<MemberGroup[]>([]);
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState('');
    const [groupId, setGroupId] = useState<number | undefined>();
    const [status, setStatus] = useState<string | undefined>();
    const [currentMemberId, setCurrentMemberId] = useState<number | null>(null);
    const [pointsLogs, setPointsLogs] = useState<PointsLog[]>([]);
    const [transactions, setTransactions] = useState<TransactionLog[]>([]);
    const [transactionSummary, setTransactionSummary] = useState<any>(null);
    const [transactionsModalVisible, setTransactionsModalVisible] = useState(false);
    const [modalLoading, setModalLoading] = useState(false);
    const [currentMember, setCurrentMember] = useState<Member | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalMembers, setTotalMembers] = useState(0);

    const loadMembers = useCallback(async () => {
        try {
            setLoading(true);
            const data = await MemberService.getMembers({
                search,
                groupId,
                status
            });
            setMembers(data);
            setTotalMembers(data.length);
        } catch (error) {
            console.error('加载会员列表失败:', error);
            message.error('加载会员列表失败');
        } finally {
            setLoading(false);
        }
    }, [search, groupId, status]);

    const loadMemberGroups = useCallback(async () => {
        try {
            const groups = await MemberGroupService.getMemberGroups();
            setMemberGroups(groups);
        } catch (error) {
            console.error('加载会员组失败:', error);
            message.error('加载会员组失败');
        }
    }, []);

    useEffect(() => {
        loadMembers();
        loadMemberGroups();
    }, [loadMembers, loadMemberGroups]);

    const handleToggleStatus = async (id: number, currentStatus: string) => {
        try {
            let newStatus: string;
            if (currentStatus === 'pending') {
                newStatus = 'normal'; // 审核通过
            } else {
                newStatus = currentStatus === 'normal' ? 'locked' : 'normal';
            }
            
            await MemberService.toggleMemberStatus(id, newStatus as 'normal' | 'locked' | 'expired' | 'pending');
            
            let successMessage = '';
            if (currentStatus === 'pending') {
                successMessage = '会员审核已通过';
                // 发布会员审核通过事件
                eventBus.publish(EventTypes.MEMBER_APPROVED, id);
            } else {
                successMessage = `会员已${newStatus === 'normal' ? '启用' : '停用'}`;
                // 发布会员状态变更事件
                eventBus.publish(EventTypes.MEMBER_STATUS_CHANGED, id, newStatus);
            }
            
            // 同时发布待处理项刷新事件，更新所有相关界面
            eventBus.publish(EventTypes.PENDING_COUNTS_REFRESH);
            
            message.success(successMessage);
            loadMembers();
        } catch (error) {
            console.error('更改会员状态失败:', error);
            message.error('更改会员状态失败');
        }
    };

    // 查看交易记录和积分记录
    const handleViewTransactions = async (memberId: number) => {
        try {
            setCurrentMemberId(memberId);
            setModalLoading(true);
            setTransactionsModalVisible(true);
            
            // 获取会员信息
            const member = await MemberService.getMember(memberId);
            setCurrentMember(member);
            
            // 并行获取交易记录和积分记录
            const [transactionsResponse, pointsResponse] = await Promise.all([
                MemberService.getTransactions(memberId),
                MemberService.getPointsLogs(memberId)
            ]);
            
            console.log('交易记录响应:', transactionsResponse);
            
            // 处理交易记录响应
            if (transactionsResponse && typeof transactionsResponse === 'object') {
                // 设置交易记录数据
                if ('data' in transactionsResponse) {
                    setTransactions(transactionsResponse.data);
                } else {
                    setTransactions(transactionsResponse);
                }
                
                // 设置汇总数据
                if ('summary' in transactionsResponse) {
                    console.log('交易汇总数据:', transactionsResponse.summary);
                    setTransactionSummary(transactionsResponse.summary);
                } else {
                    setTransactionSummary(null);
                }
            } else {
                setTransactions(transactionsResponse || []);
                setTransactionSummary(null);
            }
            
            // 处理积分记录响应
            setPointsLogs(Array.isArray(pointsResponse.data) ? pointsResponse.data : []);
            
            // 更新会员信息，确保显示最新积分数据
            if (pointsResponse.summary) {
                setCurrentMember(prev => {
                    if (!prev) return member;
                    return {
                        ...prev,
                        points: pointsResponse.summary.currentPoints
                    };
                });
            }
        } catch (error) {
            console.error('加载账户记录失败:', error);
            message.error('加载账户记录失败');
        } finally {
            setModalLoading(false);
        }
    };

    // 处理积分类型的显示
    const getPointsTypeText = (type: string, reason?: string) => {
        // 更具体地处理积分类型
        if (type === 'earn' && reason?.includes('购买')) return '购物获得';
        if (type === 'use' && reason?.includes('退货')) return '退货扣除';
        if (type === 'adjust' && reason?.includes('管理员')) return '管理员调整';
        
        const types = {
            earn: '获得积分',
            use: '使用积分',
            adjust: '积分调整'
        };
        return types[type as keyof typeof types] || type;
    };

    // 为积分添加颜色
    const getPointsColor = (type: string, points: number) => {
        if (type === 'earn') return 'green';
        if (type === 'use') return 'red';
        if (type === 'adjust') {
            return points >= 0 ? 'green' : 'red';
        }
        return 'default';
    };

    // 为金额添加颜色
    const getAmountColor = (type: string) => {
        const colors = {
            recharge: '#52c41a',
            consume: '#f5222d',
            refund: '#1890ff'
        };
        return colors[type as keyof typeof colors] || '#000000';
    };

    // 处理交易类型的显示
    const getTransactionTypeText = (type: string) => {
        const types = {
            recharge: '充值',
            consume: '消费',
            refund: '退款'
        };
        return types[type as keyof typeof types] || type;
    };

    // 添加过滤交易类型的函数
    const handleFilterTransactions = (type: string | null) => {
        if (currentMemberId === null) return;
        
        setModalLoading(true);
        
        // 如果选择了全部，重新加载所有交易
        if (type === null) {
            MemberService.getTransactions(currentMemberId)
                .then(response => {
                    console.log('筛选全部交易响应:', response);
                    
                    // 处理交易记录响应
                    if (response && typeof response === 'object') {
                        // 设置交易记录数据
                        if ('data' in response) {
                            setTransactions(response.data);
                        } else {
                            setTransactions(response);
                        }
                        
                        // 设置汇总数据
                        if ('summary' in response) {
                            console.log('交易汇总数据:', response.summary);
                            setTransactionSummary(response.summary);
                        } else {
                            setTransactionSummary(null);
                        }
                    } else {
                        setTransactions(response || []);
                        setTransactionSummary(null);
                    }
                })
                .catch(error => {
                    console.error('加载交易记录失败:', error);
                    message.error('加载交易记录失败');
                })
                .finally(() => {
                    setModalLoading(false);
                });
            return;
        }
        
        // 如果选择了特定类型，获取带参数的交易记录
        MemberService.getTransactions(currentMemberId, { type })
            .then(response => {
                console.log('筛选交易响应:', response);
                
                // 处理交易记录响应
                if (response && typeof response === 'object') {
                    // 设置交易记录数据
                    if ('data' in response) {
                        setTransactions(response.data);
                    } else {
                        setTransactions(response);
                    }
                    
                    // 设置汇总数据
                    if ('summary' in response) {
                        console.log('交易汇总数据:', response.summary);
                        setTransactionSummary(response.summary);
                    } else {
                        setTransactionSummary(null);
                    }
                } else {
                    setTransactions(response || []);
                    setTransactionSummary(null);
                }
            })
            .catch(error => {
                console.error('加载交易记录失败:', error);
                message.error('加载交易记录失败');
            })
            .finally(() => {
                setModalLoading(false);
            });
    };

    // 积分记录表格列定义
    const pointsColumns = [
        {
            title: '时间',
            dataIndex: 'createdAt',
            key: 'createdAt',
            render: (date: string) => new Date(date).toLocaleString()
        },
        {
            title: '类型',
            dataIndex: 'type',
            key: 'type',
            render: (type: string, record: PointsLog) => {
                const text = getPointsTypeText(type, record.reason);
                const color = getPointsColor(type, record.points);
                return <Tag color={color}>{text}</Tag>;
            }
        },
        {
            title: '积分变动',
            dataIndex: 'points',
            key: 'points',
            render: (points: number, record: PointsLog) => {
                const isNegative = points < 0 || record.type === 'use';
                const color = isNegative ? '#f5222d' : '#52c41a';
                const displayPoints = Math.abs(points);
                const prefix = isNegative ? '-' : '+';
                return <span style={{ color }}>{prefix}{displayPoints}</span>;
            }
        },
        {
            title: '变动前积分',
            dataIndex: 'pointsBefore',
            key: 'pointsBefore'
        },
        {
            title: '变动后积分',
            dataIndex: 'pointsAfter',
            key: 'pointsAfter'
        },
        {
            title: '相关订单',
            dataIndex: 'relatedOrder',
            key: 'relatedOrder',
            render: (order: string) => order || '-'
        },
        {
            title: '备注',
            dataIndex: 'reason',
            key: 'reason',
            render: (reason: string) => reason || '-'
        }
    ];

    // 交易记录表格列定义
    const transactionColumns = [
        {
            title: '时间',
            dataIndex: 'createdAt',
            key: 'createdAt',
            render: (date: string) => new Date(date).toLocaleString()
        },
        {
            title: '类型',
            dataIndex: 'type',
            key: 'type',
            render: (type: string) => {
                const text = getTransactionTypeText(type);
                const color = type === 'recharge' ? 'green' : type === 'consume' ? 'red' : 'blue';
                return <Tag color={color}>{text}</Tag>;
            }
        },
        {
            title: '金额',
            dataIndex: 'amount',
            key: 'amount',
            render: (amount: number, record: TransactionLog) => {
                const color = getAmountColor(record.type);
                const prefix = record.type === 'consume' ? '-' : '+';
                
                // 确保金额是数字类型
                const numAmount = typeof amount === 'number' ? amount : parseFloat(String(amount));
                if (isNaN(numAmount)) {
                    return <span style={{ color }}>¥0.00</span>;
                }
                
                return <span style={{ color }}>{prefix}¥{Math.abs(numAmount).toFixed(2)}</span>;
            }
        },
        {
            title: '变动前余额',
            dataIndex: 'balanceBefore',
            key: 'balanceBefore',
            render: (balance: number) => {
                return typeof balance === 'number' ? 
                    `¥${balance.toFixed(2)}` : 
                    `¥${balance || '0.00'}`;
            }
        },
        {
            title: '变动后余额',
            dataIndex: 'balanceAfter',
            key: 'balanceAfter',
            render: (balance: number) => {
                return typeof balance === 'number' ? 
                    `¥${balance.toFixed(2)}` : 
                    `¥${balance || '0.00'}`;
            }
        },
        {
            title: '相关订单',
            dataIndex: 'relatedOrder',
            key: 'relatedOrder',
            render: (order: string, record: TransactionLog) => {
                // 如果已有相关订单字段，则直接显示
                if (order) return order;
                
                // 否则，从备注中提取订单号
                if (record.remark) {
                    // 匹配 "订单 XXXX" 或 "订单号: XXXX" 或 "订单: XXXX" 等模式
                    const orderMatch = record.remark.match(/订单\s*[:：]?\s*([A-Za-z0-9]+)/);
                    if (orderMatch && orderMatch[1]) {
                        return <span title={record.remark}>{orderMatch[1]}</span>;
                    }
                    
                    // 如果备注包含明确的订单号格式（例如以年月日开头的数字，如202503201446497020）
                    const dateOrderMatch = record.remark.match(/([0-9]{14,})/);
                    if (dateOrderMatch && dateOrderMatch[1]) {
                        return <span title={record.remark}>{dateOrderMatch[1]}</span>;
                    }
                }
                
                return '-';
            }
        },
        {
            title: '备注',
            dataIndex: 'remark',
            key: 'remark',
            render: (remark: string, record: TransactionLog) => {
                if (!remark) return '-';
                
                // 如果备注中包含订单号信息，提取实际的备注部分
                let cleanRemark = remark;
                
                // 移除"订单 XXXX"格式的文本
                cleanRemark = cleanRemark.replace(/订单\s*[:：]?\s*[A-Za-z0-9]+\s*/, '');
                
                // 移除单独的订单号格式
                cleanRemark = cleanRemark.replace(/\b[0-9]{14,}\b\s*/, '');
                
                // 整理空格，如果备注为空则显示破折号
                cleanRemark = cleanRemark.trim();
                
                if (!cleanRemark) return '-';
                
                // 如果备注太长，显示截断版本并添加提示
                if (cleanRemark.length > 30) {
                    return <Tooltip title={cleanRemark}>{cleanRemark.substring(0, 30)}...</Tooltip>;
                }
                
                return cleanRemark;
            }
        }
    ];

    const columns = [
        {
            title: '会员姓名',
            dataIndex: 'name',
            key: 'name',
        },
        {
            title: '手机号',
            dataIndex: 'phone',
            key: 'phone',
        },
        {
            title: '会员等级',
            dataIndex: 'group',
            key: 'group',
            render: (group: any) => group ? group.name : '-'
        },
        {
            title: '折扣率',
            dataIndex: ['group', 'discount'],
            key: 'discount',
            render: (rate: number) => rate ? `${rate * 100}%` : '-'
        },
        {
            title: '余额',
            dataIndex: 'balance',
            key: 'balance',
            render: (balance: any) => formatAmount(balance, '¥', '¥0.00')
        },
        {
            title: '积分',
            dataIndex: 'points',
            key: 'points',
            render: (points: any) => {
                const numPoints = typeof points === 'number' ? points : parseInt(points);
                return !isNaN(numPoints) ? numPoints : 0;
            }
        },
        {
            title: '状态',
            dataIndex: 'status',
            key: 'status',
            render: (status: string) => {
                const statusConfig = {
                    normal: { color: 'success', text: '正常' },
                    locked: { color: 'error', text: '锁定' },
                    expired: { color: 'warning', text: '已过期' },
                    pending: { color: 'processing', text: '待审核' }
                };
                
                const config = statusConfig[status as keyof typeof statusConfig] || { color: 'default', text: status };
                return <Tag color={config.color}>{config.text}</Tag>;
            }
        },
        {
            title: '操作',
            key: 'action',
            render: (_: any, record: Member) => (
                <Space size="middle">
                    <Button 
                        type="link" 
                        icon={<EditOutlined />}
                        onClick={() => navigate(`/members/${record.id}`)}
                    >
                        编辑
                    </Button>
                    {record.status === 'pending' ? (
                        <Popconfirm
                            title="确定要审核通过该会员吗?"
                            onConfirm={() => handleToggleStatus(record.id, 'pending')}
                            okText="确定"
                            cancelText="取消"
                        >
                            <Button 
                                type="link" 
                                icon={<CheckCircleOutlined />}
                                style={{ color: 'green' }}
                            >
                                审核通过
                            </Button>
                        </Popconfirm>
                    ) : (
                        <Popconfirm
                            title={`确定要${record.status === 'normal' ? '停用' : '启用'}该会员吗?`}
                            onConfirm={() => handleToggleStatus(record.id, record.status)}
                            okText="确定"
                            cancelText="取消"
                        >
                            <Button 
                                type="link" 
                                danger={record.status === 'normal'}
                                icon={record.status === 'normal' ? <StopOutlined /> : <CheckCircleOutlined />}
                            >
                                {record.status === 'normal' ? '停用' : '启用'}
                            </Button>
                        </Popconfirm>
                    )}
                    <Button 
                        type="link" 
                        onClick={() => navigate(`/members/${record.id}/recharge`)}
                        disabled={record.status === 'pending'}
                    >
                        充值
                    </Button>
                    <Button 
                        type="link" 
                        onClick={() => handleViewTransactions(record.id)}
                        disabled={record.status === 'pending'}
                        icon={<WalletOutlined />}
                    >
                        账户记录
                    </Button>
                </Space>
            ),
        },
    ];

    // 导出会员列表
    const handleExportMembers = async () => {
        try {
            const response = await axios.get('/api/export/members', {
                responseType: 'blob',
                params: {
                    search,
                    groupId,
                    status
                }
            });
            
            // 创建下载链接
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            
            // 设置文件名
            const filename = `会员列表_${new Date().toISOString().split('T')[0]}.csv`;
            link.setAttribute('download', filename);
            
            // 添加到文档并触发下载
            document.body.appendChild(link);
            link.click();
            
            // 清理
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            
            message.success('已将"会员列表"保存到您的下载文件夹');
        } catch (error) {
            console.error('导出会员列表失败:', error);
            message.error('导出会员列表失败');
        }
    };
    
    // 导出会员交易记录
    const handleExportTransactions = async (memberId: number) => {
        try {
            const response = await axios.get('/api/export/transactions', {
                responseType: 'blob',
                params: {
                    memberId
                }
            });
            
            // 创建下载链接
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            
            // 设置文件名
            const memberName = currentMember?.name || '会员';
            const filename = `${memberName}_交易记录_${new Date().toISOString().split('T')[0]}.csv`;
            link.setAttribute('download', filename);
            
            // 添加到文档并触发下载
            document.body.appendChild(link);
            link.click();
            
            // 清理
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            
            message.success(`已将"${memberName} 交易记录"保存到您的下载文件夹`);
        } catch (error) {
            console.error('导出交易记录失败:', error);
            message.error('导出交易记录失败');
        }
    };
    
    // 导出会员积分记录
    const handleExportPointsLogs = async (memberId: number) => {
        try {
            const response = await axios.get('/api/export/points-logs', {
                responseType: 'blob',
                params: {
                    memberId
                }
            });
            
            // 创建下载链接
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            
            // 设置文件名
            const memberName = currentMember?.name || '会员';
            const filename = `${memberName}_积分记录_${new Date().toISOString().split('T')[0]}.csv`;
            link.setAttribute('download', filename);
            
            // 添加到文档并触发下载
            document.body.appendChild(link);
            link.click();
            
            // 清理
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            
            message.success(`已将"${memberName} 积分记录"保存到您的下载文件夹`);
        } catch (error) {
            console.error('导出积分记录失败:', error);
            message.error('导出积分记录失败');
        }
    };

    const handlePageChange = (page: number, pageSize: number) => {
        setCurrentPage(page);
        setPageSize(pageSize);
        loadMembers();
    };

    const handleTableChange = (pagination: any, filters: any, sorter: any) => {
        // 处理表格排序和过滤
        console.log('Table change:', pagination, filters, sorter);
    };

    // 会员详情页面，在显示会员信息的部分添加过期提示
    const renderMemberDetailHeader = (member: Member | null) => {
        if (!member) return null;
        
        return (
            <div style={{ marginBottom: 16 }}>
                <Space direction="vertical" style={{ width: '100%' }}>
                    <Space align="center">
                        <Avatar 
                            size={64} 
                            icon={<UserOutlined />} 
                            style={{ 
                                backgroundColor: member.status === 'normal' ? '#1890ff' : 
                                                 member.status === 'locked' ? '#ff4d4f' : 
                                                 member.status === 'expired' ? '#faad14' : '#8c8c8c' 
                            }} 
                        />
                        <div>
                            <Typography.Title level={4} style={{ margin: 0 }}>
                                {member.name}
                                <Tag 
                                    color={
                                        member.status === 'normal' ? 'success' : 
                                        member.status === 'locked' ? 'error' : 
                                        member.status === 'expired' ? 'warning' : 'default'
                                    }
                                    style={{ marginLeft: 8 }}
                                >
                                    {member.status === 'normal' ? '正常' : 
                                     member.status === 'locked' ? '锁定' : 
                                     member.status === 'expired' ? '已过期' : '其他状态'}
                                </Tag>
                            </Typography.Title>
                            <div>
                                <Text type="secondary">手机: {member.phone}</Text>
                                {member.email && (
                                    <Text type="secondary" style={{ marginLeft: 16 }}>
                                        邮箱: {member.email}
                                    </Text>
                                )}
                            </div>
                        </div>
                    </Space>
                    
                    {member.status === 'expired' && (
                        <Alert
                            message="会员已过期"
                            description={`该会员已过期，无法登录系统和进行消费。${member.validUntil ? `过期时间: ${new Date(member.validUntil).toLocaleDateString()}` : '请更新会员有效期'}并将状态改为正常。`}
                            type="warning"
                            showIcon
                        />
                    )}
                    
                    <Row gutter={16}>
                        <Col span={8}>
                            <Statistic 
                                title="会员余额" 
                                value={member.balance} 
                                precision={2} 
                                prefix="¥" 
                            />
                        </Col>
                        <Col span={8}>
                            <Statistic 
                                title="会员积分" 
                                value={member.points} 
                            />
                        </Col>
                        <Col span={8}>
                            <Statistic 
                                title="会员组" 
                                value={member.group?.name || '无分组'} 
                            />
                        </Col>
                    </Row>
                </Space>
            </div>
        );
    };

    return (
        <>
            <BreadcrumbNav currentPageName="会员管理" />
            <Card title="会员列表" extra={
                <Button
                    type="primary"
                    icon={<DownloadOutlined />}
                    onClick={handleExportMembers}
                >
                    导出列表
                </Button>
            }>
                <Space style={{ marginBottom: 16 }} size="middle">
                    <Input
                        placeholder="搜索会员姓名或手机号"
                        prefix={<SearchOutlined />}
                        style={{ width: 200 }}
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                    <Select
                        style={{ width: 120 }}
                        placeholder="会员等级"
                        allowClear
                        value={groupId}
                        onChange={setGroupId}
                    >
                        {memberGroups.map(group => (
                            <Option key={group.id} value={group.id}>{group.name}</Option>
                        ))}
                    </Select>
                    <Select
                        style={{ width: 120 }}
                        placeholder="会员状态"
                        allowClear
                        value={status}
                        onChange={setStatus}
                    >
                        <Option value="normal">正常</Option>
                        <Option value="locked">停用</Option>
                        <Option value="expired">过期</Option>
                        <Option value="pending">待审核</Option>
                    </Select>
                    <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        onClick={() => navigate('/members/new')}
                    >
                        新增会员
                    </Button>
                    <Button
                        onClick={() => navigate('/member-groups')}
                    >
                        会员等级管理
                    </Button>
                </Space>
                <Table
                    columns={columns}
                    dataSource={Array.isArray(members) ? members : []}
                    rowKey="id"
                    loading={loading}
                    pagination={{
                        current: currentPage,
                        pageSize,
                        total: totalMembers,
                        onChange: handlePageChange,
                        showTotal: (total) => `共 ${total} 条记录`,
                        showSizeChanger: true
                    }}
                    onChange={handleTableChange}
                />
            </Card>
            
            {/* 交易记录和积分记录整合Modal */}
            <Modal
                title={<Typography.Title level={4} style={{ margin: 0 }}>{currentMember?.name} 的会员详情</Typography.Title>}
                open={transactionsModalVisible}
                onCancel={() => setTransactionsModalVisible(false)}
                footer={null}
                width={1200}
                styles={{ body: { padding: '16px', background: '#f0f2f5' } }}
                destroyOnHidden
                style={{ top: 20 }}
            >
                {/* 会员信息卡片 */}
                <Card 
                    style={{ 
                        marginBottom: 16, 
                        borderRadius: '8px',
                        boxShadow: '0 1px 4px rgba(0,0,0,0.1)'
                    }}
                >
                    {renderMemberDetailHeader(currentMember)}
                    
                    <div style={{ marginTop: 16, textAlign: 'right' }}>
                        <Space size="middle">
                            <Button 
                                type="primary" 
                                icon={<PlusOutlined />}
                                onClick={() => navigate(`/members/${currentMemberId}/recharge`)}
                            >
                                会员充值
                            </Button>
                            
                            {currentMember?.status === 'expired' && (
                                <Button 
                                    type="primary"
                                    onClick={() => {
                                        if (currentMember) {
                                            // 导航到会员编辑页面并带上过期状态参数
                                            navigate(`/members/${currentMember.id}?expired=true`);
                                            setTransactionsModalVisible(false);
                                        }
                                    }}
                                >
                                    会员续期
                                </Button>
                            )}
                            
                            <Popconfirm
                                title={`确定要${currentMember?.status === 'normal' ? '停用' : '启用'}该会员吗?`}
                                onConfirm={() => {
                                    if (currentMember) {
                                        handleToggleStatus(currentMember.id, currentMember.status);
                                        setTransactionsModalVisible(false);
                                    }
                                }}
                                okText="确定"
                                cancelText="取消"
                            >
                                <Button 
                                    type={currentMember?.status === 'normal' ? 'default' : 'primary'}
                                    danger={currentMember?.status === 'normal'}
                                    icon={currentMember?.status === 'normal' ? <StopOutlined /> : <CheckCircleOutlined />}
                                >
                                    {currentMember?.status === 'normal' ? '停用会员' : '启用会员'}
                                </Button>
                            </Popconfirm>
                        </Space>
                    </div>
                </Card>

                {/* 标签页内容 */}
                <Card
                    style={{ 
                        borderRadius: '8px',
                        boxShadow: '0 1px 4px rgba(0,0,0,0.1)'
                    }}
                    styles={{ body: { padding: '0' } }}
                >
                    <Tabs 
                        defaultActiveKey="transactions" 
                        tabBarStyle={{ 
                            margin: '0',
                            padding: '8px 16px 0',
                            borderBottom: '1px solid #f0f0f0',
                            background: '#fafafa'
                        }}
                    >
                        <Tabs.TabPane 
                            tab={<span style={{ fontSize: 15 }}><BankOutlined /> 交易记录</span>} 
                            key="transactions"
                        >
                            <div style={{ padding: '16px' }}>
                                <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
                                    <Col>
                                        <Radio.Group 
                                            onChange={(e) => handleFilterTransactions(e.target.value)}
                                            defaultValue={null}
                                            buttonStyle="solid"
                                        >
                                            <Radio.Button value={null}>全部</Radio.Button>
                                            <Radio.Button value="recharge">
                                                <span style={{ color: '#52c41a' }}>充值</span>
                                            </Radio.Button>
                                            <Radio.Button value="consume">
                                                <span style={{ color: '#f5222d' }}>消费</span>
                                            </Radio.Button>
                                            <Radio.Button value="refund">
                                                <span style={{ color: '#1890ff' }}>退款</span>
                                            </Radio.Button>
                                        </Radio.Group>
                                    </Col>
                                    <Col>
                                        <Space>
                                            <Button 
                                                type="primary" 
                                                icon={<DownloadOutlined />}
                                                onClick={() => {
                                                    if (currentMember?.id) {
                                                        handleExportTransactions(currentMember.id);
                                                    }
                                                }}
                                            >
                                                导出交易记录
                                            </Button>
                                            <Input.Search 
                                                placeholder="搜索交易记录" 
                                                allowClear 
                                                enterButton
                                                onSearch={(value) => {
                                                    // 简单的客户端过滤
                                                    if (!value.trim()) {
                                                        if (currentMemberId) {
                                                            MemberService.getTransactions(currentMemberId)
                                                                .then(data => {
                                                                    setTransactions(data);
                                                                })
                                                                .catch(error => {
                                                                    console.error('重新加载交易记录失败:', error);
                                                                    message.error('重新加载交易记录失败');
                                                                });
                                                        }
                                                        return;
                                                    }
                                                    
                                                    const lowerValue = value.toLowerCase();
                                                    const filtered = transactions.filter(transaction => 
                                                        (transaction.remark && transaction.remark.toLowerCase().includes(lowerValue)) ||
                                                        (transaction.relatedOrder && transaction.relatedOrder.toLowerCase().includes(lowerValue)) ||
                                                        getTransactionTypeText(transaction.type).toLowerCase().includes(lowerValue)
                                                    );
                                                    setTransactions(filtered);
                                                }}
                                                style={{ width: 220 }}
                                            />
                                        </Space>
                                    </Col>
                                </Row>

                                <Table
                                    columns={transactionColumns}
                                    dataSource={Array.isArray(transactions) ? transactions : []}
                                    rowKey="id"
                                    loading={modalLoading}
                                    pagination={{ 
                                        pageSize: 8,
                                        showTotal: (total) => `共 ${total} 条记录`,
                                        size: "small"
                                    }}
                                    scroll={{ x: true }}
                                    bordered
                                    size="middle"
                                    style={{ marginBottom: 16 }}
                                    summary={() => {
                                        // 计算交易汇总 - 只在没有筛选时显示
                                        if (!transactions || transactions.length === 0) return null;
                                        
                                        // 确保transactions是数组
                                        const safeTransactions = Array.isArray(transactions) ? transactions : [];
                                        
                                        // 检查是否为全部交易视图 - 通过判断是否包含所有类型的交易
                                        const hasRecharge = safeTransactions.some(t => t.type === 'recharge');
                                        const hasConsume = safeTransactions.some(t => t.type === 'consume');
                                        const hasRefund = safeTransactions.some(t => t.type === 'refund');
                                        const isAllTransactionsView = (hasRecharge && hasConsume) || // 至少有充值和消费
                                                                      (hasRecharge && hasRefund) || // 至少有充值和退款
                                                                      (hasConsume && hasRefund);   // 至少有消费和退款
                                        
                                        if (!isAllTransactionsView) return null;
                                        
                                        // 使用后端提供的汇总数据或自行计算
                                        let totalRecharge = 0;
                                        let totalConsume = 0;
                                        let totalRefund = 0;
                                        let netChange = 0;

                                        // 优先使用后端提供的汇总数据
                                        if (transactionSummary) {
                                            totalRecharge = transactionSummary.totalRecharge || 0;
                                            totalConsume = transactionSummary.totalConsume || 0;
                                            totalRefund = transactionSummary.totalRefund || 0;
                                            netChange = transactionSummary.netChange || 0;
                                        } else {
                                            // 后备方案：前端计算汇总数据
                                            totalRecharge = safeTransactions
                                                .filter(t => t.type === 'recharge')
                                                .reduce((sum, t) => sum + (typeof t.amount === 'number' ? t.amount : 0), 0);
                                                
                                            totalConsume = safeTransactions
                                                .filter(t => t.type === 'consume')
                                                .reduce((sum, t) => sum + (typeof t.amount === 'number' ? t.amount : 0), 0);
                                                
                                            totalRefund = safeTransactions
                                                .filter(t => t.type === 'refund')
                                                .reduce((sum, t) => sum + (typeof t.amount === 'number' ? t.amount : 0), 0);
                                                
                                            netChange = totalRecharge + totalRefund + totalConsume; // 修正计算公式，消费金额已经是负值
                                        }
                                        
                                        return (
                                            <Table.Summary.Row>
                                                <Table.Summary.Cell index={0} colSpan={7}>
                                                    <Row gutter={16} justify="space-between" style={{ margin: '10px 0' }}>
                                                        <Col span={6}>
                                                            <Card 
                                                                size="small" 
                                                                style={{ 
                                                                    background: '#f6ffed', 
                                                                    border: '1px solid #b7eb8f',
                                                                    height: '100%'
                                                                }}
                                                            >
                                                                <Statistic 
                                                                    title="总充值" 
                                                                    value={totalRecharge} 
                                                                    precision={2} 
                                                                    prefix={<span style={{color: '#52c41a'}}>+¥</span>}
                                                                    valueStyle={{ color: '#52c41a', fontSize: 16 }}
                                                                />
                                                            </Card>
                                                        </Col>
                                                        <Col span={6}>
                                                            <Card 
                                                                size="small" 
                                                                style={{ 
                                                                    background: '#fff1f0', 
                                                                    border: '1px solid #ffa39e',
                                                                    height: '100%'
                                                                }}
                                                            >
                                                                <Statistic 
                                                                    title="总消费" 
                                                                    value={Math.abs(totalConsume)} 
                                                                    precision={2} 
                                                                    prefix={<span style={{color: '#f5222d'}}>-¥</span>}
                                                                    valueStyle={{ color: '#f5222d', fontSize: 16 }}
                                                                />
                                                            </Card>
                                                        </Col>
                                                        <Col span={6}>
                                                            <Card 
                                                                size="small" 
                                                                style={{ 
                                                                    background: '#e6f7ff', 
                                                                    border: '1px solid #91d5ff',
                                                                    height: '100%'
                                                                }}
                                                            >
                                                                <Statistic 
                                                                    title="总退款" 
                                                                    value={totalRefund} 
                                                                    precision={2} 
                                                                    prefix={<span style={{color: '#1890ff'}}>+¥</span>}
                                                                    valueStyle={{ color: '#1890ff', fontSize: 16 }}
                                                                />
                                                            </Card>
                                                        </Col>
                                                        <Col span={6}>
                                                            <Card 
                                                                size="small" 
                                                                style={{ 
                                                                    background: netChange >= 0 ? '#f6ffed' : '#fff1f0', 
                                                                    border: netChange >= 0 ? '1px solid #b7eb8f' : '1px solid #ffa39e',
                                                                    height: '100%'
                                                                }}
                                                            >
                                                                <Statistic 
                                                                    title="净变化" 
                                                                    value={Math.abs(netChange)} 
                                                                    precision={2} 
                                                                    prefix={netChange >= 0 ? 
                                                                        <span style={{color: '#52c41a'}}>+¥</span> : 
                                                                        <span style={{color: '#f5222d'}}>-¥</span>
                                                                    }
                                                                    valueStyle={{ 
                                                                        color: netChange >= 0 ? '#52c41a' : '#f5222d',
                                                                        fontSize: 16 
                                                                    }}
                                                                />
                                                            </Card>
                                                        </Col>
                                                    </Row>
                                                </Table.Summary.Cell>
                                            </Table.Summary.Row>
                                        );
                                    }}
                                />
                            </div>
                        </Tabs.TabPane>
                        
                        <Tabs.TabPane 
                            tab={<span style={{ fontSize: 15 }}><TrophyOutlined /> 积分记录</span>} 
                            key="points"
                        >
                            <div style={{ padding: '16px' }}>
                                <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
                                    <Col span={16}>
                                        <Card 
                                            size="small"
                                            style={{ background: '#fcfcfc', border: '1px solid #f0f0f0' }}
                                        >
                                            <Space direction="vertical" size={4}>
                                                <div><Badge status="success" text="获得积分 - 通过购物或活动获得的积分" /></div>
                                                <div><Badge status="error" text="使用积分 - 积分兑换或退货减少的积分" /></div>
                                                <div><Badge status="processing" text="积分调整 - 管理员手动调整的积分" /></div>
                                            </Space>
                                        </Card>
                                    </Col>
                                    <Col>
                                        <Button 
                                            type="primary" 
                                            icon={<DownloadOutlined />}
                                            onClick={() => {
                                                if (currentMember?.id) {
                                                    handleExportPointsLogs(currentMember.id);
                                                }
                                            }}
                                        >
                                            导出积分记录
                                        </Button>
                                    </Col>
                                </Row>
                                
                                <Input.Search 
                                    placeholder="搜索积分记录" 
                                    allowClear 
                                    enterButton
                                    onSearch={(value) => {
                                        // 简单的客户端过滤，如果需要后端搜索，可以调用API
                                        if (!value.trim()) {
                                            if (currentMemberId) {
                                                MemberService.getPointsLogs(currentMemberId)
                                                    .then(response => {
                                                        setPointsLogs(Array.isArray(response.data) ? response.data : []);
                                                    })
                                                    .catch(error => {
                                                        console.error('重新加载积分记录失败:', error);
                                                        message.error('重新加载积分记录失败');
                                                    });
                                            }
                                            return;
                                        }
                                        
                                        const lowerValue = value.toLowerCase();
                                        const filtered = pointsLogs.filter(log => 
                                            (log.reason && log.reason.toLowerCase().includes(lowerValue)) ||
                                            (log.relatedOrder && log.relatedOrder.toLowerCase().includes(lowerValue)) ||
                                            getPointsTypeText(log.type, log.reason).toLowerCase().includes(lowerValue)
                                        );
                                        setPointsLogs(filtered);
                                    }}
                                    style={{ marginBottom: 16, width: 220 }}
                                />
                                <Table
                                    columns={pointsColumns}
                                    dataSource={Array.isArray(pointsLogs) ? pointsLogs : []}
                                    rowKey="id"
                                    loading={modalLoading}
                                    pagination={{ 
                                        pageSize: 8,
                                        showTotal: (total) => `共 ${total} 条记录`,
                                        size: "small"
                                    }}
                                    scroll={{ x: true }}
                                    bordered
                                    size="middle"
                                    style={{ marginBottom: 16 }}
                                    summary={() => {
                                        // 计算积分汇总
                                        const totalEarned = pointsLogs
                                            .filter(log => log.type === 'earn')
                                            .reduce((sum, log) => sum + log.points, 0);
                                            
                                        const totalUsed = Math.abs(pointsLogs
                                            .filter(log => log.type === 'use')
                                            .reduce((sum, log) => sum + log.points, 0));
                                            
                                        const totalAdjusted = pointsLogs
                                            .filter(log => log.type === 'adjust')
                                            .reduce((sum, log) => sum + log.points, 0);
                                            
                                        return (
                                            <Table.Summary.Row>
                                                <Table.Summary.Cell index={0} colSpan={7}>
                                                    <Row gutter={16} justify="space-between" style={{ margin: '10px 0' }}>
                                                        <Col span={8}>
                                                            <Card 
                                                                size="small" 
                                                                style={{ 
                                                                    background: '#f6ffed',
                                                                    border: '1px solid #b7eb8f',
                                                                    height: '100%'
                                                                }}
                                                            >
                                                                <Statistic 
                                                                    title="已获得积分" 
                                                                    value={totalEarned} 
                                                                    prefix={<span style={{color: '#52c41a'}}>+</span>}
                                                                    valueStyle={{ color: '#52c41a', fontSize: 16 }}
                                                                />
                                                            </Card>
                                                        </Col>
                                                        <Col span={8}>
                                                            <Card 
                                                                size="small" 
                                                                style={{ 
                                                                    background: '#fff1f0',
                                                                    border: '1px solid #ffa39e',
                                                                    height: '100%'
                                                                }}
                                                            >
                                                                <Statistic 
                                                                    title="已使用积分" 
                                                                    value={totalUsed} 
                                                                    prefix={<span style={{color: '#f5222d'}}>-</span>}
                                                                    valueStyle={{ color: '#f5222d', fontSize: 16 }}
                                                                />
                                                            </Card>
                                                        </Col>
                                                        <Col span={8}>
                                                            <Card 
                                                                size="small" 
                                                                style={{ 
                                                                    background: totalAdjusted >= 0 ? '#f6ffed' : '#fff1f0',
                                                                    border: totalAdjusted >= 0 ? '1px solid #b7eb8f' : '1px solid #ffa39e',
                                                                    height: '100%'
                                                                }}
                                                            >
                                                                <Statistic 
                                                                    title="调整积分" 
                                                                    value={Math.abs(totalAdjusted)} 
                                                                    prefix={totalAdjusted >= 0 ? 
                                                                        <span style={{color: '#52c41a'}}>+</span> : 
                                                                        <span style={{color: '#f5222d'}}>-</span>
                                                                    }
                                                                    valueStyle={{ 
                                                                        color: totalAdjusted >= 0 ? '#52c41a' : '#f5222d',
                                                                        fontSize: 16 
                                                                    }}
                                                                />
                                                            </Card>
                                                        </Col>
                                                    </Row>
                                                </Table.Summary.Cell>
                                            </Table.Summary.Row>
                                        );
                                    }}
                                />
                            </div>
                        </Tabs.TabPane>
                    </Tabs>
                </Card>
            </Modal>
        </>
    );
};

export default MemberList; 