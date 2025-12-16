// UserFeedbackCollector - Collects and analyzes user feedback for continuous improvement
// Implements feedback collection, sentiment analysis, and improvement suggestions

export interface FeedbackEntry {
  id: string;
  timestamp: number;
  sessionId: string;
  scenarioId: string;
  feedbackType: 'rating' | 'comment' | 'bug_report' | 'suggestion' | 'implicit';
  rating?: number; // 1-5 scale
  comment?: string;
  category: 'audio_quality' | 'response_time' | 'accuracy' | 'usability' | 'general';
  sentiment?: 'positive' | 'neutral' | 'negative';
  metadata: {
    userAgent: string;
    connectionType: string;
    audioLatency: number;
    sessionDuration: number;
    errorCount: number;
  };
}

export interface FeedbackAnalytics {
  totalFeedback: number;
  averageRating: number;
  sentimentDistribution: { positive: number; neutral: number; negative: number };
  categoryBreakdown: Record<string, number>;
  commonIssues: Array<{ issue: string; frequency: number; severity: number }>;
  improvementSuggestions: Array<{ suggestion: string; priority: number; impact: number }>;
  trendAnalysis: {
    ratingTrend: number; // positive/negative trend
    volumeTrend: number;
    satisfactionScore: number;
  };
}

export interface ImplicitFeedbackData {
  sessionDuration: number;
  interactionCount: number;
  errorEncountered: boolean;
  taskCompleted: boolean;
  retryAttempts: number;
  exitReason: 'completed' | 'error' | 'user_exit' | 'timeout';
}

export class UserFeedbackCollector {
  private feedbackEntries: FeedbackEntry[] = [];
  private currentSessionId: string = '';
  private sessionStartTime: number = 0;
  private implicitFeedbackData: ImplicitFeedbackData | null = null;
  
  // Analytics cache
  private analyticsCache: FeedbackAnalytics | null = null;
  private lastAnalyticsUpdate: number = 0;
  private readonly ANALYTICS_CACHE_DURATION = 60000; // 1 minute
  
  // Feedback collection settings
  private readonly MAX_FEEDBACK_ENTRIES = 1000;
  private readonly FEEDBACK_STORAGE_KEY = 'doubao_user_feedback';
  
  // Callbacks
  private onFeedbackReceived?: (feedback: FeedbackEntry) => void;
  private onAnalyticsUpdated?: (analytics: FeedbackAnalytics) => void;

  constructor() {
    this.loadStoredFeedback();
    this.startNewSession();
  }

  /**
   * Set callback for new feedback received
   */
  setOnFeedbackReceived(callback: (feedback: FeedbackEntry) => void): void {
    this.onFeedbackReceived = callback;
  }

  /**
   * Set callback for analytics updates
   */
  setOnAnalyticsUpdated(callback: (analytics: FeedbackAnalytics) => void): void {
    this.onAnalyticsUpdated = callback;
  }

  /**
   * Start a new feedback collection session
   */
  startNewSession(): void {
    this.currentSessionId = this.generateSessionId();
    this.sessionStartTime = Date.now();
    this.implicitFeedbackData = {
      sessionDuration: 0,
      interactionCount: 0,
      errorEncountered: false,
      taskCompleted: false,
      retryAttempts: 0,
      exitReason: 'user_exit'
    };
    
    console.log(`Started new feedback session: ${this.currentSessionId}`);
  }

  /**
   * End current feedback collection session
   */
  endSession(exitReason: ImplicitFeedbackData['exitReason'] = 'user_exit'): void {
    if (this.implicitFeedbackData) {
      this.implicitFeedbackData.sessionDuration = Date.now() - this.sessionStartTime;
      this.implicitFeedbackData.exitReason = exitReason;
      
      // Collect implicit feedback based on session data
      this.collectImplicitFeedback();
    }
    
    console.log(`Ended feedback session: ${this.currentSessionId}`);
  }

