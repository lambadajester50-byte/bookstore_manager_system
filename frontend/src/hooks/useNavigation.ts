import { useNavigate, useLocation } from 'react-router-dom';
import { createSmoothNavigate } from '../utils/navigation';

/**
 * 自定义导航钩子，提供平滑的页面导航体验
 * 使用startTransition包装导航操作，避免导航切换时出现闪烁
 * @returns 平滑导航函数，可用于按钮点击等场景
 */
export const useNavigation = () => {
  const navigate = useNavigate();
  const location = useLocation();
  
  // 创建平滑导航函数，传入当前路径以避免重复导航
  return createSmoothNavigate(navigate, location.pathname);
}; 