export interface Scenario {
  id: string;
  title: string;
  description: string;
  icon: string;
  promptContext: string; // The setting description for the AI
  difficulty: 'Easy' | 'Medium' | 'Hard';
  category: string;
}

export interface DoubaoSystemInstruction {
  role: 'system';
  content: string;
  scenario_id: string;
  audio_settings?: {
    voice_style?: 'natural' | 'professional' | 'friendly';
    speaking_rate?: number; // 0.5 to 2.0
    pitch?: number; // -20 to 20
  };
}

export interface TeacherAvatar {
  imageUrl: string | null;
  loading: boolean;
}

export enum AppState {
  MENU = 'MENU',
  PRACTICE = 'PRACTICE',
}

export enum ConnectionStatus {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  ERROR = 'error'
}
