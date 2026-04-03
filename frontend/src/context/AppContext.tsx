import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { Conversation, Message, Project, Model, Artifact, UserPreferences, Folder } from '../types';

interface AppContextType {
  // Conversations
  conversations: Conversation[];
  currentConversation: Conversation | null;
  loadConversations: () => Promise<void>;
  createConversation: (projectId?: string) => Promise<Conversation>;
  selectConversation: (id: string) => Promise<void>;
  updateConversation: (id: string, updates: Partial<Conversation>) => Promise<void>;
  deleteConversation: (id: string) => Promise<void>;

  // Messages
  messages: Message[];
  loadMessages: (conversationId: string) => Promise<void>;
  sendMessage: (content: string, images?: string[]) => Promise<void>;

  // Projects
  projects: Project[];
  currentProject: Project | null;
  loadProjects: () => Promise<void>;
  createProject: (name: string, description?: string) => Promise<Project>;
  selectProject: (project: Project | null) => void;

  // Models
  models: Model[];
  currentModel: string;
  setCurrentModel: (modelId: string) => void;

  // Artifacts
  artifacts: Artifact[];
  currentArtifact: Artifact | null;
  selectArtifact: (artifact: Artifact | null) => void;

  // Settings
  preferences: UserPreferences;
  customInstructions: string;
  updatePreferences: (prefs: Partial<UserPreferences>) => Promise<void>;
  updateCustomInstructions: (instructions: string) => Promise<void>;

  // UI State
  isLoading: boolean;
  isStreaming: boolean;
  error: string | null;

  // Folders
  folders: Folder[];
  loadFolders: () => Promise<void>;
}

