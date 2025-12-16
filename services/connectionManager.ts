// ConnectionManager - Handles WebSocket connections, state management, and error recovery
// Provides robust connection management for the Doubao API integration

import { DoubaoError, ErrorType, errorHandler } from './errorHandler';
import { monitoringService } from './monitoringService';

export enum ConnectionState {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  RECONNECTING = 'reconnecting',
  ERROR = 'error'
}

export interface ConnectionConfig {
  endpoint: string;
  apiKey: string;
  timeout: number;
  maxReconnectAttempts: number;
  reconnectDelay: number;
}

export class ConnectionManager {
  private websocket: WebSocket | null = null;
  private connectionState: ConnectionState = ConnectionState.DISCONNECTED;
  private config: ConnectionConfig;
  
  // Reconnection management
  private reconnectAttempts: number = 0;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private connectionTimeout: NodeJS.Timeout | null = null;
  
  // Event callbacks
  private onConnectionStateChange: ((state: ConnectionState) => void) | null = null;
  private onAudioReceived: ((audioData: ArrayBuffer) => void) | null = null;
  private onError: ((error: DoubaoError) => void) | null = null;
  
  constructor(config: ConnectionConfig) {
    this.config = config;
  }

  /**
   * Establish WebSocket connection to Doubao API
   */
  async establishConnection(apiKey: string): Promise<WebSocket> {
    if (this.connectionState === ConnectionState.CONNECTING || 
        this.connectionState === ConnectionState.CONNECTED) {
      throw new Error('Connection already in progress or established');
    }

    this.setConnectionState(ConnectionState.CONNECTING);
    this.config.apiKey = apiKey;

    return new Promise((resolve, reject) => {
      try {
        // Construct WebSocket URL with authentication
        const wsUrl = `${this.config.endpoint}?token=${encodeURIComponent(apiKey)}`;
        
        this.websocket = new WebSocket(wsUrl);
        
        // Set connection timeout
        this.connectionTimeout = setTimeout(() => {
          if (this.websocket?.readyState !== WebSocket.OPEN) {
            this.cleanup();
            reject(new Error('Connection timeout'));
          }
        }, this.config.timeout);
        
        this.websocket.onopen = () => {
          this.clearConnectionTimeout();
          const connectionLatency = this.connectionTimeout ? Date.now() - (Date.now() - this.config.timeout) : 0;
          this.setConnectionState(ConnectionState.CONNECTED);
          this.reconnectAttempts = 0;
          console.log('WebSocket connection established');
          
          // Log successful connection to monitoring
          monitoringService.logConnectionStateChange(ConnectionState.CONNECTED, ConnectionState.CONNECTING, connectionLatency);
          
          resolve(this.websocket!);
        };
        
        this.websocket.onmessage = (event) => {
          this.handleMessage(event);
        };
        
        this.websocket.onerror = (error) => {
          console.error('WebSocket error:', error);
          this.clearConnectionTimeout();
          this.setConnectionState(ConnectionState.ERROR);
          const doubaoError = new DoubaoError({
            type: ErrorType.WEBSOCKET_ERROR,
            message: 'WebSocket connection failed',
            retryable: true
          });
          reject(doubaoError);
        };
        
        this.websocket.onclose = (event) => {
          console.log('WebSocket closed:', event.code, event.reason);
          this.handleConnectionClose(event);
        };
        
      } catch (error) {
        this.setConnectionState(ConnectionState.ERROR);
        const doubaoError = errorHandler.handleError(error, 'ConnectionManager.establishConnection');
        reject(doubaoError);
      }
    });
  }

