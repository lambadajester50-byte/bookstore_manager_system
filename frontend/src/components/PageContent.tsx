import React, { ReactNode } from 'react';

type AnimationType = 'fade' | 'slide-up' | 'slide-down' | 'slide-left' | 'slide-right' | 'zoom';

interface PageContentProps {
  children: ReactNode;
  animation?: AnimationType;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * PageContent 组件 - 为页面内容提供统一的动画效果
 * 包裹整个页面内容，实现平滑的页面切换和加载动画
 */
export const PageContent: React.FC<PageContentProps> = ({ 
  children, 
  animation = 'fade',
  className = '', 
  style = {} 
}) => {
  // 根据animation类型确定CSS类名
  const getAnimationClass = () => {
    switch (animation) {
      case 'slide-up':
        return 'page-content-slide-up';
      case 'slide-down':
        return 'page-content-slide-down';
      case 'slide-left':
        return 'page-content-slide-left';
      case 'slide-right':
        return 'page-content-slide-right';
      case 'zoom':
        return 'page-content-zoom';
      case 'fade':
      default:
        return 'page-content';
    }
  };

  return (
    <div 
      className={`${getAnimationClass()} ${className}`}
      style={style}
    >
      {children}
    </div>
  );
};

export default PageContent; 