# Design Document

## Overview

本设计文档描述了如何将SpeakEasy AI应用从当前的STT→DeepSeek→TTS管道升级为使用豆包(字节跳动)的实时语音对话API。升级后的系统将提供更自然、低延迟的音频对话体验，同时保持现有的用户界面和交互模式。

## Architecture

### 当前架构 vs 新架构

**当前架构:**
```
用户语音 → Web Speech API (STT) → DeepSeek API → Web Speech API (TTS) → 用户听到回复
```

**新架构:**
```
用户语音 → 豆包实时语音API → 用户听到回复
```

### 系统组件

1. **DoubaoLiveClient** - 新的语音对话客户端
2. **AudioManager** - 音频流管理和可视化
3. **ConnectionManager** - API连接状态管理
4. **ErrorHandler** - 错误处理和重试机制

## Components and Interfaces

### DoubaoLiveClient Interface

```typescript
interface DoubaoLiveClient {
  connect(systemInstruction: string): Promise<void>;
  disconnect(): Promise<void>;
  mute(): void;
  unmute(): void;
  getConnectionStatus(): ConnectionStatus;
  onVolumeChange: (callback: (volume: number) => void) => void;
  onError: (callback: (error: Error) => void) => void;
}
```

### AudioManager Interface

```typescript
interface AudioManager {
  startRecording(): Promise<MediaStream>;
  stopRecording(): void;
  getVolumeLevel(): number;
  playAudioStream(stream: ReadableStream): Promise<void>;
}
```

### ConnectionManager Interface

```typescript
interface ConnectionManager {
  establishConnection(apiKey: string): Promise<WebSocket>;
  sendAudioData(audioData: ArrayBuffer): void;
  onAudioReceived: (callback: (audioData: ArrayBuffer) => void) => void;
  onConnectionStateChange: (callback: (state: ConnectionState) => void) => void;
}
```

## Data Models

### ConnectionStatus

```typescript
enum ConnectionStatus {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  ERROR = 'error'
}
```

### AudioConfig

```typescript
interface AudioConfig {
  sampleRate: number;
  channels: number;
  bitDepth: number;
  format: 'pcm' | 'opus' | 'mp3';
}
```

### DoubaoConfig

```typescript
interface DoubaoConfig {
  apiKey: string;
  endpoint: string;
  model: string;
  audioConfig: AudioConfig;
  systemInstruction?: string;
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

基于prework分析，以下是可测试的正确性属性：

Property 1: API连接建立
*For any* 有效的API密钥和系统指令，点击开始对话按钮应该成功建立与豆包API的连接
**Validates: Requirements 1.1, 2.1**

Property 2: 音频流传输
*For any* 音频输入数据，系统应该将音频流正确发送给豆包API进行处理
**Validates: Requirements 1.2**

Property 3: 音频回复播放
*For any* 从豆包API返回的音频数据，系统应该直接播放给用户
**Validates: Requirements 1.3**

Property 4: 连接断开和资源清理
*For any* 活跃的连接，用户结束对话时应该正确断开连接并清理所有相关资源
**Validates: Requirements 1.5**

Property 5: 系统指令发送
*For any* 场景配置，建立连接时应该发送正确的系统指令给豆包API
**Validates: Requirements 2.2**

Property 6: 错误处理和重试
*For any* API调用失败的情况，系统应该显示适当错误信息并提供重试机制
**Validates: Requirements 2.3**

Property 7: 网络重连机制
*For any* 网络连接中断的情况，系统应该检测连接状态并尝试重新连接
**Validates: Requirements 2.4**

Property 8: 音频可视化更新
*For any* 音频流数据，可视化效果应该根据实际音频强度进行相应更新
**Validates: Requirements 3.2**

Property 9: 麦克风控制响应
*For any* 麦克风控制操作，系统应该正确响应静音和取消静音状态变化
**Validates: Requirements 3.3**

Property 10: 连接状态显示同步
*For any* 连接状态变化，UI显示应该准确反映与豆包API的实际连接状态
**Validates: Requirements 3.4**

Property 11: 头像动画同步
*For any* AI说话状态变化，头像动画应该与说话状态保持同步
**Validates: Requirements 3.5**

Property 12: API凭证安全处理
*For any* API密钥配置，系统应该安全地存储和使用豆包API凭证
**Validates: Requirements 4.1**

Property 13: 日志记录完整性
*For any* 连接状态变化和错误事件，系统应该记录详细信息到控制台
**Validates: Requirements 4.2, 4.5**

Property 14: 性能指标提供
*For any* 系统运行期间，应该提供延迟和质量的基本性能指标
**Validates: Requirements 4.4**

## Error Handling

### 错误类型和处理策略

1. **网络连接错误**
   - 自动重试机制（指数退避）
   - 用户友好的错误提示
   - 连接状态实时更新

2. **API认证错误**
   - 清晰的认证失败提示
   - API密钥验证机制
   - 安全的错误日志记录

3. **音频处理错误**
   - 音频设备权限检查
   - 音频格式兼容性处理
   - 降级到文本模式的备选方案

4. **资源清理错误**
   - 强制资源释放机制
   - 内存泄漏防护
   - 连接超时处理

## Testing Strategy

### 双重测试方法

本设计采用单元测试和基于属性的测试相结合的方法：

**单元测试**覆盖：
- 具体的API调用示例
- 错误边界情况
- UI组件交互
- 集成点验证

**基于属性的测试**覆盖：
- 通用的连接行为属性
- 音频流处理的普遍规律
- 状态管理的一致性
- 错误处理的完整性

### 属性测试配置

- 使用JavaScript的fast-check库进行基于属性的测试
- 每个属性测试运行最少100次迭代
- 每个基于属性的测试都标记对应的设计文档属性引用
- 测试标记格式：'**Feature: doubao-voice-integration, Property {number}: {property_text}**'

### 测试环境要求

- 模拟豆包API响应的测试服务器
- 音频设备模拟器
- 网络条件模拟工具
- 性能监控和延迟测量工具

## Implementation Notes

### 豆包API集成要点

1. **WebSocket连接**: 使用WebSocket进行实时音频流传输
2. **音频格式**: 支持PCM、Opus等格式，优先使用压缩格式减少带宽
3. **认证方式**: 使用Bearer Token进行API认证
4. **错误码处理**: 完整的豆包API错误码映射和处理

### 性能优化策略

1. **音频缓冲**: 实现适当的音频缓冲机制减少延迟
2. **连接复用**: 保持长连接避免频繁建立连接的开销
3. **数据压缩**: 使用音频压缩减少网络传输量
4. **异步处理**: 所有音频处理使用异步操作避免阻塞UI

### 安全考虑

1. **API密钥保护**: 避免在客户端代码中暴露API密钥
2. **音频数据加密**: 确保音频传输的安全性
3. **用户隐私**: 实现音频数据的本地处理和及时清理
4. **权限管理**: 正确处理麦克风和音频设备权限