  /**
   * Send audio data through the WebSocket connection
   */
  sendAudioData(audioData: ArrayBuffer): void {
    if (!this.websocket || this.websocket.readyState !== WebSocket.OPEN) {
      console.warn('Cannot send audio data: WebSocket not connected');
      return;
    }
    
    try {
      this.websocket.send(audioData);
      // Log message sent to monitoring
      monitoringService.logMessageSent('audio', audioData.byteLength);
    } catch (error) {
      console.error('Error sending audio data:', error);
      const doubaoError = new DoubaoError({
        type: ErrorType.WEBSOCKET_ERROR,
        message: 'Failed to send audio data',
        retryable: true
      });
      monitoringService.logError(doubaoError, 'ConnectionManager.sendAudioData');
      this.handleError(doubaoError);
    }
  }

  /**
   * Send control message through the WebSocket connection
   */
  sendMessage(message: any): void {
    if (!this.websocket || this.websocket.readyState !== WebSocket.OPEN) {
      console.warn('Cannot send message: WebSocket not connected');
      return;
    }
    
    try {
      const messageStr = JSON.stringify(message);
      this.websocket.send(messageStr);
      // Log message sent to monitoring
      monitoringService.logMessageSent('control', messageStr.length);
    } catch (error) {
      console.error('Error sending message:', error);
      const doubaoError = new DoubaoError({
        type: ErrorType.WEBSOCKET_ERROR,
        message: 'Failed to send message',
        retryable: true
      });
      monitoringService.logError(doubaoError, 'ConnectionManager.sendMessage');
      this.handleError(doubaoError);
    }
  }

  /**
   * Disconnect and cleanup resources
   */
  async disconnect(): Promise<void> {
    console.log('Disconnecting ConnectionManager...');
    
    // Clear any pending reconnection attempts
    this.clearReconnectTimer();
    this.clearConnectionTimeout();
    
    // Close WebSocket connection
    if (this.websocket) {
      this.websocket.onclose = null; // Prevent reconnection attempts
      this.websocket.onerror = null;
      this.websocket.onmessage = null;
      this.websocket.onopen = null;
      
      if (this.websocket.readyState === WebSocket.OPEN || 
          this.websocket.readyState === WebSocket.CONNECTING) {
        this.websocket.close(1000, 'Normal closure');
      }
      
      this.websocket = null;
    }
    
    this.setConnectionState(ConnectionState.DISCONNECTED);
    this.reconnectAttempts = 0;
    
    console.log('ConnectionManager disconnected and cleaned up');
  }

  /**
   * Get current connection state
   */
  getConnectionState(): ConnectionState {
    return this.connectionState;
  }

  /**
   * Set callback for connection state changes
   */
  setOnConnectionStateChange(callback: (state: ConnectionState) => void): void {
    this.onConnectionStateChange = callback;
  }

  /**
   * Set callback for received audio data
   */
  setOnAudioReceived(callback: (audioData: ArrayBuffer) => void): void {
    this.onAudioReceived = callback;
  }

  /**
   * Set callback for errors
   */
  setOnError(callback: (error: DoubaoError) => void): void {
    this.onError = callback;
  }

  /**
   * Handle incoming WebSocket messages
   */
  private handleMessage(event: MessageEvent): void {
    try {
      if (event.data instanceof ArrayBuffer) {
        // Handle audio response from Doubao API
        monitoringService.logMessageReceived('audio', event.data.byteLength);
        if (this.onAudioReceived) {
          this.onAudioReceived(event.data);
        }
      } else {
        // Handle JSON control messages
        const message = JSON.parse(event.data);
        monitoringService.logMessageReceived('control', event.data.length);
        this.handleControlMessage(message);
      }
    } catch (error) {
      console.error('Error handling WebSocket message:', error);
      const doubaoError = new DoubaoError({
        type: ErrorType.INVALID_RESPONSE,
        message: 'Failed to process incoming message',
        retryable: false
      });
      monitoringService.logError(doubaoError, 'ConnectionManager.handleMessage');
      this.handleError(doubaoError);
    }
  }

