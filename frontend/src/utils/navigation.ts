import { startTransition } from 'react';
import { NavigateFunction, NavigateOptions } from 'react-router-dom';

/**
 * 平滑导航函数 - 使用startTransition包装导航操作，避免导航切换时出现闪烁
 * @param navigate React Router的navigate函数
 * @param path 目标路径
 * @param options 导航选项，与React Router的navigate函数选项一致
 */
export const smoothNavigate = (
  navigate: NavigateFunction, 
  path: string, 
  options?: { replace?: boolean, state?: any }
) => {
  // 使用startTransition包装导航操作，使导航切换更平滑
  startTransition(() => {
    navigate(path, options);
  });
};

/**
 * 创建平滑导航钩子 - 返回一个函数，可以用于组件中的导航操作
 * @param navigate React Router的navigate函数
 * @param currentPath 当前路径，用于避免重复导航
 * @returns 平滑导航函数
 */
export const createSmoothNavigate = (
  navigate: NavigateFunction,
  currentPath: string
) => {
  return (path: string, options?: { replace?: boolean }) => {
    // 避免重复导航到当前页面
    if (path === currentPath) {
      return;
    }
    
    // 如果是导航到首页，添加点击反馈效果
    if (path === '/') {
      // 查找相关元素并添加点击反馈动画
      const logoElements = document.querySelectorAll('.logo-container, .animated-title-wrapper');
      logoElements.forEach(el => {
        el.classList.add('click-feedback');
        setTimeout(() => el.classList.remove('click-feedback'), 300);
      });
    }
    
    // 使用startTransition包装导航，使UI更新更平滑
    startTransition(() => {
      navigate(path, options);
    });
  };
};

/**
 * 特定页面平滑导航 - 退货审核页面
 * 为退货审核页面创建更平滑的导航体验
 * @param navigate React Router的navigate函数
 */
export const navigateToReturnsApproval = (navigate: NavigateFunction) => {
  // 添加过渡元素
  const transitionEl = document.createElement('div');
  transitionEl.style.position = 'fixed';
  transitionEl.style.top = '0';
  transitionEl.style.left = '0';
  transitionEl.style.width = '100%';
  transitionEl.style.height = '100%';
  transitionEl.style.backgroundColor = 'rgba(255, 255, 255, 0.2)';
  transitionEl.style.backdropFilter = 'blur(2px)';
  transitionEl.style.zIndex = '9999';
  transitionEl.style.opacity = '0';
  transitionEl.style.transition = 'opacity 300ms ease-in-out';
  
  document.body.appendChild(transitionEl);
  
  // 淡入效果
  requestAnimationFrame(() => {
    transitionEl.style.opacity = '1';
    
    // 使用startTransition确保渲染平滑
    startTransition(() => {
      navigate('/returns/approval');
      
      // 导航后淡出过渡元素
      setTimeout(() => {
        transitionEl.style.opacity = '0';
        setTimeout(() => {
          document.body.removeChild(transitionEl);
        }, 300);
      }, 200);
    });
  });
};

/**
 * 替代window.location.href的平滑导航工具
 * 用于全局导航或在不能使用react-router的地方
 * @param path - 目标路径
 * @param replace - 是否替换当前历史记录
 * @param authRedirect - 是否是因为认证问题导致的重定向
 */
export function smoothRedirect(path: string, replace: boolean = false, authRedirect: boolean = false) {
  // 创建一个过渡元素
  const transitionEl = document.createElement('div');
  transitionEl.style.position = 'fixed';
  transitionEl.style.top = '0';
  transitionEl.style.left = '0';
  transitionEl.style.width = '100%';
  transitionEl.style.height = '100%';
  transitionEl.style.backgroundColor = 'rgba(255, 255, 255, 0.2)';
  transitionEl.style.backdropFilter = 'blur(4px)';
  transitionEl.style.zIndex = '9999';
  transitionEl.style.opacity = '0';
  transitionEl.style.transition = 'opacity 300ms ease-in-out';
  
  document.body.appendChild(transitionEl);
  
  // 淡入效果
  setTimeout(() => {
    transitionEl.style.opacity = '1';
    
    // 等待过渡完成后再跳转
    setTimeout(() => {
      if (replace) {
        window.location.replace(path);
      } else {
        window.location.href = path;
      }
    }, 300);
  }, 10);
}

/**
 * 平滑滚动到页面顶部
 */
export const scrollToTop = () => {
  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
}; 