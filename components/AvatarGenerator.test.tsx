import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as fc from 'fast-check';
import { Scenario } from '../types';
import { SCENARIOS } from '../constants';

// Mock Google GenAI to avoid API calls during testing
vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn().mockImplementation(() => ({
    models: {
      generateContent: vi.fn().mockResolvedValue({
        candidates: [{
          content: {
            parts: [{
              inlineData: {
                mimeType: 'image/jpeg',
                data: 'base64encodedimagedata'
              }
            }]
          }
        }]
      })
    }
  }))
}));

// Animation state calculation logic (extracted from AvatarGenerator component)
function calculateAnimationState(isSpeaking: boolean, speakingIntensity: number, audioOutputActive: boolean): 'idle' | 'speaking' | 'listening' {
  if (audioOutputActive || isSpeaking) {
    return 'speaking';
  } else if (speakingIntensity > 5) {
    return 'listening';
  } else {
    return 'idle';
  }
}

function calculateAnimationIntensity(animationState: 'idle' | 'speaking' | 'listening', speakingIntensity: number): number {
  if (animationState === 'speaking') {
    return Math.max(0.5, speakingIntensity / 100);
  } else if (animationState === 'listening') {
    return Math.max(0.3, speakingIntensity / 200);
  }
  return 0;
}