  /**
   * Collect explicit user feedback
   */
  collectExplicitFeedback(
    type: FeedbackEntry['feedbackType'],
    category: FeedbackEntry['category'],
    scenarioId: string,
    data: {
      rating?: number;
      comment?: string;
      audioLatency?: number;
      errorCount?: number;
    }
  ): string {
    const feedback: FeedbackEntry = {
      id: this.generateFeedbackId(),
      timestamp: Date.now(),
      sessionId: this.currentSessionId,
      scenarioId,
      feedbackType: type,
      rating: data.rating,
      comment: data.comment,
      category,
      sentiment: this.analyzeSentiment(data.comment),
      metadata: {
        userAgent: navigator.userAgent,
        connectionType: this.getConnectionType(),
        audioLatency: data.audioLatency || 0,
        sessionDuration: Date.now() - this.sessionStartTime,
        errorCount: data.errorCount || 0
      }
    };
    
    this.addFeedbackEntry(feedback);
    return feedback.id;
  }

  /**
   * Collect implicit feedback based on user behavior
   */
  private collectImplicitFeedback(): void {
    if (!this.implicitFeedbackData) return;
    
    // Analyze implicit feedback patterns
    let implicitRating = 3; // Start with neutral
    let category: FeedbackEntry['category'] = 'general';
    let comment = '';
    
    // Adjust rating based on session behavior
    if (this.implicitFeedbackData.taskCompleted) {
      implicitRating += 1;
      comment += 'Task completed successfully. ';
    }
    
    if (this.implicitFeedbackData.sessionDuration > 300000) { // > 5 minutes
      implicitRating += 0.5;
      comment += 'Extended session indicates engagement. ';
    }
    
    if (this.implicitFeedbackData.errorEncountered) {
      implicitRating -= 1;
      category = 'usability';
      comment += 'Errors encountered during session. ';
    }
    
    if (this.implicitFeedbackData.retryAttempts > 2) {
      implicitRating -= 0.5;
      comment += 'Multiple retry attempts suggest difficulty. ';
    }
    
    if (this.implicitFeedbackData.exitReason === 'error') {
      implicitRating -= 1.5;
      comment += 'Session ended due to error. ';
    }
    
    // Clamp rating to valid range
    implicitRating = Math.max(1, Math.min(5, Math.round(implicitRating)));
    
    const feedback: FeedbackEntry = {
      id: this.generateFeedbackId(),
      timestamp: Date.now(),
      sessionId: this.currentSessionId,
      scenarioId: 'session_summary',
      feedbackType: 'implicit',
      rating: implicitRating,
      comment: comment.trim(),
      category,
      sentiment: implicitRating >= 4 ? 'positive' : implicitRating <= 2 ? 'negative' : 'neutral',
      metadata: {
        userAgent: navigator.userAgent,
        connectionType: this.getConnectionType(),
        audioLatency: 0,
        sessionDuration: this.implicitFeedbackData.sessionDuration,
        errorCount: this.implicitFeedbackData.errorEncountered ? 1 : 0
      }
    };
    
    this.addFeedbackEntry(feedback);
  }

  /**
   * Record user interaction for implicit feedback
   */
  recordInteraction(type: 'click' | 'voice_input' | 'error' | 'retry' | 'completion'): void {
    if (!this.implicitFeedbackData) return;
    
    this.implicitFeedbackData.interactionCount++;
    
    switch (type) {
      case 'error':
        this.implicitFeedbackData.errorEncountered = true;
        break;
      case 'retry':
        this.implicitFeedbackData.retryAttempts++;
        break;
      case 'completion':
        this.implicitFeedbackData.taskCompleted = true;
        break;
    }
  }

  /**
   * Get feedback analytics
   */
  getAnalytics(): FeedbackAnalytics {
    const now = Date.now();
    
    // Return cached analytics if still valid
    if (this.analyticsCache && (now - this.lastAnalyticsUpdate) < this.ANALYTICS_CACHE_DURATION) {
      return this.analyticsCache;
    }
    
    // Calculate fresh analytics
    this.analyticsCache = this.calculateAnalytics();
    this.lastAnalyticsUpdate = now;
    
    if (this.onAnalyticsUpdated) {
      this.onAnalyticsUpdated(this.analyticsCache);
    }
    
    return this.analyticsCache;
  }

