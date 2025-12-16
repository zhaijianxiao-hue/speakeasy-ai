// DoubaoLiveClient - Real-time voice conversation with Doubao API
// Replaces the STT -> DeepSeek -> TTS pipeline with direct audio-to-audio

import { ConnectionStatus, Scenario, DoubaoSystemInstruction } from '../types';
import { AudioManagerImpl, AudioConfig } from './audioManager';
import { ConnectionManager, ConnectionState, ConnectionConfig } from './connectionManager';
import { SystemInstructionGenerator } from './systemInstructionGenerator';
import { DoubaoError, ErrorType, errorHandler } from './errorHandler';
import { TextFallbackService, TextMessage } from './textFallbackService';
import { monitoringService } from './monitoringService';
import { configManager, SecureConfig } from './configManager';
import { performanceOptimizer } from './performanceOptimizer';
import { userFeedbackCollector } from './userFeedbackCollector';
import { audioTransmissionOptimizer } from './audioTransmissionOptimizer';

export { ConnectionStatus };
export type { AudioConfig };

export interface DoubaoConfig {
  apiKey: string;
  endpoint: string;
  model: string;
  audioConfig: AudioConfig;
  systemInstruction?: string;
}

export class DoubaoLiveClient {
  private apiKey: string;
  private onVolumeChange: (volume: number) => void;
  private onError: (error: DoubaoError) => void;
  private onFallbackActivated?: (fallbackService: TextFallbackService) => void;
  
  // Connection management
  private connectionManager: ConnectionManager;
  private connectionStatus: ConnectionStatus = ConnectionStatus.DISCONNECTED;
  
  // Audio handling via AudioManager
  private audioManager: AudioManagerImpl;
  
  // State management
  private isMuted: boolean = false;
  private microphoneState: 'active' | 'muted' | 'disabled' = 'disabled';
  private audioOutputActive: boolean = false;
  private speakingIntensity: number = 0;
  private currentScenario: Scenario | null = null;
  private currentInstruction: DoubaoSystemInstruction | null = null;
  
  // Configuration
  private config: DoubaoConfig;
  
  // Error handling and fallback
  private textFallbackService: TextFallbackService | null = null;
  private fallbackMode: boolean = false;
  private lastError: DoubaoError | null = null;
  
  constructor(
    apiKey: string, 
    onVolumeChange: (volume: number) => void, 
    onError?: (error: DoubaoError) => void,
    onFallbackActivated?: (fallbackService: TextFallbackService) => void
  ) {
    this.apiKey = apiKey;
    this.onVolumeChange = onVolumeChange;
    this.onError = onError || ((error) => console.error('DoubaoLiveClient Error:', error));
    this.onFallbackActivated = onFallbackActivated;
    
    // Set default configuration (will be updated by initializeSecureConfig)
    this.config = {
      apiKey: this.apiKey,
      endpoint: 'wss://openspeech.bytedance.com/api/v1/tts/ws_binary',
      model: 'doubao-pro-4k',
      audioConfig: {
        sampleRate: 16000,
        channels: 1,
        bitDepth: 16,
        format: 'opus'
      }
    };

    // Initialize performance optimization
    this.initializePerformanceOptimization();
  }

  /**
   * Initialize secure configuration using ConfigManager
   */
  private async initializeSecureConfig(): Promise<void> {
    try {
      // Try to get existing config first, initialize if needed
      let secureConfig: SecureConfig;
      try {
        secureConfig = configManager.getConfig();
      } catch {
        // ConfigManager not initialized, initialize it
        secureConfig = await configManager.initialize();
      }
      
      // Use secure configuration
      this.config = {
        apiKey: secureConfig.doubaoApiKey,
        endpoint: secureConfig.apiEndpoints.doubaoVoice,
        model: 'doubao-pro-4k',
        audioConfig: {
          sampleRate: 16000,
          channels: 1,
          bitDepth: 16,
          format: 'opus'
        }
      };

      // Update apiKey to use the validated one from ConfigManager
      this.apiKey = secureConfig.doubaoApiKey;
      
      console.log(`DoubaoLiveClient initialized with secure config for ${secureConfig.environment} environment`);
      
    } catch (error) {
      console.error('Failed to initialize secure configuration:', error);
      
      // Fallback to provided apiKey if ConfigManager fails
      this.config = {
        apiKey: this.apiKey,
        endpoint: 'wss://openspeech.bytedance.com/api/v1/tts/ws_binary',
        model: 'doubao-pro-4k',
        audioConfig: {
          sampleRate: 16000,
          channels: 1,
          bitDepth: 16,
          format: 'opus'
        }
      };
    }
  }

