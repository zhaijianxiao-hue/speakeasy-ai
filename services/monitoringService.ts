// MonitoringService - API usage monitoring, performance metrics, and logging
// Provides comprehensive monitoring for Doubao API integration

import { ConnectionState } from './connectionManager';
import { DoubaoError, ErrorType } from './errorHandler';

export interface PerformanceMetrics {
  connectionLatency: number;
  audioLatency: number;
  messagesSent: number;
  messagesReceived: number;
  errorsCount: number;
  reconnectCount: number;
  sessionDuration: number;
  averageResponseTime: number;
}

export interface ConnectionEvent {
  timestamp: number;
  type: 'connection_established' | 'connection_lost' | 'reconnection_attempt' | 'reconnection_success' | 'connection_error';
  state: ConnectionState;
  latency?: number;
  error?: DoubaoError;
  metadata?: Record<string, any>;
}

export interface ApiUsageStats {
  totalConnections: number;
  successfulConnections: number;
  failedConnections: number;
  totalAudioMessages: number;
  totalControlMessages: number;
  totalErrors: number;
  uptime: number;
  lastConnectionTime?: number;
  lastErrorTime?: number;
}

export interface LogEntry {
  timestamp: number;
  level: 'info' | 'warn' | 'error' | 'debug';
  category: 'connection' | 'audio' | 'api' | 'performance' | 'error';
  message: string;
  data?: any;
  error?: DoubaoError;
}

export class MonitoringService {
  private static instance: MonitoringService;
  
  // Performance tracking
  private metrics: PerformanceMetrics = {
    connectionLatency: 0,
    audioLatency: 0,
    messagesSent: 0,
    messagesReceived: 0,
    errorsCount: 0,
    reconnectCount: 0,
    sessionDuration: 0,
    averageResponseTime: 0
  };
  
  // Connection event history
  private connectionEvents: ConnectionEvent[] = [];
  
  // API usage statistics
  private apiStats: ApiUsageStats = {
    totalConnections: 0,
    successfulConnections: 0,
    failedConnections: 0,
    totalAudioMessages: 0,
    totalControlMessages: 0,
    totalErrors: 0,
    uptime: 0
  };
  
  // Logging system
  private logs: LogEntry[] = [];
  private maxLogEntries: number = 1000;
  
  // Session tracking
  private sessionStartTime: number = 0;
  private connectionStartTime: number = 0;
  private lastMessageTime: number = 0;
  private responseTimes: number[] = [];
  
  // Performance monitoring intervals
  private metricsInterval: NodeJS.Timeout | null = null;
  private readonly METRICS_UPDATE_INTERVAL = 5000; // 5 seconds
  
  private constructor() {
    this.initializeMonitoring();
  }
  
  static getInstance(): MonitoringService {
    if (!MonitoringService.instance) {
      MonitoringService.instance = new MonitoringService();
    }
    return MonitoringService.instance;
  }
  
  /**
   * Initialize monitoring system
   */
  private initializeMonitoring(): void {
    this.sessionStartTime = Date.now();
    this.log('info', 'connection', 'Monitoring service initialized');
    
    // Start periodic metrics updates
    this.metricsInterval = setInterval(() => {
      this.updateSessionMetrics();
    }, this.METRICS_UPDATE_INTERVAL);
  }
  
  /**
   * Log connection state changes
   */
  logConnectionStateChange(newState: ConnectionState, previousState?: ConnectionState, latency?: number, error?: DoubaoError): void {
    const timestamp = Date.now();
    
    // Determine event type based on state transition
    let eventType: ConnectionEvent['type'];
    switch (newState) {
      case ConnectionState.CONNECTED:
        eventType = previousState === ConnectionState.RECONNECTING ? 'reconnection_success' : 'connection_established';
        this.apiStats.successfulConnections++;
        this.connectionStartTime = timestamp;
        if (latency) {
          this.metrics.connectionLatency = latency;
        }
        break;
      case ConnectionState.DISCONNECTED:
        eventType = 'connection_lost';
        break;
      case ConnectionState.RECONNECTING:
        eventType = 'reconnection_attempt';
        this.metrics.reconnectCount++;
        break;
      case ConnectionState.ERROR:
        eventType = 'connection_error';
        this.apiStats.failedConnections++;
        this.metrics.errorsCount++;
        break;
      default:
        eventType = 'connection_established';
    }
    
    // Create connection event
    const event: ConnectionEvent = {
      timestamp,
      type: eventType,
      state: newState,
      latency,
      error,
      metadata: {
        previousState,
        sessionDuration: timestamp - this.sessionStartTime
      }
    };
    
    // Store event
    this.connectionEvents.push(event);
    
    // Keep only last 100 events
    if (this.connectionEvents.length > 100) {
      this.connectionEvents = this.connectionEvents.slice(-100);
    }
    
    // Update API stats
    this.apiStats.totalConnections++;
    if (error) {
      this.apiStats.totalErrors++;
      this.apiStats.lastErrorTime = timestamp;
    }
    if (newState === ConnectionState.CONNECTED) {
      this.apiStats.lastConnectionTime = timestamp;
    }
    
    // Log to console
    this.log('info', 'connection', `Connection state changed: ${previousState || 'unknown'} -> ${newState}`, {
      latency,
      error: error?.message,
      eventType
    });
  }
  
