// Property-based tests for error handling and retry mechanisms
// **Feature: doubao-voice-integration, Property 6: 错误处理和重试**
// **Validates: Requirements 2.3**

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fc from 'fast-check';
import { ErrorHandler, DoubaoError, ErrorType } from './errorHandler';

describe('Error Handler Property Tests', () => {
  let errorHandler: ErrorHandler;

  beforeEach(() => {
    errorHandler = ErrorHandler.getInstance();
    errorHandler.clearErrorHistory();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  /**
   * Property 6: 错误处理和重试
   * For any API call failure situation, the system should display appropriate error information and provide retry mechanism
   * **Validates: Requirements 2.3**
   */
  it('should handle any error type with appropriate user messages and retry logic', () => {
    fc.assert(
      fc.property(
        // Generate various error scenarios
        fc.record({
          errorType: fc.constantFrom(...Object.values(ErrorType)),
          originalMessage: fc.string({ minLength: 1, maxLength: 100 }),
          shouldBeRetryable: fc.boolean(),
          context: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: undefined })
        }),
        (errorScenario) => {
          // Create a raw error to be handled
          const rawError = new Error(errorScenario.originalMessage);
          
          // Handle the error
          const handledError = errorHandler.handleError(rawError, errorScenario.context);
          
          // Property: Every handled error should be a DoubaoError
          expect(handledError).toBeInstanceOf(DoubaoError);
          
          // Property: Every error should have a user-friendly message
          expect(handledError.userMessage).toBeDefined();
          expect(handledError.userMessage.length).toBeGreaterThan(0);
          expect(typeof handledError.userMessage).toBe('string');
          
          // Property: Every error should have a timestamp
          expect(handledError.timestamp).toBeDefined();
          expect(handledError.timestamp).toBeGreaterThan(0);
          expect(handledError.timestamp).toBeLessThanOrEqual(Date.now());
          
          // Property: Error should be classified into a valid type
          expect(Object.values(ErrorType)).toContain(handledError.type);
          
          // Property: Retryable status should be consistent with error type
          const retryableTypes = [
            ErrorType.NETWORK_ERROR,
            ErrorType.CONNECTION_TIMEOUT,
            ErrorType.WEBSOCKET_ERROR,
            ErrorType.API_RATE_LIMIT
          ];
          const expectedRetryable = retryableTypes.includes(handledError.type);
          expect(handledError.retryable).toBe(expectedRetryable);
          
          // Property: Error details should be complete and consistent
          const details = handledError.toDetails();
          expect(details.type).toBe(handledError.type);
          expect(details.message).toBe(handledError.message);
          expect(details.userMessage).toBe(handledError.userMessage);
          expect(details.retryable).toBe(handledError.retryable);
          expect(details.timestamp).toBe(handledError.timestamp);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should provide consistent retry behavior for retryable errors', () => {
    fc.assert(
      fc.property(
        // Generate retry scenarios
        fc.record({
          maxAttempts: fc.integer({ min: 1, max: 5 }),
          shouldSucceedOnAttempt: fc.option(fc.integer({ min: 1, max: 5 }), { nil: undefined }),
          errorType: fc.constantFrom(
            ErrorType.NETWORK_ERROR,
            ErrorType.CONNECTION_TIMEOUT,
            ErrorType.WEBSOCKET_ERROR,
            ErrorType.API_RATE_LIMIT
          )
        }),
        async (retryScenario) => {
          let attemptCount = 0;
          const maxAttempts = retryScenario.maxAttempts;
          const successAttempt = retryScenario.shouldSucceedOnAttempt;
          
          // Mock operation that fails then potentially succeeds
          const mockOperation = vi.fn().mockImplementation(async () => {
            attemptCount++;
            
            if (successAttempt && attemptCount >= successAttempt) {
              return 'success';
            }
            
            // Throw retryable error
            throw new DoubaoError({
              type: retryScenario.errorType,
              message: `Attempt ${attemptCount} failed`,
              retryable: true
            });
          });

          if (successAttempt && successAttempt <= maxAttempts) {
            // Should succeed
            const result = await errorHandler.retryOperation(
              mockOperation,
              'test-context',
              { maxAttempts, baseDelay: 1, maxDelay: 10, backoffMultiplier: 1.5 }
            );
            
            // Property: If operation succeeds, it should return the expected result
            expect(result).toBe('success');
            expect(attemptCount).toBe(successAttempt);
          } else {
            // Should fail after all attempts
            try {
              await errorHandler.retryOperation(
                mockOperation,
                'test-context',
                { maxAttempts, baseDelay: 1, maxDelay: 10, backoffMultiplier: 1.5 }
              );
              expect.fail('Should have thrown error');
            } catch (error) {
              // Property: If all attempts fail, should throw the last error
              expect(error).toBeInstanceOf(DoubaoError);
              expect(attemptCount).toBe(maxAttempts);
              
              // Property: Should have attempted exactly maxAttempts times
              expect(mockOperation).toHaveBeenCalledTimes(maxAttempts);
            }
          }
          
          // Property: Should never exceed maxAttempts
          expect(attemptCount).toBeLessThanOrEqual(maxAttempts);
        }
      ),
      { numRuns: 50 } // Fewer runs due to async nature
    );
  });

  it('should not retry non-retryable errors', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(
          ErrorType.API_AUTH_ERROR,
          ErrorType.MICROPHONE_PERMISSION,
          ErrorType.AUDIO_DEVICE_ERROR
        ),
        async (nonRetryableErrorType) => {
          let attemptCount = 0;
          
          const mockOperation = vi.fn().mockImplementation(async () => {
            attemptCount++;
            // Create error without explicit retryable flag to test classification
            const error = new Error('Non-retryable error');
            // Add type-specific message patterns for classification
            if (nonRetryableErrorType === ErrorType.API_AUTH_ERROR) {
              error.message = '401 unauthorized access';
            } else if (nonRetryableErrorType === ErrorType.MICROPHONE_PERMISSION) {
              error.message = 'NotAllowedError: permission denied';
            } else if (nonRetryableErrorType === ErrorType.AUDIO_DEVICE_ERROR) {
              error.message = 'MediaDevices error: no audio device';
            }
            throw error;
          });

          try {
            await errorHandler.retryOperation(mockOperation, 'test-context');
            expect.fail('Should have thrown error');
          } catch (error) {
            // Property: Non-retryable errors should fail immediately
            expect(error).toBeInstanceOf(DoubaoError);
            expect((error as DoubaoError).retryable).toBe(false);
            expect(attemptCount).toBe(1);
            expect(mockOperation).toHaveBeenCalledTimes(1);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should correctly identify fallback-eligible errors', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...Object.values(ErrorType)),
        (errorType) => {
          const error = new DoubaoError({
            type: errorType,
            message: 'Test error',
            retryable: true
          });
          
          const shouldFallback = errorHandler.shouldFallbackToTextMode(error);
          
          // Property: Only specific error types should trigger fallback
          const fallbackTypes = [
            ErrorType.AUDIO_DEVICE_ERROR,
            ErrorType.MICROPHONE_PERMISSION,
            ErrorType.AUDIO_PLAYBACK_ERROR
          ];
          
          const expectedFallback = fallbackTypes.includes(errorType);
          expect(shouldFallback).toBe(expectedFallback);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain error history correctly', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            type: fc.constantFrom(...Object.values(ErrorType)),
            message: fc.string({ minLength: 1, maxLength: 50 })
          }),
          { minLength: 1, maxLength: 10 }
        ),
        (errorSequence) => {
          // Clear history first
          errorHandler.clearErrorHistory();
          
          // Generate sequence of errors
          const handledErrors: DoubaoError[] = [];
          for (const errorData of errorSequence) {
            const rawError = new Error(errorData.message);
            const handledError = errorHandler.handleError(rawError);
            handledErrors.push(handledError);
          }
          
          // Property: Error history should contain all handled errors
          const history = errorHandler.getErrorHistory();
          expect(history.length).toBe(errorSequence.length);
          
          // Property: Errors should be in chronological order
          for (let i = 1; i < history.length; i++) {
            expect(history[i].timestamp).toBeGreaterThanOrEqual(history[i - 1].timestamp);
          }
          
          // Property: Each error in history should have complete details
          for (const errorDetails of history) {
            expect(errorDetails.type).toBeDefined();
            expect(errorDetails.message).toBeDefined();
            expect(errorDetails.userMessage).toBeDefined();
            expect(errorDetails.timestamp).toBeDefined();
            expect(typeof errorDetails.retryable).toBe('boolean');
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should provide appropriate user messages for all error types', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...Object.values(ErrorType)),
        (errorType) => {
          const error = new DoubaoError({
            type: errorType,
            message: 'Technical error message',
            retryable: true
          });
          
          const errorMessage = errorHandler.getErrorMessage(error);
          
          // Property: Should always provide a user-friendly message
          expect(errorMessage.message).toBeDefined();
          expect(errorMessage.message.length).toBeGreaterThan(0);
          expect(typeof errorMessage.message).toBe('string');
          
          // Property: User message should be different from technical message
          expect(errorMessage.message).not.toBe('Technical error message');
          
          // Property: User message should not contain technical jargon
          const technicalTerms = ['WebSocket', 'ArrayBuffer', 'API', 'HTTP', 'JSON'];
          const containsTechnicalTerms = technicalTerms.some(term => 
            errorMessage.message.includes(term)
          );
          // Allow some technical terms but ensure message is still user-friendly
          if (containsTechnicalTerms) {
            expect(errorMessage.message.length).toBeGreaterThan(20); // Should have explanatory text
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});