  /**
   * Initialize performance optimization systems
   */
  private initializePerformanceOptimization(): void {
    // Set up performance optimizer callbacks
    performanceOptimizer.setOnPerformanceUpdate((metrics) => {
      console.log('Performance metrics updated:', metrics);
    });

    performanceOptimizer.setOnUXUpdate((uxMetrics) => {
      // Collect implicit feedback based on UX metrics
      if (uxMetrics.userSatisfactionScore < 70) {
        userFeedbackCollector.recordInteraction('error');
      }
    });

    performanceOptimizer.setOnOptimizationApplied((optimization, impact) => {
      console.log(`Performance optimization applied: ${optimization} (impact: ${impact})`);
    });

    // Set up user feedback collector callbacks
    userFeedbackCollector.setOnFeedbackReceived((feedback) => {
      console.log('User feedback received:', feedback.feedbackType, feedback.category);
    });

    userFeedbackCollector.setOnAnalyticsUpdated((analytics) => {
      console.log('Feedback analytics updated - satisfaction score:', analytics.trendAnalysis.satisfactionScore);
    });

    // Set up audio transmission optimizer callbacks
    audioTransmissionOptimizer.setOnMetricsUpdate((metrics) => {
      // Update performance metrics with transmission data
      performanceOptimizer.recordUserBehavior('audio_transmission', this.currentScenario?.id || 'unknown');
    });

    audioTransmissionOptimizer.setOnBandwidthWarning((usage, limit) => {
      console.warn(`Bandwidth usage warning: ${usage}/${limit} bytes/sec`);
      userFeedbackCollector.recordInteraction('error');
    });

    console.log('Performance optimization systems initialized');
  }

  /**
   * Initialize DoubaoLiveClient with secure configuration
   */
  static async createSecure(
    onVolumeChange: (volume: number) => void, 
    onError?: (error: DoubaoError) => void,
    onFallbackActivated?: (fallbackService: TextFallbackService) => void
  ): Promise<DoubaoLiveClient> {
    // Initialize ConfigManager first
    const secureConfig = await configManager.initialize();
    
    // Create client with validated API key
    const client = new DoubaoLiveClient(
      secureConfig.doubaoApiKey,
      onVolumeChange,
      onError,
      onFallbackActivated
    );
    
    // Ensure secure config is loaded
    await client.initializeSecureConfig();
    
    return client;

    // Initialize ConnectionManager
    const connectionConfig: ConnectionConfig = {
      endpoint: this.config.endpoint,
      apiKey: this.apiKey,
      timeout: 10000, // 10 seconds
      maxReconnectAttempts: 5,
      reconnectDelay: 1000 // 1 second initial delay
    };
    
    this.connectionManager = new ConnectionManager(connectionConfig);
    
    // Setup ConnectionManager callbacks
    this.connectionManager.setOnConnectionStateChange((state) => {
      this.handleConnectionStateChange(state);
    });
    
    this.connectionManager.setOnAudioReceived((audioData) => {
      this.playAudioResponse(audioData);
    });
    
    this.connectionManager.setOnError((error) => {
      this.handleConnectionError(error);
    });

    // Initialize AudioManager
    this.audioManager = new AudioManagerImpl(this.config.audioConfig);
    
    // Setup AudioManager callbacks
    this.audioManager.setOnVolumeChange((volume) => {
      this.onVolumeChange(volume);
    });
    
    this.audioManager.setOnAudioData((audioData) => {
      this.connectionManager.sendAudioData(audioData);
    });
  }

  async connect(scenario: Scenario): Promise<void> {
    if (this.connectionStatus === ConnectionStatus.CONNECTING || 
        this.connectionStatus === ConnectionStatus.CONNECTED) {
      console.log('Already connecting or connected');
      return;
    }

    const connectionStartTime = performance.now();

    try {
      // Record user behavior for performance optimization
      performanceOptimizer.recordUserBehavior('connect_attempt', scenario.id);
      userFeedbackCollector.recordInteraction('click');

      // Ensure secure configuration is loaded
      await this.initializeSecureConfig();
      
      // Reset fallback mode and clear previous errors
      this.fallbackMode = false;
      this.lastError = null;

      // Use retry mechanism for connection
      await errorHandler.retryOperation(async () => {
        await this.attemptConnection(scenario);
      }, 'DoubaoLiveClient.connect');

      // Record successful connection for analytics
      const connectionTime = performance.now() - connectionStartTime;
      userFeedbackCollector.collectExplicitFeedback(
        'implicit',
        'response_time',
        scenario.id,
        { audioLatency: connectionTime }
      );
      
    } catch (error) {
      const doubaoError = errorHandler.handleError(error, 'DoubaoLiveClient.connect');
      this.lastError = doubaoError;

      // Record connection failure
      userFeedbackCollector.recordInteraction('error');
      
      // Check if we should fallback to text mode
      if (errorHandler.shouldFallbackToTextMode(doubaoError)) {
        await this.activateTextFallback(scenario, doubaoError);
      } else {
        this.onError(doubaoError);
        throw doubaoError;
      }
    }
  }

