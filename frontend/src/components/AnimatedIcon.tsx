import React, { useState } from 'react';
import { Tooltip } from 'antd';
import '../styles/customerLayout.css';

interface AnimatedIconProps {
  icon: React.ReactNode;
  activeIcon?: React.ReactNode;
  tooltip?: string;
  onClick?: () => void;
  className?: string;
  style?: React.CSSProperties;
  effect?: 'pulse' | 'bounce' | 'shake' | 'rotate' | 'zoom';
}

/**
 * 动画图标组件
 * 
 * 提供带有交互动画效果的图标包装器，鼠标悬停时展示不同的动画效果
 * 
 * @param icon 基础图标
 * @param activeIcon 悬停或激活时显示的图标（可选）
 * @param tooltip 鼠标悬停时显示的提示文本
 * @param onClick 点击事件处理函数
 * @param className 自定义CSS类名
 * @param style 自定义样式
 * @param effect 动画效果类型：pulse（脉冲）、bounce（弹跳）、shake（摇晃）、rotate（旋转）、zoom（缩放）
 */
const AnimatedIcon: React.FC<AnimatedIconProps> = ({
  icon,
  activeIcon,
  tooltip,
  onClick,
  className = '',
  style = {},
  effect = 'pulse'
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isActive, setIsActive] = useState(false);
  
  // 根据动画效果类型选择对应的CSS类名
  const getEffectClassName = () => {
    if (!isHovered && !isActive) return '';
    
    switch (effect) {
      case 'pulse':
        return 'icon-pulse';
      case 'bounce':
        return 'icon-bounce';
      case 'shake':
        return 'icon-shake';
      case 'rotate':
        return 'icon-rotate';
      case 'zoom':
        return 'icon-zoom';
      default:
        return '';
    }
  };
  
  const IconWrapper = (
    <div
      className={`animated-icon ${getEffectClassName()} ${className}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'all 0.3s cubic-bezier(0.645, 0.045, 0.355, 1)',
        ...style
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setIsActive(false);
      }}
      onMouseDown={() => setIsActive(true)}
      onMouseUp={() => setIsActive(false)}
      onClick={onClick}
    >
      {(isHovered || isActive) && activeIcon ? activeIcon : icon}
    </div>
  );
  
  if (tooltip) {
    return <Tooltip title={tooltip}>{IconWrapper}</Tooltip>;
  }
  
  return IconWrapper;
};

export default AnimatedIcon; 