// PerformanceOptimizer - Advanced performance optimizations for Doubao voice integration
// Implements latency reduction, memory management, and user experience enhancements

export interface PerformanceMetrics {
  audioLatency: number; // milliseconds
  connectionLatency: number; // milliseconds
  memoryUsage: number; // bytes
  cpuUsage: number; // percentage
  frameDrops: number;
  bufferUnderruns: number;
  lastOptimizationTime: number;
}

export interface OptimizationSettings {
  enableLatencyOptimization: boolean;
  enableMemoryOptimization: boolean;
  enableAdaptiveBuffering: boolean;
  enablePredictiveLoading: boolean;
  targetLatency: number; // milliseconds
  maxMemoryUsage: number; // bytes
  bufferSize: number; // milliseconds
}

export interface UserExperienceMetrics {
  responseTime: number; // milliseconds
  interactionSmoothness: number; // 0-100 score
  audioQuality: number; // 0-100 score
  connectionStability: number; // 0-100 score
  userSatisfactionScore: number; // 0-100 score
}

export class PerformanceOptimizer {
  private metrics: PerformanceMetrics;
  private settings: OptimizationSettings;
  private uxMetrics: UserExperienceMetrics;
  
  // Performance monitoring
  private performanceObserver: PerformanceObserver | null = null;
  private memoryMonitorInterval: number | null = null;
  private latencyMeasurements: number[] = [];
  private readonly MAX_LATENCY_SAMPLES = 100;
  
  // Audio buffering optimization
  private audioBuffers: Map<string, AudioBuffer> = new Map();
  private bufferPreloadQueue: string[] = [];
  private adaptiveBufferSize: number;
  
  // Memory management
  private memoryPressureThreshold: number;
  private lastGarbageCollection: number = 0;
  private readonly GC_COOLDOWN = 5000; // 5 seconds
  
  // Predictive loading
  private scenarioPredictions: Map<string, number> = new Map();
  private userBehaviorHistory: Array<{ timestamp: number; action: string; scenario: string }> = [];
  
  // Callbacks
  private onPerformanceUpdate?: (metrics: PerformanceMetrics) => void;
  private onUXUpdate?: (metrics: UserExperienceMetrics) => void;
  private onOptimizationApplied?: (optimization: string, impact: number) => void;

  constructor(settings: OptimizationSettings = {
    enableLatencyOptimization: true,
    enableMemoryOptimization: true,
    enableAdaptiveBuffering: true,
    enablePredictiveLoading: true,
    targetLatency: 150, // 150ms target
    maxMemoryUsage: 100 * 1024 * 1024, // 100MB
    bufferSize: 500 // 500ms buffer
  }) {
    this.settings = settings;
    this.adaptiveBufferSize = settings.bufferSize;
    this.memoryPressureThreshold = settings.maxMemoryUsage * 0.8; // 80% threshold
    
    this.metrics = {
      audioLatency: 0,
      connectionLatency: 0,
      memoryUsage: 0,
      cpuUsage: 0,
      frameDrops: 0,
      bufferUnderruns: 0,
      lastOptimizationTime: 0
    };
    
    this.uxMetrics = {
      responseTime: 0,
      interactionSmoothness: 100,
      audioQuality: 100,
      connectionStability: 100,
      userSatisfactionScore: 100
    };

    this.initializePerformanceMonitoring();
  }

  /**
   * Set callback for performance metrics updates
   */
  setOnPerformanceUpdate(callback: (metrics: PerformanceMetrics) => void): void {
    this.onPerformanceUpdate = callback;
  }

  /**
   * Set callback for UX metrics updates
   */
  setOnUXUpdate(callback: (metrics: UserExperienceMetrics) => void): void {
    this.onUXUpdate = callback;
  }

  /**
   * Set callback for optimization notifications
   */
  setOnOptimizationApplied(callback: (optimization: string, impact: number) => void): void {
    this.onOptimizationApplied = callback;
  }

