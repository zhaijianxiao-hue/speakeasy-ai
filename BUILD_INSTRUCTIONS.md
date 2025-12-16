# SpeakEasy AI - APK 构建说明

## 📱 在线构建服务推荐

### 1. PhoneGap Build（推荐）
- **网址**: https://build.phonegap.com
- **费用**: 免费版可用
- **支持**: Cordova/PhoneGap 项目
- **步骤**:
  1. 注册账户
  2. 上传项目 ZIP
  3. 等待构建
  4. 下载 APK

### 2. Ionic Appflow
- **网址**: https://ionic.io/appflow
- **费用**: 免费额度 100 次/月
- **支持**: Capacitor 项目
- **优势**: 更现代，支持 Capacitor

### 3. AppGyver
- **网址**: https://www.appgyver.com
- **费用**: 免费
- **特点**: 可视化构建

## 🚀 构建步骤

### 准备项目
```bash
npm run prepare:upload
```

### 压缩上传
1. 将整个项目文件夹压缩为 ZIP
2. 确保包含以下关键文件：
   - `config.xml`
   - `package.json`
   - `capacitor.config.ts`
   - `android/` 文件夹
   - `dist/` 文件夹（构建后的 Web 资源）

### 上传构建
1. 选择在线构建服务
2. 创建新项目
3. 上传 ZIP 文件
4. 选择 Android 平台
5. 开始构建

### 下载安装
1. 构建完成后下载 APK
2. 传输到 Android 手机
3. 允许未知来源安装
4. 安装应用

## 🔧 故障排除

### 构建失败
- 检查 `config.xml` 格式
- 确保 `package.json` 正确
- 查看构建日志

### 安装失败
- 检查 Android 版本兼容性
- 允许未知来源应用
- 检查存储空间

## 📞 联系支持
如果遇到问题，可以查看各平台的文档或联系技术支持。