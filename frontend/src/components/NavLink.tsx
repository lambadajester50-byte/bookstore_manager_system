import React, { ReactNode, startTransition } from 'react';
import { useNavigate, NavigateOptions } from 'react-router-dom';

interface NavLinkProps {
  to: string;
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
  options?: NavigateOptions;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement, MouseEvent>) => void;
}

/**
 * NavLink 组件 - 提供平滑页面过渡效果的导航链接
 * 用于替代普通的点击导航，自动包装startTransition
 */
export const NavLink: React.FC<NavLinkProps> = ({ 
  to, 
  children, 
  className, 
  style, 
  options,
  onClick
}) => {
  const navigate = useNavigate();
  
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement, MouseEvent>) => {
    e.preventDefault();
    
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
    <a
      href={to}
      onClick={handleClick}
      className={className}
      style={style}
    >
      {children}
    </a>
  );
};

export default NavLink; 