import React, { useEffect, useState, Suspense } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { 
  Card, Table, Typography, Space, DatePicker, Button, Input, Alert, Tag, 
  Tooltip, Badge, Avatar, Statistic, Divider, Empty, Spin, message
} from 'antd';
import Row from 'antd/lib/row';
import Col from 'antd/lib/col';
import { 
  SearchOutlined, ReloadOutlined, BookOutlined, ShoppingCartOutlined,
  UserOutlined, DollarOutlined, CalendarOutlined, BarChartOutlined,
  FileTextOutlined, ExportOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import type { RangePickerProps } from 'antd/es/date-picker';
import type { ColumnsType } from 'antd/es/table';
import type { SortOrder } from 'antd/es/table/interface';
import { MemberService } from '../../services/member.service';
import { MemberBookPurchaseStat } from '../../types/member';
import { formatAmount } from '../../utils/format';

// 动态导入 BreadcrumbNav 以避免循环依赖
const BreadcrumbNav = React.lazy(() => import('../../components/BreadcrumbNav').then(module => ({ default: module.BreadcrumbNav })));

const { Title, Text, Paragraph } = Typography;
const { RangePicker } = DatePicker;

// 定义分类颜色映射
const categoryColors: Record<string, string> = {
  'literature': 'blue',
  'technology': 'green',
  'education': 'purple',
  'economics': 'orange',
  'life': 'cyan',
  'other': 'gray'
};

// 获取分类的中文名称
const getCategoryName = (category: string): string => {
  const categoryMap: Record<string, string> = {
    'literature': '文学',
    'technology': '科技',
    'education': '教育',
    'economics': '经济',
    'life': '生活',
    'other': '其他'
  };
  return categoryMap[category] || category;
};

// 定义路由参数接口
interface MemberBookStatsParams {
  memberId: string;
}

const MemberBookStats: React.FC = () => {
  const navigate = useNavigate();
  // 使用Record<string, string | undefined>类型来满足useParams的约束
  const { memberId } = useParams<Record<string, string | undefined>>();
  const location = useLocation();
  
  const [stats, setStats] = useState<MemberBookPurchaseStat[]>([]);
  const [memberName, setMemberName] = useState<string>('未知会员');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState({
    totalQuantity: 0,
    totalSpent: 0
  });
  
  // 过滤条件
  const [filters, setFilters] = useState({
    startDate: null as string | null,
    endDate: null as string | null,
  });
  
  // 计算各分类统计
  const categoryStats = React.useMemo(() => {
    const result: Record<string, { count: number, amount: number }> = {};
    
    stats.forEach(item => {
      const category = item.category || 'other';
      if (!result[category]) {
        result[category] = { count: 0, amount: 0 };
      }
      result[category].count += item.quantity;
      result[category].amount += item.totalSpent;
    });
    
    return Object.entries(result).map(([category, data]) => ({
      category,
      categoryName: getCategoryName(category),
      count: data.count,
      amount: data.amount
    }));
  }, [stats]);
  
  // 加载数据
  const loadData = async () => {
    if (!memberId) {
      setError('会员ID不能为空');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await MemberService.getMemberBookPurchaseStats(
        parseInt(memberId),
        filters.startDate || undefined,
        filters.endDate || undefined
      );
      
      console.log('获取会员购书统计数据:', response);
      
      // 检查响应格式
      if (!response || !response.status || response.status !== 'success') {
        throw new Error(response?.message || '返回数据格式错误');
      }
      
      // 解构响应数据
      const { data = [], memberName: name = '未知会员', summary: summaryData } = response;
      
      // 确保数据是数组
      if (!Array.isArray(data)) {
        setStats([]);
        setMemberName(name);
        setSummary({ totalQuantity: 0, totalSpent: 0 });
        return;
      }
      
      // 处理数据类型
      const formattedData = data.map((item: any) => ({
        ...item,
        productId: Number(item.productId) || 0,
        productCode: item.productCode || '',
        productName: item.productName || '未知商品',
        author: item.author || '',
        category: item.category || 'other',
        quantity: Number(item.quantity) || 0,
        totalSpent: Number(item.totalSpent) || 0
      }));
      
      setStats(formattedData);
      setMemberName(name);
      
      // 如果后端没有返回summary，则自行计算
      if (summaryData) {
        setSummary({
          totalQuantity: Number(summaryData.totalQuantity) || 0,
          totalSpent: Number(summaryData.totalSpent) || 0
        });
      } else {
        // 计算总购买数量和总消费金额
        const totalQuantity = formattedData.reduce((sum: number, item: MemberBookPurchaseStat) => sum + item.quantity, 0);
        const totalSpent = formattedData.reduce((sum: number, item: MemberBookPurchaseStat) => sum + item.totalSpent, 0);
        setSummary({ totalQuantity, totalSpent });
      }
      
      setError(null);
    } catch (err: any) {
      console.error('获取会员购书统计数据失败:', err);
      setError(err.message || '获取数据失败');
      message.error('获取会员购书统计数据失败: ' + (err.message || '未知错误'));
      setStats([]);
      setMemberName('未知会员');
      setSummary({ totalQuantity: 0, totalSpent: 0 });
    } finally {
      setLoading(false);
    }
  };
  
  // 初始化时加载数据
  useEffect(() => {
    // 从location.state获取筛选条件
    const locationState = location.state as { startDate?: string, endDate?: string } | null;
    if (locationState) {
      setFilters({
        startDate: locationState.startDate || null,
        endDate: locationState.endDate || null
      });
    }
    
    if (memberId) {
      loadData();
    }
  }, [memberId]);
  
  // 当过滤条件变化时重新加载数据
  useEffect(() => {
    if (memberId) {
      loadData();
    }
  }, [filters.startDate, filters.endDate]);
  
  // 处理日期范围变化
  const handleDateChange = (dates: RangePickerProps['value'], dateStrings: [string, string]) => {
    setFilters({
      ...filters,
      startDate: dateStrings[0] || null,
      endDate: dateStrings[1] || null
    });
  };
  
  // 处理搜索
  const handleSearch = () => {
    loadData();
  };
  
  // 重置过滤条件
  const handleReset = () => {
    setFilters({
      startDate: null,
      endDate: null
    });
    loadData();
  };
  
  // 导出统计数据
  const handleExport = () => {
    try {
      // 获取当前时间
      const exportTime = dayjs().format('YYYY-MM-DD HH:mm:ss');
      const fileName = `${memberName}购书记录_${dayjs().format('YYYYMMDDHHmmss')}.csv`;
      
      // 创建CSV内容
      let csvContent = '\ufeff'; // 添加BOM头，确保Excel正确显示中文
      
      // 添加标题和导出信息
      csvContent += `${memberName}购书记录\n`;
      csvContent += `导出时间:,${exportTime}\n`;
      csvContent += `时间范围:,${filters.startDate && filters.endDate ? `${filters.startDate} 至 ${filters.endDate}` : '全部时间'}\n\n`;
      
      // 添加会员信息
      csvContent += `会员信息\n`;
      csvContent += `会员姓名:,${memberName}\n`;
      csvContent += `总购买数量:,${summary.totalQuantity} 册\n`;
      csvContent += `总消费金额:,¥${summary.totalSpent.toFixed(2)}\n`;
      csvContent += `平均单价:,¥${summary.totalQuantity ? (summary.totalSpent / summary.totalQuantity).toFixed(2) : '0.00'}\n\n`;
      
      // 添加分类统计信息
      if (categoryStats.length > 0) {
        csvContent += `分类统计\n`;
        csvContent += `分类,购买数量,消费金额\n`;
        categoryStats.forEach(item => {
          csvContent += `${item.categoryName},${item.count} 册,¥${item.amount.toFixed(2)}\n`;
        });
        csvContent += `\n`;
      }
      
      // 添加明细数据表头
      csvContent += `购书明细\n`;
      csvContent += `图书编号,图书名称,作者,分类,购买数量,单价,消费金额\n`;
      
      // 添加数据行
      stats.forEach(item => {
        const unitPrice = item.quantity ? (item.totalSpent / item.quantity).toFixed(2) : '0.00';
        csvContent += `${item.productCode},${item.productName},${item.author},${getCategoryName(item.category)},${item.quantity},¥${unitPrice},¥${item.totalSpent.toFixed(2)}\n`;
      });
      
      // 添加汇总行
      const avgPrice = summary.totalQuantity ? (summary.totalSpent / summary.totalQuantity).toFixed(2) : '0.00';
      csvContent += `合计：${summary.totalQuantity}册, 平均单价：¥${avgPrice}, 总消费：¥${summary.totalSpent.toFixed(2)}\n\n`;
      
      // 添加备注
      csvContent += `备注\n`;
      csvContent += `1. 本报表由图书管理系统自动生成\n`;
      csvContent += `2. 购买数量为该会员在系统中的实际购买记录\n`;
      csvContent += `3. 单价为消费金额除以购买数量的平均值\n`;
      
      // 创建Blob对象
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      
      // 创建下载链接
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      
      // 设置下载属性
      link.setAttribute('href', url);
      link.setAttribute('download', fileName);
      link.style.visibility = 'hidden';
      
      // 添加到文档并触发下载
      document.body.appendChild(link);
      link.click();
      
      // 清理
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      // 提示用户
      alert(`已将"${memberName}购书记录"保存到您的下载文件夹`);
    } catch (error) {
      console.error('导出数据失败:', error);
      alert('导出失败，请稍后重试');
    }
  };
  
  // 计算单价
  const calculateUnitPrice = (item: MemberBookPurchaseStat) => {
    if (!item.quantity) return 0;
    return item.totalSpent / item.quantity;
  };
  
  // 表格列定义
  const columns: ColumnsType<MemberBookPurchaseStat> = [
    {
      title: '图书编号',
      dataIndex: 'productCode',
      key: 'productCode',
      width: 100,
    },
    {
      title: '图书名称',
      dataIndex: 'productName',
      key: 'productName',
      render: (text) => (
        <Tooltip title={`查看图书详情: ${text}`}>
          <a>{text}</a>
        </Tooltip>
      ),
    },
    {
      title: '作者',
      dataIndex: 'author',
      key: 'author',
    },
    {
      title: '分类',
      dataIndex: 'category',
      key: 'category',
      render: (category: string) => (
        <Tag color={categoryColors[category] || 'default'}>
          {getCategoryName(category)}
        </Tag>
      ),
      filters: Object.keys(categoryColors).map(key => ({
        text: getCategoryName(key),
        value: key
      })),
      onFilter: (value, record) => record.category === value,
    },
    {
      title: '购买数量',
      dataIndex: 'quantity',
      key: 'quantity',
      sorter: (a, b) => a.quantity - b.quantity,
      defaultSortOrder: 'descend' as SortOrder,
      render: (quantity) => (
        <Badge 
          count={quantity} 
          showZero 
          style={{ backgroundColor: quantity > 0 ? '#1890ff' : '#ccc' }}
        />
      )
    },
    {
      title: '单价',
      key: 'unitPrice',
      render: (_, record) => formatAmount(calculateUnitPrice(record)),
    },
    {
      title: '消费金额',
      dataIndex: 'totalSpent',
      key: 'totalSpent',
      render: (amount: number) => (
        <Text strong style={{ color: '#f50' }}>{formatAmount(amount)}</Text>
      ),
      sorter: (a, b) => a.totalSpent - b.totalSpent,
    },
  ];
  
  return (
    <div style={{ padding: '0 16px' }}>
      <Suspense fallback={<Spin />}>
        <BreadcrumbNav items={[
          { name: '会员管理', path: '/members' },
          { name: '会员详情', path: `/members/${memberId}` },
          { name: '购书统计', path: '' }
        ]} showHomeItem={true} />
      </Suspense>
      
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={18}>
          <Title level={2} style={{ margin: 0 }}>会员购书统计</Title>
        </Col>
        <Col span={6} style={{ textAlign: 'right' }}>
          <Button 
            type="primary" 
            icon={<ExportOutlined />}
            onClick={handleExport}
          >
            导出统计
          </Button>
        </Col>
      </Row>
      
      {/* 会员信息 */}
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={16}>
          <Col span={2}>
            <Avatar size={64} icon={<UserOutlined />} style={{ backgroundColor: '#1890ff' }} />
          </Col>
          <Col span={22}>
            <Title level={3} style={{ margin: '0 0 8px 0' }}>{memberName}</Title>
            <Text type="secondary">
              <CalendarOutlined style={{ marginRight: 8 }} />
              显示期间: {filters.startDate && filters.endDate 
                ? `${filters.startDate} 至 ${filters.endDate}` 
                : '全部时间'
              }
            </Text>
          </Col>
        </Row>
      </Card>
      
      {/* 统计卡片 */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={8}>
          <Card>
            <Statistic
              title="总购买数量"
              value={summary.totalQuantity}
              suffix="册"
              prefix={<BookOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic
              title="总消费金额"
              value={summary.totalSpent}
              precision={2}
              prefix={<DollarOutlined />}
              suffix="元"
              valueStyle={{ color: '#f50' }}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic
              title="平均单价"
              value={summary.totalQuantity ? summary.totalSpent / summary.totalQuantity : 0}
              precision={2}
              prefix={<ShoppingCartOutlined />}
              suffix="元/册"
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
      </Row>
      
      {/* 分类统计卡片 */}
      {categoryStats.length > 0 && (
        <Card title={<span><BarChartOutlined /> 分类统计</span>} style={{ marginBottom: 16 }}>
          <Row gutter={[16, 16]}>
            {categoryStats.map(item => (
              <Col span={6} key={item.category}>
                <Card size="small" bordered hoverable>
                  <Statistic
                    title={
                      <Space>
                        <Tag color={categoryColors[item.category] || 'default'}>
                          {item.categoryName}
                        </Tag>
                      </Space>
                    }
                    value={item.count}
                    suffix="册"
                    valueStyle={{ fontSize: '16px' }}
                  />
                  <div style={{ marginTop: 8 }}>
                    <Text type="secondary">消费: {formatAmount(item.amount)}</Text>
                  </div>
                </Card>
              </Col>
            ))}
          </Row>
        </Card>
      )}
      
      {/* 数据查询和表格 */}
      <Card 
        title={<span><FileTextOutlined /> 购书明细</span>}
        extra={
          <Space>
            <RangePicker 
              onChange={handleDateChange} 
              value={filters.startDate && filters.endDate ? 
                [
                  filters.startDate ? dayjs(filters.startDate) : null, 
                  filters.endDate ? dayjs(filters.endDate) : null
                ] : null
              } 
              placeholder={['开始日期', '结束日期']}
              allowClear
              style={{ width: 240 }}
            />
            <Button 
              type="primary" 
              icon={<SearchOutlined />} 
              onClick={handleSearch}
            >
              搜索
            </Button>
            <Button 
              icon={<ReloadOutlined />} 
              onClick={handleReset}
            >
              重置
            </Button>
          </Space>
        }
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          {/* 错误提示 */}
          {error && <Alert message={error} type="error" showIcon closable />}
          
          {/* 数据表格 */}
          <Table 
            columns={columns} 
            dataSource={stats.map(item => ({ ...item, key: item.productId }))} 
            loading={loading}
            pagination={{ 
              pageSize: 10,
              showSizeChanger: true,
              pageSizeOptions: ['10', '20', '50', '100'],
              showTotal: (total) => `共 ${total} 条记录`
            }}
            bordered
            rowClassName={(record, index) => index % 2 === 0 ? '' : 'ant-table-row-light'}
            summary={() => (
              <Table.Summary fixed>
                <Table.Summary.Row>
                  <Table.Summary.Cell index={0} colSpan={4} align="right">
                    <Text strong>合计</Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={1}>
                    <Text strong>{summary.totalQuantity} 册</Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={2}>
                    <Text strong>{summary.totalQuantity ? formatAmount(summary.totalSpent / summary.totalQuantity) : '-'}</Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={3}>
                    <Text strong style={{ color: '#f50' }}>{formatAmount(summary.totalSpent)}</Text>
                  </Table.Summary.Cell>
                </Table.Summary.Row>
              </Table.Summary>
            )}
            locale={{
              emptyText: (
                <Empty 
                  image={Empty.PRESENTED_IMAGE_SIMPLE} 
                  description="暂无购书记录" 
                />
              )
            }}
          />
        </Space>
      </Card>
    </div>
  );
};

export default MemberBookStats; 