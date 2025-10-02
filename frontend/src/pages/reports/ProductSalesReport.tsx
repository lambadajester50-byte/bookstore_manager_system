import React, { useState, useEffect } from 'react';
import { 
    Card, Table, DatePicker, Select, Input, Button, 
    Row, Col, Typography, Space, Tag, Statistic, Spin, message 
} from 'antd';
import type { TableColumnsType } from 'antd';
import type { RangePickerProps } from 'antd/es/date-picker';
import { SearchOutlined, ReloadOutlined, ExportOutlined } from '@ant-design/icons';
import { ProductService } from '../../services/product.service';
import { ProductSalesStat } from '../../types/product';
import { BreadcrumbNav } from '../../components/BreadcrumbNav';
import { formatAmount } from '../../utils/format';
import locale from 'antd/es/date-picker/locale/zh_CN';
import dayjs, { Dayjs } from 'dayjs';

const { Title } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

type FilterState = {
    startDate: string | null;
    endDate: string | null;
    category: string;
    search: string;
};

const ProductSalesReport: React.FC = () => {
    const [loading, setLoading] = useState<boolean>(false);
    const [productStats, setProductStats] = useState<ProductSalesStat[]>([]);
    const [filters, setFilters] = useState<FilterState>({
        startDate: dayjs().subtract(30, 'day').format('YYYY-MM-DD'),
        endDate: dayjs().format('YYYY-MM-DD'),
        category: 'all',
        search: ''
    });
    const [totalStats, setTotalStats] = useState({
        totalProducts: 0,
        totalQuantity: 0,
        totalRevenue: 0
    });

    // 加载数据
    const loadData = async () => {
        setLoading(true);
        try {
            const data = await ProductService.getSalesStats(filters);
            setProductStats(data);
            
            // 计算总计
            const totalProducts = data.length;
            const totalQuantity = data.reduce((sum: number, item: ProductSalesStat) => sum + item.netSold, 0);
            const totalRevenue = data.reduce((sum: number, item: ProductSalesStat) => sum + item.totalRevenue, 0);
            
            setTotalStats({
                totalProducts,
                totalQuantity,
                totalRevenue
            });
        } catch (error) {
            console.error('加载销售统计数据失败:', error);
            message.error('加载销售统计数据失败，请重试');
        } finally {
            setLoading(false);
        }
    };

    // 首次加载
    useEffect(() => {
        loadData();
    }, []);

    // 处理筛选条件变化
    const handleDateChange = (
        dates: RangePickerProps['value'],
        dateStrings: [string, string]
    ) => {
        if (dates) {
            setFilters({
                ...filters,
                startDate: dateStrings[0] || null,
                endDate: dateStrings[1] || null
            });
        } else {
            setFilters({
                ...filters,
                startDate: null,
                endDate: null
            });
        }
    };

    const handleCategoryChange = (value: string) => {
        setFilters({
            ...filters,
            category: value
        });
    };

    const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFilters({
            ...filters,
            search: e.target.value
        });
    };

    const handleSearch = () => {
        loadData();
    };

    const handleReset = () => {
        setFilters({
            startDate: dayjs().subtract(30, 'day').format('YYYY-MM-DD'),
            endDate: dayjs().format('YYYY-MM-DD'),
            category: 'all',
            search: ''
        });
        setTimeout(loadData, 0);
    };

    // 导出统计数据
    const handleExport = () => {
        try {
            // 获取当前时间
            const exportTime = dayjs().format('YYYY-MM-DD HH:mm:ss');
            const dateRange = filters.startDate && filters.endDate 
                ? `${filters.startDate}至${filters.endDate}` 
                : '全部时间';
            const fileName = `书籍销售统计_${dateRange}_${dayjs().format('YYYYMMDDHHmmss')}.csv`;
            
            // 创建CSV内容
            let csvContent = '\ufeff'; // 添加BOM头，确保Excel正确显示中文
            
            // 添加标题和导出信息
            csvContent += `书籍销售统计\n`;
            csvContent += `导出时间:,${exportTime}\n`;
            csvContent += `统计时间范围:,${filters.startDate && filters.endDate ? `${filters.startDate} 至 ${filters.endDate}` : '全部时间'}\n`;
            csvContent += `分类筛选:,${filters.category === 'all' ? '全部分类' : getCategoryName(filters.category)}\n`;
            if (filters.search) {
                csvContent += `搜索条件:,${filters.search}\n`;
            }
            csvContent += `\n`;
            
            // 添加统计摘要
            csvContent += `统计摘要\n`;
            csvContent += `总商品种类:,${totalStats.totalProducts} 种\n`;
            csvContent += `总销售量:,${totalStats.totalQuantity} 件\n`;
            csvContent += `总销售额:,¥${totalStats.totalRevenue.toFixed(2)}\n\n`;
            
            // 添加分类统计信息（如果有的话）
            if (productStats.length > 0) {
                const categoryMap: Record<string, { count: number, revenue: number, sold: number }> = {};
                
                productStats.forEach(item => {
                    const category = item.category || 'other';
                    if (!categoryMap[category]) {
                        categoryMap[category] = { count: 0, revenue: 0, sold: 0 };
                    }
                    categoryMap[category].count += 1;
                    categoryMap[category].revenue += item.totalRevenue;
                    categoryMap[category].sold += item.netSold;
                });
                
                csvContent += `分类统计\n`;
                csvContent += `分类,商品种类,销售数量,销售金额\n`;
                
                Object.entries(categoryMap).forEach(([category, data]) => {
                    csvContent += `${getCategoryName(category)},${data.count} 种,${data.sold} 件,¥${data.revenue.toFixed(2)}\n`;
                });
                
                csvContent += `\n`;
            }
            
            // 添加明细数据表头
            csvContent += `销售明细\n`;
            csvContent += `排名,商品编码,商品名称,作者,出版社,分类,单价,销售量,退货量,净销量,销售额\n`;
            
            // 添加数据行
            productStats.forEach((item, index) => {
                const returnedQuantity = item.totalSold - item.netSold;
                csvContent += `${index + 1},${item.productCode},${item.productName},${item.author || ''},${item.publisher || ''},${getCategoryName(item.category)},¥${item.price.toFixed(2)},${item.totalSold},${returnedQuantity},${item.netSold},¥${item.totalRevenue.toFixed(2)}\n`;
            });
            
            // 添加汇总行
            csvContent += `合计：${productStats.reduce((sum, item) => sum + item.totalSold, 0)}册, 退货${productStats.reduce((sum, item) => sum + (item.totalSold - item.netSold), 0)}册, 净销量${totalStats.totalQuantity}册, 总销售额¥${totalStats.totalRevenue.toFixed(2)}\n\n`;
            
            // 添加备注
            csvContent += `备注\n`;
            csvContent += `1. 本报表由图书管理系统自动生成，统计${filters.startDate && filters.endDate ? `${filters.startDate}至${filters.endDate}期间` : '全部时间'}的销售数据\n`;
            csvContent += `2. 净销量 = 销售量 - 退货量\n`;
            csvContent += `3. 销售额为实际收入金额，已考虑折扣和退货\n`;
            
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
            message.success(`已将"书籍销售统计"保存到您的下载文件夹`);
        } catch (error) {
            console.error('导出数据失败:', error);
            message.error('导出失败，请稍后重试');
        }
    };

    // 添加获取分类中文名的辅助函数
    const getCategoryName = (category: string): string => {
        const categoryMap: Record<string, string> = {
            'literature': '文学',
            'technology': '科技',
            'education': '教育',
            'economics': '经管',
            'life': '生活',
            'other': '其他',
            'all': '全部分类'
        };
        return categoryMap[category] || category;
    };

    // 定义表格列
    const columns: TableColumnsType<ProductSalesStat> = [
        {
            title: '排名',
            key: 'rank',
            width: 80,
            render: (_: any, __: any, index: number) => index + 1
        },
        {
            title: '商品编码',
            dataIndex: 'productCode',
            key: 'productCode',
            width: 120
        },
        {
            title: '商品名称',
            dataIndex: 'productName',
            key: 'productName',
            width: 250,
            render: (text: string, record: ProductSalesStat) => (
                <Space direction="vertical" size={0}>
                    <span>{text}</span>
                    <small style={{ color: '#888' }}>
                        {record.author ? `作者: ${record.author}` : ''}
                        {record.author && record.publisher ? ' | ' : ''}
                        {record.publisher ? `出版社: ${record.publisher}` : ''}
                    </small>
                </Space>
            )
        },
        {
            title: '分类',
            dataIndex: 'category',
            key: 'category',
            width: 100,
            render: (category: string) => {
                const categories: Record<string, { text: string, color: string }> = {
                    'literature': { text: '文学', color: 'blue' },
                    'technology': { text: '科技', color: 'green' },
                    'education': { text: '教育', color: 'purple' },
                    'economics': { text: '经管', color: 'orange' },
                    'life': { text: '生活', color: 'cyan' },
                    'other': { text: '其他', color: 'default' }
                };
                const categoryInfo = categories[category] || { text: category, color: 'default' };
                return <Tag color={categoryInfo.color}>{categoryInfo.text}</Tag>;
            }
        },
        {
            title: '单价',
            dataIndex: 'price',
            key: 'price',
            width: 100,
            render: (price: number) => formatAmount(price)
        },
        {
            title: '销售量',
            dataIndex: 'totalSold',
            key: 'totalSold',
            width: 100,
            sorter: (a: ProductSalesStat, b: ProductSalesStat) => a.totalSold - b.totalSold,
            defaultSortOrder: 'descend' as 'descend'
        },
        {
            title: '退货量',
            key: 'returnedQuantity',
            width: 100,
            render: (record: ProductSalesStat) => record.totalSold - record.netSold
        },
        {
            title: '净销量',
            dataIndex: 'netSold',
            key: 'netSold',
            width: 100,
            sorter: (a: ProductSalesStat, b: ProductSalesStat) => a.netSold - b.netSold,
            defaultSortOrder: 'descend' as 'descend'
        },
        {
            title: '销售额',
            dataIndex: 'totalRevenue',
            key: 'totalRevenue',
            width: 120,
            render: (revenue: number) => formatAmount(revenue),
            sorter: (a: ProductSalesStat, b: ProductSalesStat) => a.totalRevenue - b.totalRevenue
        }
    ];

    // 获取当前日期范围的默认值
    const defaultDateRange: [Dayjs, Dayjs] | null = filters.startDate && filters.endDate 
        ? [dayjs(filters.startDate), dayjs(filters.endDate)]
        : null;

    return (
        <div style={{ padding: '20px' }}>
            <BreadcrumbNav items={[
                { path: '/', name: '首页' },
                { path: '/sales', name: '订单管理' },
                { path: '/product-stats', name: '书籍销售统计' }
            ]} />
            
            <Row gutter={16} style={{ marginBottom: 16 }}>
                <Col span={18}>
                    <Title level={2}>书籍销售统计</Title>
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
            
            {/* 筛选条件 */}
            <Card style={{ marginBottom: 20 }}>
                <Row gutter={16} align="middle">
                    <Col xs={24} sm={24} md={6}>
                        <div style={{ marginBottom: 16 }}>
                            <label>日期范围：</label>
                            <RangePicker 
                                locale={locale}
                                style={{ width: '100%', marginTop: 8 }}
                                value={defaultDateRange}
                                onChange={handleDateChange}
                            />
                        </div>
                    </Col>
                    <Col xs={24} sm={12} md={4}>
                        <div style={{ marginBottom: 16 }}>
                            <label>图书分类：</label>
                            <Select
                                style={{ width: '100%', marginTop: 8 }}
                                value={filters.category}
                                onChange={handleCategoryChange}
                            >
                                <Option value="all">全部分类</Option>
                                <Option value="literature">文学</Option>
                                <Option value="technology">科技</Option>
                                <Option value="education">教育</Option>
                                <Option value="economics">经管</Option>
                                <Option value="life">生活</Option>
                                <Option value="other">其他</Option>
                            </Select>
                        </div>
                    </Col>
                    <Col xs={24} sm={12} md={8}>
                        <div style={{ marginBottom: 16 }}>
                            <label>搜索：</label>
                            <Input
                                placeholder="书名/作者/出版社/商品编码"
                                value={filters.search}
                                onChange={handleSearchChange}
                                style={{ width: '100%', marginTop: 8 }}
                                onPressEnter={handleSearch}
                                allowClear
                            />
                        </div>
                    </Col>
                    <Col xs={24} sm={24} md={6}>
                        <div style={{ marginBottom: 16, marginTop: 24, textAlign: 'right' }}>
                            <Space>
                                <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch}>
                                    查询
                                </Button>
                                <Button icon={<ReloadOutlined />} onClick={handleReset}>
                                    重置
                                </Button>
                            </Space>
                        </div>
                    </Col>
                </Row>
            </Card>
            
            {/* 统计摘要 */}
            <Row gutter={16} style={{ marginBottom: 20 }}>
                <Col span={8}>
                    <Card>
                        <Statistic
                            title="总商品种类"
                            value={totalStats.totalProducts}
                            suffix="种"
                        />
                    </Card>
                </Col>
                <Col span={8}>
                    <Card>
                        <Statistic
                            title="总销售量"
                            value={totalStats.totalQuantity}
                            suffix="件"
                        />
                    </Card>
                </Col>
                <Col span={8}>
                    <Card>
                        <Statistic
                            title="总销售额"
                            value={formatAmount(totalStats.totalRevenue)}
                        />
                    </Card>
                </Col>
            </Row>
            
            {/* 数据表格 */}
            <Card>
                <Spin spinning={loading}>
                    <Table
                        columns={columns}
                        dataSource={productStats}
                        rowKey="productId"
                        pagination={{
                            showSizeChanger: true,
                            showTotal: (total) => `共 ${total} 条数据`,
                            pageSizeOptions: ['10', '20', '50', '100'],
                            defaultPageSize: 10
                        }}
                        scroll={{ x: 1200 }}
                    />
                </Spin>
            </Card>
        </div>
    );
};

export default ProductSalesReport; 