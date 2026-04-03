import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import MessageBubble from './components/MessageBubble';

function SharePageContent() {
  const { token } = useParams<{ token: string }>();
  const [conversation, setConversation] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (token) {
      loadSharedConversation();
    }
  }, [token]);

  const loadSharedConversation = async () => {
    try {
      const res = await fetch(`/api/share/${token}`);
      if (!res.ok) {
        throw new Error('Shared conversation not found');
      }
      const data = await res.json();
      setConversation(data.conversation);
      setMessages(data.messages);
    } catch (err: any) {
      setError(err.message || 'Failed to load shared conversation');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-gray-900">
        <div className="text-gray-500">Loading shared conversation...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-gray-900">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Conversation Not Found</h1>
          <p className="text-gray-500">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900">
      {/* Header */}
      <div className="bg-claude-orange text-white py-4 px-6">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-xl font-semibold">{conversation?.title || 'Shared Conversation'}</h1>
          <p className="text-sm opacity-80 mt-1">Shared on {new Date(conversation?.created_at).toLocaleDateString()}</p>
        </div>
      </div>

      {/* Messages */}
      <div className="max-w-3xl mx-auto py-8 px-6">
        <div className="space-y-6">
          {messages.map((message) => (
            <MessageBubble key={message.id} message={message} />
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700 py-4">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <a
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2 bg-claude-orange text-white rounded-lg hover:bg-claude-orange-hover"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Start a New Conversation
          </a>
        </div>
      </div>
    </div>
  );
}

export default function SharePage() {
  return (
    <AppProvider>
      <SharePageContent />
    </AppProvider>
  );
}
