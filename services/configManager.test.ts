import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ConfigManager, configManager } from './configManager';

describe('ConfigManager', () => {
  let originalEnv: any;

  beforeEach(() => {
    // Store original environment
    originalEnv = { ...import.meta.env };
    
    // Clear singleton instance for clean tests
    (ConfigManager as any).instance = null;
  });

  afterEach(() => {
    // Restore environment
    Object.assign(import.meta.env, originalEnv);
    
    // Clear secure data
    configManager.clearSecureData();
  });

  describe('API Key Validation', () => {
    it('should validate a proper UUID format API key', async () => {
      const manager = ConfigManager.getInstance();
      const validKey = 'b760020f-013c-4d82-a1f0-7a9db307f39d';
      
      const result = await manager.validateApiKey(validKey);
      
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(result.keyType).toBe('production');
    });

    it('should reject placeholder API keys', async () => {
      const manager = ConfigManager.getInstance();
      const placeholderKey = 'PLACEHOLDER_API_KEY';
      
      const result = await manager.validateApiKey(placeholderKey);
      
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('API key appears to be a placeholder or example value');
    });

    it('should reject short API keys', async () => {
      const manager = ConfigManager.getInstance();
      const shortKey = 'short';
      
      const result = await manager.validateApiKey(shortKey);
      
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('API key too short (minimum 16 characters)');
    });

    it('should reject empty or null API keys', async () => {
      const manager = ConfigManager.getInstance();
      
      const emptyResult = await manager.validateApiKey('');
      expect(emptyResult.isValid).toBe(false);
      expect(emptyResult.errors).toContain('API key must be a non-empty string');
    });

    it('should identify development keys correctly', async () => {
      const manager = ConfigManager.getInstance();
      const devKey = 'dev_1234567890abcdef';
      
      const result = await manager.validateApiKey(devKey);
      
      expect(result.isValid).toBe(true);
      expect(result.keyType).toBe('development');
    });

    it('should cache validation results', async () => {
      const manager = ConfigManager.getInstance();
      const validKey = 'b760020f-013c-4d82-a1f0-7a9db307f39d';
      
      // First validation
      const result1 = await manager.validateApiKey(validKey);
      const timestamp1 = result1.timestamp;
      
      // Second validation (should be cached)
      const result2 = await manager.validateApiKey(validKey);
      const timestamp2 = result2.timestamp;
      
      expect(timestamp1).toBe(timestamp2);
      expect(result1.isValid).toBe(result2.isValid);
    });
  });

  describe('Configuration Initialization', () => {
    it('should initialize with valid environment variables', async () => {
      // Mock environment variables
      import.meta.env.DOUBAO_API_KEY = 'b760020f-013c-4d82-a1f0-7a9db307f39d';
      import.meta.env.MODE = 'development';
      
      const manager = ConfigManager.getInstance();
      const config = await manager.initialize();
      
      expect(config.doubaoApiKey).toBe('b760020f-013c-4d82-a1f0-7a9db307f39d');
      expect(config.environment).toBe('development');
      expect(config.apiEndpoints.doubaoVoice).toContain('openspeech.bytedance.com');
    });

    it('should throw error when required API key is missing', async () => {
      // Clear environment variables
      delete import.meta.env.DOUBAO_API_KEY;
      
      const manager = ConfigManager.getInstance();
      
      await expect(manager.initialize()).rejects.toThrow('Required environment variable DOUBAO_API_KEY is not set');
    });

    it('should throw error when API key is invalid', async () => {
      import.meta.env.DOUBAO_API_KEY = 'PLACEHOLDER_API_KEY';
      
      const manager = ConfigManager.getInstance();
      
      await expect(manager.initialize()).rejects.toThrow('Invalid Doubao API key');
    });
  });

  describe('API Key Management', () => {
    it('should update API key successfully', async () => {
      import.meta.env.DOUBAO_API_KEY = 'b760020f-013c-4d82-a1f0-7a9db307f39d';
      
      const manager = ConfigManager.getInstance();
      await manager.initialize();
      
      const newKey = 'c870130g-124d-5e93-b2g1-8b0ec418g40e';
      await manager.updateApiKey(newKey);
      
      const config = manager.getConfig();
      expect(config.doubaoApiKey).toBe(newKey);
    });

    it('should reject invalid API key updates', async () => {
      import.meta.env.DOUBAO_API_KEY = 'b760020f-013c-4d82-a1f0-7a9db307f39d';
      
      const manager = ConfigManager.getInstance();
      await manager.initialize();
      
      await expect(manager.updateApiKey('invalid')).rejects.toThrow('Invalid API key');
    });

    it('should mask API key for display', async () => {
      import.meta.env.DOUBAO_API_KEY = 'b760020f-013c-4d82-a1f0-7a9db307f39d';
      
      const manager = ConfigManager.getInstance();
      await manager.initialize();
      
      const masked = manager.getMaskedApiKey();
      expect(masked).toBe('b760...f39d');
      expect(masked).not.toContain('013c-4d82-a1f0');
    });
  });

  describe('Environment Detection', () => {
    it('should detect production environment', async () => {
      import.meta.env.MODE = 'production';
      import.meta.env.DOUBAO_API_KEY = 'prod_b760020f013c4d82a1f07a9db307f39d1234567890';
      
      const manager = ConfigManager.getInstance();
      const config = await manager.initialize();
      
      expect(config.environment).toBe('production');
      expect(config.security.keyRotationEnabled).toBe(true);
    });

    it('should detect test environment', async () => {
      import.meta.env.MODE = 'test';
      import.meta.env.DOUBAO_API_KEY = 'test_1234567890abcdef';
      
      const manager = ConfigManager.getInstance();
      const config = await manager.initialize();
      
      expect(config.environment).toBe('test');
      expect(config.apiEndpoints.doubaoVoice).toContain('localhost:8080');
    });
  });

  describe('Security Features', () => {
    it('should clear secure data from memory', async () => {
      import.meta.env.DOUBAO_API_KEY = 'b760020f-013c-4d82-a1f0-7a9db307f39d';
      
      const manager = ConfigManager.getInstance();
      await manager.initialize();
      
      manager.clearSecureData();
      
      expect(() => manager.getConfig()).toThrow('ConfigManager not initialized');
    });

    it('should provide configuration status', async () => {
      import.meta.env.DOUBAO_API_KEY = 'b760020f-013c-4d82-a1f0-7a9db307f39d';
      
      const manager = ConfigManager.getInstance();
      await manager.initialize();
      
      const status = manager.getConfigStatus();
      
      expect(status.initialized).toBe(true);
      expect(status.hasValidKey).toBe(true);
      expect(status.maskedKey).toBe('b760...f39d');
    });

    it('should handle uninitialized state gracefully', () => {
      const manager = ConfigManager.getInstance();
      const status = manager.getConfigStatus();
      
      expect(status.initialized).toBe(false);
      expect(status.hasValidKey).toBe(false);
      expect(status.maskedKey).toBe('Not configured');
    });
  });
});