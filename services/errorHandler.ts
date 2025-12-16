// ErrorHandler - Comprehensive error handling and recovery system
// Provides centralized error management, user-friendly messages, and fallback mechanisms

export enum ErrorType {
  NETWORK_ERROR = 'network_error',
  API_AUTH_ERROR = 'api_auth_error',
  AUDIO_DEVICE_ERROR = 'audio_device_error',
  CONNECTION_TIMEOUT = 'connection_timeout',
  API_RATE_LIMIT = 'api_rate_limit',
  INVALID_RESPONSE = 'invalid_response',
  MICROPHONE_PERMISSION = 'microphone_permission',
  AUDIO_PLAYBACK_ERROR = 'audio_playback_error',
  WEBSOCKET_ERROR = 'websocket_error',
  UNKNOWN_ERROR = 'unknown_error'
}

export interface ErrorDetails {
  type: ErrorType;
  message: string;
  originalError?: Error;
  timestamp: number;
  retryable: boolean;
  userMessage: string;
  suggestedAction?: string;
  fallbackAvailable?: boolean;
}

export interface RetryConfig {
  maxAttempts: number;
  baseDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
}

export class DoubaoError extends Error {
  public readonly type: ErrorType;
  public readonly retryable: boolean;
  public readonly userMessage: string;
  public readonly suggestedAction?: string;
  public readonly fallbackAvailable: boolean;
  public readonly timestamp: number;

  constructor(details: Partial<ErrorDetails> & { type: ErrorType; message: string }) {
    super(details.message);
    this.name = 'DoubaoError';
    this.type = details.type;
    this.retryable = details.retryable ?? this.isRetryableByType(details.type);
    this.userMessage = details.userMessage ?? this.generateUserMessage(details.type);
    this.suggestedAction = details.suggestedAction;
    this.fallbackAvailable = details.fallbackAvailable ?? false;
    this.timestamp = details.timestamp ?? Date.now();
  }

  private isRetryableByType(type: ErrorType): boolean {
    const retryableTypes = [
      ErrorType.NETWORK_ERROR,
      ErrorType.CONNECTION_TIMEOUT,
      ErrorType.WEBSOCKET_ERROR,
      ErrorType.API_RATE_LIMIT,
      ErrorType.INVALID_RESPONSE
    ];
    return retryableTypes.includes(type);
  }

  private generateUserMessage(type: ErrorType): string {
    const messages: Record<ErrorType, string> = {
      [ErrorType.NETWORK_ERROR]: 'Network connection problem. Please check your internet connection.',
      [ErrorType.API_AUTH_ERROR]: 'Authentication failed. Please check your API key.',
      [ErrorType.AUDIO_DEVICE_ERROR]: 'Audio device error. Please check your microphone and speakers.',
      [ErrorType.CONNECTION_TIMEOUT]: 'Connection timed out. Please try again.',
      [ErrorType.API_RATE_LIMIT]: 'Too many requests. Please wait a moment and try again.',
      [ErrorType.INVALID_RESPONSE]: 'Received invalid response from server.',
      [ErrorType.MICROPHONE_PERMISSION]: 'Microphone access denied. Please allow microphone permissions.',
      [ErrorType.AUDIO_PLAYBACK_ERROR]: 'Audio playback failed. Please check your speakers.',
      [ErrorType.WEBSOCKET_ERROR]: 'Connection error. Attempting to reconnect...',
      [ErrorType.UNKNOWN_ERROR]: 'An unexpected error occurred. Please try again.'
    };
    return messages[type];
  }

  toDetails(): ErrorDetails {
    return {
      type: this.type,
      message: this.message,
      originalError: this,
      timestamp: this.timestamp,
      retryable: this.retryable,
      userMessage: this.userMessage,
      suggestedAction: this.suggestedAction,
      fallbackAvailable: this.fallbackAvailable
    };
  }
}

export class ErrorHandler {
  private static instance: ErrorHandler;
  private errorLog: ErrorDetails[] = [];
  private retryConfig: RetryConfig = {
    maxAttempts: 3,
    baseDelay: 1000,
    maxDelay: 30000,
    backoffMultiplier: 2
  };

  private constructor() {}

  static getInstance(): ErrorHandler {
    if (!ErrorHandler.instance) {
      ErrorHandler.instance = new ErrorHandler();
    }
    return ErrorHandler.instance;
  }

  /**
   * Handle and classify errors
   */
  handleError(error: unknown, context?: string): DoubaoError {
    const doubaoError = this.classifyError(error, context);
    this.logError(doubaoError.toDetails());
    return doubaoError;
  }

