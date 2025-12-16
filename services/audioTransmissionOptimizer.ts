// AudioTransmissionOptimizer - Optimizes audio data transmission for Doubao API
// Implements compression, bandwidth monitoring, and adaptive quality control

export interface TransmissionMetrics {
  bytesTransmitted: number;
  packetsTransmitted: number;
  compressionRatio: number;
  averageBandwidth: number; // bytes per second
  peakBandwidth: number;
  transmissionErrors: number;
  lastTransmissionTime: number;
}

export interface CompressionSettings {
  enabled: boolean;
  algorithm: 'opus' | 'adaptive' | 'none';
  quality: 'low' | 'medium' | 'high' | 'adaptive';
  targetBitrate: number; // bits per second
  maxPacketSize: number; // bytes
}

export interface BandwidthLimits {
  maxBytesPerSecond: number;
  warningThreshold: number; // percentage of max
  throttleThreshold: number; // percentage of max
}

export class AudioTransmissionOptimizer {
  private metrics: TransmissionMetrics;
  private compressionSettings: CompressionSettings;
  private bandwidthLimits: BandwidthLimits;
  
  // Bandwidth monitoring
  private transmissionHistory: Array<{ timestamp: number; bytes: number }> = [];
  private readonly HISTORY_WINDOW_MS = 10000; // 10 seconds
  private readonly BANDWIDTH_SAMPLE_INTERVAL = 1000; // 1 second
  
  // Compression state
  private compressionWorker: Worker | null = null;
  private compressionQueue: ArrayBuffer[] = [];
  private isProcessingCompression = false;
  
  // Adaptive quality control
  private qualityAdjustmentHistory: Array<{ timestamp: number; quality: string; reason: string }> = [];
  private lastQualityAdjustment = 0;
  private readonly QUALITY_ADJUSTMENT_COOLDOWN = 5000; // 5 seconds
  
  // Callbacks
  private onMetricsUpdate?: (metrics: TransmissionMetrics) => void;
  private onBandwidthWarning?: (usage: number, limit: number) => void;
  private onCompressionError?: (error: Error) => void;

  constructor(
    compressionSettings: CompressionSettings = {
      enabled: true,
      algorithm: 'adaptive',
      quality: 'medium',
      targetBitrate: 64000,
      maxPacketSize: 4096
    },
    bandwidthLimits: BandwidthLimits = {
      maxBytesPerSecond: 50000, // 50KB/s
      warningThreshold: 80, // 80%
      throttleThreshold: 95 // 95%
    }
  ) {
    this.compressionSettings = compressionSettings;
    this.bandwidthLimits = bandwidthLimits;
    
    this.metrics = {
      bytesTransmitted: 0,
      packetsTransmitted: 0,
      compressionRatio: 1.0,
      averageBandwidth: 0,
      peakBandwidth: 0,
      transmissionErrors: 0,
      lastTransmissionTime: 0
    };

    this.initializeCompression();
    this.startBandwidthMonitoring();
  }

  /**
   * Set callback for metrics updates
   */
  setOnMetricsUpdate(callback: (metrics: TransmissionMetrics) => void): void {
    this.onMetricsUpdate = callback;
  }

  /**
   * Set callback for bandwidth warnings
   */
  setOnBandwidthWarning(callback: (usage: number, limit: number) => void): void {
    this.onBandwidthWarning = callback;
  }

  /**
   * Set callback for compression errors
   */
  setOnCompressionError(callback: (error: Error) => void): void {
    this.onCompressionError = callback;
  }

