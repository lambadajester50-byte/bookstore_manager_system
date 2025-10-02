import React, { useState } from 'react';
import { Space } from 'antd';
import AgreementModal from './AgreementModal';
import PrivacyModal from './PrivacyModal';

interface LegalLinksProps {
  className?: string;
}

const LegalLinks: React.FC<LegalLinksProps> = ({ className }) => {
  const [agreementVisible, setAgreementVisible] = useState(false);
  const [privacyVisible, setPrivacyVisible] = useState(false);

  const showAgreement = () => setAgreementVisible(true);
  const hideAgreement = () => setAgreementVisible(false);
  
  const showPrivacy = () => setPrivacyVisible(true);
  const hidePrivacy = () => setPrivacyVisible(false);

  return (
    <>
      <Space className={className} size={16}>
        <a onClick={showAgreement}>用户协议</a>
        <a onClick={showPrivacy}>隐私政策</a>
      </Space>

      <AgreementModal visible={agreementVisible} onClose={hideAgreement} />
      <PrivacyModal visible={privacyVisible} onClose={hidePrivacy} />
    </>
  );
};

export default LegalLinks; 