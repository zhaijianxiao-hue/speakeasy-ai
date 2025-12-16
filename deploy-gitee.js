const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('🚀 开始部署到 Gitee Pages...');

try {
  // 1. 构建项目
  console.log('📦 构建项目...');
  execSync('npm run build', { stdio: 'inherit' });
  
  // 2. 进入构建目录
  process.chdir('dist');
  
  // 3. 初始化 git
  execSync('git init');
  execSync('git add -A');
  execSync('git commit -m "Deploy to Gitee Pages"');
  
  // 4. 推送到 Gitee Pages
  console.log('🌐 推送到 Gitee...');
  execSync('git push -f https://gitee.com/calvin-zhai/speakeasy-ai.git master:gh-pages');
  
  console.log('✅ 部署成功！');
  console.log('🔗 访问地址: https://calvin-zhai.gitee.io/speakeasy-ai');
  
} catch (error) {
  console.error('❌ 部署失败:', error.message);
  process.exit(1);
}