  /**
   * Log API errors with detailed information
   */
  logError(error: DoubaoError, context?: string, additionalData?: any): void {
    const timestamp = Date.now();
    
    this.metrics.errorsCount++;
    this.apiStats.totalErrors++;
    this.apiStats.lastErrorTime = timestamp;
    
    // Create detailed error log
    this.log('error', 'error', `${context ? `[${context}] ` : ''}${error.message}`, {
      errorType: error.type,
      retryable: error.retryable,
      userMessage: error.userMessage,
      suggestedAction: error.suggestedAction,
      fallbackAvailable: error.fallbackAvailable,
      timestamp: error.timestamp,
      additionalData
    }, error);
    
    // Log error details to console for debugging
    console.error(`[DoubaoAPI Error] ${error.type}: ${error.message}`, {
      context,
      retryable: error.retryable,
      userMessage: error.userMessage,
      suggestedAction: error.suggestedAction,
      timestamp: new Date(error.timestamp).toISOString(),
      additionalData
    });
  }
  
  /**
   * Track message sending
   */
  logMessageSent(messageType: 'audio' | 'control', size?: number): void {
    const timestamp = Date.now();
    this.metrics.messagesSent++;
    this.lastMessageTime = timestamp;
    
    if (messageType === 'audio') {
      this.apiStats.totalAudioMessages++;
    } else {
      this.apiStats.totalControlMessages++;
    }
    
    this.log('debug', 'api', `Message sent: ${messageType}`, {
      messageType,
      size,
      totalSent: this.metrics.messagesSent
    });
  }
  
  /**
   * Track message receiving and calculate response times
   */
  logMessageReceived(messageType: 'audio' | 'control', size?: number): void {
    const timestamp = Date.now();
    this.metrics.messagesReceived++;
    
    // Calculate response time if we have a recent sent message
    if (this.lastMessageTime > 0) {
      const responseTime = timestamp - this.lastMessageTime;
      this.responseTimes.push(responseTime);
      
      // Keep only last 100 response times for average calculation
      if (this.responseTimes.length > 100) {
        this.responseTimes = this.responseTimes.slice(-100);
      }
      
      // Update average response time
      this.metrics.averageResponseTime = this.responseTimes.reduce((sum, time) => sum + time, 0) / this.responseTimes.length;
      
      // Update audio latency for audio messages
      if (messageType === 'audio') {
        this.metrics.audioLatency = responseTime;
      }
    }
    
    this.log('debug', 'api', `Message received: ${messageType}`, {
      messageType,
      size,
      responseTime: this.lastMessageTime > 0 ? timestamp - this.lastMessageTime : undefined,
      totalReceived: this.metrics.messagesReceived
    });
  }
  
  /**
   * Log performance metrics
   */
  logPerformanceMetric(metric: keyof PerformanceMetrics, value: number, context?: string): void {
    this.metrics[metric] = value;
    
    this.log('info', 'performance', `Performance metric updated: ${metric} = ${value}`, {
      metric,
      value,
      context,
      allMetrics: { ...this.metrics }
    });
  }
  
  /**
   * Get current performance metrics
   */
  getPerformanceMetrics(): PerformanceMetrics {
    this.updateSessionMetrics();
    return { ...this.metrics };
  }
  
  /**
   * Get API usage statistics
   */
  getApiUsageStats(): ApiUsageStats {
    this.updateSessionMetrics();
    return { ...this.apiStats };
  }
  
  /**
   * Get connection event history
   */
  getConnectionEvents(): ConnectionEvent[] {
    return [...this.connectionEvents];
  }
  
  /**
   * Get recent logs
   */
  getLogs(level?: LogEntry['level'], category?: LogEntry['category'], limit?: number): LogEntry[] {
    let filteredLogs = [...this.logs];
    
    if (level) {
      filteredLogs = filteredLogs.filter(log => log.level === level);
    }
    
    if (category) {
      filteredLogs = filteredLogs.filter(log => log.category === category);
    }
    
    if (limit) {
      filteredLogs = filteredLogs.slice(-limit);
    }
    
    return filteredLogs;
  }
  
