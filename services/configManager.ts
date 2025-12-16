// ConfigManager - Secure API key management and configuration handling
// Implements secure storage and validation of Doubao API credentials

export interface ApiKeyValidationResult {
  isValid: boolean;
  errors: string[];
  keyType?: 'development' | 'production' | 'test';
  timestamp?: number;
}

export interface SecureConfig {
  doubaoApiKey: string;
  geminiApiKey?: string;
  environment: 'development' | 'production' | 'test';
  apiEndpoints: {
    doubaoVoice: string;
    doubaoText: string;
  };
  security: {
    keyRotationEnabled: boolean;
    keyExpiryWarningDays: number;
  };
}

export class ConfigManager {
  private static instance: ConfigManager;
  private config: SecureConfig | null = null;
  private keyValidationCache = new Map<string, ApiKeyValidationResult>();
  private readonly KEY_VALIDATION_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  private constructor() {}

  static getInstance(): ConfigManager {
    if (!ConfigManager.instance) {
      ConfigManager.instance = new ConfigManager();
    }
    return ConfigManager.instance;
  }

  /**
   * Initialize configuration from environment variables
   */
  async initialize(): Promise<SecureConfig> {
    try {
      // Load environment variables
      const doubaoApiKey = this.getEnvironmentVariable('DOUBAO_API_KEY');
      const geminiApiKey = this.getEnvironmentVariable('GEMINI_API_KEY', false);
      const environment = this.determineEnvironment();

      // Validate required API key
      const validation = await this.validateApiKey(doubaoApiKey);
      if (!validation.isValid) {
        throw new Error(`Invalid Doubao API key: ${validation.errors.join(', ')}`);
      }

      // Create secure configuration
      this.config = {
        doubaoApiKey: this.sanitizeApiKey(doubaoApiKey),
        geminiApiKey: geminiApiKey ? this.sanitizeApiKey(geminiApiKey) : undefined,
        environment,
        apiEndpoints: this.getApiEndpoints(environment),
        security: {
          keyRotationEnabled: environment === 'production',
          keyExpiryWarningDays: 30
        }
      };

      console.log(`ConfigManager initialized for ${environment} environment`);
      return this.config;

    } catch (error) {
      console.error('Failed to initialize ConfigManager:', error);
      throw new Error(`Configuration initialization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get current configuration (throws if not initialized)
   */
  getConfig(): SecureConfig {
    if (!this.config) {
      throw new Error('ConfigManager not initialized. Call initialize() first.');
    }
    return { ...this.config }; // Return copy to prevent mutation
  }

  /**
   * Validate API key format and basic security requirements
   */
  async validateApiKey(apiKey: string): Promise<ApiKeyValidationResult> {
    // Check cache first
    const cacheKey = this.hashApiKey(apiKey);
    const cached = this.keyValidationCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.KEY_VALIDATION_CACHE_TTL) {
      return cached;
    }

    const errors: string[] = [];
    let keyType: 'development' | 'production' | 'test' | undefined;

    // Basic format validation
    if (!apiKey || typeof apiKey !== 'string') {
      errors.push('API key must be a non-empty string');
    } else {
      // Check minimum length
      if (apiKey.length < 16) {
        errors.push('API key too short (minimum 16 characters)');
      }

      // Check for common insecure patterns
      if (apiKey.toLowerCase().includes('placeholder') || 
          apiKey.toLowerCase().includes('example') ||
          apiKey.toLowerCase().includes('test123')) {
        errors.push('API key appears to be a placeholder or example value');
      }

      // Determine key type based on format patterns
      if (apiKey.startsWith('dev_') || apiKey.includes('development')) {
        keyType = 'development';
      } else if (apiKey.startsWith('prod_') || apiKey.length > 32) {
        keyType = 'production';
      } else if (apiKey.startsWith('test_')) {
        keyType = 'test';
      } else {
        // UUID-like format (common for Doubao)
        const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (uuidPattern.test(apiKey)) {
          keyType = 'production';
        } else {
          keyType = 'development';
        }
      }

      // Environment-specific validation
      const currentEnv = this.determineEnvironment();
      if (currentEnv === 'production' && keyType !== 'production') {
        errors.push('Production environment requires a production API key');
      }
    }

    const result: ApiKeyValidationResult = {
      isValid: errors.length === 0,
      errors,
      keyType,
      timestamp: Date.now()
    };

    // Cache result
    this.keyValidationCache.set(cacheKey, result);

    return result;
  }

  /**
   * Securely update API key at runtime
   */
  async updateApiKey(newApiKey: string): Promise<void> {
    const validation = await this.validateApiKey(newApiKey);
    if (!validation.isValid) {
      throw new Error(`Invalid API key: ${validation.errors.join(', ')}`);
    }

    if (!this.config) {
      throw new Error('ConfigManager not initialized');
    }

    // Update configuration
    this.config.doubaoApiKey = this.sanitizeApiKey(newApiKey);
    
    // Clear validation cache for old key
    this.keyValidationCache.clear();

    console.log('API key updated successfully');
  }

  /**
   * Get masked API key for logging/display purposes
   */
  getMaskedApiKey(): string {
    if (!this.config) {
      return 'Not configured';
    }

    const key = this.config.doubaoApiKey;
    if (key.length <= 8) {
      return '***';
    }

    return `${key.substring(0, 4)}...${key.substring(key.length - 4)}`;
  }

  /**
   * Check if API key is about to expire (for production keys with rotation)
   */
  isApiKeyNearExpiry(): boolean {
    if (!this.config || !this.config.security.keyRotationEnabled) {
      return false;
    }

    // This would typically check against an API or database
    // For now, return false as we don't have expiry information
    return false;
  }

  /**
   * Get environment variable with validation
   */
  private getEnvironmentVariable(name: string, required: boolean = true): string {
    const value = import.meta.env?.[name] || process.env?.[name];
    
    if (!value && required) {
      throw new Error(`Required environment variable ${name} is not set`);
    }

    return value || '';
  }

  /**
   * Determine current environment
   */
  private determineEnvironment(): 'development' | 'production' | 'test' {
    const nodeEnv = import.meta.env?.MODE || process.env?.NODE_ENV || 'development';
    
    if (nodeEnv === 'production') return 'production';
    if (nodeEnv === 'test') return 'test';
    return 'development';
  }

  /**
   * Get API endpoints based on environment
   */
  private getApiEndpoints(environment: string): SecureConfig['apiEndpoints'] {
    const endpoints = {
      development: {
        doubaoVoice: 'wss://openspeech.bytedance.com/api/v1/tts/ws_binary',
        doubaoText: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions'
      },
      production: {
        doubaoVoice: 'wss://openspeech.bytedance.com/api/v1/tts/ws_binary',
        doubaoText: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions'
      },
      test: {
        doubaoVoice: 'ws://localhost:8080/mock/doubao/voice',
        doubaoText: 'http://localhost:8080/mock/doubao/text'
      }
    };

    return endpoints[environment as keyof typeof endpoints] || endpoints.development;
  }

  /**
   * Sanitize API key (remove whitespace, validate format)
   */
  private sanitizeApiKey(apiKey: string): string {
    return apiKey.trim();
  }

  /**
   * Create hash of API key for caching (without storing the actual key)
   */
  private hashApiKey(apiKey: string): string {
    // Simple hash for caching purposes (not cryptographically secure)
    let hash = 0;
    for (let i = 0; i < apiKey.length; i++) {
      const char = apiKey.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString(36);
  }

  /**
   * Clear sensitive data from memory
   */
  clearSecureData(): void {
    if (this.config) {
      // Overwrite sensitive data
      this.config.doubaoApiKey = '';
      this.config.geminiApiKey = '';
      this.config = null;
    }
    
    this.keyValidationCache.clear();
    console.log('Secure data cleared from memory');
  }

  /**
   * Get configuration status for monitoring
   */
  getConfigStatus(): {
    initialized: boolean;
    environment: string;
    hasValidKey: boolean;
    keyType?: string;
    maskedKey: string;
  } {
    return {
      initialized: this.config !== null,
      environment: this.config?.environment || 'unknown',
      hasValidKey: this.config?.doubaoApiKey ? this.config.doubaoApiKey.length > 0 : false,
      keyType: this.config ? 'configured' : 'not-configured',
      maskedKey: this.getMaskedApiKey()
    };
  }
}

// Export singleton instance
export const configManager = ConfigManager.getInstance();