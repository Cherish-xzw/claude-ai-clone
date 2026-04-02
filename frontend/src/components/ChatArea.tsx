import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import MessageBubble from './MessageBubble';

export default function ChatArea() {
  const {
    currentConversation,
    messages,
    sendMessage,
    updateConversation,
    models,
    currentModel,
    setCurrentModel,
    isLoading,
    isStreaming,
    error
  } = useApp();

  const [input, setInput] = useState('');
  const [showModelSelector, setShowModelSelector] = useState(false);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editedTitle, setEditedTitle] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (currentConversation) {
      setEditedTitle(currentConversation.title);
    }
  }, [currentConversation]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isStreaming) return;

    const content = input.trim();
    setInput('');

    try {
      await sendMessage(content);
    } catch (err) {
      console.error('Failed to send message:', err);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);

    // Auto-resize textarea
    const textarea = e.target;
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 200) + 'px';
  };

  const handleTitleClick = () => {
    setIsEditingTitle(true);
  };

  const handleTitleSave = async () => {
    if (currentConversation && editedTitle.trim()) {
      await updateConversation(currentConversation.id, { title: editedTitle.trim() });
    }
    setIsEditingTitle(false);
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleTitleSave();
    } else if (e.key === 'Escape') {
      setIsEditingTitle(false);
      setEditedTitle(currentConversation?.title || '');
    }
  };

  const currentModelInfo = models.find(m => m.id === currentModel);

  if (!currentConversation) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-white dark:bg-claude-bg-dark p-8">
        <div className="text-center max-w-lg">
          <h1 className="text-3xl font-semibold mb-4">Welcome to Claude</h1>
          <p className="text-gray-600 dark:text-gray-400 mb-8">
            Start a conversation with Claude. You can ask questions, get help with coding, or explore new ideas.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
            {[
              'Help me write a function',
              'Explain this code',
              'Debug an issue',
              'Create a component'
            ].map((prompt, i) => (
              <button
                key={i}
                onClick={() => sendMessage(prompt)}
                className="p-3 bg-gray-100 dark:bg-gray-800 rounded-lg text-left text-sm hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 w-full max-w-2xl">
          <div className="relative">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="Send a message..."
              className="w-full p-4 pr-12 bg-gray-100 dark:bg-gray-800 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-claude-orange"
              rows={1}
            />
            <button
              onClick={handleSubmit}
              disabled={!input.trim() || isStreaming}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-claude-orange text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-claude-orange-hover transition-colors"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-white dark:bg-claude-bg-dark">
      {/* Header */}
      <div className="px-6 py-3 border-b border-claude-border dark:border-claude-border-dark flex items-center justify-between">
        <div className="flex items-center gap-3">
          {isEditingTitle ? (
            <input
              type="text"
              value={editedTitle}
              onChange={e => setEditedTitle(e.target.value)}
              onBlur={handleTitleSave}
              onKeyDown={handleTitleKeyDown}
              className="text-lg font-semibold bg-transparent border-b-2 border-claude-orange focus:outline-none"
              autoFocus
            />
          ) : (
            <h1
              onClick={handleTitleClick}
              className="text-lg font-semibold cursor-pointer hover:text-claude-orange"
            >
              {currentConversation.title}
            </h1>
          )}

          <div className="relative">
            <button
              onClick={() => setShowModelSelector(!showModelSelector)}
              className="flex items-center gap-2 px-3 py-1 bg-gray-100 dark:bg-gray-800 rounded-full text-sm hover:bg-gray-200 dark:hover:bg-gray-700"
            >
              <span className="text-gray-600 dark:text-gray-400">
                {currentModelInfo?.name || currentModel}
              </span>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {showModelSelector && (
              <div className="absolute top-full left-0 mt-1 bg-white dark:bg-gray-800 border border-claude-border dark:border-claude-border-dark rounded-lg shadow-lg z-10 min-w-[200px]">
                {models.map(model => (
                  <button
                    key={model.id}
                    onClick={() => {
                      setCurrentModel(model.id);
                      setShowModelSelector(false);
                    }}
                    className={`w-full text-left px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 ${
                      currentModel === model.id ? 'bg-gray-100 dark:bg-gray-700' : ''
                    }`}
                  >
                    <div className="font-medium">{model.name}</div>
                    <div className="text-xs text-gray-500">{model.contextWindow.toLocaleString()} context</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-3xl mx-auto space-y-6">
          {messages.map((message, index) => (
            <MessageBubble key={message.id} message={message} />
          ))}

          {isStreaming && (
            <div className="flex items-center gap-2 text-gray-500 p-4">
              <div className="typing-indicator flex gap-1">
                <span className="w-2 h-2 bg-gray-400 rounded-full"></span>
                <span className="w-2 h-2 bg-gray-400 rounded-full"></span>
                <span className="w-2 h-2 bg-gray-400 rounded-full"></span>
              </div>
              <span className="text-sm">Claude is thinking...</span>
            </div>
          )}

          {error && (
            <div className="p-4 bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg">
              {error}
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input Area */}
      <div className="px-6 pb-6">
        <div className="max-w-3xl mx-auto">
          <form onSubmit={handleSubmit}>
            <div className="relative">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder="Send a message..."
                className="w-full p-4 pr-12 bg-gray-100 dark:bg-gray-800 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-claude-orange"
                rows={1}
                disabled={isStreaming}
              />
              <button
                type="submit"
                disabled={!input.trim() || isStreaming}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-claude-orange text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-claude-orange-hover transition-colors"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </div>
            <div className="text-xs text-gray-500 mt-2 text-center">
              Claude can make mistakes. Consider checking important information.
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}