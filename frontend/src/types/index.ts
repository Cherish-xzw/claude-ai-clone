export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  created_at: string;
  edited_at?: string;
  tokens?: number;
  finish_reason?: string;
  images?: string[];
  parent_message_id?: string;
}

export interface Conversation {
  id: string;
  user_id: string;
  project_id?: string;
  title: string;
  model: string;
  created_at: string;
  updated_at: string;
  last_message_at: string;
  is_archived: boolean;
  is_pinned: boolean;
  is_deleted: boolean;
  settings?: ConversationSettings;
  token_count: number;
  message_count: number;
}

export interface ConversationSettings {
  temperature?: number;
  max_tokens?: number;
  top_p?: number;
}

export interface Project {
  id: string;
  user_id: string;
  name: string;
  description?: string;
  color: string;
  custom_instructions?: string;
  knowledge_base_path?: string;
  created_at: string;
  updated_at: string;
  is_archived: boolean;
  is_pinned: boolean;
}

export interface Artifact {
  id: string;
  message_id?: string;
  conversation_id: string;
  type: 'code' | 'html' | 'svg' | 'react' | 'mermaid' | 'text';
  title?: string;
  identifier?: string;
  language?: string;
  content: string;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface Model {
  id: string;
  name: string;
  contextWindow: number;
  inputPrice: number;
  outputPrice: number;
}

export interface Folder {
  id: string;
  user_id: string;
  project_id?: string;
  name: string;
  parent_folder_id?: string;
  created_at: string;
  position: number;
}

export interface UsageData {
  date: string;
  input: number;
  output: number;
  cost: number;
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'auto';
  fontSize: 'small' | 'medium' | 'large';
  messageDensity: 'compact' | 'comfortable' | 'spacious';
  codeTheme: string;
  temperature?: number;
}