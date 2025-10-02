import React, { useState, useEffect, useRef } from 'react';
import { Card, Table, Button, Typography, Divider, Tag, Modal, Form, Input, message, Descriptions, Space, Row, Col } from 'antd';
import { EyeOutlined, CheckOutlined, CloseOutlined, CheckCircleOutlined, CloseCircleOutlined, ReloadOutlined } from '@ant-design/icons';
import { ReturnService } from '../../services/return.service';
import { BreadcrumbNav } from '../../components/BreadcrumbNav';
import { PageContent } from '../../components/PageContent';
import { DashboardService } from '../../services/dashboard.service';
import eventBus, { EventTypes } from '../../utils/eventBus';

const { Title, Text } = Typography;
const { TextArea } = Input;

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

const ReturnApproval: React.FC = () => {
  const [pendingReturns, setPendingReturns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailVisible, setDetailVisible] = useState(false);
  const [currentReturn, setCurrentReturn] = useState<any>(null);
  const [reviewVisible, setReviewVisible] = useState(false);
  const [reviewStatus, setReviewStatus] = useState<'approved' | 'rejected'>('approved');
  const [reviewComment, setReviewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // 添加 ref 来跟踪是否已经显示过提示
  const hasShownEmptyMessage = useRef(false);
  // 添加一个ref来跟踪是否正在处理提交，防止重复提示
  const isSubmittingRef = useRef(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [batchProcessVisible, setBatchProcessVisible] = useState(false);
  const [batchStatus, setBatchStatus] = useState<'approved' | 'rejected'>('approved');
  const [batchComment, setBatchComment] = useState('');
  const [batchSubmitting, setBatchSubmitting] = useState(false);
  // 添加页面动画状态
  const [fadeIn, setFadeIn] = useState(true);

  useEffect(() => {
    fetchPendingReturns();
    
    // 组件卸载时重置 ref
    return () => {
      hasShownEmptyMessage.current = false;
      isSubmittingRef.current = false;
    };
  }, []);

  const fetchPendingReturns = async () => {
    try {
      // 淡出过渡
      setFadeIn(false);
      setLoading(true);
      console.log('开始获取待审核退货申请...');
      
      // 添加错误处理和重试逻辑
      let retryCount = 0;
      let returns = [];
      
      while (retryCount < 2) {
        try {
          returns = await ReturnService.getPendingReturns();
          console.log('获取待审核退货申请成功，数据:', returns);
          break; // 成功获取数据，跳出循环
        } catch (fetchError) {
          console.error(`获取待审核退货申请失败(尝试${retryCount + 1}/2):`, fetchError);
          retryCount++;
          
          if (retryCount < 2) {
            console.log('将在1秒后重试...');
            await new Promise(resolve => setTimeout(resolve, 1000));
          } else {
            // 最后一次尝试失败，抛出错误
            throw fetchError;
          }
        }
      }
      
      // 确保返回的数据是数组
      setPendingReturns(Array.isArray(returns) ? returns : []);
      
    } catch (error) {
      console.error('获取待审核退货申请失败:', error);
      message.error('获取待审核退货申请失败，请刷新页面重试');
      // 如果出错，设置空数组
      setPendingReturns([]);
    } finally {
      setLoading(false);
      // 数据加载完成后淡入
      setTimeout(() => {
        setFadeIn(true);
      }, 50);
    }
  };

  const handleViewDetail = (record: any) => {
    if (record) {
      // 确保items属性是数组
      if (!Array.isArray(record.items)) {
        record.items = [];
      }
      setCurrentReturn(record);
      setDetailVisible(true);
    }
  };

  const handleReview = (record: any, status: 'approved' | 'rejected') => {
    setCurrentReturn(record);
    setReviewStatus(status);
    setReviewComment('');
    setReviewVisible(true);
  };

  const submitReview = async () => {
    if (!currentReturn || isSubmittingRef.current) return;

    try {
      // 设置提交状态，防止重复提交和重复提示
      isSubmittingRef.current = true;
      setSubmitting(true);
      
      console.log('提交退货审核，ID:', currentReturn.id, '状态:', reviewStatus, '备注:', reviewComment);
      
      // 审核前验证退货记录状态
      if (currentReturn.status !== 'pending') {
        message.error('该退货申请已被处理，请刷新列表');
        setReviewVisible(false);
        isSubmittingRef.current = false;
        return;
      }
      
      // 如果是拒绝退货且没有填写理由，提示用户
      if (reviewStatus === 'rejected' && !reviewComment) {
        message.warning('拒绝退货时请填写拒绝原因');
        isSubmittingRef.current = false;
        return;
      }
      
      // 添加请求参数日志
      console.log('退货审核请求数据:', JSON.stringify({
        id: currentReturn.id,
        status: reviewStatus,
        reviewComment
      }));
      
      // 先关闭对话框，避免重复操作
      setReviewVisible(false);
      
      // 开始淡出动画
      setFadeIn(false);
      
      const result = await ReturnService.reviewReturn(currentReturn.id, {
        status: reviewStatus,
        reviewComment
      });
      
      console.log('审核退货申请成功，响应:', JSON.stringify(result));
      
      // 成功提示只显示一次
      message.success(`退货申请已${reviewStatus === 'approved' ? '批准' : '拒绝'}`);
      
      // 发布退货审核事件
      eventBus.publish(EventTypes.RETURN_REVIEWED, currentReturn.id, reviewStatus);
      // 同时通知刷新待处理项计数
      eventBus.publish(EventTypes.PENDING_COUNTS_REFRESH);
      // 通知刷新仪表盘
      eventBus.publish(EventTypes.DASHBOARD_REFRESH);
      
      // 刷新待审核列表
      await fetchPendingReturns();
      
      // 刷新首页仪表盘数据，更新待处理退货计数和小红点
      try {
        await DashboardService.getDashboardData();
        console.log('首页仪表盘数据已刷新');
      } catch (dashboardError) {
        console.error('刷新仪表盘数据失败:', dashboardError);
      }
      
      // 数据加载完后淡入
      setTimeout(() => {
        setFadeIn(true);
      }, 50);
    } catch (error: any) {
      console.error('审核退货申请失败:', error);
      
      // 增强错误信息处理
      let errorMsg = '审核退货申请失败';
      
      if (error.response?.data?.message) {
        errorMsg = error.response.data.message;
        // 提取错误信息中的数据库错误细节
        if (errorMsg.includes('Incorrect decimal value')) {
          errorMsg = '数据格式错误：会员余额计算出现问题';
          console.error('数据库余额错误:', errorMsg);
        }
      }
      
      message.error(errorMsg);
      
      // 记录详细错误信息
      if (error.response) {
        console.error('错误响应状态:', error.response.status);
        console.error('错误响应数据:', JSON.stringify(error.response.data));
        console.error('错误堆栈:', error.stack);
      }
      
      // 恢复UI状态
      setFadeIn(true);
    } finally {
      setSubmitting(false);
      // 重置提交状态
      isSubmittingRef.current = false;
    }
  };

  // 批量处理函数
  const handleBatchProcess = (status: 'approved' | 'rejected') => {
    if (selectedRowKeys.length === 0) {
      message.warning('请先选择要处理的退货申请');
      return;
    }
    
    setBatchStatus(status);
    setBatchComment('');
    setBatchProcessVisible(true);
  };
  
  // 提交批量处理
  const submitBatchProcess = async () => {
    if (selectedRowKeys.length === 0) return;
    
    // 拒绝时必须填写理由
    if (batchStatus === 'rejected' && !batchComment) {
      message.warning('批量拒绝退货时请填写拒绝原因');
      return;
    }
    
    try {
      setBatchSubmitting(true);
      // 开始淡出动画
      setFadeIn(false);
      
      let successCount = 0;
      let failCount = 0;
      
      // 逐个处理选中的退货申请
      for (const key of selectedRowKeys) {
        try {
          const id = key as number;
          await ReturnService.reviewReturn(id, {
            status: batchStatus,
            reviewComment: batchComment
          });
          successCount++;
        } catch (error) {
          console.error(`批量处理退货ID:${key}失败:`, error);
          failCount++;
        }
      }
      
      // 关闭弹窗
      setBatchProcessVisible(false);
      
      // 显示处理结果
      if (successCount > 0) {
        message.success(`成功${batchStatus === 'approved' ? '批准' : '拒绝'}了 ${successCount} 条退货申请`);
        
        // 发布事件通知其他组件刷新
        eventBus.publish(EventTypes.RETURN_REVIEWED);
        eventBus.publish(EventTypes.PENDING_COUNTS_REFRESH);
        eventBus.publish(EventTypes.DASHBOARD_REFRESH);
      }
      
      if (failCount > 0) {
        message.error(`${failCount} 条退货申请处理失败`);
      }
      
      // 清空选择
      setSelectedRowKeys([]);
      
      // 刷新列表
      await fetchPendingReturns();
      
      // 刷新首页仪表盘数据，更新待处理退货计数和小红点
      try {
        await DashboardService.getDashboardData();
        console.log('首页仪表盘数据已刷新');
      } catch (dashboardError) {
        console.error('刷新仪表盘数据失败:', dashboardError);
      }
      
      // 数据加载完成后淡入
      setTimeout(() => {
        setFadeIn(true);
      }, 50);
    } catch (error) {
      console.error('批量处理退货失败:', error);
      message.error('批量处理退货失败，请重试');
      
      // 恢复UI状态
      setFadeIn(true);
    } finally {
      setBatchSubmitting(false);
    }
  };

  const columns = [
    {
      title: '退货单号',
      dataIndex: 'returnNumber',
      key: 'returnNumber',
      render: (text: string) => <span style={{ fontWeight: 'bold' }}>{text}</span>
    },
    {
      title: '订单编号',
      dataIndex: ['sale', 'orderNumber'],
      key: 'orderNumber',
    },
    {
      title: '会员',
      dataIndex: ['sale', 'member', 'name'],
      key: 'memberName',
      render: (text: string, record: any) => (
        <span>
          {record.sale?.member ? record.sale.member.name : '非会员'}
        </span>
      )
    },
    {
      title: '退款金额',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      render: (amount: number) => <span style={{ color: '#ff4d4f' }}>{formatAmount(amount)}</span>
    },
    {
      title: '申请时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: string) => new Date(date).toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      })
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: any) => (
        <Space>
          <Button 
            type="text" 
            icon={<EyeOutlined />} 
            onClick={(e) => {
              e.stopPropagation(); // 阻止事件冒泡
              handleViewDetail(record);
            }}
          >
            查看
          </Button>
          <Button 
            type="primary" 
            icon={<CheckOutlined />}
            size="small" 
            onClick={(e) => {
              e.stopPropagation(); // 阻止事件冒泡
              handleReview(record, 'approved');
            }}
          >
            批准
          </Button>
          <Button 
            danger 
            icon={<CloseOutlined />}
            size="small" 
            onClick={(e) => {
              e.stopPropagation(); // 阻止事件冒泡
              handleReview(record, 'rejected');
            }}
          >
            拒绝
          </Button>
        </Space>
      ),
    },
  ];

  const itemColumns = [
    {
      title: '商品名称',
      dataIndex: ['product', 'name'],
      key: 'productName',
    },
    {
      title: '退货数量',
      dataIndex: 'quantity',
      key: 'quantity',
    },
    {
      title: '单价',
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      render: (price: number) => formatAmount(price),
    },
    {
      title: '退款金额',
      dataIndex: 'actualPrice',
      key: 'actualPrice',
      render: (price: number) => formatAmount(price),
    },
  ];

  const rowSelection = {
    selectedRowKeys,
    onChange: (newSelectedRowKeys: React.Key[]) => {
      setSelectedRowKeys(newSelectedRowKeys);
    }
  };

  return (
    <PageContent animation="slide-left">
      <div style={{ 
        opacity: fadeIn ? 1 : 0.6, 
        transition: 'opacity 0.3s ease-in-out',
        filter: fadeIn ? 'none' : 'blur(1px)',
      }}>
        <BreadcrumbNav currentPageName="退货审批" />
        <Title level={2}>退货审核</Title>
        <Divider />
        
        <Card 
          title="待审核退货申请"
          extra={
            <Space>
              <Button 
                icon={<ReloadOutlined />} 
                onClick={fetchPendingReturns}
                loading={loading}
                type="text"
              >
                刷新
              </Button>
              {selectedRowKeys.length > 0 && (
                <>
                  <Button 
                    type="primary" 
                    icon={<CheckCircleOutlined />} 
                    onClick={() => handleBatchProcess('approved')}
                  >
                    批量通过 ({selectedRowKeys.length})
                  </Button>
                  <Button 
                    danger
                    icon={<CloseCircleOutlined />} 
                    onClick={() => handleBatchProcess('rejected')}
                  >
                    批量拒绝 ({selectedRowKeys.length})
                  </Button>
                </>
              )}
            </Space>
          }
        >
          <Table 
            rowSelection={rowSelection}
            columns={columns}
            dataSource={pendingReturns}
            rowKey="id"
            loading={loading}
            pagination={{
              defaultPageSize: 10,
              showSizeChanger: true,
              showTotal: (total) => `共 ${total} 条记录`
            }}
            locale={{ 
              emptyText: '当前没有待审核的退货申请' 
            }}
            onRow={(record) => ({
              onClick: () => handleViewDetail(record),
              style: { 
                cursor: 'pointer',
                transition: 'all 0.3s',
              },
              onMouseEnter: (e) => {
                // 给当前鼠标悬浮的行添加背景色
                e.currentTarget.style.backgroundColor = '#f0f7ff';
              },
              onMouseLeave: (e) => {
                // 鼠标离开时恢复正常
                e.currentTarget.style.backgroundColor = '';
              }
            })}
            className="admin-table"
          />
        </Card>

        {/* 退货详情弹窗 */}
        <Modal
          title="退货申请详情"
          open={detailVisible}
          onCancel={() => setDetailVisible(false)}
          footer={[
            <Button key="close" type="primary" onClick={() => setDetailVisible(false)}>
              关闭
            </Button>
          ]}
          width={800}
        >
          {currentReturn && (
            <>
              <Descriptions title="基本信息" bordered column={2}>
                <Descriptions.Item label="退货单号">{currentReturn.returnNumber}</Descriptions.Item>
                <Descriptions.Item label="订单编号">{currentReturn.sale?.orderNumber}</Descriptions.Item>
                <Descriptions.Item label="申请时间">{new Date(currentReturn.createdAt).toLocaleString()}</Descriptions.Item>
                <Descriptions.Item label="申请人">
                  {currentReturn.operator?.realName} ({currentReturn.operator?.username})
                </Descriptions.Item>
                <Descriptions.Item label="会员">
                  {currentReturn.sale?.member ? (
                    <>
                      {currentReturn.sale.member.name} 
                      {currentReturn.sale.member.phone && (
                        <Tag color="blue" style={{ marginLeft: 8 }}>{currentReturn.sale.member.phone}</Tag>
                      )}
                    </>
                  ) : '非会员'}
                </Descriptions.Item>
                <Descriptions.Item label="退款方式">
                  {(() => {
                    const methodMap: {[key: string]: string} = {
                      'cash': '现金',
                      'card': '银行卡',
                      'wechat': '微信',
                      'alipay': '支付宝',
                      'balance': '余额'
                    };
                    return methodMap[currentReturn.refundMethod] || currentReturn.refundMethod;
                  })()}
                </Descriptions.Item>
                <Descriptions.Item label="订单金额">
                  {formatAmount(currentReturn.sale?.totalAmount)}
                </Descriptions.Item>
                <Descriptions.Item label="退款金额">
                  {formatAmount(currentReturn.totalAmount)}
                </Descriptions.Item>
                <Descriptions.Item label="订单日期">
                  {currentReturn.sale?.createdAt ? new Date(currentReturn.sale.createdAt).toLocaleString() : '-'}
                </Descriptions.Item>
                <Descriptions.Item label="退货状态">
                  <Tag color="orange">待审核</Tag>
                </Descriptions.Item>
                <Descriptions.Item label="退货原因" span={2}>
                  {currentReturn.reason}
                </Descriptions.Item>
              </Descriptions>
              
              <Divider />
              
              <Title level={5}>退货商品</Title>
              <Table
                columns={itemColumns}
                dataSource={Array.isArray(currentReturn.items) ? currentReturn.items : []}
                rowKey="id"
                pagination={false}
              />
            </>
          )}
        </Modal>
        
        {/* 审核弹窗 */}
        <Modal
          title={`${reviewStatus === 'approved' ? '批准' : '拒绝'}退货申请`}
          open={reviewVisible}
          onCancel={() => {
            if (!submitting) setReviewVisible(false);
          }}
          confirmLoading={submitting}
          onOk={submitReview}
          okText={submitting ? "处理中..." : "确认提交"}
          cancelText="取消"
        >
          <Form layout="vertical">
            <Form.Item 
              label="审核意见" 
              required={reviewStatus === 'rejected'}
              rules={[
                { 
                  required: reviewStatus === 'rejected', 
                  message: '拒绝申请时请填写审核意见' 
                }
              ]}
            >
              <TextArea 
                rows={4} 
                value={reviewComment} 
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder={reviewStatus === 'approved' ? '可选填写批准意见' : '请填写拒绝原因（必填）'}
                disabled={submitting}
              />
            </Form.Item>
            
            {reviewStatus === 'approved' && (
              <div style={{ marginTop: 16 }}>
                <Text type="warning">
                  批准后将自动处理退货，包括：更新库存、退回会员余额（如适用）、扣除相应积分等操作。
                </Text>
              </div>
            )}
          </Form>
        </Modal>
        
        {/* 批量处理弹窗 */}
        <Modal
          title={`批量${batchStatus === 'approved' ? '批准' : '拒绝'}退货申请`}
          open={batchProcessVisible}
          onCancel={() => {
            if (!batchSubmitting) setBatchProcessVisible(false);
          }}
          confirmLoading={batchSubmitting}
          onOk={submitBatchProcess}
          okText={batchSubmitting ? "处理中..." : "确认提交"}
          cancelText="取消"
        >
          <div style={{ marginBottom: 16 }}>
            <Text>您选择了 {selectedRowKeys.length} 个退货申请进行{batchStatus === 'approved' ? '批准' : '拒绝'}</Text>
          </div>
          
          <Form layout="vertical">
            <Form.Item 
              label="批量处理意见" 
              required={batchStatus === 'rejected'}
              rules={[
                { 
                  required: batchStatus === 'rejected', 
                  message: '批量拒绝申请时请填写处理意见' 
                }
              ]}
            >
              <TextArea 
                rows={4} 
                value={batchComment} 
                onChange={(e) => setBatchComment(e.target.value)}
                placeholder={batchStatus === 'approved' ? '可选填写批准意见' : '请填写拒绝原因（必填）'}
                disabled={batchSubmitting}
              />
            </Form.Item>
          </Form>
        </Modal>
      </div>
    </PageContent>
  );
};

export default ReturnApproval; 