import nodemailer from "nodemailer";
import { Member } from "../entities/Member";
import { Sale } from "../entities/Sale";
import { Return } from "../entities/Return";

export class EmailService {
    private static createTransporter() {
        try {
            // 从环境变量获取配置
            const host = process.env.SMTP_HOST || 'smtp.qq.com';
            const port = parseInt(process.env.SMTP_PORT || '587');
            const user = process.env.SMTP_USER;
            const pass = process.env.SMTP_PASS;

            console.log(`创建邮件传输器: host=${host}, port=${port}, user=${user}`);

            const transporter = nodemailer.createTransport({
                host,
                port,
                secure: port === 465,
                auth: {
                    user,
                    pass,
                },
                connectionTimeout: 30000,
                socketTimeout: 60000,
                ...(process.env.NODE_ENV === 'development' ? { 
                    tls: { 
                        rejectUnauthorized: false 
                    } 
                } : {})
            });

            console.log("邮件传输器创建成功");
            
            // 验证传输器是否可用
            transporter.verify((error, success) => {
                if (error) {
                    console.error("邮件传输器验证失败:", error);
                } else {
                    console.log("邮件传输器已准备好开始发送邮件");
                }
            });
            
            return transporter;
        } catch (error) {
            console.error("创建邮件传输器失败:", error);
            throw error;
        }
    }

    /**
     * 发送会员注册成功的邮件
     * @param member 新注册的会员信息
     */
    public static async sendMemberRegistrationEmail(member: Member) {
        try {
            console.log("准备发送会员注册成功邮件...");
            console.log("会员ID:", member.id);
            console.log("会员名称:", member.name);
            console.log("会员邮箱:", member.email);
            
            if (!member.email) {
                console.error("无法发送注册邮件: 会员邮箱地址为空");
                return;
            }

            // 检查会员组信息
            const groupName = member.group ? member.group.name : '普通会员';
            console.log("会员组:", groupName);

            console.log("创建邮件传输器...");
            const transporter = this.createTransporter();
            
            console.log("准备邮件选项...");
            const mailOptions = {
                from: process.env.SMTP_USER,
                to: member.email,
                subject: '欢迎加入书店会员系统',
                html: `
                    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 5px;">
                        <h2 style="color: #1890ff; text-align: center;">书店管理系统</h2>
                        <p>尊敬的 ${member.name}：</p>
                        <p>感谢您注册成为我们的会员！您的会员信息如下：</p>
                        <div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px; margin: 15px 0;">
                            <p><strong>会员姓名:</strong> ${member.name}</p>
                            <p><strong>会员等级:</strong> ${groupName}</p>
                            <p><strong>会员有效期至:</strong> ${member.validUntil ? new Date(member.validUntil).toLocaleDateString() : '无限期'}</p>
                        </div>
                        <p>您现在可以享受会员专属的购书优惠和积分奖励。</p>
                        <p>如有任何问题，请随时与我们联系。</p>
                        <p style="margin-top: 30px; color: #999; font-size: 12px; text-align: center;">
                            此邮件由系统自动发送，请勿回复。
                        </p>
                    </div>
                `
            };

            console.log("开始发送会员注册成功邮件...");
            try {
                const info = await transporter.sendMail(mailOptions);
                console.log(`会员注册成功邮件已发送至: ${member.email}`);
                console.log("邮件ID:", info.messageId);
                return true;
            } catch (sendError) {
                console.error("发送邮件时出错:", sendError);
                throw sendError;
            }
        } catch (error) {
            console.error("发送会员注册邮件失败:", error);
            console.error("错误详情:", error instanceof Error ? error.message : '未知错误');
            console.error("错误堆栈:", error instanceof Error ? error.stack : '无堆栈信息');
            return false;
        }
    }

