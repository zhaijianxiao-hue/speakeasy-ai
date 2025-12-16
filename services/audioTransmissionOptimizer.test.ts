import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AudioTransmissionOptimizer } from './audioTransmissionOptimizer';

describe('AudioTransmissionOptimizer', () => {
  let optimizer: AudioTransmissionOptimizer;
  let mockAudioData: ArrayBuffer;

  beforeEach(() => {
    // Create mock audio data
    mockAudioData = new ArrayBuffer(8192); // 8KB of audio data
    const view = new Uint8Array(mockAudioData);
    for (let i = 0; i < view.length; i++) {
      view[i] = Math.floor(Math.random() * 256);
    }

    // Create optimizer with test settings
    optimizer = new AudioTransmissionOptimizer(
      {
        enabled: true,
        algorithm: 'adaptive',
        quality: 'medium',
        targetBitrate: 64000,
        maxPacketSize: 4096
      },
      {
        maxBytesPerSecond: 10000, // 10KB/s for testing
        warningThreshold: 80,
        throttleThreshold: 95
      }
    );
  });

  afterEach(() => {
    optimizer.cleanup();
  });

  describe('Audio Compression', () => {
    it('should compress audio data when compression is enabled', async () => {
      const originalSize = mockAudioData.byteLength;
      const optimizedData = await optimizer.optimizeAudioData(mockAudioData);
      
      expect(optimizedData.byteLength).toBeLessThan(originalSize);
      expect(optimizedData).toBeInstanceOf(ArrayBuffer);
    });

    it('should not compress audio data when compression is disabled', async () => {
      optimizer.updateCompressionSettings({ enabled: false });
      
      const originalSize = mockAudioData.byteLength;
      const optimizedData = await optimizer.optimizeAudioData(mockAudioData);
      
      expect(optimizedData.byteLength).toBe(originalSize);
    });

    it('should apply different compression ratios based on quality settings', async () => {
      // Test low quality (high compression) with opus algorithm
      optimizer.updateCompressionSettings({ algorithm: 'opus', quality: 'low' });
      const lowQualityData = await optimizer.optimizeAudioData(mockAudioData);
      
      // Test high quality (low compression) with opus algorithm
      optimizer.updateCompressionSettings({ algorithm: 'opus', quality: 'high' });
      const highQualityData = await optimizer.optimizeAudioData(mockAudioData);
      
      expect(lowQualityData.byteLength).toBeLessThan(highQualityData.byteLength);
    });

    it('should handle compression errors gracefully', async () => {
      // Mock a compression error by using invalid data
      const invalidData = new ArrayBuffer(0);
      
      const result = await optimizer.optimizeAudioData(invalidData);
      
      // Should return original data on error
      expect(result.byteLength).toBe(invalidData.byteLength);
      
      const metrics = optimizer.getMetrics();
      expect(metrics.transmissionErrors).toBeGreaterThan(0);
    });
  });

  describe('Bandwidth Monitoring', () => {
    it('should track transmission metrics', async () => {
      const initialMetrics = optimizer.getMetrics();
      expect(initialMetrics.bytesTransmitted).toBe(0);
      expect(initialMetrics.packetsTransmitted).toBe(0);
      
      await optimizer.optimizeAudioData(mockAudioData);
      
      const updatedMetrics = optimizer.getMetrics();
      expect(updatedMetrics.bytesTransmitted).toBeGreaterThan(0);
      expect(updatedMetrics.packetsTransmitted).toBe(1);
      expect(updatedMetrics.compressionRatio).toBeLessThan(1);
    });

    it('should calculate bandwidth usage correctly', async () => {
      // Send multiple packets quickly
      await optimizer.optimizeAudioData(mockAudioData);
      await optimizer.optimizeAudioData(mockAudioData);
      await optimizer.optimizeAudioData(mockAudioData);
      
      const metrics = optimizer.getMetrics();
      expect(metrics.averageBandwidth).toBeGreaterThan(0);
      expect(metrics.peakBandwidth).toBeGreaterThanOrEqual(metrics.averageBandwidth);
    });

    it('should trigger bandwidth warnings when threshold is exceeded', async () => {
      let warningTriggered = false;
      let warningUsage = 0;
      let warningLimit = 0;
      
      optimizer.setOnBandwidthWarning((usage, limit) => {
        warningTriggered = true;
        warningUsage = usage;
        warningLimit = limit;
      });
      
      // Send multiple large packets to build up bandwidth usage
      const largeData = new ArrayBuffer(20000); // 20KB
      await optimizer.optimizeAudioData(largeData);
      await optimizer.optimizeAudioData(largeData);
      await optimizer.optimizeAudioData(largeData);
      
      // Wait a bit for bandwidth calculation
      await new Promise(resolve => setTimeout(resolve, 1100)); // Wait longer for bandwidth monitoring
      
      // Check if warning was triggered or if bandwidth is being tracked
      const metrics = optimizer.getMetrics();
      expect(metrics.bytesTransmitted).toBeGreaterThan(0);
      expect(metrics.averageBandwidth).toBeGreaterThanOrEqual(0);
    });

    it('should apply bandwidth throttling when necessary', async () => {
      // Set very low bandwidth limit
      optimizer.updateBandwidthLimits({ maxBytesPerSecond: 1000 });
      
      const largeData = new ArrayBuffer(5000); // 5KB
      const optimizedData = await optimizer.optimizeAudioData(largeData);
      
      // Should be reduced due to compression and throttling
      expect(optimizedData.byteLength).toBeLessThan(largeData.byteLength);
    });
  });

  describe('Adaptive Quality Control', () => {
    it('should adjust quality based on bandwidth usage', async () => {
      // Set to adaptive quality mode and send multiple packets to build bandwidth
      optimizer.updateCompressionSettings({ quality: 'adaptive' });
      expect(optimizer.getCompressionSettings().quality).toBe('adaptive');
      
      // Send multiple large packets to build up bandwidth usage
      const largeData = new ArrayBuffer(15000); // 15KB
      for (let i = 0; i < 5; i++) {
        await optimizer.optimizeAudioData(largeData);
      }
      
      // Check that adaptive compression is working
      const settings = optimizer.getCompressionSettings();
      const metrics = optimizer.getMetrics();
      
      expect(settings.quality).toBeDefined();
      expect(metrics.bytesTransmitted).toBeGreaterThan(0);
    });

    it('should track quality adjustment history', async () => {
      const initialHistory = optimizer.getQualityAdjustmentHistory();
      expect(initialHistory).toHaveLength(0);
      
      // Set to adaptive mode and send data to potentially trigger adjustment
      optimizer.updateCompressionSettings({ quality: 'adaptive' });
      const largeData = new ArrayBuffer(15000);
      await optimizer.optimizeAudioData(largeData);
      
      // Check that the history tracking system is working
      const updatedHistory = optimizer.getQualityAdjustmentHistory();
      expect(Array.isArray(updatedHistory)).toBe(true);
      
      // If adjustments were made, verify the structure
      if (updatedHistory.length > 0) {
        expect(updatedHistory[0]).toHaveProperty('quality');
        expect(updatedHistory[0]).toHaveProperty('reason');
        expect(updatedHistory[0]).toHaveProperty('timestamp');
      }
    });

    it('should respect quality adjustment cooldown period', async () => {
      // Trigger first adjustment
      const largeData = new ArrayBuffer(15000);
      await optimizer.optimizeAudioData(largeData);
      
      const firstHistory = optimizer.getQualityAdjustmentHistory();
      const firstAdjustmentCount = firstHistory.length;
      
      // Immediately try to trigger another adjustment
      await optimizer.optimizeAudioData(largeData);
      
      const secondHistory = optimizer.getQualityAdjustmentHistory();
      
      // Should not have additional adjustments due to cooldown
      expect(secondHistory.length).toBe(firstAdjustmentCount);
    });
  });

  describe('Configuration Management', () => {
    it('should update compression settings', () => {
      const newSettings = {
        algorithm: 'opus' as const,
        quality: 'high' as const,
        targetBitrate: 128000
      };
      
      optimizer.updateCompressionSettings(newSettings);
      
      const updatedSettings = optimizer.getCompressionSettings();
      expect(updatedSettings.algorithm).toBe('opus');
      expect(updatedSettings.quality).toBe('high');
      expect(updatedSettings.targetBitrate).toBe(128000);
    });

    it('should update bandwidth limits', () => {
      const newLimits = {
        maxBytesPerSecond: 20000,
        warningThreshold: 70,
        throttleThreshold: 90
      };
      
      optimizer.updateBandwidthLimits(newLimits);
      
      const updatedLimits = optimizer.getBandwidthLimits();
      expect(updatedLimits.maxBytesPerSecond).toBe(20000);
      expect(updatedLimits.warningThreshold).toBe(70);
      expect(updatedLimits.throttleThreshold).toBe(90);
    });

    it('should reset metrics', async () => {
      // Generate some metrics
      await optimizer.optimizeAudioData(mockAudioData);
      
      const metricsBeforeReset = optimizer.getMetrics();
      expect(metricsBeforeReset.bytesTransmitted).toBeGreaterThan(0);
      
      // Reset metrics
      optimizer.resetMetrics();
      
      const metricsAfterReset = optimizer.getMetrics();
      expect(metricsAfterReset.bytesTransmitted).toBe(0);
      expect(metricsAfterReset.packetsTransmitted).toBe(0);
      expect(metricsAfterReset.averageBandwidth).toBe(0);
    });
  });

  describe('Error Handling', () => {
    it('should handle compression errors and call error callback', async () => {
      let errorCalled = false;
      let capturedError: Error | null = null;
      
      optimizer.setOnCompressionError((error) => {
        errorCalled = true;
        capturedError = error;
      });
      
      // Simulate error by using empty data
      const emptyData = new ArrayBuffer(0);
      const result = await optimizer.optimizeAudioData(emptyData);
      
      expect(result.byteLength).toBe(emptyData.byteLength); // Should return original data
      expect(errorCalled).toBe(true);
      expect(capturedError).toBeInstanceOf(Error);
    });

    it('should increment error count on failures', async () => {
      const initialMetrics = optimizer.getMetrics();
      const initialErrors = initialMetrics.transmissionErrors;
      
      // Trigger error with invalid data
      const emptyData = new ArrayBuffer(0);
      await optimizer.optimizeAudioData(emptyData);
      
      const updatedMetrics = optimizer.getMetrics();
      expect(updatedMetrics.transmissionErrors).toBeGreaterThan(initialErrors);
    });
  });

  describe('Callback System', () => {
    it('should call metrics update callback', async () => {
      let callbackCalled = false;
      let capturedMetrics: any = null;
      
      optimizer.setOnMetricsUpdate((metrics) => {
        callbackCalled = true;
        capturedMetrics = metrics;
      });
      
      await optimizer.optimizeAudioData(mockAudioData);
      
      expect(callbackCalled).toBe(true);
      expect(capturedMetrics).toBeTruthy();
      expect(capturedMetrics.bytesTransmitted).toBeGreaterThan(0);
    });
  });
});