  /**
   * Optimize audio data for transmission
   */
  async optimizeAudioData(audioData: ArrayBuffer): Promise<ArrayBuffer> {
    try {
      const startTime = performance.now();
      let optimizedData = audioData;

      // Apply compression if enabled
      if (this.compressionSettings.enabled) {
        optimizedData = await this.compressAudioData(audioData);
      }

      // Check bandwidth limits and adjust if necessary
      const projectedBandwidth = this.calculateProjectedBandwidth(optimizedData.byteLength);
      if (projectedBandwidth > this.bandwidthLimits.maxBytesPerSecond * (this.bandwidthLimits.throttleThreshold / 100)) {
        optimizedData = await this.applyBandwidthThrottling(optimizedData);
      }

      // Update metrics
      this.updateTransmissionMetrics(audioData.byteLength, optimizedData.byteLength);
      
      // Log optimization results
      const processingTime = performance.now() - startTime;
      console.log(`Audio optimization completed in ${processingTime.toFixed(2)}ms, ` +
                 `size: ${audioData.byteLength} → ${optimizedData.byteLength} bytes ` +
                 `(${((1 - optimizedData.byteLength / audioData.byteLength) * 100).toFixed(1)}% reduction)`);

      return optimizedData;

    } catch (error) {
      this.metrics.transmissionErrors++;
      const optimizationError = new Error(`Audio optimization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      
      if (this.onCompressionError) {
        this.onCompressionError(optimizationError);
      }
      
      // Return original data as fallback
      console.warn('Audio optimization failed, using original data:', optimizationError);
      return audioData;
    }
  }

  /**
   * Compress audio data using selected algorithm
   */
  private async compressAudioData(audioData: ArrayBuffer): Promise<ArrayBuffer> {
    // Check for empty or invalid data
    if (audioData.byteLength === 0) {
      throw new Error('Cannot compress empty audio data');
    }

    switch (this.compressionSettings.algorithm) {
      case 'opus':
        return await this.compressWithOpus(audioData);
      case 'adaptive':
        return await this.compressAdaptive(audioData);
      case 'none':
      default:
        return audioData;
    }
  }

  /**
   * Compress audio using Opus codec (simulated)
   */
  private async compressWithOpus(audioData: ArrayBuffer): Promise<ArrayBuffer> {
    // In a real implementation, this would use an Opus encoder
    // For now, simulate compression by reducing data size
    const compressionRatio = this.getOpusCompressionRatio();
    const compressedSize = Math.floor(audioData.byteLength * compressionRatio);
    
    // Ensure minimum size
    if (compressedSize <= 0) {
      throw new Error('Compression resulted in zero-size data');
    }
    
    // Create compressed data (simulation)
    const compressedData = new ArrayBuffer(compressedSize);
    const sourceView = new Uint8Array(audioData);
    const targetView = new Uint8Array(compressedData);
    
    // Simple downsampling simulation
    const step = sourceView.length / targetView.length;
    for (let i = 0; i < targetView.length; i++) {
      targetView[i] = sourceView[Math.floor(i * step)];
    }
    
    return compressedData;
  }

  /**
   * Adaptive compression based on current bandwidth conditions
   */
  private async compressAdaptive(audioData: ArrayBuffer): Promise<ArrayBuffer> {
    // Use current quality setting if not adaptive mode, otherwise calculate based on bandwidth
    let targetCompressionRatio: number;
    
    if (this.compressionSettings.quality === 'adaptive') {
      const currentBandwidth = this.calculateCurrentBandwidth();
      const bandwidthUsage = currentBandwidth / this.bandwidthLimits.maxBytesPerSecond;
      
      // Adjust compression quality based on bandwidth usage
      if (bandwidthUsage > 0.9) {
        // High bandwidth usage - aggressive compression
        targetCompressionRatio = 0.3;
        this.adjustQualityIfNeeded('low', 'high bandwidth usage');
      } else if (bandwidthUsage > 0.7) {
        // Medium bandwidth usage - moderate compression
        targetCompressionRatio = 0.5;
        this.adjustQualityIfNeeded('medium', 'moderate bandwidth usage');
      } else {
        // Low bandwidth usage - light compression
        targetCompressionRatio = 0.7;
        this.adjustQualityIfNeeded('high', 'low bandwidth usage');
      }
    } else {
      // Use fixed compression ratio based on quality setting
      targetCompressionRatio = this.getOpusCompressionRatio();
    }
    
    // Apply compression
    const compressedSize = Math.floor(audioData.byteLength * targetCompressionRatio);
    
    // Ensure minimum size
    if (compressedSize <= 0) {
      throw new Error('Adaptive compression resulted in zero-size data');
    }
    
    const compressedData = new ArrayBuffer(compressedSize);
    const sourceView = new Uint8Array(audioData);
    const targetView = new Uint8Array(compressedData);
    
    // Adaptive downsampling
    const step = sourceView.length / targetView.length;
    for (let i = 0; i < targetView.length; i++) {
      targetView[i] = sourceView[Math.floor(i * step)];
    }
    
    return compressedData;
  }

  /**
   * Apply bandwidth throttling by further reducing data size
   */
  private async applyBandwidthThrottling(audioData: ArrayBuffer): Promise<ArrayBuffer> {
    const currentBandwidth = this.calculateCurrentBandwidth();
    const maxAllowedBytes = this.bandwidthLimits.maxBytesPerSecond * (this.bandwidthLimits.throttleThreshold / 100);
    
    if (currentBandwidth <= maxAllowedBytes) {
      return audioData;
    }
    
    // Calculate throttling ratio
    const throttleRatio = maxAllowedBytes / currentBandwidth;
    const throttledSize = Math.floor(audioData.byteLength * throttleRatio);
    
    // Create throttled data
    const throttledData = new ArrayBuffer(throttledSize);
    const sourceView = new Uint8Array(audioData);
    const targetView = new Uint8Array(throttledData);
    
    // Downsample to reduce size
    const step = sourceView.length / targetView.length;
    for (let i = 0; i < targetView.length; i++) {
      targetView[i] = sourceView[Math.floor(i * step)];
    }
    
    console.log(`Bandwidth throttling applied: ${audioData.byteLength} → ${throttledSize} bytes`);
    return throttledData;
  }

  /**
   * Update transmission metrics
   */
  private updateTransmissionMetrics(originalSize: number, compressedSize: number): void {
    const now = Date.now();
    
    // Update basic metrics
    this.metrics.bytesTransmitted += compressedSize;
    this.metrics.packetsTransmitted++;
    this.metrics.compressionRatio = compressedSize / originalSize;
    this.metrics.lastTransmissionTime = now;
    
    // Add to transmission history
    this.transmissionHistory.push({ timestamp: now, bytes: compressedSize });
    
    // Clean old history
    this.cleanTransmissionHistory();
    
    // Update bandwidth metrics
    this.updateBandwidthMetrics();
    
    // Notify metrics update
    if (this.onMetricsUpdate) {
      this.onMetricsUpdate({ ...this.metrics });
    }
  }

  /**
   * Calculate current bandwidth usage
   */
  private calculateCurrentBandwidth(): number {
    const now = Date.now();
    const recentTransmissions = this.transmissionHistory.filter(
      entry => now - entry.timestamp <= this.BANDWIDTH_SAMPLE_INTERVAL
    );
    
    if (recentTransmissions.length === 0) return 0;
    
    const totalBytes = recentTransmissions.reduce((sum, entry) => sum + entry.bytes, 0);
    return totalBytes; // bytes per second (approximately)
  }

  /**
   * Calculate projected bandwidth based on current data size
   */
  private calculateProjectedBandwidth(dataSize: number): number {
    const currentBandwidth = this.calculateCurrentBandwidth();
    return currentBandwidth + dataSize;
  }

  /**
   * Update bandwidth metrics
   */
  private updateBandwidthMetrics(): void {
    const currentBandwidth = this.calculateCurrentBandwidth();
    
    // Update average bandwidth (exponential moving average)
    if (this.metrics.averageBandwidth === 0) {
      this.metrics.averageBandwidth = currentBandwidth;
    } else {
      this.metrics.averageBandwidth = this.metrics.averageBandwidth * 0.9 + currentBandwidth * 0.1;
    }
    
    // Update peak bandwidth
    if (currentBandwidth > this.metrics.peakBandwidth) {
      this.metrics.peakBandwidth = currentBandwidth;
    }
    
    // Check for bandwidth warnings
    const usagePercentage = (currentBandwidth / this.bandwidthLimits.maxBytesPerSecond) * 100;
    if (usagePercentage > this.bandwidthLimits.warningThreshold && this.onBandwidthWarning) {
      this.onBandwidthWarning(currentBandwidth, this.bandwidthLimits.maxBytesPerSecond);
    }
  }

  /**
   * Clean old transmission history
   */
  private cleanTransmissionHistory(): void {
    const cutoff = Date.now() - this.HISTORY_WINDOW_MS;
    this.transmissionHistory = this.transmissionHistory.filter(entry => entry.timestamp > cutoff);
  }

  /**
   * Get Opus compression ratio based on quality setting
   */
  private getOpusCompressionRatio(): number {
    switch (this.compressionSettings.quality) {
      case 'low': return 0.2;
      case 'medium': return 0.4;
      case 'high': return 0.6;
      case 'adaptive': return 0.4; // Default for adaptive
      default: return 0.4;
    }
  }

  /**
   * Adjust quality settings if needed
   */
  private adjustQualityIfNeeded(newQuality: string, reason: string): void {
    const now = Date.now();
    
    // Check cooldown period
    if (now - this.lastQualityAdjustment < this.QUALITY_ADJUSTMENT_COOLDOWN) {
      return;
    }
    
    // Only adjust if quality actually changes
    if (this.compressionSettings.quality !== newQuality) {
      this.compressionSettings.quality = newQuality as any;
      this.lastQualityAdjustment = now;
      
      // Record adjustment
      this.qualityAdjustmentHistory.push({
        timestamp: now,
        quality: newQuality,
        reason
      });
      
      console.log(`Audio quality adjusted to ${newQuality}: ${reason}`);
    }
  }

  /**
   * Initialize compression system
   */
  private initializeCompression(): void {
    // In a real implementation, this would set up Web Workers for compression
    console.log('Audio compression initialized with settings:', this.compressionSettings);
  }

  /**
   * Start bandwidth monitoring
   */
  private startBandwidthMonitoring(): void {
    setInterval(() => {
      this.updateBandwidthMetrics();
    }, this.BANDWIDTH_SAMPLE_INTERVAL);
  }

  /**
   * Get current transmission metrics
   */
  getMetrics(): TransmissionMetrics {
    return { ...this.metrics };
  }

  /**
   * Get compression settings
   */
  getCompressionSettings(): CompressionSettings {
    return { ...this.compressionSettings };
  }

  /**
   * Update compression settings
   */
  updateCompressionSettings(settings: Partial<CompressionSettings>): void {
    this.compressionSettings = { ...this.compressionSettings, ...settings };
    console.log('Compression settings updated:', this.compressionSettings);
  }

  /**
   * Get bandwidth limits
   */
  getBandwidthLimits(): BandwidthLimits {
    return { ...this.bandwidthLimits };
  }

  /**
   * Update bandwidth limits
   */
  updateBandwidthLimits(limits: Partial<BandwidthLimits>): void {
    this.bandwidthLimits = { ...this.bandwidthLimits, ...limits };
    console.log('Bandwidth limits updated:', this.bandwidthLimits);
  }

  /**
   * Reset metrics
   */
  resetMetrics(): void {
    this.metrics = {
      bytesTransmitted: 0,
      packetsTransmitted: 0,
      compressionRatio: 1.0,
      averageBandwidth: 0,
      peakBandwidth: 0,
      transmissionErrors: 0,
      lastTransmissionTime: 0
    };
    
    this.transmissionHistory = [];
    this.qualityAdjustmentHistory = [];
    
    console.log('Transmission metrics reset');
  }

  /**
   * Get quality adjustment history
   */
  getQualityAdjustmentHistory(): Array<{ timestamp: number; quality: string; reason: string }> {
    return [...this.qualityAdjustmentHistory];
  }

  /**
   * Cleanup resources
   */
  cleanup(): void {
    if (this.compressionWorker) {
      this.compressionWorker.terminate();
      this.compressionWorker = null;
    }
    
    this.compressionQueue = [];
    this.transmissionHistory = [];
    this.qualityAdjustmentHistory = [];
    
    console.log('AudioTransmissionOptimizer cleanup completed');
  }
}

// Export singleton instance for global use
export const audioTransmissionOptimizer = new AudioTransmissionOptimizer();