import { execSync } from 'child_process';

console.log('📝 提交 Capacitor 配置文件到 Gitee...');

try {
  // 添加新的配置文件
  execSync('git add capacitor.config.json', { stdio: 'inherit' });
  
  // 提交更改
  execSync('git commit -m "Add capacitor.config.json for Ionic Appflow build"', { stdio: 'inherit' });
  
  // 推送到 Gitee
  execSync('git push origin master', { stdio: 'inherit' });
  
  console.log('✅ 配置文件已成功提交到 Gitee！');
  console.log('🔄 现在可以在 Ionic Appflow 中重新构建了');
  
} catch (error) {
  console.error('❌ 提交失败:', error.message);
  console.log('💡 请手动执行以下命令:');
  console.log('   git add capacitor.config.json');
  console.log('   git commit -m "Add capacitor.config.json for Ionic Appflow build"');
  console.log('   git push origin master');
}