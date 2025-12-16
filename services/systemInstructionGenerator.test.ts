import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { SystemInstructionGenerator } from './systemInstructionGenerator';
import { Scenario, DoubaoSystemInstruction } from '../types';
import { SCENARIOS } from '../constants';

describe('SystemInstructionGenerator Property Tests', () => {
  
  describe('Property 5: 系统指令发送', () => {
    /**
     * **Feature: doubao-voice-integration, Property 5: 系统指令发送**
     * **Validates: Requirements 2.2**
     * 
     * For any scenario configuration, when establishing a connection, 
     * the system should send the correct system instruction to the Doubao API
     */
    it('should generate valid system instructions for any scenario configuration', () => {
      fc.assert(
        fc.property(
          // Generate scenarios using the existing SCENARIOS as a base and variations
          fc.oneof(
            // Use existing scenarios
            fc.constantFrom(...SCENARIOS),
            // Generate synthetic scenarios with valid structure
            fc.record({
              id: fc.string({ minLength: 1, maxLength: 50 }).filter(s => /^[a-zA-Z0-9_-]+$/.test(s)),
              title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
              description: fc.string({ minLength: 1, maxLength: 200 }).filter(s => s.trim().length > 0),
              icon: fc.constantFrom('☕', '🍔', '💪', '🛒', '🏨', '💼', '🎯', '📚'),
              promptContext: fc.string({ minLength: 10, maxLength: 500 }).filter(s => s.trim().length > 0),
              difficulty: fc.constantFrom('Easy', 'Medium', 'Hard'),
              category: fc.constantFrom('Daily Life', 'Work', 'Travel', 'Hobbies', 'Education')
            })
          ),
          (scenario: Scenario) => {
            // Act - generate system instruction
            const instruction = SystemInstructionGenerator.generateInstruction(scenario);
            
            // Assert - instruction should be properly formatted for Doubao API
            expect(instruction).toBeDefined();
            expect(instruction.role).toBe('system');
            expect(instruction.content).toBeDefined();
            expect(instruction.content.length).toBeGreaterThan(0);
            expect(instruction.scenario_id).toBe(scenario.id);
            
            // Content should include the original prompt context
            expect(instruction.content).toContain(scenario.promptContext);
            
            // Audio settings should be present and valid
            if (instruction.audio_settings) {
              const { voice_style, speaking_rate, pitch } = instruction.audio_settings;
              
              if (voice_style) {
                expect(['natural', 'professional', 'friendly']).toContain(voice_style);
              }
              
              if (speaking_rate) {
                expect(speaking_rate).toBeGreaterThanOrEqual(0.5);
                expect(speaking_rate).toBeLessThanOrEqual(2.0);
              }
              
              if (pitch) {
                expect(pitch).toBeGreaterThanOrEqual(-20);
                expect(pitch).toBeLessThanOrEqual(20);
              }
            }
            
            // Validate the instruction
            const validation = SystemInstructionGenerator.validateInstruction(instruction);
            expect(validation.isValid).toBe(true);
            expect(validation.errors).toHaveLength(0);
          }
        ),
        { numRuns: 100 } // Run 100 iterations as specified in design document
      );
    });

    it('should format instructions correctly for API transmission', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...SCENARIOS),
          (scenario: Scenario) => {
            // Arrange - generate instruction
            const instruction = SystemInstructionGenerator.generateInstruction(scenario);
            
            // Act - format for API
            const apiMessage = SystemInstructionGenerator.formatForAPI(instruction);
            
            // Assert - API message should have correct structure
            expect(apiMessage).toHaveProperty('type', 'system_instruction');
            expect(apiMessage).toHaveProperty('role', 'system');
            expect(apiMessage).toHaveProperty('content');
            expect(apiMessage).toHaveProperty('metadata');
            expect(apiMessage).toHaveProperty('timestamp');
            
            // Metadata should contain scenario info
            const metadata = (apiMessage as any).metadata;
            expect(metadata).toHaveProperty('scenario_id', scenario.id);
            expect(metadata).toHaveProperty('audio_settings');
            
            // Timestamp should be valid ISO string
            const timestamp = (apiMessage as any).timestamp;
            expect(() => new Date(timestamp)).not.toThrow();
            expect(new Date(timestamp).toISOString()).toBe(timestamp);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle scenario updates correctly', () => {
      fc.assert(
        fc.property(
          // Generate pairs of different scenarios
          fc.tuple(
            fc.constantFrom(...SCENARIOS),
            fc.constantFrom(...SCENARIOS)
          ).filter(([s1, s2]) => s1.id !== s2.id), // Ensure they're different scenarios
          ([initialScenario, updatedScenario]: [Scenario, Scenario]) => {
            // Act - generate instructions for both scenarios
            const initialInstruction = SystemInstructionGenerator.generateInstruction(initialScenario);
            const updatedInstruction = SystemInstructionGenerator.generateInstruction(updatedScenario);
            
            // Assert - instructions should be different and scenario-specific
            expect(initialInstruction.scenario_id).toBe(initialScenario.id);
            expect(updatedInstruction.scenario_id).toBe(updatedScenario.id);
            
            // Content should be different (unless scenarios have identical prompts)
            if (initialScenario.promptContext !== updatedScenario.promptContext) {
              expect(initialInstruction.content).not.toBe(updatedInstruction.content);
            }
            
            // Both should be valid
            const initialValidation = SystemInstructionGenerator.validateInstruction(initialInstruction);
            const updatedValidation = SystemInstructionGenerator.validateInstruction(updatedInstruction);
            
            expect(initialValidation.isValid).toBe(true);
            expect(updatedValidation.isValid).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should reject invalid scenarios with appropriate error messages', () => {
      fc.assert(
        fc.property(
          // Generate invalid scenarios
          fc.oneof(
            // Missing id
            fc.record({
              id: fc.constant(''),
              title: fc.string({ minLength: 1 }),
              description: fc.string({ minLength: 1 }),
              icon: fc.string({ minLength: 1 }),
              promptContext: fc.string({ minLength: 1 }),
              difficulty: fc.constantFrom('Easy', 'Medium', 'Hard'),
              category: fc.string({ minLength: 1 })
            }),
            // Missing promptContext
            fc.record({
              id: fc.string({ minLength: 1 }),
              title: fc.string({ minLength: 1 }),
              description: fc.string({ minLength: 1 }),
              icon: fc.string({ minLength: 1 }),
              promptContext: fc.constant(''),
              difficulty: fc.constantFrom('Easy', 'Medium', 'Hard'),
              category: fc.string({ minLength: 1 })
            }),
            // Null scenario
            fc.constant(null)
          ),
          (invalidScenario: Scenario | null) => {
            // Act & Assert - should throw appropriate error
            expect(() => {
              SystemInstructionGenerator.generateInstruction(invalidScenario as any);
            }).toThrow();
          }
        ),
        { numRuns: 50 } // Fewer runs for error cases
      );
    });

    it('should generate instructions for all predefined scenarios', () => {
      // Act - generate instructions for all scenarios
      const instructionMap = SystemInstructionGenerator.generateInstructionsForAllScenarios(SCENARIOS);
      
      // Assert - should have instructions for all scenarios
      expect(instructionMap.size).toBe(SCENARIOS.length);
      
      // Each scenario should have a valid instruction
      SCENARIOS.forEach(scenario => {
        expect(instructionMap.has(scenario.id)).toBe(true);
        
        const instruction = instructionMap.get(scenario.id);
        expect(instruction).toBeDefined();
        
        if (instruction) {
          expect(instruction.scenario_id).toBe(scenario.id);
          expect(instruction.role).toBe('system');
          expect(instruction.content.length).toBeGreaterThan(0);
          
          // Validate the instruction
          const validation = SystemInstructionGenerator.validateInstruction(instruction);
          expect(validation.isValid).toBe(true);
        }
      });
    });

    it('should maintain instruction consistency for the same scenario', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...SCENARIOS),
          (scenario: Scenario) => {
            // Act - generate instruction multiple times
            const instruction1 = SystemInstructionGenerator.generateInstruction(scenario);
            const instruction2 = SystemInstructionGenerator.generateInstruction(scenario);
            
            // Assert - should be identical (deterministic generation)
            expect(instruction1.role).toBe(instruction2.role);
            expect(instruction1.content).toBe(instruction2.content);
            expect(instruction1.scenario_id).toBe(instruction2.scenario_id);
            
            // Audio settings should be the same
            expect(instruction1.audio_settings).toEqual(instruction2.audio_settings);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});