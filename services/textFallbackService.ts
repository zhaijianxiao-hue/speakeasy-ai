// TextFallbackService - Provides text-based conversation fallback when audio fails
// Implements a degraded mode using text input/output when audio systems are unavailable

import { Scenario, DoubaoSystemInstruction } from '../types';
import { SystemInstructionGenerator } from './systemInstructionGenerator';
import { DoubaoError, ErrorType, errorHandler } from './errorHandler';

export interface TextMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export interface TextFallbackConfig {
  apiEndpoint: string;
  apiKey: string;
  model: string;
  maxMessages: number;
}

export class TextFallbackService {
  private config: TextFallbackConfig;
  private messages: TextMessage[] = [];
  private currentScenario: Scenario | null = null;
  private isActive: boolean = false;
  private onMessageReceived: ((message: TextMessage) => void) | null = null;
  private onError: ((error: DoubaoError) => void) | null = null;

  constructor(config: TextFallbackConfig) {
    this.config = config;
  }

  /**
   * Initialize text fallback mode with scenario
   */
  async initialize(scenario: Scenario): Promise<void> {
    try {
      this.currentScenario = scenario;
      this.messages = [];
      
      // Generate system instruction for text mode
      const instruction = SystemInstructionGenerator.generateInstruction(scenario);
      const validation = SystemInstructionGenerator.validateInstruction(instruction);
      
      if (!validation.isValid) {
        throw new DoubaoError({
          type: ErrorType.INVALID_RESPONSE,
          message: `Invalid system instruction: ${validation.errors.join(', ')}`,
          retryable: false
        });
      }

      // Add system message
      this.addMessage({
        id: this.generateMessageId(),
        role: 'assistant',
        content: `Text mode activated for "${scenario.title}". ${instruction.content}\n\nI'm ready to help you practice! Please type your message below.`,
        timestamp: Date.now()
      });

      this.isActive = true;
      console.log(`Text fallback mode initialized for scenario: ${scenario.title}`);
      
    } catch (error) {
      const doubaoError = errorHandler.handleError(error, 'TextFallbackService.initialize');
      if (this.onError) {
        this.onError(doubaoError);
      }
      throw doubaoError;
    }
  }

  /**
   * Send user message and get AI response
   */
  async sendMessage(userMessage: string): Promise<TextMessage> {
    if (!this.isActive || !this.currentScenario) {
      throw new DoubaoError({
        type: ErrorType.INVALID_RESPONSE,
        message: 'Text fallback service not initialized',
        retryable: false
      });
    }

    try {
      // Add user message
      const userMsg = this.addMessage({
        id: this.generateMessageId(),
        role: 'user',
        content: userMessage.trim(),
        timestamp: Date.now()
      });

      // Get AI response using retry mechanism
      const aiResponse = await errorHandler.retryOperation(
        () => this.getAIResponse(userMessage),
        'TextFallbackService.sendMessage'
      );

      // Add AI response
      const aiMsg = this.addMessage({
        id: this.generateMessageId(),
        role: 'assistant',
        content: aiResponse,
        timestamp: Date.now()
      });

      return aiMsg;

    } catch (error) {
      const doubaoError = errorHandler.handleError(error, 'TextFallbackService.sendMessage');
      if (this.onError) {
        this.onError(doubaoError);
      }
      throw doubaoError;
    }
  }

  /**
   * Get conversation history
   */
  getMessages(): TextMessage[] {
    return [...this.messages];
  }

  /**
   * Clear conversation history
   */
  clearMessages(): void {
    this.messages = [];
  }

  /**
   * Check if service is active
   */
  isServiceActive(): boolean {
    return this.isActive;
  }

  /**
   * Get current scenario
   */
  getCurrentScenario(): Scenario | null {
    return this.currentScenario;
  }

  /**
   * Set callback for new messages
   */
  setOnMessageReceived(callback: (message: TextMessage) => void): void {
    this.onMessageReceived = callback;
  }

  /**
   * Set callback for errors
   */
  setOnError(callback: (error: DoubaoError) => void): void {
    this.onError = callback;
  }

  /**
   * Deactivate text fallback service
   */
  deactivate(): void {
    this.isActive = false;
    this.currentScenario = null;
    this.messages = [];
    console.log('Text fallback service deactivated');
  }

  /**
   * Get AI response from Doubao API (text mode)
   */
  private async getAIResponse(userMessage: string): Promise<string> {
    const requestBody = {
      model: this.config.model,
      messages: this.buildMessageHistory(userMessage),
      max_tokens: 500,
      temperature: 0.7,
      stream: false
    };

    const response = await fetch(this.config.apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.config.apiKey}`
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      if (response.status === 401) {
        throw new DoubaoError({
          type: ErrorType.API_AUTH_ERROR,
          message: 'API authentication failed',
          retryable: false
        });
      } else if (response.status === 429) {
        throw new DoubaoError({
          type: ErrorType.API_RATE_LIMIT,
          message: 'API rate limit exceeded',
          retryable: true
        });
      } else {
        throw new DoubaoError({
          type: ErrorType.NETWORK_ERROR,
          message: `API request failed: ${response.status} ${response.statusText}`,
          retryable: true
        });
      }
    }

    const data = await response.json();
    
    if (!data.choices || !data.choices[0] || !data.choices[0].message) {
      throw new DoubaoError({
        type: ErrorType.INVALID_RESPONSE,
        message: 'Invalid response format from API',
        retryable: true
      });
    }

    return data.choices[0].message.content.trim();
  }

  /**
   * Build message history for API request
   */
  private buildMessageHistory(currentMessage: string): any[] {
    const systemInstruction = this.currentScenario 
      ? SystemInstructionGenerator.generateInstruction(this.currentScenario)
      : null;

    const messages: any[] = [];

    // Add system instruction
    if (systemInstruction) {
      messages.push({
        role: 'system',
        content: systemInstruction.content + '\n\nNote: This is text-only mode. Provide helpful responses as if speaking to the user.'
      });
    }

    // Add recent conversation history (last 10 messages to stay within token limits)
    const recentMessages = this.messages.slice(-10);
    for (const msg of recentMessages) {
      if (msg.role !== 'assistant' || !msg.content.includes('Text mode activated')) {
        messages.push({
          role: msg.role,
          content: msg.content
        });
      }
    }

    // Add current user message
    messages.push({
      role: 'user',
      content: currentMessage
    });

    return messages;
  }

  /**
   * Add message to conversation history
   */
  private addMessage(message: TextMessage): TextMessage {
    this.messages.push(message);
    
    // Limit message history to prevent memory issues
    if (this.messages.length > this.config.maxMessages) {
      this.messages = this.messages.slice(-this.config.maxMessages);
    }

    // Notify callback
    if (this.onMessageReceived) {
      this.onMessageReceived(message);
    }

    return message;
  }

  /**
   * Generate unique message ID
   */
  private generateMessageId(): string {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}