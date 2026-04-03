import { useState, useEffect, useRef } from 'react';

interface PromptLibraryProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectPrompt: (prompt: string) => void;
}

interface SavedPrompt {
  id: string;
  title: string;
  description?: string;
  prompt_template: string;
  category?: string;
  tags: string[];
}

export default function PromptLibrary({ isOpen, onClose, onSelectPrompt }: PromptLibraryProps) {
  const [prompts, setPrompts] = useState<SavedPrompt[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newPrompt, setNewPrompt] = useState({ title: '', description: '', template: '', category: '' });
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      loadPrompts();
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const loadPrompts = async () => {
    try {
      const res = await fetch('/api/prompts');
      const data = await res.json();
      setPrompts(data.prompts || []);
    } catch (err) {
      console.error('Failed to load prompts:', err);
    }
  };

  const handleSelect = (prompt: SavedPrompt) => {
    onSelectPrompt(prompt.prompt_template);
    onClose();
  };

  const handleCreate = async () => {
    if (!newPrompt.title.trim() || !newPrompt.template.trim()) return;

    try {
      await fetch('/api/prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newPrompt.title.trim(),
          description: newPrompt.description.trim(),
          prompt_template: newPrompt.template.trim(),
          category: newPrompt.category.trim()
        })
      });
      setNewPrompt({ title: '', description: '', template: '', category: '' });
      setShowCreate(false);
      loadPrompts();
    } catch (err) {
      console.error('Failed to create prompt:', err);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await fetch(`/api/prompts/${id}`, { method: 'DELETE' });
      loadPrompts();
    } catch (err) {
      console.error('Failed to delete prompt:', err);
    }
  };

  const filteredPrompts = prompts.filter(p =>
    p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.category?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative bg-white dark:bg-claude-surface-dark rounded-xl shadow-xl w-full max-w-2xl max-h-[60vh] flex flex-col">
        {/* Search Header */}
        <div className="p-4 border-b border-claude-border dark:border-claude-border-dark">
          <div className="flex items-center gap-3">
            <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              ref={inputRef}
              type="text"
              placeholder="Search prompts..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="flex-1 bg-transparent border-none outline-none text-lg"
            />
            <button
              onClick={() => setShowCreate(!showCreate)}
              className="px-3 py-1 bg-claude-orange text-white text-sm rounded-lg hover:bg-claude-orange-hover"
            >
              {showCreate ? 'Cancel' : '+ New'}
            </button>
          </div>
        </div>

        {/* Create Form */}
        {showCreate && (
          <div className="p-4 border-b border-claude-border dark:border-claude-border-dark bg-gray-50 dark:bg-gray-800/50">
            <div className="space-y-3">
              <input
                type="text"
                placeholder="Prompt title"
                value={newPrompt.title}
                onChange={e => setNewPrompt({ ...newPrompt, title: e.target.value })}
                className="w-full px-3 py-2 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700"
              />
              <input
                type="text"
                placeholder="Description (optional)"
                value={newPrompt.description}
                onChange={e => setNewPrompt({ ...newPrompt, description: e.target.value })}
                className="w-full px-3 py-2 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700"
              />
              <textarea
                placeholder="Prompt template..."
                value={newPrompt.template}
                onChange={e => setNewPrompt({ ...newPrompt, template: e.target.value })}
                className="w-full h-24 px-3 py-2 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 resize-none"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Category (optional)"
                  value={newPrompt.category}
                  onChange={e => setNewPrompt({ ...newPrompt, category: e.target.value })}
                  className="flex-1 px-3 py-2 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700"
                />
                <button
                  onClick={handleCreate}
                  disabled={!newPrompt.title.trim() || !newPrompt.template.trim()}
                  className="px-4 py-2 bg-claude-orange text-white rounded-lg hover:bg-claude-orange-hover disabled:opacity-50"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Prompts List */}
        <div className="flex-1 overflow-y-auto p-2">
          {filteredPrompts.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              {prompts.length === 0 ? 'No saved prompts yet' : 'No prompts match your search'}
            </div>
          ) : (
            <div className="space-y-1">
              {filteredPrompts.map(prompt => (
                <div
                  key={prompt.id}
                  onClick={() => handleSelect(prompt)}
                  className="group p-3 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">{prompt.title}</div>
                      {prompt.description && (
                        <div className="text-sm text-gray-500 truncate">{prompt.description}</div>
                      )}
                      <div className="flex items-center gap-2 mt-1">
                        {prompt.category && (
                          <span className="px-2 py-0.5 bg-gray-200 dark:bg-gray-700 text-xs rounded">
                            {prompt.category}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={e => handleDelete(prompt.id, e)}
                      className="opacity-0 group-hover:opacity-100 p-1 text-red-500 hover:bg-red-100 dark:hover:bg-red-900/20 rounded"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer hint */}
        <div className="p-3 border-t border-claude-border dark:border-claude-border-dark text-xs text-gray-500 text-center">
          Press <kbd className="px-1 py-0.5 bg-gray-200 dark:bg-gray-700 rounded">/</kbd> to open prompt library
        </div>
      </div>
    </div>
  );
}
