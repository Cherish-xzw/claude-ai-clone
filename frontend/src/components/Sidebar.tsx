import { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';

interface SidebarProps {
  onOpenSettings: () => void;
  onOpenProjectModal: () => void;
  onOpenPromptLibrary?: () => void;
}

export default function Sidebar({ onOpenSettings, onOpenProjectModal, onOpenPromptLibrary }: SidebarProps) {
  const {
    conversations,
    currentConversation,
    selectConversation,
    createConversation,
    deleteConversation,
    updateConversation,
    projects,
    currentProject,
    selectProject,
    loadConversations,
    loadProjects
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false);

  useEffect(() => {
    loadConversations();
    loadProjects();
  }, [loadConversations, loadProjects]);

  const filteredConversations = conversations.filter(c =>
    c.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const groupedConversations = groupByDate(filteredConversations);

  function groupByDate(convs: typeof conversations) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);

    const groups: { title: string; conversations: typeof conversations }[] = [];

    const todayConvs = convs.filter(c => new Date(c.updated_at) >= today);
    const yesterdayConvs = convs.filter(c => {
      const d = new Date(c.updated_at);
      return d >= yesterday && d < today;
    });
    const weekConvs = convs.filter(c => {
      const d = new Date(c.updated_at);
      return d >= weekAgo && d < yesterday;
    });
    const olderConvs = convs.filter(c => new Date(c.updated_at) < weekAgo);

    if (todayConvs.length) groups.push({ title: 'Today', conversations: todayConvs });
    if (yesterdayConvs.length) groups.push({ title: 'Yesterday', conversations: yesterdayConvs });
    if (weekConvs.length) groups.push({ title: 'Previous 7 Days', conversations: weekConvs });
    if (olderConvs.length) groups.push({ title: 'Older', conversations: olderConvs });

    return groups;
  }

  const handleNewChat = async () => {
    await createConversation();
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this conversation?')) {
      await deleteConversation(id);
    }
  };

  const handlePin = async (e: React.MouseEvent, conv: typeof conversations[0]) => {
    e.stopPropagation();
    await updateConversation(conv.id, { is_pinned: !conv.is_pinned });
    await loadConversations();
  };

  return (
    <div className="w-64 h-screen bg-claude-surface dark:bg-claude-surface-dark border-r border-claude-border dark:border-claude-border-dark flex flex-col">
      {/* Header */}
      <div className="p-3 border-b border-claude-border dark:border-claude-border-dark space-y-2">
        <button
          onClick={handleNewChat}
          className="w-full bg-claude-orange hover:bg-claude-orange-hover text-white font-medium py-2 px-4 rounded-lg flex items-center justify-center gap-2 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New Chat
        </button>
        {onOpenPromptLibrary && (
          <button
            onClick={onOpenPromptLibrary}
            className="w-full bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 font-medium py-2 px-4 rounded-lg flex items-center justify-center gap-2 transition-colors text-sm"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            Prompt Library
          </button>
        )}
      </div>

      {/* Project Selector */}
      <div className="p-3 border-b border-claude-border dark:border-claude-border-dark">
        <div className="relative">
          <button
            onClick={() => setProjectDropdownOpen(!projectDropdownOpen)}
            className="w-full flex items-center justify-between px-3 py-2 bg-gray-100 dark:bg-gray-800 rounded-lg text-sm"
          >
            <span className="truncate">
              {currentProject ? currentProject.name : 'All Conversations'}
            </span>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {projectDropdownOpen && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800 border border-claude-border dark:border-claude-border-dark rounded-lg shadow-lg z-10">
              <button
                onClick={() => {
                  selectProject(null);
                  setProjectDropdownOpen(false);
                }}
                className="w-full text-left px-3 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 text-sm"
              >
                All Conversations
              </button>
              {projects.map(p => (
                <button
                  key={p.id}
                  onClick={() => {
                    selectProject(p);
                    setProjectDropdownOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 text-sm flex items-center gap-2"
                >
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: p.color }} />
                  {p.name}
                </button>
              ))}
              <button
                onClick={() => {
                  setProjectDropdownOpen(false);
                  onOpenProjectModal();
                }}
                className="w-full text-left px-3 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 text-sm text-claude-orange"
              >
                + Create Project
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Search */}
      <div className="p-3">
        <input
          type="text"
          placeholder="Search conversations..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          className="w-full px-3 py-2 bg-gray-100 dark:bg-gray-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-claude-orange"
        />
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto">
        {Object.entries(groupedConversations).map(([title, group]) => (
          <div key={title}>
            <div className="px-3 py-1 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
              {title}
            </div>
            {group.conversations.map(conv => (
              <div
                key={conv.id}
                onClick={() => selectConversation(conv.id)}
                className={`group px-3 py-2 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 ${
                  currentConversation?.id === conv.id ? 'bg-gray-100 dark:bg-gray-800' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    {conv.is_pinned && (
                      <svg className="w-4 h-4 text-claude-orange flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M10 2a1 1 0 011 1v1.323l3.954 1.582 1.599-.8a1 1 0 01.894 1.79l-1.233.616 1.738 5.42a1 1 0 01-.285 1.05A3.989 3.989 0 0115 15a3.989 3.989 0 01-2.667-1.019 1 1 0 01-.285-1.05l1.715-5.349L11 6.477V16h2a1 1 0 110 2H7a1 1 0 110-2h2V6.477L6.237 7.582l1.715 5.349a1 1 0 01-.285 1.05A3.989 3.989 0 015 15a3.989 3.989 0 01-2.667-1.019 1 1 0 01-.285-1.05l1.738-5.42-1.233-.617a1 1 0 01.894-1.788l1.599.799L9 4.323V3a1 1 0 011-1z" />
                      </svg>
                    )}
                    <span className="truncate text-sm">{conv.title}</span>
                  </div>
                  <div className="hidden group-hover:flex items-center gap-1">
                    <button
                      onClick={e => handlePin(e, conv)}
                      className="p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded"
                      title={conv.is_pinned ? 'Unpin' : 'Pin'}
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                      </svg>
                    </button>
                    <button
                      onClick={e => handleDelete(e, conv.id)}
                      className="p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded text-red-500"
                      title="Delete"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ))}

        {filteredConversations.length === 0 && (
          <div className="p-4 text-center text-gray-500 text-sm">
            {searchQuery ? 'No conversations found' : 'No conversations yet'}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-claude-border dark:border-claude-border-dark">
        <button
          onClick={onOpenSettings}
          className="w-full flex items-center gap-3 px-3 py-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"
        >
          <div className="w-8 h-8 bg-claude-orange rounded-full flex items-center justify-center text-white text-sm font-medium">
            U
          </div>
          <span className="text-sm">User</span>
          <svg className="w-4 h-4 ml-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        </button>
      </div>
    </div>
  );
}