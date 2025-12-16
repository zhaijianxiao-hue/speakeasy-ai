// AudioManager - Handles audio input/output processing for Doubao voice integration
// Implements microphone audio capture, streaming, format conversion, and playback
// Now includes audio transmission optimization and bandwidth monitoring

import { AudioTransmissionOptimizer, TransmissionMetrics } from './audioTransmissionOptimizer';

export interface AudioConfig {
  sampleRate: number;
  channels: number;
  bitDepth: number;
  format: 'pcm' | 'opus' | 'mp3';
}

export interface AudioManager {
  startRecording(): Promise<MediaStream>;
  stopRecording(): void;
  getVolumeLevel(): number;
  playAudioStream(stream: ReadableStream): Promise<void>;
}

export class AudioManagerImpl implements AudioManager {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private micStream: MediaStream | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private isRecording: boolean = false;
  private volumeLevel: number = 0;
  private config: AudioConfig;
  
  // Audio processing callbacks
  private onAudioData?: (audioData: ArrayBuffer) => void;
  private onVolumeChange?: (volume: number) => void;
  
  // Audio playback
  private audioQueue: ArrayBuffer[] = [];
  private isPlaying: boolean = false;
  
  // Audio transmission optimization
  private transmissionOptimizer: AudioTransmissionOptimizer;
  private onTransmissionMetrics?: (metrics: TransmissionMetrics) => void;

  constructor(config: AudioConfig) {
    this.config = config;
    
    // Initialize transmission optimizer with config-based settings
    this.transmissionOptimizer = new AudioTransmissionOptimizer(
      {
        enabled: true,
        algorithm: config.format === 'opus' ? 'opus' : 'adaptive',
        quality: 'medium',
        targetBitrate: this.calculateBitRate(),
        maxPacketSize: 4096
      },
      {
        maxBytesPerSecond: 50000, // 50KB/s default limit
        warningThreshold: 80,
        throttleThreshold: 95
      }
    );
    
    // Setup transmission optimizer callbacks
    this.transmissionOptimizer.setOnMetricsUpdate((metrics) => {
      if (this.onTransmissionMetrics) {
        this.onTransmissionMetrics(metrics);
      }
    });
    
    this.transmissionOptimizer.setOnBandwidthWarning((usage, limit) => {
      console.warn(`Bandwidth usage warning: ${usage} bytes/s (limit: ${limit} bytes/s)`);
    });
    
    this.transmissionOptimizer.setOnCompressionError((error) => {
      console.error('Audio compression error:', error);
    });
  }

  /**
   * Set callback for when audio data is available
   */
  setOnAudioData(callback: (audioData: ArrayBuffer) => void): void {
    this.onAudioData = callback;
  }

  /**
   * Set callback for volume level changes
   */
  setOnVolumeChange(callback: (volume: number) => void): void {
    this.onVolumeChange = callback;
  }

  /**
   * Set callback for transmission metrics updates
   */
  setOnTransmissionMetrics(callback: (metrics: TransmissionMetrics) => void): void {
    this.onTransmissionMetrics = callback;
  }

  /**
   * Initialize audio context and setup audio processing
   */
  async initialize(): Promise<void> {
    try {
      // Create audio context with specified sample rate
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: this.config.sampleRate
      });