    /**
     * 发送购书成功的邮件
     * @param sale 销售订单信息
     * @param member 会员信息
     */
    public static async sendPurchaseSuccessEmail(sale: Sale, member: Member) {
        try {
            console.log("准备发送购书成功邮件...");
            console.log("销售记录ID:", sale.id);
            console.log("订单号:", sale.orderNumber);
            console.log("会员ID:", member.id);
            console.log("会员邮箱:", member.email);
            
            if (!member.email) {
                console.error("无法发送购书成功邮件: 会员邮箱地址为空");
                return;
            }

            // 检查sale.items是否存在且有长度
            if (!sale.items || sale.items.length === 0) {
                console.error("无法发送购书成功邮件: 销售记录中没有商品项");
                console.log("销售记录内容:", JSON.stringify(sale, null, 2));
                return;
            }

            console.log("创建邮件传输器...");
            const transporter = this.createTransporter();
            
            // 组装商品信息展示
            let itemsHtml = '';
            if (sale.items && sale.items.length > 0) {
                console.log(`组装${sale.items.length}个商品的HTML...`);
                
                itemsHtml = `
                <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
                    <tr style="background-color: #f0f0f0;">
                        <th style="padding: 8px; text-align: left; border: 1px solid #ddd;">商品名称</th>
                        <th style="padding: 8px; text-align: center; border: 1px solid #ddd;">数量</th>
                        <th style="padding: 8px; text-align: right; border: 1px solid #ddd;">单价</th>
                        <th style="padding: 8px; text-align: right; border: 1px solid #ddd;">小计</th>
                    </tr>`;
                
                // 遍历所有商品
                for (const item of sale.items) {
                    try {
                        if (!item.product || !item.product.name) {
                            console.warn(`跳过一个无效的商品项: ${JSON.stringify(item)}`);
                            continue;
                        }
                        
                        const unitPrice = typeof item.unitPrice === 'number' ? item.unitPrice : parseFloat(item.unitPrice);
                        const actualPrice = typeof item.actualPrice === 'number' ? item.actualPrice : parseFloat(item.actualPrice);
                        
                        itemsHtml += `
                        <tr>
                            <td style="padding: 8px; text-align: left; border: 1px solid #ddd;">${item.product.name}</td>
                            <td style="padding: 8px; text-align: center; border: 1px solid #ddd;">${item.quantity}</td>
                            <td style="padding: 8px; text-align: right; border: 1px solid #ddd;">¥${unitPrice.toFixed(2)}</td>
                            <td style="padding: 8px; text-align: right; border: 1px solid #ddd;">¥${actualPrice.toFixed(2)}</td>
                        </tr>`;
                    } catch (itemError) {
                        console.error("处理商品项时出错:", itemError);
                    }
                }
                
                const actualAmount = typeof sale.actualAmount === 'number' ? sale.actualAmount : parseFloat(sale.actualAmount);
                itemsHtml += `
                    <tr style="font-weight: bold;">
                        <td colspan="3" style="padding: 8px; text-align: right; border: 1px solid #ddd;">总计:</td>
                        <td style="padding: 8px; text-align: right; border: 1px solid #ddd;">¥${actualAmount.toFixed(2)}</td>
                    </tr>
                </table>`;
            }

            console.log("准备邮件选项...");
            const mailOptions = {
                from: process.env.SMTP_USER,
                to: member.email,
                subject: '您的购书订单已完成',
                html: `
                    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 5px;">
                        <h2 style="color: #1890ff; text-align: center;">书店管理系统</h2>
                        <p>尊敬的 ${member.name}：</p>
                        <p>感谢您的购书！您的订单已成功处理，详情如下：</p>
                        <div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px; margin: 15px 0;">
                            <p><strong>订单编号:</strong> ${sale.orderNumber}</p>
                            <p><strong>下单时间:</strong> ${new Date(sale.createdAt).toLocaleString()}</p>
                            <p><strong>支付方式:</strong> ${this.translatePaymentMethod(sale.paymentMethod)}</p>
                            <p><strong>获得积分:</strong> ${sale.earnedPoints}</p>
                        </div>
                        
                        <h3>订单商品明细:</h3>
                        ${itemsHtml}
                        
                        <p>如有任何问题，请随时与我们联系。</p>
                        <p style="margin-top: 30px; color: #999; font-size: 12px; text-align: center;">
                            此邮件由系统自动发送，请勿回复。
                        </p>
                    </div>
                `
            };

            console.log("开始发送购书成功邮件...");
            try {
                const info = await transporter.sendMail(mailOptions);
                console.log(`购书成功邮件已发送至: ${member.email}`);
                console.log("邮件ID:", info.messageId);
                return true;
            } catch (sendError) {
                console.error("发送邮件时出错:", sendError);
                throw sendError;
            }
        } catch (error) {
            console.error("发送购书成功邮件失败:", error);
            console.error("错误详情:", error instanceof Error ? error.message : '未知错误');
            console.error("错误堆栈:", error instanceof Error ? error.stack : '无堆栈信息');
            return false;
        }
    }

