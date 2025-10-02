import React from 'react';
import { Modal, Typography } from 'antd';

const { Title, Paragraph, Text } = Typography;

interface AgreementModalProps {
  visible: boolean;
  onClose: () => void;
}

const AgreementModal: React.FC<AgreementModalProps> = ({ visible, onClose }) => {
  return (
    <Modal
      title={<Title level={3} style={{ textAlign: 'center', margin: 0 }}>用户协议</Title>}
      open={visible}
      onCancel={onClose}
      footer={null}
      width={800}
      styles={{ body: { maxHeight: '70vh', overflowY: 'auto', padding: '20px' } }}
    >
      <Typography>
        <Paragraph>
          欢迎您使用我们的图书销售管理系统。在使用我们的服务之前，请您仔细阅读本用户协议。
          使用我们的服务，即表示您同意本条款。
        </Paragraph>
        
        <Title level={4}>1. 服务内容</Title>
        <Paragraph>
          本系统提供图书销售、库存管理、会员管理等功能，帮助您管理图书销售业务。
        </Paragraph>
        
        <Title level={4}>2. 用户账号</Title>
        <Paragraph>
          <ul>
            <li>您需要注册账号才能使用我们的服务。</li>
            <li>您需要提供真实、准确、完整的注册信息。</li>
            <li>您有责任保护您的账号安全，包括密码的保密。</li>
            <li>未经授权使用他人账号是违反本协议的行为。</li>
          </ul>
        </Paragraph>
        
        <Title level={4}>3. 用户行为规范</Title>
        <Paragraph>
          <ul>
            <li>遵守国家法律法规。</li>
            <li>不得利用本系统从事违法活动。</li>
            <li>不得干扰系统正常运行。</li>
            <li>不得侵犯他人知识产权或其他合法权益。</li>
          </ul>
        </Paragraph>
        
        <Title level={4}>4. 隐私保护</Title>
        <Paragraph>
          我们重视您的隐私保护。有关我们如何收集、使用和保护您个人信息的详细政策，请参阅我们的隐私政策。
        </Paragraph>
        
        <Title level={4}>5. 知识产权</Title>
        <Paragraph>
          系统及其内容（包括但不限于文字、图片、音频、视频、标志、布局设计等）的知识产权归我们所有。
          未经授权，不得复制、修改、传播或使用。
        </Paragraph>
        
        <Title level={4}>6. 免责声明</Title>
        <Paragraph>
          <ul>
            <li>我们不对因网络中断、设备故障等不可抗力因素导致的服务中断负责。</li>
            <li>用户自行对其行为及其后果负全部责任。</li>
          </ul>
        </Paragraph>
        
        <Title level={4}>7. 协议修改</Title>
        <Paragraph>
          我们保留随时修改本协议的权利。修改后的协议将在网站上公布，不再另行通知。
          继续使用我们的服务，即表示您接受修改后的协议。
        </Paragraph>
        
        <Title level={4}>8. 适用法律与管辖</Title>
        <Paragraph>
          本协议的订立、执行和解释及争议的解决均应适用中华人民共和国法律。
          如发生本协议相关的争议，双方应友好协商解决；协商不成的，任何一方均有权将争议提交本公司所在地有管辖权的人民法院解决。
        </Paragraph>
        
        <Paragraph style={{ textAlign: 'right', marginTop: '30px' }}>
          <Text type="secondary">最后更新日期：2025年3月31日</Text>
        </Paragraph>
      </Typography>
    </Modal>
  );
};

export default AgreementModal; 