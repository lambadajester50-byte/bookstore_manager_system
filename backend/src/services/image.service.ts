import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';

export class ImageService {
    // 图片保存的基础路径
    private static readonly UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'products');
    
    // 图片访问的基础URL
    private static readonly BASE_URL = '/uploads/products';
    
    /**
     * 确保上传目录存在
     */
    public static ensureUploadDirExists(): void {
        console.log('检查上传目录是否存在:', this.UPLOAD_DIR);
        if (!fs.existsSync(this.UPLOAD_DIR)) {
            console.log('上传目录不存在，正在创建...');
            try {
                fs.mkdirSync(this.UPLOAD_DIR, { recursive: true });
                console.log(`成功创建上传目录: ${this.UPLOAD_DIR}`);
            } catch (error) {
                console.error('创建上传目录失败:', error);
                throw new Error(`创建上传目录失败: ${(error as Error).message}`);
            }
        } else {
            console.log('上传目录已存在');
        }
    }
    
    /**
     * 保存图片到服务器
     * @param imageBuffer 图片的Buffer数据
     * @param originalFilename 原始文件名
     * @returns 保存后的图片URL路径
     */
    public static async saveImage(imageBuffer: Buffer, originalFilename: string): Promise<string> {
        try {
            console.log('开始保存图片 - 原始文件名:', originalFilename);
            this.ensureUploadDirExists();
            
            // 获取文件扩展名
            const ext = path.extname(originalFilename).toLowerCase();
            console.log('文件扩展名:', ext);
            
            // 生成唯一文件名
            const filename = `${uuidv4()}${ext}`;
            console.log('生成的唯一文件名:', filename);
            
            // 完整的文件保存路径
            const filePath = path.join(this.UPLOAD_DIR, filename);
            console.log('文件将被保存到:', filePath);
            
            // 写入文件
            try {
                await fs.promises.writeFile(filePath, imageBuffer);
                console.log(`图片已成功保存至: ${filePath}`);
            } catch (writeError) {
                console.error('写入文件失败:', writeError);
                throw new Error(`写入文件失败: ${(writeError as Error).message}`);
            }
            
            // 返回相对URL路径
            const imageUrl = `${this.BASE_URL}/${filename}`;
            console.log('返回的图片URL:', imageUrl);
            return imageUrl;
        } catch (error) {
            console.error('保存图片失败:', error);
            throw new Error(`保存图片失败: ${(error as Error).message}`);
        }
    }
    
    /**
     * 删除图片
     * @param imageUrl 图片URL
     */
    public static async deleteImage(imageUrl: string): Promise<void> {
        if (!imageUrl || !imageUrl.startsWith(this.BASE_URL)) {
            console.warn('无效的图片URL:', imageUrl);
            return;
        }
        
        try {
            // 从URL提取文件名
            const filename = imageUrl.substring(this.BASE_URL.length + 1);
            const filePath = path.join(this.UPLOAD_DIR, filename);
            
            // 检查文件是否存在
            if (fs.existsSync(filePath)) {
                // 删除文件
                await fs.promises.unlink(filePath);
                console.log(`图片已删除: ${filePath}`);
            } else {
                console.warn(`图片不存在: ${filePath}`);
            }
        } catch (error) {
            console.error('删除图片失败:', error);
            throw new Error('删除图片失败');
        }
    }
    
    /**
     * 更新图片
     * @param imageBuffer 新图片的Buffer数据
     * @param originalFilename 原始文件名
     * @param oldImageUrl 旧图片URL (可选)
     * @returns 新图片的URL路径
     */
    public static async updateImage(
        imageBuffer: Buffer, 
        originalFilename: string, 
        oldImageUrl?: string
    ): Promise<string> {
        // 如果存在旧图片，先删除
        if (oldImageUrl) {
            await this.deleteImage(oldImageUrl);
        }
        
        // 保存新图片
        return await this.saveImage(imageBuffer, originalFilename);
    }
} 