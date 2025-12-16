// MonitoringService Tests - Unit tests for API monitoring functionality
// Tests core monitoring features including metrics tracking and logging

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { monitoringService } from './monitoringService';
import { ConnectionState } from './connectionManager';
import { DoubaoError, ErrorType } from './errorHandler';

describe('MonitoringService', () => {
  beforeEach(() => {
    // Clear monitoring data before each test
    monitoringService.clearData();
  });

  describe('Connection State Logging', () => {
    it('should log connection state changes correctly', () => {
      // Test connection establishment
      monitoringService.logConnectionStateChange(ConnectionState.CONNECTED, ConnectionState.CONNECTING, 150);
      
      const events = monitoringService.getConnectionEvents();
      expect(events).toHaveLength(1);
      expect(events[0].type).toBe('connection_established');
      expect(events[0].state).toBe(ConnectionState.CONNECTED);
      expect(events[0].latency).toBe(150);
    });

    it('should track reconnection attempts', () => {
      monitoringService.logConnectionStateChange(ConnectionState.RECONNECTING, ConnectionState.DISCONNECTED);
      
      const metrics = monitoringService.getPerformanceMetrics();
      expect(metrics.reconnectCount).toBe(1);
    });

    it('should update API usage statistics', () => {
      monitoringService.logConnectionStateChange(ConnectionState.CONNECTED, ConnectionState.CONNECTING);
      
      const stats = monitoringService.getApiUsageStats();
      expect(stats.totalConnections).toBe(1);
      expect(stats.successfulConnections).toBe(1);
    });
  });

  describe('Message Tracking', () => {
    it('should track sent messages correctly', () => {
      monitoringService.logMessageSent('audio', 1024);
      monitoringService.logMessageSent('control', 256);
      
      const metrics = monitoringService.getPerformanceMetrics();
      expect(metrics.messagesSent).toBe(2);
      
      const stats = monitoringService.getApiUsageStats();
      expect(stats.totalAudioMessages).toBe(1);
      expect(stats.totalControlMessages).toBe(1);
    });

    it('should track received messages and calculate response times', () => {
      // Send a message first
      monitoringService.logMessageSent('audio', 1024);
      
      // Simulate a small delay
      setTimeout(() => {
        monitoringService.logMessageReceived('audio', 2048);
        
        const metrics = monitoringService.getPerformanceMetrics();
        expect(metrics.messagesReceived).toBe(1);
        expect(metrics.averageResponseTime).toBeGreaterThan(0);
      }, 10);
    });
  });

  describe('Error Logging', () => {
    it('should log errors with detailed information', () => {
      const error = new DoubaoError({
        type: ErrorType.NETWORK_ERROR,
        message: 'Connection failed',
        retryable: true
      });
      
      monitoringService.logError(error, 'TestContext', { additionalInfo: 'test' });
      
      const metrics = monitoringService.getPerformanceMetrics();
      expect(metrics.errorsCount).toBe(1);
      
      const stats = monitoringService.getApiUsageStats();
      expect(stats.totalErrors).toBe(1);
      expect(stats.lastErrorTime).toBeDefined();
    });

    it('should store error logs for debugging', () => {
      const error = new DoubaoError({
        type: ErrorType.API_AUTH_ERROR,
        message: 'Authentication failed'
      });
      
      monitoringService.logError(error, 'AuthTest');
      
      const errorLogs = monitoringService.getLogs('error');
      expect(errorLogs).toHaveLength(1);
      expect(errorLogs[0].message).toContain('Authentication failed');
      expect(errorLogs[0].category).toBe('error');
    });
  });

  describe('Performance Metrics', () => {
    it('should track performance metrics correctly', () => {
      monitoringService.logPerformanceMetric('connectionLatency', 200, 'test');
      monitoringService.logPerformanceMetric('audioLatency', 50, 'test');
      
      const metrics = monitoringService.getPerformanceMetrics();
      expect(metrics.connectionLatency).toBe(200);
      expect(metrics.audioLatency).toBe(50);
    });

    it('should calculate session duration', async () => {
      // Wait a small amount to ensure session duration is measurable
      await new Promise(resolve => setTimeout(resolve, 10));
      const metrics = monitoringService.getPerformanceMetrics();
      expect(metrics.sessionDuration).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Report Generation', () => {
    it('should generate comprehensive monitoring report', () => {
      // Add some test data
      monitoringService.logConnectionStateChange(ConnectionState.CONNECTED, ConnectionState.CONNECTING, 100);
      monitoringService.logMessageSent('audio', 1024);
      monitoringService.logMessageReceived('audio', 2048);
      
      const report = monitoringService.generateReport();
      
      expect(report).toContain('Doubao API Monitoring Report');
      expect(report).toContain('Performance Metrics');
      expect(report).toContain('API Usage Statistics');
      expect(report).toContain('Connection Latency: 100ms');
    });

    it('should print report to console', () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      
      monitoringService.printReport();
      
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Doubao API Monitoring Report'));
      
      consoleSpy.mockRestore();
    });
  });

  describe('Data Management', () => {
    it('should clear all monitoring data', () => {
      // Add some test data
      monitoringService.logConnectionStateChange(ConnectionState.CONNECTED, ConnectionState.CONNECTING);
      monitoringService.logMessageSent('audio', 1024);
      
      // Verify data exists
      expect(monitoringService.getPerformanceMetrics().messagesSent).toBe(1);
      expect(monitoringService.getConnectionEvents()).toHaveLength(1);
      
      // Clear data
      monitoringService.clearData();
      
      // Verify data is cleared
      expect(monitoringService.getPerformanceMetrics().messagesSent).toBe(0);
      expect(monitoringService.getConnectionEvents()).toHaveLength(0);
    });

    it('should limit log entries to prevent memory issues', () => {
      // Add many log entries
      for (let i = 0; i < 1200; i++) {
        monitoringService.logError(new DoubaoError({
          type: ErrorType.UNKNOWN_ERROR,
          message: `Error ${i}`
        }), 'test');
      }
      
      const logs = monitoringService.getLogs();
      expect(logs.length).toBeLessThanOrEqual(1000); // Should be capped at maxLogEntries
    });
  });

  describe('Integration with Services', () => {
    it('should integrate with ConnectionManager logging', () => {
      // This test verifies that the monitoring service can be called from other services
      const consoleSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
      
      monitoringService.logConnectionStateChange(ConnectionState.CONNECTED, ConnectionState.CONNECTING, 150);
      
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('[INFO] [connection] Connection state changed'),
        expect.any(Object)
      );
      
      consoleSpy.mockRestore();
    });
  });
});