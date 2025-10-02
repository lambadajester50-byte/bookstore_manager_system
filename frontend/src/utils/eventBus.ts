type EventCallback = (...args: any[]) => void;

class EventBus {
  private events: { [key: string]: EventCallback[] } = {};

  // 订阅事件
  subscribe(event: string, callback: EventCallback): void {
    if (!this.events[event]) {
      this.events[event] = [];
    }
    this.events[event].push(callback);
  }

  // 取消订阅事件
  unsubscribe(event: string, callback: EventCallback): void {
    if (!this.events[event]) return;
    this.events[event] = this.events[event].filter(cb => cb !== callback);
  }

  // 发布事件
  publish(event: string, ...args: any[]): void {
    if (!this.events[event]) return;
    this.events[event].forEach(callback => {
      try {
        callback(...args);
      } catch (error) {
        console.error(`事件处理错误 (${event}):`, error);
      }
    });
  }
}

// 创建单例
const eventBus = new EventBus();

// 定义常用事件类型
export const EventTypes = {
  // 会员相关事件
  MEMBER_APPROVED: 'member:approved',
  MEMBER_REJECTED: 'member:rejected',
  MEMBER_STATUS_CHANGED: 'member:statusChanged',
  MEMBER_RECHARGE: 'member:recharge',
  
  // 销售相关事件
  SALE_COMPLETED: 'sale:completed',
  
  // 退货相关事件
  RETURN_CREATED: 'return:created',
  RETURN_REVIEWED: 'return:reviewed',
  
  // 数据刷新事件
  DASHBOARD_REFRESH: 'dashboard:refresh',
  PENDING_COUNTS_REFRESH: 'pendingCounts:refresh'
};

export default eventBus; 