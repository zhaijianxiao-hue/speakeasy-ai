import React, { useState, useEffect } from 'react';
import { performanceOptimizer, PerformanceMetrics, UserExperienceMetrics } from '../services/performanceOptimizer';
import { userFeedbackCollector, FeedbackAnalytics } from '../services/userFeedbackCollector';
import { audioTransmissionOptimizer, TransmissionMetrics } from '../services/audioTransmissionOptimizer';
import { Activity, Zap, Wifi, Star, MessageSquare, X } from 'lucide-react';

interface PerformanceDashboardProps {
  isVisible: boolean;
  onClose: () => void;
}

export const PerformanceDashboard: React.FC<PerformanceDashboardProps> = ({ isVisible, onClose }) => {
  const [performanceMetrics, setPerformanceMetrics] = useState<PerformanceMetrics | null>(null);
  const [uxMetrics, setUXMetrics] = useState<UserExperienceMetrics | null>(null);
  const [transmissionMetrics, setTransmissionMetrics] = useState<TransmissionMetrics | null>(null);
  const [feedbackAnalytics, setFeedbackAnalytics] = useState<FeedbackAnalytics | null>(null);
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);
  const [userRating, setUserRating] = useState(5);
  const [userComment, setUserComment] = useState('');

  useEffect(() => {
    if (!isVisible) return;

    // Set up performance monitoring
    const updateMetrics = () => {
      setPerformanceMetrics(performanceOptimizer.getPerformanceMetrics());
      setUXMetrics(performanceOptimizer.getUXMetrics());
      setTransmissionMetrics(audioTransmissionOptimizer.getMetrics());
      setFeedbackAnalytics(userFeedbackCollector.getAnalytics());
    };

    // Initial load
    updateMetrics();

    // Set up callbacks
    performanceOptimizer.setOnPerformanceUpdate(setPerformanceMetrics);
    performanceOptimizer.setOnUXUpdate(setUXMetrics);
    audioTransmissionOptimizer.setOnMetricsUpdate(setTransmissionMetrics);
    userFeedbackCollector.setOnAnalyticsUpdated(setFeedbackAnalytics);

    // Update every 2 seconds
    const interval = setInterval(updateMetrics, 2000);

    return () => {
      clearInterval(interval);
    };
  }, [isVisible]);

  const handleSubmitFeedback = () => {
    userFeedbackCollector.collectExplicitFeedback(
      'rating',
      'general',
      'performance_dashboard',
      {
        rating: userRating,
        comment: userComment,
        audioLatency: performanceMetrics?.audioLatency || 0
      }
    );

    setShowFeedbackForm(false);
    setUserComment('');
    setUserRating(5);
  };

  const formatLatency = (latency: number) => `${latency.toFixed(0)}ms`;
  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes}B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-gray-900 rounded-xl border border-gray-700 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-700">
          <div className="flex items-center gap-3">
            <Activity className="w-6 h-6 text-blue-400" />
            <h2 className="text-xl font-bold text-white">Performance Dashboard</h2>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Performance Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-gray-800 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Zap className="w-4 h-4 text-yellow-400" />
                <span className="text-sm font-medium text-gray-300">Audio Latency</span>
              </div>
              <div className="text-2xl font-bold text-white">
                {performanceMetrics ? formatLatency(performanceMetrics.audioLatency) : '--'}
              </div>
              <div className="text-xs text-gray-400 mt-1">
                Target: &lt;150ms
              </div>
            </div>

            <div className="bg-gray-800 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Wifi className="w-4 h-4 text-green-400" />
                <span className="text-sm font-medium text-gray-300">Bandwidth</span>
              </div>
              <div className="text-2xl font-bold text-white">
                {transmissionMetrics ? formatBytes(transmissionMetrics.averageBandwidth) : '--'}
              </div>
              <div className="text-xs text-gray-400 mt-1">
                Peak: {transmissionMetrics ? formatBytes(transmissionMetrics.peakBandwidth) : '--'}
              </div>
            </div>

            <div className="bg-gray-800 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Activity className="w-4 h-4 text-blue-400" />
                <span className="text-sm font-medium text-gray-300">Memory Usage</span>
              </div>
              <div className="text-2xl font-bold text-white">
                {performanceMetrics ? formatBytes(performanceMetrics.memoryUsage) : '--'}
              </div>
              <div className="text-xs text-gray-400 mt-1">
                Optimized
              </div>
            </div>

            <div className="bg-gray-800 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Star className="w-4 h-4 text-purple-400" />
                <span className="text-sm font-medium text-gray-300">Satisfaction</span>
              </div>
              <div className="text-2xl font-bold text-white">
                {uxMetrics ? `${uxMetrics.userSatisfactionScore.toFixed(0)}%` : '--'}
              </div>
              <div className="text-xs text-gray-400 mt-1">
                User Experience
              </div>
            </div>
          </div>

          {/* UX Metrics */}
          {uxMetrics && (
            <div className="bg-gray-800 rounded-lg p-4">
              <h3 className="text-lg font-semibold text-white mb-4">User Experience Metrics</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <div className="text-sm text-gray-400">Response Time</div>
                  <div className="text-lg font-semibold text-white">{formatLatency(uxMetrics.responseTime)}</div>
                </div>
                <div>
                  <div className="text-sm text-gray-400">Smoothness</div>
                  <div className="text-lg font-semibold text-white">{uxMetrics.interactionSmoothness.toFixed(0)}%</div>
                </div>
                <div>
                  <div className="text-sm text-gray-400">Audio Quality</div>
                  <div className="text-lg font-semibold text-white">{uxMetrics.audioQuality.toFixed(0)}%</div>
                </div>
                <div>
                  <div className="text-sm text-gray-400">Stability</div>
                  <div className="text-lg font-semibold text-white">{uxMetrics.connectionStability.toFixed(0)}%</div>
                </div>
              </div>
            </div>
          )}

          {/* Transmission Metrics */}
          {transmissionMetrics && (
            <div className="bg-gray-800 rounded-lg p-4">
              <h3 className="text-lg font-semibold text-white mb-4">Transmission Metrics</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <div className="text-sm text-gray-400">Data Transmitted</div>
                  <div className="text-lg font-semibold text-white">{formatBytes(transmissionMetrics.bytesTransmitted)}</div>
                </div>
                <div>
                  <div className="text-sm text-gray-400">Packets Sent</div>
                  <div className="text-lg font-semibold text-white">{transmissionMetrics.packetsTransmitted}</div>
                </div>
                <div>
                  <div className="text-sm text-gray-400">Compression</div>
                  <div className="text-lg font-semibold text-white">{(transmissionMetrics.compressionRatio * 100).toFixed(0)}%</div>
                </div>
                <div>
                  <div className="text-sm text-gray-400">Errors</div>
                  <div className="text-lg font-semibold text-white">{transmissionMetrics.transmissionErrors}</div>
                </div>
              </div>
            </div>
          )}

          {/* Feedback Analytics */}
          {feedbackAnalytics && (
            <div className="bg-gray-800 rounded-lg p-4">
              <h3 className="text-lg font-semibold text-white mb-4">User Feedback Analytics</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-4">
                <div>
                  <div className="text-sm text-gray-400">Total Feedback</div>
                  <div className="text-lg font-semibold text-white">{feedbackAnalytics.totalFeedback}</div>
                </div>
                <div>
                  <div className="text-sm text-gray-400">Average Rating</div>
                  <div className="text-lg font-semibold text-white">{feedbackAnalytics.averageRating.toFixed(1)}/5</div>
                </div>
                <div>
                  <div className="text-sm text-gray-400">Satisfaction Trend</div>
                  <div className="text-lg font-semibold text-white">{feedbackAnalytics.trendAnalysis.satisfactionScore.toFixed(0)}%</div>
                </div>
              </div>

              {/* Sentiment Distribution */}
              <div className="mb-4">
                <div className="text-sm text-gray-400 mb-2">Sentiment Distribution</div>
                <div className="flex gap-2">
                  <div className="flex-1 bg-green-600 h-2 rounded" style={{ width: `${feedbackAnalytics.sentimentDistribution.positive}%` }}></div>
                  <div className="flex-1 bg-yellow-600 h-2 rounded" style={{ width: `${feedbackAnalytics.sentimentDistribution.neutral}%` }}></div>
                  <div className="flex-1 bg-red-600 h-2 rounded" style={{ width: `${feedbackAnalytics.sentimentDistribution.negative}%` }}></div>
                </div>
                <div className="flex justify-between text-xs text-gray-400 mt-1">
                  <span>Positive ({feedbackAnalytics.sentimentDistribution.positive.toFixed(0)}%)</span>
                  <span>Neutral ({feedbackAnalytics.sentimentDistribution.neutral.toFixed(0)}%)</span>
                  <span>Negative ({feedbackAnalytics.sentimentDistribution.negative.toFixed(0)}%)</span>
                </div>
              </div>

              {/* Common Issues */}
              {feedbackAnalytics.commonIssues.length > 0 && (
                <div>
                  <div className="text-sm text-gray-400 mb-2">Common Issues</div>
                  <div className="space-y-1">
                    {feedbackAnalytics.commonIssues.slice(0, 3).map((issue, index) => (
                      <div key={index} className="flex justify-between text-sm">
                        <span className="text-gray-300">{issue.issue}</span>
                        <span className="text-gray-400">{issue.frequency} reports</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Feedback Form */}
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Provide Feedback</h3>
              <button
                onClick={() => setShowFeedbackForm(!showFeedbackForm)}
                className="flex items-center gap-2 px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm transition-colors"
              >
                <MessageSquare className="w-4 h-4" />
                {showFeedbackForm ? 'Cancel' : 'Give Feedback'}
              </button>
            </div>

            {showFeedbackForm && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-2">Rating</label>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((rating) => (
                      <button
                        key={rating}
                        onClick={() => setUserRating(rating)}
                        className={`w-8 h-8 rounded ${
                          rating <= userRating ? 'text-yellow-400' : 'text-gray-600'
                        } hover:text-yellow-300 transition-colors`}
                      >
                        <Star className="w-full h-full fill-current" />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-gray-400 mb-2">Comments (optional)</label>
                  <textarea
                    value={userComment}
                    onChange={(e) => setUserComment(e.target.value)}
                    placeholder="Tell us about your experience..."
                    className="w-full bg-gray-700 text-white rounded-lg p-3 text-sm border border-gray-600 focus:border-blue-500 focus:outline-none resize-none"
                    rows={3}
                  />
                </div>

                <button
                  onClick={handleSubmitFeedback}
                  className="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg text-sm transition-colors"
                >
                  Submit Feedback
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};