  private async attemptConnection(scenario: Scenario): Promise<void> {
    // 1. Generate and validate system instruction
    const instruction = SystemInstructionGenerator.generateInstruction(scenario);
    const validation = SystemInstructionGenerator.validateInstruction(instruction);
    
    if (!validation.isValid) {
      throw new DoubaoError({
        type: ErrorType.INVALID_RESPONSE,
        message: `Invalid system instruction: ${validation.errors.join(', ')}`,
        retryable: false
      });
    }

    this.currentScenario = scenario;
    this.currentInstruction = instruction;
    this.config.systemInstruction = instruction.content;

    // 2. Initialize AudioManager with error handling
    try {
      await this.audioManager.initialize();
    } catch (error) {
      throw new DoubaoError({
        type: ErrorType.AUDIO_DEVICE_ERROR,
        message: 'Failed to initialize audio system',
        retryable: false,
        fallbackAvailable: true
      });
    }
    
    // 3. Establish WebSocket connection via ConnectionManager
    await this.connectionManager.establishConnection(this.apiKey);
    
    // 4. Send initial system instruction
    this.sendSystemInstruction(instruction);
    
    // 5. Start audio recording with permission handling
    try {
      await this.audioManager.startRecording();
      this.microphoneState = 'active';
    } catch (error) {
      throw new DoubaoError({
        type: ErrorType.MICROPHONE_PERMISSION,
        message: 'Failed to access microphone',
        retryable: false,
        fallbackAvailable: true
      });
    }
    
    console.log(`DoubaoLiveClient connected successfully with scenario: ${scenario.title}`);
  }

  async disconnect(): Promise<void> {
    console.log('Disconnecting DoubaoLiveClient...');
    
    // End feedback collection session
    userFeedbackCollector.endSession('completed');
    
    // Record user behavior
    performanceOptimizer.recordUserBehavior('disconnect', this.currentScenario?.id || 'unknown');
    
    // Stop audio recording
    this.audioManager.stopRecording();
    this.microphoneState = 'disabled';
    
    // Disconnect via ConnectionManager
    await this.connectionManager.disconnect();
    
    // Clean up audio resources
    await this.audioManager.cleanup();
    
    // Optimize memory usage after session
    await performanceOptimizer.optimizeMemoryUsage();
    
    console.log('DoubaoLiveClient disconnected');
  }

  mute(): void {
    this.isMuted = true;
    this.microphoneState = 'muted';
    this.audioManager.stopRecording();
    console.log('Microphone muted');
    
    // Send mute notification to Doubao API if connected
    if (this.connectionStatus === ConnectionStatus.CONNECTED) {
      this.connectionManager.sendMessage({
        type: 'microphone_state',
        state: 'muted',
        timestamp: Date.now()
      });
    }
  }

  async unmute(): Promise<void> {
    this.isMuted = false;
    
    if (this.connectionStatus === ConnectionStatus.CONNECTED) {
      try {
        await this.audioManager.startRecording();
        this.microphoneState = 'active';
        console.log('Microphone unmuted');
        
        // Send unmute notification to Doubao API
        this.connectionManager.sendMessage({
          type: 'microphone_state',
          state: 'active',
          timestamp: Date.now()
        });
      } catch (error) {
        console.error('Failed to unmute microphone:', error);
        this.microphoneState = 'disabled';
        this.onError(new Error('Failed to unmute microphone'));
      }
    } else {
      this.microphoneState = 'disabled';
      console.log('Cannot unmute: not connected to Doubao API');
    }
  }

  getConnectionStatus(): ConnectionStatus {
    return this.connectionStatus;
  }

  getMicrophoneState(): 'active' | 'muted' | 'disabled' {
    return this.microphoneState;
  }

  isMicrophoneMuted(): boolean {
    return this.isMuted;
  }

  isMicrophoneActive(): boolean {
    return this.microphoneState === 'active' && this.audioManager.isRecordingActive();
  }

