// MonitoringDashboard - Display API usage monitoring and performance metrics
// Provides real-time monitoring information for debugging and optimization

import React, { useState, useEffect } from 'react';
import { monitoringService, PerformanceMetrics, ApiUsageStats } from '../services/monitoringService';
import { Activity, Wifi, AlertCircle, Clock, MessageSquare, Zap } from 'lucide-react';

interface MonitoringDashboardProps {
  isVisible: boolean;
  onClose: () => void;
}

export const MonitoringDashboard: React.FC<MonitoringDashboardProps> = ({ isVisible, onClose }) => {
  const [metrics, setMetrics] = useState<PerformanceMetrics | null>(null);
  const [stats, setStats] = useState<ApiUsageStats | null>(null);
  const [refreshInterval, setRefreshInterval] = useState<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isVisible) {
      // Initial load
      updateData();
      
      // Set up auto-refresh every 2 seconds
      const interval = setInterval(updateData, 2000);
      setRefreshInterval(interval);
      
      return () => {
        if (interval) {
          clearInterval(interval);
        }
      };
    } else {
      if (refreshInterval) {
        clearInterval(refreshInterval);
        setRefreshInterval(null);
      }
    }
  }, [isVisible]);

  const updateData = () => {
    setMetrics(monitoringService.getPerformanceMetrics());
    setStats(monitoringService.getApiUsageStats());
  };

  const formatDuration = (ms: number): string => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  };

  const getSuccessRate = (): number => {
    if (!stats || stats.totalConnections === 0) return 0;
    return Math.round((stats.successfulConnections / stats.totalConnections) * 100);
  };

  const printReport = () => {
    monitoringService.printReport();
  };

  const clearData = () => {
    monitoringService.clearData();
    updateData();
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-gray-900 rounded-2xl border border-gray-700 w-full max-w-2xl max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-700">
          <div className="flex items-center gap-3">
            <Activity className="w-6 h-6 text-primary" />
            <h2 className="text-xl font-bold">API Monitoring</h2>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
          {metrics && stats ? (
            <div className="space-y-6">
              {/* Performance Metrics */}
              <div>
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <Zap className="w-5 h-5 text-yellow-500" />
                  Performance Metrics
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-gray-800 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Wifi className="w-4 h-4 text-blue-500" />
                      <span className="text-sm text-gray-400">Connection Latency</span>
                    </div>
                    <div className="text-2xl font-bold">{metrics.connectionLatency}ms</div>
                  </div>
                  
                  <div className="bg-gray-800 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Clock className="w-4 h-4 text-green-500" />
                      <span className="text-sm text-gray-400">Audio Latency</span>
                    </div>
                    <div className="text-2xl font-bold">{metrics.audioLatency}ms</div>
                  </div>
                  
                  <div className="bg-gray-800 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <MessageSquare className="w-4 h-4 text-purple-500" />
                      <span className="text-sm text-gray-400">Avg Response</span>
                    </div>
                    <div className="text-2xl font-bold">{Math.round(metrics.averageResponseTime)}ms</div>
                  </div>
                  
                  <div className="bg-gray-800 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <AlertCircle className="w-4 h-4 text-red-500" />
                      <span className="text-sm text-gray-400">Errors</span>
                    </div>
                    <div className="text-2xl font-bold">{metrics.errorsCount}</div>
                  </div>
                </div>
              </div>

              {/* API Usage Statistics */}
              <div>
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-primary" />
                  API Usage Statistics
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-gray-800 rounded-lg p-4">
                    <div className="text-sm text-gray-400 mb-1">Total Connections</div>
                    <div className="text-xl font-bold">{stats.totalConnections}</div>
                  </div>
                  
                  <div className="bg-gray-800 rounded-lg p-4">
                    <div className="text-sm text-gray-400 mb-1">Success Rate</div>
                    <div className="text-xl font-bold text-green-500">{getSuccessRate()}%</div>
                  </div>
                  
                  <div className="bg-gray-800 rounded-lg p-4">
                    <div className="text-sm text-gray-400 mb-1">Audio Messages</div>
                    <div className="text-xl font-bold">{stats.totalAudioMessages}</div>
                  </div>
                  
                  <div className="bg-gray-800 rounded-lg p-4">
                    <div className="text-sm text-gray-400 mb-1">Control Messages</div>
                    <div className="text-xl font-bold">{stats.totalControlMessages}</div>
                  </div>
                </div>
              </div>

              {/* Session Information */}
              <div>
                <h3 className="text-lg font-semibold mb-4">Session Information</h3>
                <div className="bg-gray-800 rounded-lg p-4 space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Session Duration:</span>
                    <span className="font-mono">{formatDuration(metrics.sessionDuration)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Messages Sent:</span>
                    <span className="font-mono">{metrics.messagesSent}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Messages Received:</span>
                    <span className="font-mono">{metrics.messagesReceived}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Reconnect Count:</span>
                    <span className="font-mono">{metrics.reconnectCount}</span>
                  </div>
                  {stats.lastConnectionTime && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">Last Connection:</span>
                      <span className="font-mono text-sm">
                        {new Date(stats.lastConnectionTime).toLocaleTimeString()}
                      </span>
                    </div>
                  )}
                  {stats.lastErrorTime && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">Last Error:</span>
                      <span className="font-mono text-sm text-red-400">
                        {new Date(stats.lastErrorTime).toLocaleTimeString()}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-3">
                <button
                  onClick={printReport}
                  className="flex-1 bg-primary hover:bg-primary/80 text-white py-2 px-4 rounded-lg transition-colors"
                >
                  Print Report to Console
                </button>
                <button
                  onClick={clearData}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2 px-4 rounded-lg transition-colors"
                >
                  Clear Data
                </button>
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <Activity className="w-12 h-12 text-gray-600 mx-auto mb-4" />
              <p className="text-gray-400">Loading monitoring data...</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};