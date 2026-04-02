import React, { useState } from 'react';
import { useApp } from '../context/AppContext';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type Tab = 'appearance' | 'chat' | 'instructions' | 'advanced';

export default function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const { preferences, customInstructions, updatePreferences, updateCustomInstructions } = useApp();
  const [activeTab, setActiveTab] = useState<Tab>('appearance');
  const [localInstructions, setLocalInstructions] = useState(customInstructions);

  if (!isOpen) return null;

  const handleSaveInstructions = async () => {
    await updateCustomInstructions(localInstructions);
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: 'appearance', label: 'Appearance' },
    { id: 'chat', label: 'Chat' },
    { id: 'instructions', label: 'Custom Instructions' },
    { id: 'advanced', label: 'Advanced' }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative bg-white dark:bg-claude-surface-dark rounded-xl shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-claude-border dark:border-claude-border-dark flex items-center justify-between">
          <h2 className="text-xl font-semibold">Settings</h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 py-2 border-b border-claude-border dark:border-claude-border-dark flex gap-4">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-claude-orange text-claude-orange'
                  : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'appearance' && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium mb-2">Theme</label>
                <div className="flex gap-3">
                  {(['light', 'dark', 'auto'] as const).map(theme => (
                    <button
                      key={theme}
                      onClick={() => updatePreferences({ theme })}
                      className={`px-4 py-2 rounded-lg border-2 transition-colors ${
                        preferences.theme === theme
                          ? 'border-claude-orange bg-orange-50 dark:bg-orange-900/20'
                          : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'
                      }`}
                    >
                      {theme.charAt(0).toUpperCase() + theme.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Font Size</label>
                <div className="flex gap-3">
                  {(['small', 'medium', 'large'] as const).map(size => (
                    <button
                      key={size}
                      onClick={() => updatePreferences({ fontSize: size })}
                      className={`px-4 py-2 rounded-lg border-2 transition-colors ${
                        preferences.fontSize === size
                          ? 'border-claude-orange bg-orange-50 dark:bg-orange-900/20'
                          : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'
                      }`}
                    >
                      {size.charAt(0).toUpperCase() + size.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'chat' && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium mb-2">Message Density</label>
                <div className="flex gap-3">
                  {(['compact', 'comfortable', 'spacious'] as const).map(density => (
                    <button
                      key={density}
                      onClick={() => updatePreferences({ messageDensity: density })}
                      className={`px-4 py-2 rounded-lg border-2 transition-colors ${
                        preferences.messageDensity === density
                          ? 'border-claude-orange bg-orange-50 dark:bg-orange-900/20'
                          : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'
                      }`}
                    >
                      {density.charAt(0).toUpperCase() + density.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Code Theme</label>
                <select
                  value={preferences.codeTheme}
                  onChange={e => updatePreferences({ codeTheme: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-100 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700"
                >
                  <option value="github">GitHub</option>
                  <option value="monokai">Monokai</option>
                  <option value="dracula">Dracula</option>
                  <option value="solarized">Solarized</option>
                </select>
              </div>
            </div>
          )}

          {activeTab === 'instructions' && (
            <div className="space-y-4">
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Custom instructions let you customize how Claude responds. These instructions will be included in the system prompt for all conversations.
              </p>
              <textarea
                value={localInstructions}
                onChange={e => setLocalInstructions(e.target.value)}
                placeholder="Enter custom instructions for Claude..."
                className="w-full h-48 p-3 bg-gray-100 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 resize-none focus:outline-none focus:ring-2 focus:ring-claude-orange"
              />
              <button
                onClick={handleSaveInstructions}
                className="px-4 py-2 bg-claude-orange text-white rounded-lg hover:bg-claude-orange-hover transition-colors"
              >
                Save Instructions
              </button>
            </div>
          )}

          {activeTab === 'advanced' && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium mb-2">API Key</label>
                <input
                  type="password"
                  placeholder="Enter your Anthropic API key..."
                  className="w-full px-3 py-2 bg-gray-100 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 focus:outline-none focus:ring-2 focus:ring-claude-orange"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Your API key is stored locally and never sent to our servers.
                </p>
              </div>

              <div>
                <h3 className="text-sm font-medium mb-2">Data Management</h3>
                <div className="flex gap-3">
                  <button className="px-4 py-2 bg-gray-100 dark:bg-gray-800 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700">
                    Export Data
                  </button>
                  <button className="px-4 py-2 bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg hover:bg-red-200 dark:hover:bg-red-900/30">
                    Clear All Data
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}