  isAudioOutputActive(): boolean {
    return this.audioOutputActive;
  }

  getSpeakingIntensity(): number {
    return this.speakingIntensity;
  }

  getCurrentScenario(): Scenario | null {
    return this.currentScenario;
  }

  getCurrentInstruction(): DoubaoSystemInstruction | null {
    return this.currentInstruction;
  }

  async updateScenario(scenario: Scenario): Promise<void> {
    if (this.connectionStatus !== ConnectionStatus.CONNECTED) {
      throw new Error('Cannot update scenario when not connected');
    }

    try {
      // Generate new instruction
      const instruction = SystemInstructionGenerator.generateInstruction(scenario);
      const validation = SystemInstructionGenerator.validateInstruction(instruction);
      
      if (!validation.isValid) {
        throw new Error(`Invalid system instruction: ${validation.errors.join(', ')}`);
      }

      // Update current state
      this.currentScenario = scenario;
      this.currentInstruction = instruction;
      this.config.systemInstruction = instruction.content;

      // Send updated instruction
      this.sendSystemInstruction(instruction);
      
      console.log(`Scenario updated to: ${scenario.title}`);
      
    } catch (error) {
      const errorMsg = error instanceof Error ? error : new Error('Failed to update scenario');
      this.onError(errorMsg);
      throw errorMsg;
    }
  }



  private sendSystemInstruction(instruction: DoubaoSystemInstruction): void {
    try {
      const formattedMessage = SystemInstructionGenerator.formatForAPI(instruction);
      const message = {
        ...formattedMessage,
        config: {
          model: this.config.model,
          audio_config: this.config.audioConfig,
          ...instruction.audio_settings
        }
      };
      
      this.connectionManager.sendMessage(message);
      console.log(`System instruction sent for scenario: ${instruction.scenario_id}`);
      
    } catch (error) {
      console.error('Failed to send system instruction:', error);
      this.onError(new Error('Failed to send system instruction'));
    }
  }

  private handleConnectionStateChange(state: ConnectionState): void {
    const previousStatus = this.connectionStatus;
    
    // Map ConnectionState to ConnectionStatus
    switch (state) {
      case ConnectionState.DISCONNECTED:
        this.connectionStatus = ConnectionStatus.DISCONNECTED;
        break;
      case ConnectionState.CONNECTING:
        this.connectionStatus = ConnectionStatus.CONNECTING;
        break;
      case ConnectionState.CONNECTED:
        this.connectionStatus = ConnectionStatus.CONNECTED;
        break;
      case ConnectionState.RECONNECTING:
        this.connectionStatus = ConnectionStatus.CONNECTING; // Treat reconnecting as connecting
        break;
      case ConnectionState.ERROR:
        this.connectionStatus = ConnectionStatus.ERROR;
        break;
    }
    
    // Log connection state change to monitoring service
    monitoringService.logConnectionStateChange(state, previousStatus);
  }

  private async playAudioResponse(audioBuffer: ArrayBuffer): Promise<void> {
    const processingStartTime = performance.now();
    
    try {
      // Optimize audio for low latency playback
      const optimizedBuffer = await performanceOptimizer.optimizeAudioLatency(audioBuffer, processingStartTime);
      
      // Optimize audio transmission
      const transmissionOptimizedBuffer = await audioTransmissionOptimizer.optimizeAudioData(optimizedBuffer);
      
      // Set audio output as active
      this.audioOutputActive = true;
      
      // Calculate speaking intensity based on audio buffer
      this.calculateSpeakingIntensity(transmissionOptimizedBuffer);
      
      await this.audioManager.playAudioBuffer(transmissionOptimizedBuffer);
      
      // Record performance metrics
      const totalLatency = performance.now() - processingStartTime;
      userFeedbackCollector.collectExplicitFeedback(
        'implicit',
        'audio_quality',
        this.currentScenario?.id || 'unknown',
        { audioLatency: totalLatency }
      );
      
      console.log(`Audio response played (${totalLatency.toFixed(2)}ms latency)`);
      
      // Reset audio output status after a delay
      setTimeout(() => {
        this.audioOutputActive = false;
        this.speakingIntensity = 0;
      }, 500); // 500ms delay to allow for smooth animation
      
    } catch (error) {
      console.error('Error playing audio response:', error);
      this.audioOutputActive = false;
      this.speakingIntensity = 0;
      
      // Record audio playback error
      userFeedbackCollector.recordInteraction('error');
    }
  }