  /**
   * Generate monitoring report
   */
  generateReport(): string {
    const metrics = this.getPerformanceMetrics();
    const stats = this.getApiUsageStats();
    const recentErrors = this.getLogs('error', undefined, 5);
    
    const report = `
=== Doubao API Monitoring Report ===
Generated: ${new Date().toISOString()}

Performance Metrics:
- Connection Latency: ${metrics.connectionLatency}ms
- Audio Latency: ${metrics.audioLatency}ms
- Average Response Time: ${metrics.averageResponseTime.toFixed(2)}ms
- Messages Sent: ${metrics.messagesSent}
- Messages Received: ${metrics.messagesReceived}
- Errors Count: ${metrics.errorsCount}
- Reconnect Count: ${metrics.reconnectCount}
- Session Duration: ${(metrics.sessionDuration / 1000).toFixed(2)}s

API Usage Statistics:
- Total Connections: ${stats.totalConnections}
- Successful Connections: ${stats.successfulConnections}
- Failed Connections: ${stats.failedConnections}
- Success Rate: ${stats.totalConnections > 0 ? ((stats.successfulConnections / stats.totalConnections) * 100).toFixed(2) : 0}%
- Audio Messages: ${stats.totalAudioMessages}
- Control Messages: ${stats.totalControlMessages}
- Total Errors: ${stats.totalErrors}
- Uptime: ${(stats.uptime / 1000).toFixed(2)}s

Recent Errors (Last 5):
${recentErrors.map(log => `- [${new Date(log.timestamp).toISOString()}] ${log.message}`).join('\n') || 'No recent errors'}

Connection Events (Last 5):
${this.connectionEvents.slice(-5).map(event => 
  `- [${new Date(event.timestamp).toISOString()}] ${event.type}: ${event.state}${event.latency ? ` (${event.latency}ms)` : ''}`
).join('\n') || 'No connection events'}
`;
    
    return report;
  }
  
  /**
   * Print monitoring report to console
   */
  printReport(): void {
    console.log(this.generateReport());
  }
  
  /**
   * Clear all monitoring data
   */
  clearData(): void {
    this.metrics = {
      connectionLatency: 0,
      audioLatency: 0,
      messagesSent: 0,
      messagesReceived: 0,
      errorsCount: 0,
      reconnectCount: 0,
      sessionDuration: 0,
      averageResponseTime: 0
    };
    
    this.connectionEvents = [];
    this.apiStats = {
      totalConnections: 0,
      successfulConnections: 0,
      failedConnections: 0,
      totalAudioMessages: 0,
      totalControlMessages: 0,
      totalErrors: 0,
      uptime: 0
    };
    
    this.logs = [];
    this.responseTimes = [];
    this.sessionStartTime = Date.now();
    this.connectionStartTime = 0;
    this.lastMessageTime = 0;
    
    this.log('info', 'connection', 'Monitoring data cleared');
  }
  
  /**
   * Cleanup monitoring service
   */
  cleanup(): void {
    if (this.metricsInterval) {
      clearInterval(this.metricsInterval);
      this.metricsInterval = null;
    }
    
    this.log('info', 'connection', 'Monitoring service cleaned up');
  }
  
  /**
   * Internal logging method
   */
  private log(level: LogEntry['level'], category: LogEntry['category'], message: string, data?: any, error?: DoubaoError): void {
    const logEntry: LogEntry = {
      timestamp: Date.now(),
      level,
      category,
      message,
      data,
      error
    };
    
    this.logs.push(logEntry);
    
    // Keep only recent logs to prevent memory issues
    if (this.logs.length > this.maxLogEntries) {
      this.logs = this.logs.slice(-this.maxLogEntries);
    }
    
    // Console output based on level
    const timestamp = new Date(logEntry.timestamp).toISOString();
    const logMessage = `[${timestamp}] [${level.toUpperCase()}] [${category}] ${message}`;
    
    switch (level) {
      case 'error':
        console.error(logMessage, data);
        break;
      case 'warn':
        console.warn(logMessage, data);
        break;
      case 'info':
        console.info(logMessage, data);
        break;
      case 'debug':
        console.debug(logMessage, data);
        break;
    }
  }
  
  /**
   * Update session-based metrics
   */
  private updateSessionMetrics(): void {
    const now = Date.now();
    this.metrics.sessionDuration = now - this.sessionStartTime;
    this.apiStats.uptime = now - this.sessionStartTime;
  }
}

// Export singleton instance
export const monitoringService = MonitoringService.getInstance();