    /**
     * 发送退货成功的邮件
     * @param returnRecord 退货记录
     * @param member 会员信息
     */
    public static async sendReturnSuccessEmail(returnRecord: Return, member: Member) {
        try {
            console.log("准备发送退货成功邮件...");
            console.log("退货记录ID:", returnRecord.id);
            console.log("退货单号:", returnRecord.returnNumber);
            console.log("会员ID:", member.id);
            console.log("会员邮箱:", member.email);
            
            if (!member.email) {
                console.error("无法发送退货成功邮件: 会员邮箱地址为空");
                return;
            }

            // 检查returnRecord.items是否存在且有长度
            if (!returnRecord.items || returnRecord.items.length === 0) {
                console.error("无法发送退货成功邮件: 退货记录中没有商品项");
                console.log("退货记录内容:", JSON.stringify(returnRecord, null, 2));
                return;
            }

            console.log("创建邮件传输器...");
            const transporter = this.createTransporter();
            
            // 组装退货商品信息展示
            let itemsHtml = '';
            if (returnRecord.items && returnRecord.items.length > 0) {
                console.log(`组装${returnRecord.items.length}个退货商品的HTML...`);
                
                itemsHtml = `
                <table style="width: 100%; border-collapse: collapse; margin: 15px 0;">
                    <tr style="background-color: #f0f0f0;">
                        <th style="padding: 8px; text-align: left; border: 1px solid #ddd;">商品名称</th>
                        <th style="padding: 8px; text-align: center; border: 1px solid #ddd;">退货数量</th>
                        <th style="padding: 8px; text-align: right; border: 1px solid #ddd;">实付单价</th>
                        <th style="padding: 8px; text-align: right; border: 1px solid #ddd;">退款金额</th>
                    </tr>`;
                
                // 遍历所有退货商品
                for (const item of returnRecord.items) {
                    try {
                        if (!item.product || !item.product.name) {
                            console.warn(`跳过一个无效的退货商品项: ${JSON.stringify(item)}`);
                            continue;
                        }
                        
                        const unitPrice = typeof item.unitPrice === 'number' ? item.unitPrice : parseFloat(item.unitPrice);
                        const actualPrice = typeof item.actualPrice === 'number' ? item.actualPrice : parseFloat(item.actualPrice);
                        const quantity = typeof item.quantity === 'number' ? item.quantity : parseInt(item.quantity);
                        const refundAmount = actualPrice * quantity;
                        
                        itemsHtml += `
                        <tr>
                            <td style="padding: 8px; text-align: left; border: 1px solid #ddd;">${item.product.name}</td>
                            <td style="padding: 8px; text-align: center; border: 1px solid #ddd;">${quantity}</td>
                            <td style="padding: 8px; text-align: right; border: 1px solid #ddd;">¥${actualPrice.toFixed(2)}</td>
                            <td style="padding: 8px; text-align: right; border: 1px solid #ddd;">¥${refundAmount.toFixed(2)}</td>
                        </tr>`;
                    } catch (itemError) {
                        console.error("处理退货商品项时出错:", itemError);
                    }
                }
                
                const totalAmount = typeof returnRecord.totalAmount === 'number' ? returnRecord.totalAmount : parseFloat(returnRecord.totalAmount);
                itemsHtml += `
                    <tr style="font-weight: bold;">
                        <td colspan="3" style="padding: 8px; text-align: right; border: 1px solid #ddd;">总退款金额:</td>
                        <td style="padding: 8px; text-align: right; border: 1px solid #ddd;">¥${totalAmount.toFixed(2)}</td>
                    </tr>
                </table>`;
            }

            console.log("准备邮件选项...");
            const mailOptions = {
                from: process.env.SMTP_USER,
                to: member.email,
                subject: '您的退货申请已处理完成',
                html: `
                    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 5px;">
                        <h2 style="color: #1890ff; text-align: center;">书店管理系统</h2>
                        <p>尊敬的 ${member.name}：</p>
                        <p>您的退货申请已处理完成，详情如下：</p>
                        <div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px; margin: 15px 0;">
                            <p><strong>退货单号:</strong> ${returnRecord.returnNumber}</p>
                            <p><strong>原订单号:</strong> ${returnRecord.sale.orderNumber}</p>
                            <p><strong>处理时间:</strong> ${new Date(returnRecord.updatedAt).toLocaleString()}</p>
                            <p><strong>退款方式:</strong> ${this.translateRefundMethod(returnRecord.refundMethod)}</p>
                        </div>
                        
                        <h3>退货商品明细:</h3>
                        ${itemsHtml}
                        
                        <p>如有任何问题，请随时与我们联系。</p>
                        <p style="margin-top: 30px; color: #999; font-size: 12px; text-align: center;">
                            此邮件由系统自动发送，请勿回复。
                        </p>
                    </div>
                `
            };

            console.log("开始发送退货成功邮件...");
            try {
                const info = await transporter.sendMail(mailOptions);
                console.log(`退货成功邮件已发送至: ${member.email}`);
                console.log("邮件ID:", info.messageId);
                return true;
            } catch (sendError) {
                console.error("发送邮件时出错:", sendError);
                throw sendError;
            }
        } catch (error) {
            console.error("发送退货成功邮件失败:", error);
            console.error("错误详情:", error instanceof Error ? error.message : '未知错误');
            console.error("错误堆栈:", error instanceof Error ? error.stack : '无堆栈信息');
            return false;
        }
    }

    /**
     * 翻译支付方式为中文
     */
    private static translatePaymentMethod(method: string): string {
        const methods: Record<string, string> = {
            'cash': '现金',
            'card': '银行卡',
            'wechat': '微信支付',
            'alipay': '支付宝',
            'balance': '账户余额'
        };
        return methods[method] || method;
    }

    /**
     * 翻译退款方式为中文
     */
    private static translateRefundMethod(method: string): string {
        const methods: Record<string, string> = {
            'cash': '现金',
            'card': '原支付卡',
            'wechat': '微信',
            'alipay': '支付宝',
            'balance': '退回账户余额'
        };
        return methods[method] || method;
    }
} 