  private calculateSpeakingIntensity(audioBuffer: ArrayBuffer): void {
    try {
      // Convert ArrayBuffer to Float32Array for analysis
      const audioData = new Float32Array(audioBuffer);
      
      // Calculate RMS (Root Mean Square) for intensity
      let sum = 0;
      for (let i = 0; i < audioData.length; i++) {
        sum += audioData[i] * audioData[i];
      }
      const rms = Math.sqrt(sum / audioData.length);
      
      // Normalize to 0-100 range
      this.speakingIntensity = Math.min(100, Math.max(0, rms * 1000));
      
    } catch (error) {
      console.error('Error calculating speaking intensity:', error);
      this.speakingIntensity = 50; // Default moderate intensity
    }
  }

  /**
   * Handle connection errors with appropriate fallback strategies
   */
  private handleConnectionError(error: Error): void {
    const doubaoError = errorHandler.handleError(error, 'DoubaoLiveClient.connection');
    this.lastError = doubaoError;
    
    // Log error to monitoring service
    monitoringService.logError(doubaoError, 'DoubaoLiveClient.connection');

    // If we're already in fallback mode, just log the error
    if (this.fallbackMode) {
      console.error('Error in fallback mode:', doubaoError);
      return;
    }

    // Check if we should activate text fallback
    if (errorHandler.shouldFallbackToTextMode(doubaoError) && this.currentScenario) {
      this.activateTextFallback(this.currentScenario, doubaoError);
    } else {
      this.onError(doubaoError);
    }
  }

  /**
   * Activate text fallback mode when audio fails
   */
  private async activateTextFallback(scenario: Scenario, originalError: DoubaoError): Promise<void> {
    try {
      console.log('Activating text fallback mode due to:', originalError.userMessage);
      
      // Initialize text fallback service
      this.textFallbackService = new TextFallbackService({
        apiEndpoint: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions', // Doubao text API endpoint
        apiKey: this.apiKey,
        model: this.config.model,
        maxMessages: 50
      });

      // Set up error handling for text service
      this.textFallbackService.setOnError((error) => {
        console.error('Text fallback error:', error);
        this.onError(error);
      });

      // Initialize with scenario
      await this.textFallbackService.initialize(scenario);
      
      this.fallbackMode = true;
      this.connectionStatus = ConnectionStatus.CONNECTED; // Mark as connected in text mode
      
      // Notify UI about fallback activation
      if (this.onFallbackActivated) {
        this.onFallbackActivated(this.textFallbackService);
      }

      console.log('Text fallback mode activated successfully');
      
    } catch (fallbackError) {
      const doubaoError = errorHandler.handleError(fallbackError, 'DoubaoLiveClient.activateTextFallback');
      console.error('Failed to activate text fallback:', doubaoError);
      this.onError(doubaoError);
    }
  }

  /**
   * Send text message in fallback mode
   */
  async sendTextMessage(message: string): Promise<TextMessage | null> {
    if (!this.fallbackMode || !this.textFallbackService) {
      throw new DoubaoError({
        type: ErrorType.INVALID_RESPONSE,
        message: 'Text fallback mode not active',
        retryable: false
      });
    }

    try {
      return await this.textFallbackService.sendMessage(message);
    } catch (error) {
      const doubaoError = errorHandler.handleError(error, 'DoubaoLiveClient.sendTextMessage');
      this.onError(doubaoError);
      throw doubaoError;
    }
  }

  /**
   * Get text conversation history
   */
  getTextMessages(): TextMessage[] {
    if (!this.textFallbackService) {
      return [];
    }
    return this.textFallbackService.getMessages();
  }

  /**
   * Check if currently in fallback mode
   */
  isInFallbackMode(): boolean {
    return this.fallbackMode;
  }

  /**
   * Get the last error that occurred
   */
  getLastError(): DoubaoError | null {
    return this.lastError;
  }

  /**
   * Get text fallback service instance
   */
  getTextFallbackService(): TextFallbackService | null {
    return this.textFallbackService;
  }

  /**
   * Retry connection after error
   */
  async retryConnection(): Promise<void> {
    if (!this.currentScenario) {
      throw new DoubaoError({
        type: ErrorType.INVALID_RESPONSE,
        message: 'No scenario available for retry',
        retryable: false
      });
    }

    // Reset error state
    this.lastError = null;
    
    // If in fallback mode, try to return to audio mode
    if (this.fallbackMode) {
      this.fallbackMode = false;
      if (this.textFallbackService) {
        this.textFallbackService.deactivate();
        this.textFallbackService = null;
      }
    }

    // Attempt reconnection
    await this.connect(this.currentScenario);
  }

}