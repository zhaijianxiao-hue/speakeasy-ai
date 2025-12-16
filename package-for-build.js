import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

console.log('📦 准备项目用于 APK 构建...');

try {
  // 1. 构建 Web 资源
  console.log('🔨 构建 Web 资源...');
  execSync('npm run build', { stdio: 'inherit' });
  
  // 2. 同步到 Android 项目
  console.log('📱 同步到 Android 项目...');
  execSync('npx cap copy android', { stdio: 'inherit' });
  execSync('npx cap sync android', { stdio: 'inherit' });
  
  console.log('✅ 项目准备完成！');
  console.log('');
  console.log('🚀 现在您可以：');
  console.log('');
  console.log('方案1 - 在线构建（推荐）：');
  console.log('1. 压缩整个项目文件夹');
  console.log('2. 上传到 https://build.phonegap.com');
  console.log('3. 等待构建完成');
  console.log('4. 下载 APK 文件');
  console.log('');
  console.log('方案2 - 本地构建：');
  console.log('1. 安装 Android Studio');
  console.log('2. 运行: npx cap open android');
  console.log('3. 在 Android Studio 中构建 APK');
  console.log('');
  console.log('方案3 - 传输到手机：');
  console.log('1. 通过 QQ、微信发送 APK 文件');
  console.log('2. 在手机上安装（需要允许未知来源）');
  
} catch (error) {
  console.error('❌ 准备失败:', error.message);
  process.exit(1);
}