  /**
   * Optimize audio processing for low latency
   */
  async optimizeAudioLatency(audioData: ArrayBuffer, processingStartTime: number): Promise<ArrayBuffer> {
    if (!this.settings.enableLatencyOptimization) {
      return audioData;
    }

    const startTime = performance.now();
    
    try {
      // Apply latency optimizations
      let optimizedData = audioData;
      
      // 1. Reduce buffer size if latency is high
      const currentLatency = startTime - processingStartTime;
      if (currentLatency > this.settings.targetLatency) {
        optimizedData = await this.reduceBufferLatency(optimizedData);
      }
      
      // 2. Apply predictive processing
      if (this.settings.enablePredictiveLoading) {
        await this.applyPredictiveProcessing();
      }
      
      // 3. Optimize memory access patterns
      optimizedData = await this.optimizeMemoryAccess(optimizedData);
      
      // Update latency metrics
      const processingTime = performance.now() - startTime;
      this.updateLatencyMetrics(currentLatency, processingTime);
      
      return optimizedData;
      
    } catch (error) {
      console.error('Audio latency optimization failed:', error);
      return audioData;
    }
  }

  /**
   * Reduce buffer latency by optimizing buffer size
   */
  private async reduceBufferLatency(audioData: ArrayBuffer): Promise<ArrayBuffer> {
    // Calculate optimal buffer size based on current latency
    const currentLatency = this.metrics.audioLatency;
    const targetReduction = Math.min(0.3, (currentLatency - this.settings.targetLatency) / currentLatency);
    
    if (targetReduction > 0) {
      const newSize = Math.floor(audioData.byteLength * (1 - targetReduction));
      const optimizedBuffer = new ArrayBuffer(newSize);
      
      // Copy data with optimized stride
      const sourceView = new Uint8Array(audioData);
      const targetView = new Uint8Array(optimizedBuffer);
      const stride = sourceView.length / targetView.length;
      
      for (let i = 0; i < targetView.length; i++) {
        targetView[i] = sourceView[Math.floor(i * stride)];
      }
      
      this.notifyOptimization('buffer-latency-reduction', targetReduction * 100);
      return optimizedBuffer;
    }
    
    return audioData;
  }

  /**
   * Apply predictive processing based on user behavior
   */
  private async applyPredictiveProcessing(): Promise<void> {
    // Analyze user behavior patterns
    const predictions = this.analyzeBehaviorPatterns();
    
    // Preload likely scenarios
    for (const [scenarioId, probability] of predictions) {
      if (probability > 0.7 && !this.audioBuffers.has(scenarioId)) {
        this.bufferPreloadQueue.push(scenarioId);
      }
    }
    
    // Process preload queue
    await this.processPreloadQueue();
  }

