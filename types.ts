export interface StreamConfig {
  sampleRate: number;
}

export interface LogMessage {
  role: 'user' | 'assistant' | 'system';
  text: string;
  timestamp: Date;
}

export enum AppState {
  IDLE = 'IDLE',
  CONNECTING = 'CONNECTING',
  ACTIVE = 'ACTIVE',
  ERROR = 'ERROR'
}
