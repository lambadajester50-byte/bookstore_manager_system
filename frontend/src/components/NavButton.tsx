import React, { ReactNode, startTransition } from 'react';
import { useNavigate, NavigateOptions } from 'react-router-dom';
import { Button } from 'antd';
import { ButtonProps } from 'antd/lib/button';

interface NavButtonProps extends ButtonProps {
  to: string;
  options?: NavigateOptions;
}

/**
 * NavButton 组件 - 平滑导航按钮
 * 将Ant Design的Button与平滑导航功能结合
 */
export const NavButton: React.FC<NavButtonProps> = ({ 
  to,
  options,
  onClick,
  children,
  ...buttonProps
}) => {
  const navigate = useNavigate();
  
  const handleClick = (e: React.MouseEvent<HTMLElement, MouseEvent>) => {
    // 调用外部传入的onClick
    if (onClick) {
      onClick(e);
    }
    
    // 使用startTransition进行平滑导航
    startTransition(() => {
      navigate(to, options);
    });
  };
  
  return (
    <Button
      {...buttonProps}
      onClick={handleClick}
    >
      {children}
    </Button>
  );
};

export default NavButton; 