  /**
   * Calculate comprehensive feedback analytics
   */
  private calculateAnalytics(): FeedbackAnalytics {
    const validFeedback = this.feedbackEntries.filter(f => f.rating !== undefined);
    
    // Basic metrics
    const totalFeedback = this.feedbackEntries.length;
    const averageRating = validFeedback.length > 0 
      ? validFeedback.reduce((sum, f) => sum + (f.rating || 0), 0) / validFeedback.length
      : 0;
    
    // Sentiment distribution
    const sentimentCounts = { positive: 0, neutral: 0, negative: 0 };
    this.feedbackEntries.forEach(f => {
      if (f.sentiment) {
        sentimentCounts[f.sentiment]++;
      }
    });
    
    const sentimentDistribution = {
      positive: totalFeedback > 0 ? (sentimentCounts.positive / totalFeedback) * 100 : 0,
      neutral: totalFeedback > 0 ? (sentimentCounts.neutral / totalFeedback) * 100 : 0,
      negative: totalFeedback > 0 ? (sentimentCounts.negative / totalFeedback) * 100 : 0
    };
    
    // Category breakdown
    const categoryBreakdown: Record<string, number> = {};
    this.feedbackEntries.forEach(f => {
      categoryBreakdown[f.category] = (categoryBreakdown[f.category] || 0) + 1;
    });
    
    // Common issues analysis
    const commonIssues = this.identifyCommonIssues();
    
    // Improvement suggestions
    const improvementSuggestions = this.generateImprovementSuggestions();
    
    // Trend analysis
    const trendAnalysis = this.calculateTrends();
    
    return {
      totalFeedback,
      averageRating,
      sentimentDistribution,
      categoryBreakdown,
      commonIssues,
      improvementSuggestions,
      trendAnalysis
    };
  }

  /**
   * Identify common issues from feedback
   */
  private identifyCommonIssues(): Array<{ issue: string; frequency: number; severity: number }> {
    const issuePatterns = [
      { pattern: /audio.*quality|sound.*bad|distort/i, issue: 'Audio Quality Issues', severity: 8 },
      { pattern: /slow|lag|delay|latency/i, issue: 'Response Latency', severity: 7 },
      { pattern: /connect|disconnect|network/i, issue: 'Connection Problems', severity: 9 },
      { pattern: /error|crash|fail|bug/i, issue: 'System Errors', severity: 10 },
      { pattern: /microphone|mic.*not.*work/i, issue: 'Microphone Issues', severity: 8 },
      { pattern: /understand|recognize|accuracy/i, issue: 'Speech Recognition', severity: 6 },
      { pattern: /confus|difficult|hard.*use/i, issue: 'Usability Problems', severity: 5 }
    ];
    
    const issueFrequency = new Map<string, number>();
    
    this.feedbackEntries.forEach(feedback => {
      if (feedback.comment) {
        issuePatterns.forEach(({ pattern, issue }) => {
          if (pattern.test(feedback.comment!)) {
            issueFrequency.set(issue, (issueFrequency.get(issue) || 0) + 1);
          }
        });
      }
    });
    
    return Array.from(issueFrequency.entries())
      .map(([issue, frequency]) => ({
        issue,
        frequency,
        severity: issuePatterns.find(p => p.issue === issue)?.severity || 5
      }))
      .sort((a, b) => (b.frequency * b.severity) - (a.frequency * a.severity))
      .slice(0, 10);
  }