  /**
   * Classify raw errors into DoubaoError types
   */
  private classifyError(error: unknown, context?: string): DoubaoError {
    if (error instanceof DoubaoError) {
      return error;
    }

    if (error instanceof Error) {
      // Network-related errors
      if (error.message.includes('fetch') || error.message.includes('network') || 
          error.message.includes('NetworkError')) {
        return new DoubaoError({
          type: ErrorType.NETWORK_ERROR,
          message: error.message,
          suggestedAction: 'Check your internet connection and try again.'
        });
      }

      // WebSocket errors
      if (error.message.includes('WebSocket') || error.message.includes('websocket')) {
        return new DoubaoError({
          type: ErrorType.WEBSOCKET_ERROR,
          message: error.message,
          suggestedAction: 'Connection will be automatically retried.'
        });
      }

      // Authentication errors
      if (error.message.includes('401') || error.message.includes('unauthorized') || 
          error.message.includes('authentication')) {
        return new DoubaoError({
          type: ErrorType.API_AUTH_ERROR,
          message: error.message,
          retryable: false,
          suggestedAction: 'Please check your API key configuration.'
        });
      }

      // Rate limiting
      if (error.message.includes('429') || error.message.includes('rate limit')) {
        return new DoubaoError({
          type: ErrorType.API_RATE_LIMIT,
          message: error.message,
          suggestedAction: 'Please wait a moment before trying again.'
        });
      }

      // Timeout errors
      if (error.message.includes('timeout') || error.message.includes('TIMEOUT')) {
        return new DoubaoError({
          type: ErrorType.CONNECTION_TIMEOUT,
          message: error.message,
          suggestedAction: 'Connection timed out. Please try again.'
        });
      }

      // Audio device errors
      if (error.message.includes('microphone') || error.message.includes('audio') || 
          error.message.includes('MediaDevices')) {
        return new DoubaoError({
          type: ErrorType.AUDIO_DEVICE_ERROR,
          message: error.message,
          retryable: false,
          suggestedAction: 'Please check your audio device permissions and settings.'
        });
      }

      // Permission errors
      if (error.message.includes('permission') || error.message.includes('NotAllowedError')) {
        return new DoubaoError({
          type: ErrorType.MICROPHONE_PERMISSION,
          message: error.message,
          retryable: false,
          suggestedAction: 'Please allow microphone access in your browser settings.'
        });
      }
    }

    // Default to unknown error
    return new DoubaoError({
      type: ErrorType.UNKNOWN_ERROR,
      message: error instanceof Error ? error.message : 'Unknown error occurred',
      suggestedAction: 'Please try again or contact support if the problem persists.'
    });
  }

  /**
   * Retry mechanism with exponential backoff
   */
  async retryOperation<T>(
    operation: () => Promise<T>,
    errorContext?: string,
    customConfig?: Partial<RetryConfig>
  ): Promise<T> {
    const config = { ...this.retryConfig, ...customConfig };
    let lastError: DoubaoError;

    for (let attempt = 1; attempt <= config.maxAttempts; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = this.handleError(error, errorContext);
        
        // Don't retry if error is not retryable
        if (!lastError.retryable) {
          throw lastError;
        }

        // Don't retry on last attempt
        if (attempt === config.maxAttempts) {
          throw lastError;
        }

        // Calculate delay with exponential backoff
        const delay = Math.min(
          config.baseDelay * Math.pow(config.backoffMultiplier, attempt - 1),
          config.maxDelay
        );

        console.log(`Retry attempt ${attempt}/${config.maxAttempts} after ${delay}ms delay`);
        await this.delay(delay);
      }
    }

    throw lastError!;
  }

  /**
   * Check if fallback to text mode is available
   */
  shouldFallbackToTextMode(error: DoubaoError): boolean {
    const fallbackTypes = [
      ErrorType.AUDIO_DEVICE_ERROR,
      ErrorType.MICROPHONE_PERMISSION,
      ErrorType.AUDIO_PLAYBACK_ERROR
    ];
    return fallbackTypes.includes(error.type);
  }

  /**
   * Get user-friendly error message with suggested actions
   */
  getErrorMessage(error: DoubaoError): { message: string; action?: string } {
    return {
      message: error.userMessage,
      action: error.suggestedAction
    };
  }

  /**
   * Log error for debugging and monitoring
   */
  private logError(details: ErrorDetails): void {
    this.errorLog.push(details);
    
    // Keep only last 100 errors to prevent memory issues
    if (this.errorLog.length > 100) {
      this.errorLog = this.errorLog.slice(-100);
    }

    // Console logging for development
    console.error(`[${details.type}] ${details.message}`, {
      timestamp: new Date(details.timestamp).toISOString(),
      retryable: details.retryable,
      userMessage: details.userMessage,
      suggestedAction: details.suggestedAction
    });
  }

  /**
   * Get recent error history for debugging
   */
  getErrorHistory(): ErrorDetails[] {
    return [...this.errorLog];
  }

  /**
   * Clear error history
   */
  clearErrorHistory(): void {
    this.errorLog = [];
  }

  /**
   * Utility delay function
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Export singleton instance
export const errorHandler = ErrorHandler.getInstance();