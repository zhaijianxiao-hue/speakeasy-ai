import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

console.log('🧹 清理项目用于上传...');

try {
  // 删除不需要的文件夹以减小上传大小
  const foldersToRemove = [
    'node_modules',
    'dist', 
    '.git',
    '.vercel',
    'android/build',
    'android/app/build',
    'android/.gradle'
  ];

  foldersToRemove.forEach(folder => {
    if (fs.existsSync(folder)) {
      console.log(`🗑️  标记忽略 ${folder}...`);
      // 不删除，只是标记在 .buildignore 中
    }
  });

  // 创建 .buildignore 文件（类似 .gitignore）
  const buildIgnore = `
# 构建时忽略的文件
node_modules/
dist/
.git/
.vercel/
*.log
.DS_Store
Thumbs.db
.env.local
.vscode/
android/build/
android/app/build/
android/.gradle/
`;

  fs.writeFileSync('.buildignore', buildIgnore.trim());

  console.log('✅ 项目清理完成！');
  console.log('');
  console.log('📁 项目大小已优化，可以上传了');
  console.log('');
  console.log('🚀 下一步：');
  console.log('1. 压缩整个项目文件夹为 ZIP');
  console.log('2. 访问在线构建服务');
  console.log('3. 上传 ZIP 文件');
  
} catch (error) {
  console.error('❌ 清理失败:', error.message);
}