      console.log('AudioManager initialized with config:', this.config);
    } catch (error) {
      throw new Error(`Failed to initialize AudioManager: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Start recording audio from microphone
   */
  async startRecording(): Promise<MediaStream> {
    if (this.isRecording) {
      throw new Error('Recording is already in progress');
    }

    try {
      // Request microphone access with specific audio constraints
      this.micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: this.config.sampleRate,
          channelCount: this.config.channels,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });

      if (!this.audioContext) {
        await this.initialize();
      }

      // Setup audio analysis for volume monitoring
      await this.setupAudioAnalysis();
      
      // Setup media recorder for audio streaming
      this.setupMediaRecorder();
      
      // Start recording
      this.startMediaRecording();
      
      this.isRecording = true;
      console.log('Audio recording started');
      
      return this.micStream;
    } catch (error) {
      throw new Error(`Failed to start recording: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Stop recording audio
   */
  stopRecording(): void {
    if (!this.isRecording) {
      return;
    }

    try {
      // Stop media recorder
      if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
        this.mediaRecorder.stop();
      }

      // Stop microphone stream
      if (this.micStream) {
        this.micStream.getTracks().forEach(track => track.stop());
        this.micStream = null;
      }

      this.isRecording = false;
      console.log('Audio recording stopped');
    } catch (error) {
      console.error('Error stopping recording:', error);
    }
  }

  /**
   * Get current volume level (0-100)
   */
  getVolumeLevel(): number {
    return this.volumeLevel;
  }

  /**
   * Play audio stream from Doubao API response
   */
  async playAudioStream(stream: ReadableStream): Promise<void> {
    if (!this.audioContext) {
      throw new Error('AudioContext not initialized');
    }

    try {
      // Convert ReadableStream to ArrayBuffer
      const reader = stream.getReader();
      const chunks: Uint8Array[] = [];
      
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
      }

      // Combine chunks into single ArrayBuffer
      const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
      const audioBuffer = new ArrayBuffer(totalLength);
      const audioArray = new Uint8Array(audioBuffer);
      
      let offset = 0;
      for (const chunk of chunks) {
        audioArray.set(chunk, offset);
        offset += chunk.length;
      }

      // Add to playback queue
      this.audioQueue.push(audioBuffer);
      
      // Start playback if not already playing
      if (!this.isPlaying) {
        await this.processAudioQueue();
      }
    } catch (error) {
      throw new Error(`Failed to play audio stream: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Play audio buffer directly
   */
  async playAudioBuffer(audioBuffer: ArrayBuffer): Promise<void> {
    if (!this.audioContext) {
      throw new Error('AudioContext not initialized');
    }

    try {
      const audioData = await this.audioContext.decodeAudioData(audioBuffer.slice(0));
      const source = this.audioContext.createBufferSource();
      source.buffer = audioData;
      source.connect(this.audioContext.destination);
      
      return new Promise((resolve, reject) => {
        source.onended = () => resolve();
        source.addEventListener('error', (error) => reject(error));
        source.start();
      });
    } catch (error) {
      throw new Error(`Failed to play audio buffer: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Cleanup audio resources
   */
  async cleanup(): Promise<void> {
    // Stop recording
    this.stopRecording();
    
    // Clear audio queue
    this.audioQueue = [];
    this.isPlaying = false;
    
    // Cleanup transmission optimizer
    this.transmissionOptimizer.cleanup();
    
    // Close audio context
    if (this.audioContext && this.audioContext.state !== 'closed') {
      await this.audioContext.close();
      this.audioContext = null;
    }
    
    this.analyser = null;
    console.log('AudioManager cleanup completed');
  }

  /**
   * Setup audio analysis for volume monitoring
   */
  private async setupAudioAnalysis(): Promise<void> {
    if (!this.audioContext || !this.micStream) {
      throw new Error('AudioContext or microphone stream not available');
    }

    try {
      const source = this.audioContext.createMediaStreamSource(this.micStream);
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.8;
      
      source.connect(this.analyser);
      
      // Start volume monitoring
      this.startVolumeMonitoring();
    } catch (error) {
      throw new Error(`Failed to setup audio analysis: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Setup MediaRecorder for audio streaming
   */
  private setupMediaRecorder(): void {
    if (!this.micStream) {
      throw new Error('Microphone stream not available');
    }

    try {
      // Determine best supported MIME type based on config format
      let mimeType: string;
      
      switch (this.config.format) {
        case 'opus':
          mimeType = 'audio/webm;codecs=opus';
          break;
        case 'mp3':
          mimeType = 'audio/mpeg';
          break;
        case 'pcm':
        default:
          mimeType = 'audio/webm;codecs=opus'; // Fallback to opus for PCM
          break;
      }

      // Check browser support and fallback
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
          mimeType = 'audio/webm;codecs=opus';
        } else if (MediaRecorder.isTypeSupported('audio/webm')) {
          mimeType = 'audio/webm';
        } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
          mimeType = 'audio/mp4';
        } else {
          throw new Error('No supported audio MIME type found');
        }
      }

      this.mediaRecorder = new MediaRecorder(this.micStream, {
        mimeType: mimeType,
        audioBitsPerSecond: this.calculateBitRate()
      });

      // Handle audio data availability
      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0 && this.onAudioData) {
          // Convert blob to ArrayBuffer, optimize, and send to callback
          event.data.arrayBuffer().then(async buffer => {
            if (this.onAudioData) {
              try {
                // Optimize audio data for transmission
                const optimizedBuffer = await this.transmissionOptimizer.optimizeAudioData(buffer);
                this.onAudioData(optimizedBuffer);
              } catch (error) {
                console.error('Error optimizing audio data:', error);
                // Fallback to original data
                this.onAudioData(buffer);
              }
            }
          }).catch(error => {
            console.error('Error converting audio data:', error);
          });
        }
      };

      this.mediaRecorder.onerror = (event) => {
        console.error('MediaRecorder error:', event);
        throw new Error('Audio recording failed');
      };

      console.log(`MediaRecorder setup with MIME type: ${mimeType}`);
    } catch (error) {
      throw new Error(`Failed to setup MediaRecorder: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Start media recording with appropriate time slice
   */
  private startMediaRecording(): void {
    if (!this.mediaRecorder) {
      throw new Error('MediaRecorder not initialized');
    }

    try {
      // Start recording with 100ms time slices for real-time streaming
      this.mediaRecorder.start(100);
      console.log('MediaRecorder started');
    } catch (error) {
      throw new Error(`Failed to start MediaRecorder: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Start volume monitoring loop
   */
  private startVolumeMonitoring(): void {
    if (!this.analyser) return;

    const dataArray = new Uint8Array(this.analyser.frequencyBinCount);

    const updateVolume = () => {
      if (!this.analyser || !this.isRecording) return;

      this.analyser.getByteFrequencyData(dataArray);

      // Calculate RMS (Root Mean Square) for more accurate volume
      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) {
        sum += dataArray[i] * dataArray[i];
      }
      const rms = Math.sqrt(sum / dataArray.length);

      // Normalize to 0-100 range with better sensitivity
      this.volumeLevel = Math.min(100, Math.max(0, (rms / 128) * 100));

      // Notify volume change callback
      if (this.onVolumeChange) {
        this.onVolumeChange(this.volumeLevel);
      }

      requestAnimationFrame(updateVolume);
    };

    updateVolume();
  }

  /**
   * Process audio playback queue
   */
  private async processAudioQueue(): Promise<void> {
    if (this.isPlaying || this.audioQueue.length === 0) {
      return;
    }

    this.isPlaying = true;

    try {
      while (this.audioQueue.length > 0) {
        const audioBuffer = this.audioQueue.shift();
        if (audioBuffer) {
          await this.playAudioBuffer(audioBuffer);
        }
      }
    } catch (error) {
      console.error('Error processing audio queue:', error);
    } finally {
      this.isPlaying = false;
    }
  }

  /**
   * Calculate appropriate bit rate based on configuration
   */
  private calculateBitRate(): number {
    // Base calculation: sampleRate * bitDepth * channels
    const baseBitRate = this.config.sampleRate * this.config.bitDepth * this.config.channels;
    
    // Apply compression factor based on format
    switch (this.config.format) {
      case 'opus':
        return Math.min(128000, Math.max(16000, baseBitRate * 0.1)); // Opus is very efficient
      case 'mp3':
        return Math.min(320000, Math.max(64000, baseBitRate * 0.2)); // MP3 compression
      case 'pcm':
      default:
        return Math.min(256000, Math.max(32000, baseBitRate * 0.15)); // WebM with moderate compression
    }
  }

  /**
   * Convert audio format if needed (placeholder for future implementation)
   */
  private async convertAudioFormat(audioBuffer: ArrayBuffer, targetFormat: string): Promise<ArrayBuffer> {
    // For now, return as-is. Future implementation could add format conversion
    // using Web Audio API or WebAssembly-based audio codecs
    return audioBuffer;
  }

  /**
   * Get audio format information
   */
  getAudioConfig(): AudioConfig {
    return { ...this.config };
  }

  /**
   * Update audio configuration
   */
  updateConfig(newConfig: Partial<AudioConfig>): void {
    this.config = { ...this.config, ...newConfig };
    console.log('AudioManager config updated:', this.config);
  }

  /**
   * Check if recording is active
   */
  isRecordingActive(): boolean {
    return this.isRecording;
  }

  /**
   * Check if audio is currently playing
   */
  isAudioPlaying(): boolean {
    return this.isPlaying;
  }

  /**
   * Get current audio context state
   */
  getAudioContextState(): AudioContextState | null {
    return this.audioContext?.state || null;
  }

  /**
   * Get transmission metrics
   */
  getTransmissionMetrics(): TransmissionMetrics {
    return this.transmissionOptimizer.getMetrics();
  }

  /**
   * Update transmission optimization settings
   */
  updateTransmissionSettings(compressionSettings?: any, bandwidthLimits?: any): void {
    if (compressionSettings) {
      this.transmissionOptimizer.updateCompressionSettings(compressionSettings);
    }
    if (bandwidthLimits) {
      this.transmissionOptimizer.updateBandwidthLimits(bandwidthLimits);
    }
  }

  /**
   * Reset transmission metrics
   */
  resetTransmissionMetrics(): void {
    this.transmissionOptimizer.resetMetrics();
  }

  /**
   * Get bandwidth usage information
   */
  getBandwidthInfo(): {
    current: number;
    average: number;
    peak: number;
    limit: number;
  } {
    const metrics = this.transmissionOptimizer.getMetrics();
    const limits = this.transmissionOptimizer.getBandwidthLimits();
    
    return {
      current: metrics.averageBandwidth,
      average: metrics.averageBandwidth,
      peak: metrics.peakBandwidth,
      limit: limits.maxBytesPerSecond
    };
  }
}