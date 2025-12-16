// System Instruction Generator for Doubao API
// Handles dynamic generation and validation of system instructions

import { Scenario, DoubaoSystemInstruction } from '../types';
import { DOUBAO_AUDIO_SETTINGS } from '../constants';

export class SystemInstructionGenerator {
  
  /**
   * Generate a Doubao-formatted system instruction from a scenario
   */
  static generateInstruction(scenario: Scenario): DoubaoSystemInstruction {
    if (!scenario) {
      throw new Error('Scenario is required to generate system instruction');
    }

    if (!scenario.id || !scenario.promptContext) {
      throw new Error('Scenario must have valid id and promptContext');
    }

    const audioSettings = DOUBAO_AUDIO_SETTINGS[scenario.id];
    if (!audioSettings) {
      console.warn(`No audio settings found for scenario: ${scenario.id}, using defaults`);
    }

    const instruction: DoubaoSystemInstruction = {
      role: 'system',
      content: this.enhancePromptForDoubao(scenario.promptContext, scenario),
      scenario_id: scenario.id,
      audio_settings: audioSettings || {
        voice_style: 'natural',
        speaking_rate: 1.0,
        pitch: 0
      }
    };

    return instruction;
  }

  /**
   * Enhance the prompt context with Doubao-specific instructions
   */
  private static enhancePromptForDoubao(promptContext: string, scenario: Scenario): string {
    const baseEnhancement = `
You are participating in an English conversation practice session. The user is learning English and wants to practice real-world scenarios.

${promptContext}

Important guidelines:
- Keep responses natural and conversational
- Speak at an appropriate pace for the scenario
- If the user makes grammar mistakes, gently correct them in a natural way
- Stay in character for the entire conversation
- Ask follow-up questions to keep the conversation flowing
- Use vocabulary appropriate for the scenario difficulty level (${scenario.difficulty})
- End responses with a question or prompt to continue the conversation
`;

    return baseEnhancement.trim();
  }

  /**
   * Validate a system instruction before sending
   */
  static validateInstruction(instruction: DoubaoSystemInstruction): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!instruction.role || instruction.role !== 'system') {
      errors.push('Instruction must have role "system"');
    }

    if (!instruction.content || instruction.content.trim().length === 0) {
      errors.push('Instruction content cannot be empty');
    }

    if (!instruction.scenario_id || instruction.scenario_id.trim().length === 0) {
      errors.push('Scenario ID is required');
    }

    if (instruction.content && instruction.content.length > 2000) {
      errors.push('Instruction content exceeds maximum length of 2000 characters');
    }

    if (instruction.audio_settings) {
      const { voice_style, speaking_rate, pitch } = instruction.audio_settings;
      
      if (voice_style && !['natural', 'professional', 'friendly'].includes(voice_style)) {
        errors.push('Invalid voice_style. Must be "natural", "professional", or "friendly"');
      }

      if (speaking_rate && (speaking_rate < 0.5 || speaking_rate > 2.0)) {
        errors.push('Speaking rate must be between 0.5 and 2.0');
      }

      if (pitch && (pitch < -20 || pitch > 20)) {
        errors.push('Pitch must be between -20 and 20');
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Format instruction for Doubao API transmission
   */
  static formatForAPI(instruction: DoubaoSystemInstruction): object {
    return {
      type: 'system_instruction',
      role: instruction.role,
      content: instruction.content,
      metadata: {
        scenario_id: instruction.scenario_id,
        audio_settings: instruction.audio_settings
      },
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Get all available scenarios with their generated instructions
   */
  static generateInstructionsForAllScenarios(scenarios: Scenario[]): Map<string, DoubaoSystemInstruction> {
    const instructionMap = new Map<string, DoubaoSystemInstruction>();
    
    for (const scenario of scenarios) {
      try {
        const instruction = this.generateInstruction(scenario);
        const validation = this.validateInstruction(instruction);
        
        if (validation.isValid) {
          instructionMap.set(scenario.id, instruction);
        } else {
          console.error(`Invalid instruction for scenario ${scenario.id}:`, validation.errors);
        }
      } catch (error) {
        console.error(`Failed to generate instruction for scenario ${scenario.id}:`, error);
      }
    }
    
    return instructionMap;
  }
}