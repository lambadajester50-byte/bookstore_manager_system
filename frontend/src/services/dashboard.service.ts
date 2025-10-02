import { SaleService } from './sale.service';
import { ProductService } from './product.service';
import { MemberService } from './member.service';
import { ReturnService } from './return.service';
import { message } from 'antd';
import dayjs from 'dayjs';
import { Sale } from '../types/sale';
import { Product } from '../types/product';
import { Member } from '../types/member';
import { Return } from '../types/return';

export interface DashboardData {
  todaySales: number;
  totalProducts: number;
  totalMembers: number;
  totalReturns: number;
  lowStockProducts: Product[];
  recentSales: Sale[];
  recentReturns: Return[];
  salesTrend: number; // 销售趋势，正数表示上升，负数表示下降
}

export const DashboardService = {
  // 获取仪表盘数据
  getDashboardData: async (): Promise<DashboardData> => {
    // 默认的仪表盘数据，防止接口调用失败
    const defaultData: DashboardData = {
      todaySales: 0,
      totalProducts: 0,
      totalMembers: 0,
      totalReturns: 0,
      lowStockProducts: [],
      recentSales: [],
      recentReturns: [],
      salesTrend: 0
    };
    
    try {
      // 添加重试机制
      const retry = async <T>(fn: () => Promise<T>, retries = 3, delay = 1000): Promise<T> => {
        try {
          return await fn();
        } catch (error) {
          if (retries === 0) throw error;
          await new Promise(resolve => setTimeout(resolve, delay));
          return retry(fn, retries - 1, delay);
        }
      };

      // 获取今日销售额
      const now = new Date();
      const todayStart = dayjs().startOf('day').format('YYYY-MM-DD HH:mm:ss');
      const todayEnd = dayjs().endOf('day').format('YYYY-MM-DD HH:mm:ss');
      
      // 使用重试机制获取今日销售数据
      const todaySales = await retry(async () => {
        const sales = await SaleService.getAll({ 
          startDate: todayStart,
          endDate: todayEnd
        });
        return Array.isArray(sales) ? sales : [];
      });

      // 计算今日销售额
      const todaySalesAmount = todaySales.reduce((sum: number, sale: Sale) => {
        if (!sale?.actualAmount) return sum;
        const amount = typeof sale.actualAmount === 'string' 
          ? parseFloat(sale.actualAmount) 
          : sale.actualAmount;
        return sum + (isNaN(amount) ? 0 : amount);
      }, 0);

      // 获取昨日销售额
      const yesterdayStart = dayjs().subtract(1, 'day').startOf('day').format('YYYY-MM-DD HH:mm:ss');
      const yesterdayEnd = dayjs().subtract(1, 'day').endOf('day').format('YYYY-MM-DD HH:mm:ss');
      
      // 使用重试机制获取昨日销售数据
      const yesterdaySales = await retry(async () => {
        const sales = await SaleService.getAll({ 
          startDate: yesterdayStart,
          endDate: yesterdayEnd
        });
        return Array.isArray(sales) ? sales : [];
      });

      // 计算昨日销售额
      const yesterdaySalesAmount = yesterdaySales.reduce((sum: number, sale: Sale) => {
        if (!sale?.actualAmount) return sum;
        const amount = typeof sale.actualAmount === 'string' 
          ? parseFloat(sale.actualAmount) 
          : sale.actualAmount;
        return sum + (isNaN(amount) ? 0 : amount);
      }, 0);
      
      // 计算销售趋势
      const salesTrend = yesterdaySalesAmount === 0 
        ? (todaySalesAmount > 0 ? 100 : 0)
        : ((todaySalesAmount - yesterdaySalesAmount) / yesterdaySalesAmount) * 100;

      // 使用重试机制获取商品数据
      const products = await retry(async () => {
        const prods = await ProductService.getAll();
        return Array.isArray(prods) ? prods : [];
      });
      
      // 过滤库存不足商品
      const lowStockProducts = products.filter((product: Product) => 
        product.stock <= (product.alertStock ?? 0) && product.status === 'active'
      );

      // 使用重试机制获取会员数据
      const members = await retry(async () => {
        const mems = await MemberService.getMembers();
        return Array.isArray(mems) ? mems : [];
      });

      // 使用重试机制获取退货数据
      const returns = await retry(async () => {
        const rets = await ReturnService.getAll();
        return Array.isArray(rets) ? rets : [];
      });

      // 使用重试机制获取最近销售记录
      const recentSales = await retry(async () => {
        // 获取今日销售订单
        const sales = await SaleService.getAll({ 
          startDate: todayStart,
          endDate: todayEnd
        });
        return Array.isArray(sales) 
          ? sales.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          : [];
      });

      // 使用重试机制获取最近退货记录
      const recentReturns = await retry(async () => {
        const rets = await ReturnService.getAll({ limit: 5 });
        return Array.isArray(rets) ? rets : [];
      });

      // 返回仪表盘数据
      return {
        todaySales: todaySalesAmount,
        totalProducts: products.length,
        totalMembers: members.length,
        totalReturns: returns.length,
        lowStockProducts,
        recentSales,
        recentReturns,
        salesTrend
      };
    } catch (error) {
      console.error('获取仪表盘数据失败:', error);
      message.error('获取仪表盘数据失败，请稍后重试');
      return defaultData;
    }
  },

  // 获取指定日期范围的销售数据
  getSalesByDateRange: async (startDate: string, endDate: string): Promise<Sale[]> => {
    try {
      const sales = await SaleService.getAll({ startDate, endDate });
      return Array.isArray(sales) ? sales : [];
    } catch (error) {
      console.error('获取销售数据失败:', error);
      message.error('获取销售数据失败');
      return [];
    }
  },

  // 获取指定日期范围的退货数据
  getReturnsByDateRange: async (startDate: string, endDate: string): Promise<Return[]> => {
    try {
      const returns = await ReturnService.getAll({ startDate, endDate });
      return Array.isArray(returns) ? returns : [];
    } catch (error) {
      console.error('获取退货数据失败:', error);
      message.error('获取退货数据失败');
      return [];
    }
  }
}; 