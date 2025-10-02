/**
 * Cookie操作工具类
 */

/**
 * 设置cookie
 * @param name cookie名称
 * @param value cookie值
 * @param days 有效天数
 */
export const setCookie = (name: string, value: string, days: number = 30): void => {
  const date = new Date();
  date.setTime(date.getTime() + days * 24 * 60 * 60 * 1000);
  const expires = `expires=${date.toUTCString()}`;
  document.cookie = `${name}=${value};${expires};path=/`;
};

/**
 * 获取cookie
 * @param name cookie名称
 * @returns cookie值
 */
export const getCookie = (name: string): string | null => {
  const cookieName = `${name}=`;
  const decodedCookie = decodeURIComponent(document.cookie);
  const cookies = decodedCookie.split(';');
  
  for (let i = 0; i < cookies.length; i++) {
    let cookie = cookies[i].trim();
    if (cookie.indexOf(cookieName) === 0) {
      return cookie.substring(cookieName.length, cookie.length);
    }
  }
  return null;
};

/**
 * 删除cookie
 * @param name cookie名称
 */
export const removeCookie = (name: string): void => {
  setCookie(name, '', -1);
};

/**
 * 保存会话信息
 * @param key 键名
 * @param value 值
 */
export const setSession = (key: string, value: any): void => {
  if (typeof value === 'object') {
    sessionStorage.setItem(key, JSON.stringify(value));
  } else {
    sessionStorage.setItem(key, value);
  }
};

/**
 * 获取会话信息
 * @param key 键名
 * @returns 会话值
 */
export const getSession = (key: string): any => {
  const value = sessionStorage.getItem(key);
  if (!value) return null;
  
  try {
    return JSON.parse(value);
  } catch (e) {
    return value;
  }
};

/**
 * 清除会话信息
 * @param key 键名
 */
export const clearSession = (key?: string): void => {
  if (key) {
    sessionStorage.removeItem(key);
  } else {
    sessionStorage.clear();
  }
}; 