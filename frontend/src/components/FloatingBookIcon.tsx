import React, { useState } from 'react';
import { BookOutlined, ReadOutlined } from '@ant-design/icons';
import AnimatedIcon from './AnimatedIcon';

interface FloatingBookIconProps {
  size?: number;
  onClick?: () => void;
}

/**
 * 悬浮书本图标组件
 * 
 * 一个带有3D悬浮效果和鼠标交互的书本图标
 * 
 * @param size 图标大小（像素）
 * @param onClick 点击事件处理函数
 */
const FloatingBookIcon: React.FC<FloatingBookIconProps> = ({
  size = 40,
  onClick
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [rotateX, setRotateX] = useState(0);
  const [rotateY, setRotateY] = useState(0);
  
  // 处理鼠标移动事件，更新旋转角度
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isHovered) return;
    
    const container = e.currentTarget.getBoundingClientRect();
    const centerX = container.left + container.width / 2;
    const centerY = container.top + container.height / 2;
    
    const mouseX = e.clientX;
    const mouseY = e.clientY;
    
    // 根据鼠标位置相对于中心点的偏移计算旋转角度，减小系数使旋转更平滑
    const rotateXValue = ((mouseY - centerY) / (container.height / 2)) * 10;
    const rotateYValue = ((centerX - mouseX) / (container.width / 2)) * 10;
    
    // 添加阈值防止小幅度晃动
    if (Math.abs(rotateX - rotateXValue) > 1 || Math.abs(rotateY - rotateYValue) > 1) {
      setRotateX(rotateXValue);
      setRotateY(rotateYValue);
    }
  };
  
  // 重置旋转角度
  const resetRotation = () => {
    setRotateX(0);
    setRotateY(0);
  };
  
  return (
    <div 
      style={{
        perspective: '800px',
        transformStyle: 'preserve-3d',
        display: 'inline-flex',
        justifyContent: 'center',
        alignItems: 'center',
        cursor: onClick ? 'pointer' : 'default',
        padding: size / 2, // 增大交互区域
        margin: `-${size / 4}px`, // 负边距补偿增大的padding，保持视觉位置不变
        borderRadius: '50%',
        position: 'relative',
        verticalAlign: 'middle'
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        resetRotation();
      }}
      onMouseMove={handleMouseMove}
      onClick={onClick}
    >
      <div 
        style={{
          transform: `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`,
          transition: 'transform 0.2s ease-out', // 增加动画平滑度
          transformStyle: 'preserve-3d',
          position: 'relative',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center'
        }}
      >
        <AnimatedIcon
          icon={<BookOutlined style={{ fontSize: size, color: '#fff' }} />}
          activeIcon={<ReadOutlined style={{ fontSize: size, color: '#fff' }} />}
          effect={isHovered ? 'bounce' : undefined}
        />
        {/* 创建阴影效果 */}
        <div
          style={{
            position: 'absolute',
            bottom: `-${size / 10}px`,
            left: '50%',
            transform: 'translateX(-50%)',
            width: size * 0.8,
            height: size / 8,
            borderRadius: '50%',
            background: 'rgba(0, 0, 0, 0.2)',
            filter: 'blur(2px)',
            opacity: isHovered ? 0.5 : 0.3,
            transition: 'all 0.3s ease',
            zIndex: -1
          }}
        />
        {/* 创建光晕效果 */}
        {isHovered && (
          <div
            style={{
              position: 'absolute',
              top: '-50%',
              left: '-50%',
              right: '-50%',
              bottom: '-50%',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0) 70%)',
              filter: 'blur(5px)',
              opacity: 0.8,
              animation: 'pulse-glow 2s infinite',
              pointerEvents: 'none' // 确保光晕不会影响鼠标事件
            }}
          />
        )}
      </div>
    </div>
  );
};

export default FloatingBookIcon; 