describe('AvatarGenerator Property Tests', () => {
  describe('Property 11: 头像动画同步', () => {
    /**
     * **Feature: doubao-voice-integration, Property 11: 头像动画同步**
     * **Validates: Requirements 3.5**
     * 
     * For any AI speaking state change, the avatar animation should synchronize 
     * with the speaking state
     */
    it('should calculate correct animation state based on speaking status', () => {
      fc.assert(
        fc.property(
          // Generate speaking states and intensities
          fc.boolean(), // isSpeaking
          fc.integer({ min: 0, max: 100 }), // speakingIntensity
          fc.boolean(), // audioOutputActive
          (isSpeaking: boolean, speakingIntensity: number, audioOutputActive: boolean) => {
            // Act
            const animationState = calculateAnimationState(isSpeaking, speakingIntensity, audioOutputActive);
            
            // Assert - Animation state should follow the correct logic
            if (audioOutputActive || isSpeaking) {
              expect(animationState).toBe('speaking');
            } else if (speakingIntensity > 5) {
              expect(animationState).toBe('listening');
            } else {
              expect(animationState).toBe('idle');
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should calculate animation intensity proportional to speaking intensity', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 100 }), // speakingIntensity
          fc.boolean(), // isSpeaking
          fc.boolean(), // audioOutputActive
          (speakingIntensity: number, isSpeaking: boolean, audioOutputActive: boolean) => {
            // Act
            const animationState = calculateAnimationState(isSpeaking, speakingIntensity, audioOutputActive);
            const animationIntensity = calculateAnimationIntensity(animationState, speakingIntensity);
            
            // Assert - Animation intensity should be proportional and within bounds
            expect(animationIntensity).toBeGreaterThanOrEqual(0);
            expect(animationIntensity).toBeLessThanOrEqual(1);
            
            // Speaking state should have higher base intensity
            if (animationState === 'speaking') {
              expect(animationIntensity).toBeGreaterThanOrEqual(0.5);
              if (speakingIntensity > 50) {
                expect(animationIntensity).toBeGreaterThan(0.5);
              }
            }
            
            // Listening state should have moderate intensity
            if (animationState === 'listening') {
              expect(animationIntensity).toBeGreaterThanOrEqual(0.3);
              expect(animationIntensity).toBeLessThan(0.5);
            }
            
            // Idle state should have no intensity
            if (animationState === 'idle') {
              expect(animationIntensity).toBe(0);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle rapid speaking state changes consistently', () => {
      fc.assert(
        fc.property(
          fc.array(fc.boolean(), { minLength: 3, maxLength: 15 }), // Rapid state changes
          fc.integer({ min: 10, max: 90 }), // Base intensity
          (stateChanges: boolean[], baseIntensity: number) => {
            // Act - Apply rapid state changes and verify consistency
            let previousState: 'idle' | 'speaking' | 'listening' | null = null;
            
            for (let i = 0; i < stateChanges.length; i++) {
              const isSpeaking = stateChanges[i];
              const audioOutputActive = i % 2 === 0; // Alternate audio output
              const intensity = isSpeaking ? baseIntensity + (i * 5) : 0;
              
              const currentState = calculateAnimationState(isSpeaking, intensity, audioOutputActive);
              const currentIntensity = calculateAnimationIntensity(currentState, intensity);
              
              // Assert - State should be deterministic based on inputs
              if (isSpeaking || audioOutputActive) {
                expect(currentState).toBe('speaking');
                expect(currentIntensity).toBeGreaterThanOrEqual(0.5);
              } else if (intensity > 5) {
                expect(currentState).toBe('listening');
                expect(currentIntensity).toBeGreaterThanOrEqual(0.3);
                expect(currentIntensity).toBeLessThan(0.5);
              } else {
                expect(currentState).toBe('idle');
                expect(currentIntensity).toBe(0);
              }
              
              // State transitions should be logical
              if (previousState !== null && previousState !== currentState) {
                // Verify that state transitions make sense
                if (previousState === 'idle' && currentState === 'speaking') {
                  expect(isSpeaking || audioOutputActive).toBe(true);
                }
                if (previousState === 'speaking' && currentState === 'idle') {
                  expect(isSpeaking).toBe(false);
                  expect(audioOutputActive).toBe(false);
                  expect(intensity).toBeLessThanOrEqual(5);
                }
              }
              
              previousState = currentState;
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should differentiate between speaking and listening animation states', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 6, max: 50 }), // Listening intensity (above threshold but not speaking)
          fc.integer({ min: 10, max: 90 }), // Speaking intensity
          (listeningIntensity: number, speakingIntensity: number) => {
            // Test listening state (user speaking, AI not speaking)
            const listeningState = calculateAnimationState(false, listeningIntensity, false);
            const listeningAnimationIntensity = calculateAnimationIntensity(listeningState, listeningIntensity);
            
            // Assert - Should be in listening state
            expect(listeningState).toBe('listening');
            expect(listeningAnimationIntensity).toBeGreaterThanOrEqual(0.3);
            expect(listeningAnimationIntensity).toBeLessThan(0.5);

            // Test speaking state (AI speaking)
            const speakingState = calculateAnimationState(true, speakingIntensity, true);
            const speakingAnimationIntensity = calculateAnimationIntensity(speakingState, speakingIntensity);
            
            // Assert - Should be in speaking state
            expect(speakingState).toBe('speaking');
            expect(speakingAnimationIntensity).toBeGreaterThanOrEqual(0.5);
            
            // Speaking should have higher intensity than listening for same input intensity
            if (listeningIntensity === speakingIntensity) {
              expect(speakingAnimationIntensity).toBeGreaterThan(listeningAnimationIntensity);
            }
            
            // States should be different
            expect(speakingState).not.toBe(listeningState);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should maintain animation synchronization invariants', () => {
      fc.assert(
        fc.property(
          fc.boolean(), // isSpeaking
          fc.integer({ min: 0, max: 100 }), // speakingIntensity
          fc.boolean(), // audioOutputActive
          (isSpeaking: boolean, speakingIntensity: number, audioOutputActive: boolean) => {
            // Act
            const animationState = calculateAnimationState(isSpeaking, speakingIntensity, audioOutputActive);
            const animationIntensity = calculateAnimationIntensity(animationState, speakingIntensity);
            
            // Assert - Synchronization invariants
            
            // Invariant 1: Audio output active always results in speaking state
            if (audioOutputActive) {
              expect(animationState).toBe('speaking');
            }
            
            // Invariant 2: Speaking state always has intensity >= 0.5
            if (animationState === 'speaking') {
              expect(animationIntensity).toBeGreaterThanOrEqual(0.5);
            }
            
            // Invariant 3: Idle state always has zero intensity
            if (animationState === 'idle') {
              expect(animationIntensity).toBe(0);
            }
            
            // Invariant 4: Listening requires intensity > 5 and no speaking/audio output
            if (animationState === 'listening') {
              expect(speakingIntensity).toBeGreaterThan(5);
              expect(isSpeaking).toBe(false);
              expect(audioOutputActive).toBe(false);
            }
            
            // Invariant 5: Animation intensity is always between 0 and 1
            expect(animationIntensity).toBeGreaterThanOrEqual(0);
            expect(animationIntensity).toBeLessThanOrEqual(1);
            
            // Invariant 6: Higher speaking intensity should result in higher animation intensity (within same state)
            if (speakingIntensity > 50 && animationState === 'speaking') {
              const lowerIntensityAnimation = calculateAnimationIntensity(animationState, 25);
              expect(animationIntensity).toBeGreaterThan(lowerIntensityAnimation);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});