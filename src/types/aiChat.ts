export type AiChatMessageRole = 'user' | 'assistant';

export type AiChatMessageFeedback = 'like' | 'dislike' | null;

export type AiChatPollutantCode = 'pm2_5' | 'pm10' | 'no2' | 'o3' | 'so2' | 'co';

export const AI_CHAT_US_AQI_CATEGORY_LABELS = [
  'Good',
  'Moderate',
  'Unhealthy for Sensitive Groups',
  'Unhealthy',
  'Very Unhealthy',
  'Hazardous',
] as const;

export const AI_CHAT_EUROPEAN_AQI_CATEGORY_LABELS = [
  'Good',
  'Fair',
  'Moderate',
  'Poor',
  'Very Poor',
  'Extremely Poor',
] as const;

export type AiChatUsAqiCategory =
  (typeof AI_CHAT_US_AQI_CATEGORY_LABELS)[number];
export type AiChatEuropeanAqiCategory =
  (typeof AI_CHAT_EUROPEAN_AQI_CATEGORY_LABELS)[number];

export interface AiChatAqiContext {
  locationLabel?: string;
  indices: {
    usAqi: {
      value: number | null;
      category: AiChatUsAqiCategory | null;
      unit: 'USAQI';
    };
    europeanAqi: {
      value: number | null;
      category: AiChatEuropeanAqiCategory | null;
      unit: 'EAQI';
    };
  };
  pollutants: Array<{
    code: AiChatPollutantCode;
    value: number;
    unit: string;
  }>;
  timestamp: string | null;
  timezone: string;
  source: 'Open-Meteo Air Quality API (Atmospheric Model)';
  dataType: 'model_estimate';
}

export interface AiChatMessage {
  id: string;
  role: AiChatMessageRole;
  content: string;
  timestamp: string;
  feedback: AiChatMessageFeedback;
}

export interface AiConversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
  pinnedAt: string | null;
  messages: AiChatMessage[];
}

export interface AiConversationStore {
  schemaVersion: 1;
  conversations: AiConversation[];
  activeConversationId: string | null;
}

export type AiConversationStorageError =
  | 'unavailable'
  | 'invalid_json'
  | 'invalid_data'
  | 'unsupported_version'
  | 'read_failed'
  | 'write_failed';