  /**
   * Generate improvement suggestions based on feedback analysis
   */
  private generateImprovementSuggestions(): Array<{ suggestion: string; priority: number; impact: number }> {
    const suggestions: Array<{ suggestion: string; priority: number; impact: number }> = [];
    const analytics = this.analyticsCache || this.calculateAnalytics();
    
    // Analyze ratings
    if (analytics.averageRating < 3.5) {
      suggestions.push({
        suggestion: 'Investigate and address primary causes of low user satisfaction',
        priority: 10,
        impact: 9
      });
    }
    
    // Analyze sentiment
    if (analytics.sentimentDistribution.negative > 30) {
      suggestions.push({
        suggestion: 'Focus on reducing negative user experiences',
        priority: 9,
        impact: 8
      });
    }
    
    // Analyze common issues
    analytics.commonIssues.forEach(issue => {
      if (issue.frequency > 5 && issue.severity > 7) {
        suggestions.push({
          suggestion: `Address ${issue.issue.toLowerCase()} - reported ${issue.frequency} times`,
          priority: Math.min(10, issue.severity),
          impact: Math.min(10, Math.floor(issue.frequency / 2) + issue.severity)
        });
      }
    });
    
    // Category-specific suggestions
    Object.entries(analytics.categoryBreakdown).forEach(([category, count]) => {
      if (count > analytics.totalFeedback * 0.2) { // More than 20% of feedback
        switch (category) {
          case 'audio_quality':
            suggestions.push({
              suggestion: 'Improve audio processing and compression algorithms',
              priority: 8,
              impact: 7
            });
            break;
          case 'response_time':
            suggestions.push({
              suggestion: 'Optimize latency and implement better buffering strategies',
              priority: 7,
              impact: 8
            });
            break;
          case 'usability':
            suggestions.push({
              suggestion: 'Enhance user interface and user experience design',
              priority: 6,
              impact: 6
            });
            break;
        }
      }
    });
    
    return suggestions
      .sort((a, b) => (b.priority * b.impact) - (a.priority * a.impact))
      .slice(0, 8);
  }

  /**
   * Calculate trend analysis
   */
  private calculateTrends(): FeedbackAnalytics['trendAnalysis'] {
    const now = Date.now();
    const oneWeekAgo = now - (7 * 24 * 60 * 60 * 1000);
    const twoWeeksAgo = now - (14 * 24 * 60 * 60 * 1000);
    
    const recentFeedback = this.feedbackEntries.filter(f => f.timestamp > oneWeekAgo);
    const olderFeedback = this.feedbackEntries.filter(f => f.timestamp > twoWeeksAgo && f.timestamp <= oneWeekAgo);
    
    // Rating trend
    const recentAvgRating = this.calculateAverageRating(recentFeedback);
    const olderAvgRating = this.calculateAverageRating(olderFeedback);
    const ratingTrend = olderAvgRating > 0 ? ((recentAvgRating - olderAvgRating) / olderAvgRating) * 100 : 0;
    
    // Volume trend
    const volumeTrend = olderFeedback.length > 0 
      ? ((recentFeedback.length - olderFeedback.length) / olderFeedback.length) * 100 
      : 0;
    
    // Satisfaction score (composite metric)
    const satisfactionScore = Math.max(0, Math.min(100, 
      (recentAvgRating / 5) * 100 * 0.7 + // 70% weight on rating
      Math.max(0, 100 - (recentFeedback.filter(f => f.sentiment === 'negative').length / recentFeedback.length) * 100) * 0.3 // 30% weight on sentiment
    ));
    
    return {
      ratingTrend,
      volumeTrend,
      satisfactionScore
    };
  }

  /**
   * Calculate average rating for a set of feedback entries
   */
  private calculateAverageRating(feedback: FeedbackEntry[]): number {
    const validRatings = feedback.filter(f => f.rating !== undefined);
    return validRatings.length > 0 
      ? validRatings.reduce((sum, f) => sum + (f.rating || 0), 0) / validRatings.length
      : 0;
  }

  /**
   * Analyze sentiment of text comment
   */
  private analyzeSentiment(comment?: string): FeedbackEntry['sentiment'] {
    if (!comment) return undefined;
    
    const positiveWords = ['good', 'great', 'excellent', 'amazing', 'love', 'perfect', 'awesome', 'fantastic', 'wonderful'];
    const negativeWords = ['bad', 'terrible', 'awful', 'hate', 'horrible', 'worst', 'useless', 'broken', 'frustrating'];
    
    const lowerComment = comment.toLowerCase();
    const positiveCount = positiveWords.filter(word => lowerComment.includes(word)).length;
    const negativeCount = negativeWords.filter(word => lowerComment.includes(word)).length;
    
    if (positiveCount > negativeCount) return 'positive';
    if (negativeCount > positiveCount) return 'negative';
    return 'neutral';
  }