  /**
   * Handle control messages from the API
   */
  private handleControlMessage(message: any): void {
    switch (message.type) {
      case 'error':
        console.error('Doubao API error:', message.error);
        const doubaoError = new DoubaoError({
          type: ErrorType.INVALID_RESPONSE,
          message: message.error || 'API error',
          retryable: message.retryable !== false
        });
        this.handleError(doubaoError);
        break;
      case 'status':
        console.log('Doubao API status:', message.status);
        break;
      default:
        console.log('Unknown message type:', message.type);
    }
  }

  /**
   * Handle WebSocket connection close events
   */
  private handleConnectionClose(event: CloseEvent): void {
    this.clearConnectionTimeout();
    
    // Don't attempt reconnection if it was a normal closure (code 1000)
    if (event.code === 1000) {
      this.setConnectionState(ConnectionState.DISCONNECTED);
      return;
    }
    
    // Attempt reconnection if we haven't exceeded max attempts
    if (this.reconnectAttempts < this.config.maxReconnectAttempts) {
      this.attemptReconnection();
    } else {
      this.setConnectionState(ConnectionState.ERROR);
      const doubaoError = new DoubaoError({
        type: ErrorType.NETWORK_ERROR,
        message: 'Max reconnection attempts reached',
        retryable: false
      });
      this.handleError(doubaoError);
    }
  }

  /**
   * Attempt to reconnect with exponential backoff
   */
  private attemptReconnection(): void {
    if (this.connectionState === ConnectionState.RECONNECTING) {
      return; // Already attempting reconnection
    }
    
    this.reconnectAttempts++;
    this.setConnectionState(ConnectionState.RECONNECTING);
    
    // Calculate delay with exponential backoff
    const delay = this.config.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
    const maxDelay = 30000; // Cap at 30 seconds
    const actualDelay = Math.min(delay, maxDelay);
    
    console.log(`Attempting reconnection ${this.reconnectAttempts}/${this.config.maxReconnectAttempts} in ${actualDelay}ms`);
    
    this.reconnectTimer = setTimeout(async () => {
      try {
        await this.establishConnection(this.config.apiKey);
        console.log('Reconnection successful');
      } catch (error) {
        console.error('Reconnection failed:', error);
        
        if (this.reconnectAttempts >= this.config.maxReconnectAttempts) {
          this.setConnectionState(ConnectionState.ERROR);
          const doubaoError = new DoubaoError({
            type: ErrorType.NETWORK_ERROR,
            message: 'Failed to reconnect after maximum attempts',
            retryable: false
          });
          this.handleError(doubaoError);
        } else {
          // Try again
          this.attemptReconnection();
        }
      }
    }, actualDelay);
  }

  /**
   * Set connection state and notify listeners
   */
  private setConnectionState(state: ConnectionState): void {
    if (this.connectionState !== state) {
      this.connectionState = state;
      if (this.onConnectionStateChange) {
        this.onConnectionStateChange(state);
      }
    }
  }

  /**
   * Handle errors and notify listeners
   */
  private handleError(error: DoubaoError): void {
    // Log error to monitoring service
    monitoringService.logError(error, 'ConnectionManager');
    
    if (this.onError) {
      this.onError(error);
    }
  }

  /**
   * Clear reconnection timer
   */
  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  /**
   * Clear connection timeout
   */
  private clearConnectionTimeout(): void {
    if (this.connectionTimeout) {
      clearTimeout(this.connectionTimeout);
      this.connectionTimeout = null;
    }
  }

  /**
   * Cleanup all resources and timers
   */
  private cleanup(): void {
    this.clearReconnectTimer();
    this.clearConnectionTimeout();
    
    if (this.websocket) {
      this.websocket.onopen = null;
      this.websocket.onclose = null;
      this.websocket.onerror = null;
      this.websocket.onmessage = null;
      
      if (this.websocket.readyState === WebSocket.OPEN || 
          this.websocket.readyState === WebSocket.CONNECTING) {
        this.websocket.close();
      }
      
      this.websocket = null;
    }
  }
}