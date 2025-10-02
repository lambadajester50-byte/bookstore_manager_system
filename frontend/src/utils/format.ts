/**
 * 格式化金额
 * @param amount 金额
 * @param prefix 货币符号前缀
 * @param defaultValue 当amount为undefined或null时的默认返回值
 * @returns 格式化后的金额字符串
 */
export const formatAmount = (amount: number | string | undefined, prefix: string = '¥', defaultValue?: string): string => {
    if (amount === undefined || amount === null) return defaultValue || `${prefix}0.00`;
    
    // 如果输入是字符串，移除货币符号并转换为数字
    const numAmount = typeof amount === 'string' 
        ? parseFloat(amount.replace(/[^0-9.-]+/g, ''))
        : amount;
    
    if (isNaN(numAmount)) return defaultValue || `${prefix}0.00`;
    
    return `${prefix}${numAmount.toFixed(2)}`;
};

/**
 * 格式化百分比
 * @param value 数值
 * @param decimals 小数位数，默认为1
 * @returns 格式化后的百分比字符串
 */
export const formatPercent = (value: number, decimals: number = 1): string => {
    return `${(value * 100).toFixed(decimals)}%`;
}; 