  /**
   * Optimize memory access patterns for better cache performance
   */
  private async optimizeMemoryAccess(audioData: ArrayBuffer): Promise<ArrayBuffer> {
    // Use typed arrays for better memory access patterns
    const sourceView = new Float32Array(audioData);
    const optimizedBuffer = new ArrayBuffer(audioData.byteLength);
    const targetView = new Float32Array(optimizedBuffer);
    
    // Process in cache-friendly chunks
    const chunkSize = 1024; // Process 1KB chunks
    for (let i = 0; i < sourceView.length; i += chunkSize) {
      const end = Math.min(i + chunkSize, sourceView.length);
      
      // Copy chunk with memory prefetching simulation
      for (let j = i; j < end; j++) {
        targetView[j] = sourceView[j];
      }
      
      // Yield control to prevent blocking
      if (i % (chunkSize * 4) === 0) {
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    }
    
    return optimizedBuffer;
  }

  /**
   * Optimize memory usage and prevent memory leaks
   */
  async optimizeMemoryUsage(): Promise<void> {
    if (!this.settings.enableMemoryOptimization) {
      return;
    }

    const currentMemory = this.getCurrentMemoryUsage();
    
    if (currentMemory > this.memoryPressureThreshold) {
      await this.performMemoryCleanup();
    }
    
    // Update adaptive buffer size based on memory pressure
    if (this.settings.enableAdaptiveBuffering) {
      this.adjustAdaptiveBufferSize(currentMemory);
    }
  }

  /**
   * Perform memory cleanup operations
   */
  private async performMemoryCleanup(): Promise<void> {
    const startMemory = this.getCurrentMemoryUsage();
    
    // Clear old audio buffers
    const now = Date.now();
    const bufferTimeout = 30000; // 30 seconds
    
    for (const [key, buffer] of this.audioBuffers) {
      // Remove buffers that haven't been accessed recently
      if (now - this.getBufferLastAccess(key) > bufferTimeout) {
        this.audioBuffers.delete(key);
      }
    }
    
    // Clear old behavior history
    const historyTimeout = 300000; // 5 minutes
    this.userBehaviorHistory = this.userBehaviorHistory.filter(
      entry => now - entry.timestamp < historyTimeout
    );
    
    // Clear old latency measurements
    if (this.latencyMeasurements.length > this.MAX_LATENCY_SAMPLES) {
      this.latencyMeasurements = this.latencyMeasurements.slice(-this.MAX_LATENCY_SAMPLES / 2);
    }
    
    // Force garbage collection if available and enough time has passed
    if (now - this.lastGarbageCollection > this.GC_COOLDOWN) {
      if ('gc' in window && typeof (window as any).gc === 'function') {
        (window as any).gc();
      }
      this.lastGarbageCollection = now;
    }
    
    const endMemory = this.getCurrentMemoryUsage();
    const memoryFreed = startMemory - endMemory;
    
    if (memoryFreed > 0) {
      this.notifyOptimization('memory-cleanup', memoryFreed / (1024 * 1024)); // MB freed
    }
  }

  /**
   * Adjust adaptive buffer size based on system conditions
   */
  private adjustAdaptiveBufferSize(currentMemory: number): void {
    const memoryPressure = currentMemory / this.settings.maxMemoryUsage;
    const latencyPressure = this.metrics.audioLatency / this.settings.targetLatency;
    
    // Balance between memory usage and latency
    let targetBufferSize = this.settings.bufferSize;
    
    if (memoryPressure > 0.8) {
      // High memory pressure - reduce buffer size
      targetBufferSize *= 0.7;
    } else if (latencyPressure > 1.5) {
      // High latency - reduce buffer size
      targetBufferSize *= 0.8;
    } else if (memoryPressure < 0.5 && latencyPressure < 0.8) {
      // Low pressure - can increase buffer size for quality
      targetBufferSize *= 1.2;
    }
    
    // Apply limits
    targetBufferSize = Math.max(100, Math.min(1000, targetBufferSize));
    
    if (Math.abs(targetBufferSize - this.adaptiveBufferSize) > 50) {
      this.adaptiveBufferSize = targetBufferSize;
      this.notifyOptimization('adaptive-buffer-resize', targetBufferSize);
    }
  }

  /**
   * Analyze user behavior patterns for predictive optimization
   */
  private analyzeBehaviorPatterns(): Map<string, number> {
    const predictions = new Map<string, number>();
    const now = Date.now();
    const recentHistory = this.userBehaviorHistory.filter(
      entry => now - entry.timestamp < 600000 // Last 10 minutes
    );
    
    if (recentHistory.length < 2) {
      return predictions;
    }
    
    // Analyze scenario transition patterns
    const transitions = new Map<string, Map<string, number>>();
    
    for (let i = 1; i < recentHistory.length; i++) {
      const prev = recentHistory[i - 1];
      const curr = recentHistory[i];
      
      if (!transitions.has(prev.scenario)) {
        transitions.set(prev.scenario, new Map());
      }
      
      const prevTransitions = transitions.get(prev.scenario)!;
      const count = prevTransitions.get(curr.scenario) || 0;
      prevTransitions.set(curr.scenario, count + 1);
    }
    
    // Calculate probabilities for current scenario
    const currentScenario = recentHistory[recentHistory.length - 1]?.scenario;
    if (currentScenario && transitions.has(currentScenario)) {
      const scenarioTransitions = transitions.get(currentScenario)!;
      const totalTransitions = Array.from(scenarioTransitions.values()).reduce((sum, count) => sum + count, 0);
      
      for (const [nextScenario, count] of scenarioTransitions) {
        predictions.set(nextScenario, count / totalTransitions);
      }
    }
    
    return predictions;
  }

  /**
   * Process the preload queue for predictive loading
   */
  private async processPreloadQueue(): Promise<void> {
    while (this.bufferPreloadQueue.length > 0 && this.audioBuffers.size < 10) {
      const scenarioId = this.bufferPreloadQueue.shift()!;
      
      try {
        // Simulate preloading scenario audio data
        const preloadedBuffer = await this.preloadScenarioAudio(scenarioId);
        this.audioBuffers.set(scenarioId, preloadedBuffer);
        
        this.notifyOptimization('predictive-preload', 1);
        
        // Yield control to prevent blocking
        await new Promise(resolve => setTimeout(resolve, 10));
        
      } catch (error) {
        console.warn(`Failed to preload scenario ${scenarioId}:`, error);
      }
    }
  }

  /**
   * Preload audio data for a scenario (simulated)
   */
  private async preloadScenarioAudio(scenarioId: string): Promise<AudioBuffer> {
    // In a real implementation, this would load actual audio data
    // For now, create a mock AudioBuffer
    const mockBuffer = new AudioBuffer({
      numberOfChannels: 1,
      length: 44100, // 1 second at 44.1kHz
      sampleRate: 44100
    });
    
    return mockBuffer;
  }

  /**
   * Record user behavior for pattern analysis
   */
  recordUserBehavior(action: string, scenario: string): void {
    this.userBehaviorHistory.push({
      timestamp: Date.now(),
      action,
      scenario
    });
    
    // Limit history size
    if (this.userBehaviorHistory.length > 1000) {
      this.userBehaviorHistory = this.userBehaviorHistory.slice(-500);
    }
  }

  /**
   * Update latency metrics
   */
  private updateLatencyMetrics(totalLatency: number, processingLatency: number): void {
    this.metrics.audioLatency = totalLatency;
    this.latencyMeasurements.push(totalLatency);
    
    if (this.latencyMeasurements.length > this.MAX_LATENCY_SAMPLES) {
      this.latencyMeasurements.shift();
    }
    
    // Update UX metrics based on latency
    this.updateUXMetrics();
    
    if (this.onPerformanceUpdate) {
      this.onPerformanceUpdate({ ...this.metrics });
    }
  }

  /**
   * Update user experience metrics
   */
  private updateUXMetrics(): void {
    // Calculate response time (average latency)
    if (this.latencyMeasurements.length > 0) {
      this.uxMetrics.responseTime = this.latencyMeasurements.reduce((sum, lat) => sum + lat, 0) / this.latencyMeasurements.length;
    }
    
    // Calculate interaction smoothness (based on latency consistency)
    if (this.latencyMeasurements.length > 5) {
      const variance = this.calculateVariance(this.latencyMeasurements);
      this.uxMetrics.interactionSmoothness = Math.max(0, 100 - (variance / 100));
    }
    
    // Calculate audio quality (based on buffer underruns and frame drops)
    const qualityPenalty = (this.metrics.bufferUnderruns + this.metrics.frameDrops) * 5;
    this.uxMetrics.audioQuality = Math.max(0, 100 - qualityPenalty);
    
    // Calculate connection stability (based on latency and errors)
    const stabilityScore = Math.max(0, 100 - (this.metrics.audioLatency / 10) - (this.metrics.frameDrops * 2));
    this.uxMetrics.connectionStability = stabilityScore;
    
    // Calculate overall user satisfaction score
    this.uxMetrics.userSatisfactionScore = (
      this.uxMetrics.interactionSmoothness * 0.3 +
      this.uxMetrics.audioQuality * 0.3 +
      this.uxMetrics.connectionStability * 0.4
    );
    
    if (this.onUXUpdate) {
      this.onUXUpdate({ ...this.uxMetrics });
    }
  }

  /**
   * Calculate variance of an array of numbers
   */
  private calculateVariance(numbers: number[]): number {
    const mean = numbers.reduce((sum, num) => sum + num, 0) / numbers.length;
    const squaredDiffs = numbers.map(num => Math.pow(num - mean, 2));
    return squaredDiffs.reduce((sum, diff) => sum + diff, 0) / numbers.length;
  }

  /**
   * Get current memory usage (estimated)
   */
  private getCurrentMemoryUsage(): number {
    if ('memory' in performance && (performance as any).memory) {
      return (performance as any).memory.usedJSHeapSize;
    }
    
    // Fallback estimation based on tracked objects
    let estimatedUsage = 0;
    estimatedUsage += this.audioBuffers.size * 1024 * 1024; // Estimate 1MB per buffer
    estimatedUsage += this.userBehaviorHistory.length * 100; // Estimate 100 bytes per history entry
    estimatedUsage += this.latencyMeasurements.length * 8; // 8 bytes per number
    
    return estimatedUsage;
  }

  /**
   * Get buffer last access time (simulated)
   */
  private getBufferLastAccess(key: string): number {
    // In a real implementation, this would track actual access times
    return Date.now() - Math.random() * 60000; // Random time within last minute
  }

  /**
   * Initialize performance monitoring
   */
  private initializePerformanceMonitoring(): void {
    // Set up Performance Observer for monitoring
    if ('PerformanceObserver' in window) {
      this.performanceObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.entryType === 'measure') {
            this.updateLatencyMetrics(entry.duration, 0);
          }
        }
      });
      
      this.performanceObserver.observe({ entryTypes: ['measure'] });
    }
    
    // Set up memory monitoring
    this.memoryMonitorInterval = window.setInterval(() => {
      this.metrics.memoryUsage = this.getCurrentMemoryUsage();
      this.optimizeMemoryUsage();
    }, 5000); // Check every 5 seconds
  }

  /**
   * Notify about applied optimization
   */
  private notifyOptimization(optimization: string, impact: number): void {
    this.metrics.lastOptimizationTime = Date.now();
    
    if (this.onOptimizationApplied) {
      this.onOptimizationApplied(optimization, impact);
    }
    
    console.log(`Performance optimization applied: ${optimization} (impact: ${impact.toFixed(2)})`);
  }

  /**
   * Get current performance metrics
   */
  getPerformanceMetrics(): PerformanceMetrics {
    return { ...this.metrics };
  }

  /**
   * Get current UX metrics
   */
  getUXMetrics(): UserExperienceMetrics {
    return { ...this.uxMetrics };
  }

  /**
   * Get optimization settings
   */
  getSettings(): OptimizationSettings {
    return { ...this.settings };
  }

  /**
   * Update optimization settings
   */
  updateSettings(newSettings: Partial<OptimizationSettings>): void {
    this.settings = { ...this.settings, ...newSettings };
    console.log('Performance optimization settings updated:', this.settings);
  }

  /**
   * Reset all metrics
   */
  resetMetrics(): void {
    this.metrics = {
      audioLatency: 0,
      connectionLatency: 0,
      memoryUsage: 0,
      cpuUsage: 0,
      frameDrops: 0,
      bufferUnderruns: 0,
      lastOptimizationTime: 0
    };
    
    this.uxMetrics = {
      responseTime: 0,
      interactionSmoothness: 100,
      audioQuality: 100,
      connectionStability: 100,
      userSatisfactionScore: 100
    };
    
    this.latencyMeasurements = [];
    this.userBehaviorHistory = [];
    
    console.log('Performance metrics reset');
  }

  /**
   * Cleanup resources
   */
  cleanup(): void {
    if (this.performanceObserver) {
      this.performanceObserver.disconnect();
      this.performanceObserver = null;
    }
    
    if (this.memoryMonitorInterval) {
      clearInterval(this.memoryMonitorInterval);
      this.memoryMonitorInterval = null;
    }
    
    this.audioBuffers.clear();
    this.bufferPreloadQueue = [];
    this.userBehaviorHistory = [];
    this.latencyMeasurements = [];
    
    console.log('PerformanceOptimizer cleanup completed');
  }
}

// Export singleton instance
export const performanceOptimizer = new PerformanceOptimizer();