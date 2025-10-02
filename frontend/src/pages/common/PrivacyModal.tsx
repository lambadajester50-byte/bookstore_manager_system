import React from 'react';
import { Modal, Typography } from 'antd';

const { Title, Paragraph, Text } = Typography;

interface PrivacyModalProps {
  visible: boolean;
  onClose: () => void;
}

const PrivacyModal: React.FC<PrivacyModalProps> = ({ visible, onClose }) => {
  return (
    <Modal
      title={<Title level={3} style={{ textAlign: 'center', margin: 0 }}>隐私政策</Title>}
      open={visible}
      onCancel={onClose}
      footer={null}
      width={800}
      styles={{ body: { maxHeight: '70vh', overflowY: 'auto', padding: '20px' } }}
    >
      <Typography>
        <Paragraph>
          我们非常重视您的隐私保护，并致力于保护您在使用我们服务时的个人信息安全。
          本隐私政策解释了我们如何收集、使用、披露、处理和保护您的信息。
        </Paragraph>
        
        <Title level={4}>1. 信息收集</Title>
        <Paragraph>
          我们可能收集以下类型的信息：
          <ul>
            <li><strong>账号信息</strong>：当您注册账号时，我们会收集您的姓名、电话号码、电子邮件地址等信息。</li>
            <li><strong>交易信息</strong>：包括您的购买记录、支付信息等。</li>
            <li><strong>设备信息</strong>：如设备型号、操作系统、浏览器类型、IP地址等。</li>
            <li><strong>日志信息</strong>：您使用我们服务的详细信息，如访问时间、使用时长等。</li>
          </ul>
        </Paragraph>
        
        <Title level={4}>2. 信息使用</Title>
        <Paragraph>
          我们使用收集的信息用于：
          <ul>
            <li>提供、维护和改进我们的服务</li>
            <li>处理您的交易和请求</li>
            <li>进行身份验证并保障账号安全</li>
            <li>发送服务通知和更新</li>
            <li>进行数据分析以改善用户体验</li>
          </ul>
        </Paragraph>
        
        <Title level={4}>3. 信息共享</Title>
        <Paragraph>
          我们不会出售您的个人信息。在以下情况下，我们可能会共享您的信息：
          <ul>
            <li>经您明确同意</li>
            <li>为了履行法律义务或响应法律程序</li>
            <li>与我们的关联公司共享，用于本隐私政策中描述的目的</li>
            <li>与提供服务的第三方供应商共享，如支付处理商、物流服务提供商等</li>
          </ul>
        </Paragraph>
        
        <Title level={4}>4. 信息存储与安全</Title>
        <Paragraph>
          我们采取合理的技术和组织措施来保护您的个人信息，防止未经授权的访问、使用或披露。
          这些措施包括数据加密、访问控制、安全审计等。
        </Paragraph>
        
        <Title level={4}>5. 您的权利</Title>
        <Paragraph>
          根据适用的数据保护法律，您可能拥有以下权利：
          <ul>
            <li>访问您的个人信息</li>
            <li>纠正不准确的个人信息</li>
            <li>删除您的个人信息</li>
            <li>限制或反对处理您的个人信息</li>
            <li>数据可携带性</li>
          </ul>
        </Paragraph>
        
        <Title level={4}>6. Cookie 和类似技术</Title>
        <Paragraph>
          我们使用Cookie和类似技术来提供更好的用户体验、存储偏好设置和跟踪使用模式。
          您可以通过浏览器设置控制Cookie的使用。
        </Paragraph>
        
        <Title level={4}>7. 隐私政策更新</Title>
        <Paragraph>
          我们可能会不时更新本隐私政策。更新后的政策将在网站上发布，重大变更时我们会通知您。
          继续使用我们的服务，即表示您同意最新版本的隐私政策。
        </Paragraph>
        
        <Title level={4}>8. 联系我们</Title>
        <Paragraph>
          如果您对本隐私政策有任何问题、意见或请求，请通过以下方式联系我们：
          <br />
          电子邮件: 
          <br />
          电话：
        </Paragraph>
        
        <Paragraph style={{ textAlign: 'right', marginTop: '30px' }}>
          <Text type="secondary">最后更新日期： 年  月  日</Text>
        </Paragraph>
      </Typography>
    </Modal>
  );
};

export default PrivacyModal; 