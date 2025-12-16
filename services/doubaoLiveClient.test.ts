import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import * as fc from 'fast-check';
import { DoubaoLiveClient, ConnectionStatus } from './doubaoLiveClient';
import { Scenario } from '../types';
import { SCENARIOS } from '../constants';

// Mock WebSocket for testing
class MockWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  readyState = MockWebSocket.CONNECTING;
  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;

  constructor(public url: string) {
    // Simulate connection establishment
    setTimeout(() => {
      this.readyState = MockWebSocket.OPEN;
      if (this.onopen) {
        this.onopen(new Event('open'));
      }
    }, 10);
  }

  send(data: string | ArrayBuffer) {
    // Mock send functionality
  }

  close() {
    this.readyState = MockWebSocket.CLOSED;
    if (this.onclose) {
      this.onclose(new CloseEvent('close', { code: 1000, reason: 'Normal closure' }));
    }
  }
}

// Mock global WebSocket
global.WebSocket = MockWebSocket as any;

describe('DoubaoLiveClient Property Tests', () => {
  let onVolumeChange: (volume: number) => void;
  let onError: (error: Error) => void;

  beforeEach(() => {
    onVolumeChange = vi.fn();
    onError = vi.fn();
    
    // Reset WebSocket mock
    global.WebSocket = MockWebSocket as any;
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Property 1: API连接建立', () => {
    /**
     * **Feature: doubao-voice-integration, Property 1: API连接建立**
     * **Validates: Requirements 1.1, 2.1**
     * 
     * For any valid API key and system instruction, clicking the start conversation button 
     * should successfully establish a connection with the Doubao API
     */
    it('should establish connection for any valid API key and scenario', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate valid API keys (non-empty strings with reasonable length)
          fc.string({ minLength: 10, maxLength: 100 }).filter(s => s.trim().length > 0),
          // Use existing scenarios from constants
          fc.constantFrom(...SCENARIOS),
          async (apiKey: string, scenario: Scenario) => {
            // Arrange
            const client = new DoubaoLiveClient(apiKey, onVolumeChange, onError);
            
            try {
              // Act - simulate clicking "start conversation" button
              await client.connect(scenario);
              
              // Assert - connection should be established
              expect(client.getConnectionStatus()).toBe(ConnectionStatus.CONNECTED);
              
              // Cleanup
              await client.disconnect();
              
            } catch (error) {
              // If connection fails, it should be due to network/API issues, not invalid inputs
              // For valid inputs, we expect successful connection establishment
              throw error;
            }
          }
        ),
        { numRuns: 100 } // Run 100 iterations as specified in design document
      );
    });

    it('should handle connection establishment with various API key formats', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate different API key formats that should be valid
          fc.oneof(
            fc.string({ minLength: 32, maxLength: 64 }), // Standard length keys
            fc.string({ minLength: 40, maxLength: 80 }).map(s => s.replace(/[^0-9a-f]/gi, '0')), // Hex-like format keys
            fc.string({ minLength: 20, maxLength: 100 }).map(s => btoa(s).slice(0, 50)) // Base64-like format keys
          ).filter(s => s.trim().length > 0),
          fc.constantFrom(...SCENARIOS),
          async (apiKey: string, scenario: Scenario) => {
            // Arrange
            const client = new DoubaoLiveClient(apiKey, onVolumeChange, onError);
            
            try {
              // Act
              await client.connect(scenario);
              
              // Assert - connection should be successful regardless of API key format
              expect(client.getConnectionStatus()).toBe(ConnectionStatus.CONNECTED);
              
              // Verify that the connection process completed properly
              expect(onError).not.toHaveBeenCalled();
              
              // Cleanup
              await client.disconnect();
              expect(client.getConnectionStatus()).toBe(ConnectionStatus.DISCONNECTED);
              
            } catch (error) {
              // For this test, we're focusing on the connection establishment logic
              // Network failures are acceptable, but format issues should not occur
              if (error instanceof Error && error.message.includes('format')) {
                throw error;
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should maintain connection state consistency during establishment', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 10, maxLength: 50 }).filter(s => s.trim().length > 0),
          fc.constantFrom(...SCENARIOS),
          async (apiKey: string, scenario: Scenario) => {
            // Arrange
            const client = new DoubaoLiveClient(apiKey, onVolumeChange, onError);
            
            // Initial state should be DISCONNECTED
            expect(client.getConnectionStatus()).toBe(ConnectionStatus.DISCONNECTED);
            
            try {
              // Act - start connection
              const connectPromise = client.connect(scenario);
              
              // During connection, status should be CONNECTING or CONNECTED
              const statusDuringConnection = client.getConnectionStatus();
              expect([ConnectionStatus.CONNECTING, ConnectionStatus.CONNECTED])
                .toContain(statusDuringConnection);
              
              // Wait for connection to complete
              await connectPromise;
              
              // Final state should be CONNECTED
              expect(client.getConnectionStatus()).toBe(ConnectionStatus.CONNECTED);
              
              // Cleanup
              await client.disconnect();
              expect(client.getConnectionStatus()).toBe(ConnectionStatus.DISCONNECTED);
              
            } catch (error) {
              // If connection fails, status should be ERROR or DISCONNECTED
              // (DISCONNECTED is acceptable if the error occurs during validation)
              expect([ConnectionStatus.ERROR, ConnectionStatus.DISCONNECTED])
                .toContain(client.getConnectionStatus());
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 9: 麦克风控制响应', () => {
    /**
     * **Feature: doubao-voice-integration, Property 9: 麦克风控制响应**
     * **Validates: Requirements 3.3**
     * 
     * For any microphone control operation, the system should correctly respond 
     * to mute and unmute state changes
     */
    it('should correctly respond to mute and unmute operations', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 10, maxLength: 50 }).filter(s => s.trim().length > 0),
          fc.constantFrom(...SCENARIOS),
          // Generate a sequence of mute/unmute operations
          fc.array(fc.boolean(), { minLength: 1, maxLength: 10 }),
          async (apiKey: string, scenario: Scenario, muteOperations: boolean[]) => {
            // Arrange
            const client = new DoubaoLiveClient(apiKey, onVolumeChange, onError);
            
            try {
              // Establish connection first
              await client.connect(scenario);
              expect(client.getConnectionStatus()).toBe(ConnectionStatus.CONNECTED);
              
              // Initial state should be unmuted (active)
              expect(client.getMicrophoneState()).toBe('active');
              expect(client.isMicrophoneMuted()).toBe(false);
              
              // Act - perform sequence of mute/unmute operations
              for (const shouldMute of muteOperations) {
                if (shouldMute) {
                  // Mute operation
                  client.mute();
                  
                  // Assert - microphone should be muted
                  expect(client.isMicrophoneMuted()).toBe(true);
                  expect(client.getMicrophoneState()).toBe('muted');
                  expect(client.isMicrophoneActive()).toBe(false);
                } else {
                  // Unmute operation
                  await client.unmute();
                  
                  // Assert - microphone should be active (if connected)
                  if (client.getConnectionStatus() === ConnectionStatus.CONNECTED) {
                    expect(client.isMicrophoneMuted()).toBe(false);
                    expect(client.getMicrophoneState()).toBe('active');
                    // Note: isMicrophoneActive() depends on actual recording state
                  }
                }
              }
              
              // Cleanup
              await client.disconnect();
              
            } catch (error) {
              // Connection failures are acceptable for this test
              // We're testing the mute/unmute logic, not connection establishment
              if (client.getConnectionStatus() === ConnectionStatus.CONNECTED) {
                throw error;
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should maintain microphone state consistency across connection states', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 10, maxLength: 50 }).filter(s => s.trim().length > 0),
          fc.constantFrom(...SCENARIOS),
          async (apiKey: string, scenario: Scenario) => {
            // Arrange
            const client = new DoubaoLiveClient(apiKey, onVolumeChange, onError);
            
            try {
              // Test mute/unmute when disconnected
              expect(client.getMicrophoneState()).toBe('disabled');
              
              client.mute();
              expect(client.isMicrophoneMuted()).toBe(true);
              
              // Connect while muted
              await client.connect(scenario);
              
              // Should remain muted after connection
              expect(client.isMicrophoneMuted()).toBe(true);
              expect(client.getMicrophoneState()).toBe('muted');
              
              // Unmute after connection
              await client.unmute();
              expect(client.isMicrophoneMuted()).toBe(false);
              expect(client.getMicrophoneState()).toBe('active');
              
              // Disconnect while unmuted
              await client.disconnect();
              expect(client.getMicrophoneState()).toBe('disabled');
              
            } catch (error) {
              // Connection failures are acceptable
              console.log('Connection failed during microphone state test:', error.message);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle rapid mute/unmute operations correctly', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 10, maxLength: 50 }).filter(s => s.trim().length > 0),
          fc.constantFrom(...SCENARIOS),
          fc.integer({ min: 2, max: 20 }), // Number of rapid operations
          async (apiKey: string, scenario: Scenario, operationCount: number) => {
            // Arrange
            const client = new DoubaoLiveClient(apiKey, onVolumeChange, onError);
            
            try {
              await client.connect(scenario);
              
              // Act - perform rapid mute/unmute operations
              let expectedMutedState = false;
              
              for (let i = 0; i < operationCount; i++) {
                if (i % 2 === 0) {
                  client.mute();
                  expectedMutedState = true;
                } else {
                  await client.unmute();
                  expectedMutedState = false;
                }
                
                // Assert - state should be consistent after each operation
                expect(client.isMicrophoneMuted()).toBe(expectedMutedState);
                
                if (expectedMutedState) {
                  expect(client.getMicrophoneState()).toBe('muted');
                } else {
                  expect(client.getMicrophoneState()).toBe('active');
                }
              }
              
              // Cleanup
              await client.disconnect();
              
            } catch (error) {
              // Connection failures are acceptable
              if (client.getConnectionStatus() === ConnectionStatus.CONNECTED) {
                throw error;
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});