  /**
   * Add feedback entry and manage storage
   */
  private addFeedbackEntry(feedback: FeedbackEntry): void {
    this.feedbackEntries.push(feedback);
    
    // Limit storage size
    if (this.feedbackEntries.length > this.MAX_FEEDBACK_ENTRIES) {
      this.feedbackEntries = this.feedbackEntries.slice(-this.MAX_FEEDBACK_ENTRIES * 0.8);
    }
    
    // Store to localStorage
    this.storeFeedback();
    
    // Invalidate analytics cache
    this.analyticsCache = null;
    
    // Notify callback
    if (this.onFeedbackReceived) {
      this.onFeedbackReceived(feedback);
    }
    
    console.log(`Feedback collected: ${feedback.feedbackType} (${feedback.category})`);
  }

  /**
   * Generate unique session ID
   */
  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Generate unique feedback ID
   */
  private generateFeedbackId(): string {
    return `feedback_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get connection type information
   */
  private getConnectionType(): string {
    if ('connection' in navigator) {
      const connection = (navigator as any).connection;
      return connection.effectiveType || connection.type || 'unknown';
    }
    return 'unknown';
  }

  /**
   * Store feedback to localStorage
   */
  private storeFeedback(): void {
    try {
      const feedbackData = {
        entries: this.feedbackEntries.slice(-500), // Store last 500 entries
        lastUpdated: Date.now()
      };
      localStorage.setItem(this.FEEDBACK_STORAGE_KEY, JSON.stringify(feedbackData));
    } catch (error) {
      console.warn('Failed to store feedback to localStorage:', error);
    }
  }

  /**
   * Load stored feedback from localStorage
   */
  private loadStoredFeedback(): void {
    try {
      const stored = localStorage.getItem(this.FEEDBACK_STORAGE_KEY);
      if (stored) {
        const feedbackData = JSON.parse(stored);
        if (feedbackData.entries && Array.isArray(feedbackData.entries)) {
          this.feedbackEntries = feedbackData.entries;
          console.log(`Loaded ${this.feedbackEntries.length} stored feedback entries`);
        }
      }
    } catch (error) {
      console.warn('Failed to load stored feedback:', error);
      this.feedbackEntries = [];
    }
  }

  /**
   * Export feedback data for analysis
   */
  exportFeedbackData(): string {
    const exportData = {
      metadata: {
        exportDate: new Date().toISOString(),
        totalEntries: this.feedbackEntries.length,
        dateRange: {
          earliest: this.feedbackEntries.length > 0 ? new Date(Math.min(...this.feedbackEntries.map(f => f.timestamp))).toISOString() : null,
          latest: this.feedbackEntries.length > 0 ? new Date(Math.max(...this.feedbackEntries.map(f => f.timestamp))).toISOString() : null
        }
      },
      analytics: this.getAnalytics(),
      entries: this.feedbackEntries
    };
    
    return JSON.stringify(exportData, null, 2);
  }

  /**
   * Clear all feedback data
   */
  clearAllFeedback(): void {
    this.feedbackEntries = [];
    this.analyticsCache = null;
    localStorage.removeItem(this.FEEDBACK_STORAGE_KEY);
    console.log('All feedback data cleared');
  }

  /**
   * Get feedback entries with optional filtering
   */
  getFeedbackEntries(filter?: {
    category?: FeedbackEntry['category'];
    sentiment?: FeedbackEntry['sentiment'];
    minRating?: number;
    maxRating?: number;
    dateRange?: { start: number; end: number };
  }): FeedbackEntry[] {
    let filtered = [...this.feedbackEntries];
    
    if (filter) {
      if (filter.category) {
        filtered = filtered.filter(f => f.category === filter.category);
      }
      if (filter.sentiment) {
        filtered = filtered.filter(f => f.sentiment === filter.sentiment);
      }
      if (filter.minRating !== undefined) {
        filtered = filtered.filter(f => f.rating !== undefined && f.rating >= filter.minRating!);
      }
      if (filter.maxRating !== undefined) {
        filtered = filtered.filter(f => f.rating !== undefined && f.rating <= filter.maxRating!);
      }
      if (filter.dateRange) {
        filtered = filtered.filter(f => f.timestamp >= filter.dateRange!.start && f.timestamp <= filter.dateRange!.end);
      }
    }
    
    return filtered;
  }
}

// Export singleton instance
export const userFeedbackCollector = new UserFeedbackCollector();