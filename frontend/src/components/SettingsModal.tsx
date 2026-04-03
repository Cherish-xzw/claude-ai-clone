import { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type Tab = 'appearance' | 'chat' | 'instructions' | 'usage' | 'advanced';

export default function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const { preferences, customInstructions, updatePreferences, updateCustomInstructions } = useApp();
  const [activeTab, setActiveTab] = useState<Tab>('appearance');
  const [localInstructions, setLocalInstructions] = useState(customInstructions);
  const [temperature, setTemperature] = useState(1.0);
  const [usageData, setUsageData] = useState<{ date: string; input: number; output: number; cost: number }[]>([]);
  const [monthlyUsage, setMonthlyUsage] = useState<{ month: string; input: number; output: number; cost: number }[]>([]);
  const [loadingUsage, setLoadingUsage] = useState(false);

  useEffect(() => {
    setLocalInstructions(customInstructions);
  }, [customInstructions]);

  useEffect(() => {
    if (activeTab === 'usage') {
      loadUsageData();
    }
  }, [activeTab]);

  const loadUsageData = async () => {
    setLoadingUsage(true);
    try {
      const [dailyRes, monthlyRes] = await Promise.all([
        fetch('/api/usage/daily'),
        fetch('/api/usage/monthly')
      ]);
      const dailyData = await dailyRes.json();
      const monthlyData = await monthlyRes.json();
      setUsageData(dailyData.usage || []);
      setMonthlyUsage(monthlyData.usage || []);
    } catch (err) {
      console.error('Failed to load usage data:', err);
    } finally {
      setLoadingUsage(false);
    }
  };

  if (!isOpen) return null;

  const handleSaveInstructions = async () => {
    await updateCustomInstructions(localInstructions);
  };

  const handleTemperatureChange = async (value: number) => {
    setTemperature(value);
    await updatePreferences({ temperature: value });
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: 'appearance', label: 'Appearance' },
    { id: 'chat', label: 'Chat' },
    { id: 'instructions', label: 'Instructions' },
    { id: 'usage', label: 'Usage' },
    { id: 'advanced', label: 'Advanced' }
  ];

  const totalCost = monthlyUsage.reduce((sum, u) => sum + (u.cost || 0), 0);
  const totalInputTokens = monthlyUsage.reduce((sum, u) => sum + (u.input || 0), 0);
  const totalOutputTokens = monthlyUsage.reduce((sum, u) => sum + (u.output || 0), 0);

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
        <div className="px-6 py-2 border-b border-claude-border dark:border-claude-border-dark flex gap-4 overflow-x-auto">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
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

              <div>
                <label className="block text-sm font-medium mb-2">
                  Temperature: {temperature.toFixed(1)}
                </label>
                <input
                  type="range"
                  min="0"
                  max="2"
                  step="0.1"
                  value={temperature}
                  onChange={e => handleTemperatureChange(parseFloat(e.target.value))}
                  className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer"
                />
                <div className="flex justify-between text-xs text-gray-500 mt-1">
                  <span>Precise</span>
                  <span>Balanced</span>
                  <span>Creative</span>
                </div>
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

          {activeTab === 'usage' && (
            <div className="space-y-6">
              {/* Summary Cards */}
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-gray-100 dark:bg-gray-800 rounded-lg p-4">
                  <div className="text-2xl font-bold text-claude-orange">${totalCost.toFixed(4)}</div>
                  <div className="text-sm text-gray-500">Total Cost (30d)</div>
                </div>
                <div className="bg-gray-100 dark:bg-gray-800 rounded-lg p-4">
                  <div className="text-2xl font-bold">{totalInputTokens.toLocaleString()}</div>
                  <div className="text-sm text-gray-500">Input Tokens</div>
                </div>
                <div className="bg-gray-100 dark:bg-gray-800 rounded-lg p-4">
                  <div className="text-2xl font-bold">{totalOutputTokens.toLocaleString()}</div>
                  <div className="text-sm text-gray-500">Output Tokens</div>
                </div>
              </div>

              {/* Monthly Breakdown */}
              <div>
                <h3 className="text-sm font-medium mb-3">Monthly Usage</h3>
                {loadingUsage ? (
                  <div className="text-center py-8 text-gray-500">Loading...</div>
                ) : monthlyUsage.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">No usage data yet</div>
                ) : (
                  <div className="space-y-2">
                    {monthlyUsage.map((u) => (
                      <div key={u.month} className="flex items-center justify-between p-3 bg-gray-100 dark:bg-gray-800 rounded-lg">
                        <span className="font-medium">{u.month}</span>
                        <div className="text-sm text-gray-500">
                          {u.input?.toLocaleString()} in / {u.output?.toLocaleString()} out
                          <span className="ml-2 text-claude-orange font-medium">${u.cost?.toFixed(4)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Daily Breakdown */}
              {usageData.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium mb-3">Daily Usage (Last 7 Days)</h3>
                  <div className="space-y-2">
                    {usageData.slice(0, 7).map((u) => (
                      <div key={u.date} className="flex items-center justify-between p-2 bg-gray-100 dark:bg-gray-800 rounded-lg text-sm">
                        <span>{u.date}</span>
                        <div className="text-gray-500">
                          {u.input?.toLocaleString()} in / {u.output?.toLocaleString()} out
                          <span className="ml-2">${u.cost?.toFixed(4)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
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