const defaultPreferences: UserPreferences = {
  theme: 'light',
  fontSize: 'medium',
  messageDensity: 'comfortable',
  codeTheme: 'github'
};

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversation, setCurrentConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [currentProject, setCurrentProject] = useState<Project | null>(null);
  const [models, setModels] = useState<Model[]>([]);
  const [currentModel, setCurrentModel] = useState('claude-sonnet-4-5-20250929');
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [currentArtifact, setCurrentArtifact] = useState<Artifact | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(defaultPreferences);
  const [customInstructions, setCustomInstructions] = useState('');
  const [folders, setFolders] = useState<Folder[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load models on mount
  useEffect(() => {
    fetch('/api/claude/models')
      .then(res => res.json())
      .then(data => setModels(data.models))
      .catch(console.error);
  }, []);

  // Apply theme
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'dark' ||
        (preferences.theme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [preferences.theme]);

  // Load settings
  useEffect(() => {
    fetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        if (data.preferences) {
          setPreferences({ ...defaultPreferences, ...data.preferences });
        }
        if (data.custom_instructions) {
          setCustomInstructions(data.custom_instructions);
        }
      })
      .catch(console.error);
  }, []);

  const loadConversations = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (currentProject?.id) params.set('projectId', currentProject.id);

      const res = await fetch(`/api/conversations?${params}`);
      const data = await res.json();
      setConversations(data.conversations);
    } catch (err) {
      console.error('Failed to load conversations:', err);
    }
  }, [currentProject]);

  const createConversation = useCallback(async (projectId?: string): Promise<Conversation> => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: projectId || currentProject?.id,
          model: currentModel
        })
      });
      const data = await res.json();
      const conv = data.conversation;
      setConversations(prev => [conv, ...prev]);
      setCurrentConversation(conv);
      setMessages([]);
      setArtifacts([]);
      return conv;
    } finally {
      setIsLoading(false);
    }
  }, [currentProject, currentModel]);

  const selectConversation = useCallback(async (id: string) => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/conversations/${id}`);
      const data = await res.json();
      setCurrentConversation(data.conversation);
      setCurrentModel(data.conversation.model);

      // Load messages
      const messagesRes = await fetch(`/api/conversations/${id}/messages`);
      const messagesData = await messagesRes.json();
      setMessages(messagesData.messages);

      // Load artifacts
      const artifactsRes = await fetch(`/api/conversations/${id}/artifacts`);
      const artifactsData = await artifactsRes.json();
      setArtifacts(artifactsData.artifacts);
    } catch (err) {
      console.error('Failed to load conversation:', err);
      setError('Failed to load conversation');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const updateConversation = useCallback(async (id: string, updates: Partial<Conversation>) => {
    try {
      const res = await fetch(`/api/conversations/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      const data = await res.json();
      setConversations(prev => prev.map(c => c.id === id ? data.conversation : c));
      if (currentConversation?.id === id) {
        setCurrentConversation(data.conversation);
      }
    } catch (err) {
      console.error('Failed to update conversation:', err);
    }
  }, [currentConversation]);

  const deleteConversation = useCallback(async (id: string) => {
    try {
      await fetch(`/api/conversations/${id}`, { method: 'DELETE' });
      setConversations(prev => prev.filter(c => c.id !== id));
      if (currentConversation?.id === id) {
        setCurrentConversation(null);
        setMessages([]);
      }
    } catch (err) {
      console.error('Failed to delete conversation:', err);
    }
  }, [currentConversation]);

  const loadMessages = useCallback(async (conversationId: string) => {
    try {
      const res = await fetch(`/api/conversations/${conversationId}/messages`);
      const data = await res.json();
      setMessages(data.messages);
    } catch (err) {
      console.error('Failed to load messages:', err);
    }
  }, []);

  const sendMessage = useCallback(async (content: string, images?: string[]) => {
    if (!currentConversation) {
      const conv = await createConversation();
      await sendMessageToAPI(conv.id, content, images);
    } else {
      await sendMessageToAPI(currentConversation.id, content, images);
    }
  }, [currentConversation, createConversation]);

  const sendMessageToAPI = async (conversationId: string, content: string, images?: string[]) => {
    setIsStreaming(true);
    setError(null);

    // Add user message immediately
    const tempUserMessage: Message = {
      id: 'temp-' + Date.now(),
      conversation_id: conversationId,
      role: 'user',
      content,
      created_at: new Date().toISOString(),
      images
    };
    setMessages(prev => [...prev, tempUserMessage]);

    let reader: ReadableStreamDefaultReader | null = null;

    const stopGenerating = () => {
      if (reader) {
        reader.cancel();
        reader = null;
      }
      setIsStreaming(false);
      // Remove the temp assistant message if it exists
      setMessages(prev => prev.filter(m => !m.id.startsWith('temp-assistant-')));
      // Reload messages to get accurate state
      loadMessages(conversationId);
      loadConversations();
    };

    // Make stopGenerating available globally for the ChatArea component
    (window as any).__stopGenerating = stopGenerating;

    try {
      const res = await fetch(`/api/claude/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId, content, images })
      });

      if (!res.ok) {
        throw new Error('Failed to send message');
      }

      reader = res.body?.getReader() || null;
      const decoder = new TextDecoder();
      let fullContent = '';
      let currentAssistantMessage: Message | null = null;

      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));

              if (data.type === 'chunk') {
                fullContent += data.content;

                // Update or create assistant message
                if (!currentAssistantMessage) {
                  currentAssistantMessage = {
                    id: 'temp-assistant-' + Date.now(),
                    conversation_id: conversationId,
                    role: 'assistant',
                    content: fullContent,
                    created_at: new Date().toISOString()
                  };
                  setMessages(prev => [...prev, currentAssistantMessage!]);
                } else {
                  setMessages(prev => prev.map(m =>
                    m.id === currentAssistantMessage!.id
                      ? { ...m, content: fullContent }
                      : m
                  ));
                }
              } else if (data.type === 'done') {
                // Refresh messages to get proper data
                await loadMessages(conversationId);
                await loadConversations();
              }
            } catch (e) {
              // Skip invalid JSON
            }
          }
        }
      }
    } catch (err) {
      console.error('Failed to send message:', err);
      setError('Failed to send message. Please try again.');
    } finally {
      setIsStreaming(false);
    }
  };

  const loadProjects = useCallback(async () => {
    try {
      const res = await fetch('/api/projects');
      const data = await res.json();
      setProjects(data.projects);
    } catch (err) {
      console.error('Failed to load projects:', err);
    }
  }, []);

  const createProject = useCallback(async (name: string, description?: string): Promise<Project> => {
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description })
      });
      const data = await res.json();
      setProjects(prev => [data.project, ...prev]);
      return data.project;
    } catch (err) {
      console.error('Failed to create project:', err);
      throw err;
    }
  }, []);

  const selectProject = useCallback((project: Project | null) => {
    setCurrentProject(project);
  }, []);

  const updateCurrentModel = useCallback((modelId: string) => {
    setCurrentModel(modelId);
    if (currentConversation) {
      updateConversation(currentConversation.id, { model: modelId });
    }
  }, [currentConversation, updateConversation]);

  const selectArtifact = useCallback((artifact: Artifact | null) => {
    setCurrentArtifact(artifact);
  }, []);

  const updatePreferences = useCallback(async (prefs: Partial<UserPreferences>) => {
    const newPrefs = { ...preferences, ...prefs };
    try {
      await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferences: newPrefs })
      });
      setPreferences(newPrefs);
    } catch (err) {
      console.error('Failed to update preferences:', err);
    }
  }, [preferences]);

  const updateCustomInstructions = useCallback(async (instructions: string) => {
    try {
      await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ custom_instructions: instructions })
      });
      setCustomInstructions(instructions);
    } catch (err) {
      console.error('Failed to update custom instructions:', err);
    }
  }, []);

  const loadFolders = useCallback(async () => {
    try {
      const res = await fetch('/api/folders');
      const data = await res.json();
      setFolders(data.folders);
    } catch (err) {
      console.error('Failed to load folders:', err);
    }
  }, []);

  const value: AppContextType = {
    conversations,
    currentConversation,
    loadConversations,
    createConversation,
    selectConversation,
    updateConversation,
    deleteConversation,
    messages,
    loadMessages,
    sendMessage,
    projects,
    currentProject,
    loadProjects,
    createProject,
    selectProject,
    models,
    currentModel,
    setCurrentModel: updateCurrentModel,
    artifacts,
    currentArtifact,
    selectArtifact,
    preferences,
    customInstructions,
    updatePreferences,
    updateCustomInstructions,
    isLoading,
    isStreaming,
    error,
    folders,
    loadFolders
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
}