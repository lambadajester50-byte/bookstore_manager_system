import React, { useState, useRef, useEffect, forwardRef } from 'react';
import { Button } from 'antd';
import type { ButtonProps } from 'antd';
import '../styles/customerLayout.css';

interface RippleButtonProps extends ButtonProps {
  rippleColor?: string;
  rippleDuration?: number;
  children?: React.ReactNode;
}

/**
 * 自定义波纹效果按钮
 * 
 * 带有点击波纹效果的按钮组件，基于Ant Design的Button组件扩展
 * 
 * @param rippleColor 波纹颜色，默认为半透明的主题色
 * @param rippleDuration 波纹动画持续时间（毫秒），默认为800
 */
const RippleButton = forwardRef<HTMLDivElement, RippleButtonProps>(({
  rippleColor = 'rgba(24, 144, 255, 0.35)',
  rippleDuration = 800,
  children,
  ...buttonProps
}, ref) => {
  const [ripples, setRipples] = useState<Array<{
    id: number;
    x: number;
    y: number;
    size: number;
  }>>([]);
  
  const innerRef = useRef<HTMLDivElement>(null);
  const buttonRef = ref || innerRef;
  const rippleIdRef = useRef(0);
  
  // 清理完成的波纹
  useEffect(() => {
    const timeoutIds: NodeJS.Timeout[] = [];
    
    ripples.forEach(ripple => {
      const timeoutId = setTimeout(() => {
        setRipples(prevRipples => 
          prevRipples.filter(r => r.id !== ripple.id)
        );
      }, rippleDuration);
      
      timeoutIds.push(timeoutId);
    });
    
    return () => {
      timeoutIds.forEach(id => clearTimeout(id));
    };
  }, [ripples, rippleDuration]);
  
  // 创建波纹效果
  const createRipple = (event: React.MouseEvent<HTMLDivElement>) => {
    // 使用 buttonRef 判断，支持传入的 ref 或内部 ref
    const buttonElement = 'current' in buttonRef ? buttonRef.current : null;
    if (!buttonElement) return;
    
    const rect = buttonElement.getBoundingClientRect();
    
    // 计算点击位置相对于按钮的坐标
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    
    // 计算波纹大小（取按钮宽高的较大值）
    const size = Math.max(buttonElement.offsetWidth, buttonElement.offsetHeight) * 2;
    
    // 创建新波纹
    const newRipple = {
      id: rippleIdRef.current,
      x,
      y,
      size
    };
    
    // 增加ID计数
    rippleIdRef.current += 1;
    
    // 添加新波纹
    setRipples(prevRipples => [...prevRipples, newRipple]);
  };
  
  return (
    <div
      ref={buttonRef}
      className="ripple-button-container"
      style={{
        position: 'relative',
        overflow: 'hidden',
        display: 'inline-block',
        borderRadius: buttonProps.shape === 'circle' ? '50%' : (buttonProps.shape === 'round' ? '20px' : '2px')
      }}
      onClick={createRipple}
    >
      <Button {...buttonProps}>
        {children}
      </Button>
      
      {ripples.map(ripple => (
        <span
          key={ripple.id}
          className="ripple-effect"
          style={{
            position: 'absolute',
            top: ripple.y - ripple.size / 2,
            left: ripple.x - ripple.size / 2,
            width: ripple.size,
            height: ripple.size,
            backgroundColor: rippleColor,
            opacity: 0.5,
            borderRadius: '50%',
            transform: 'scale(0)',
            animation: `ripple ${rippleDuration}ms ease-out forwards`,
            pointerEvents: 'none'
          }}
        />
      ))}
    </div>
  );
});

export default RippleButton; 