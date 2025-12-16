import { execSync } from 'child_process';
import fs from 'fs';

console.log('🚀 部署到腾讯云静态网站托管...');

try {
  // 1. 构建项目
  console.log('📦 构建项目...');
  execSync('npm run build', { stdio: 'inherit' });
  
  console.log('✅ 构建完成！');
  console.log('📁 构建文件在 dist/ 目录');
  console.log('');
  console.log('🌐 手动部署步骤：');
  console.log('1. 访问 https://console.cloud.tencent.com/webify');
  console.log('2. 创建新应用');
  console.log('3. 上传 dist/ 文件夹');
  console.log('4. 获得访问地址');
  
} catch (error) {
  console.error('❌ 构建失败:', error.message);
  process.exit(1);
}