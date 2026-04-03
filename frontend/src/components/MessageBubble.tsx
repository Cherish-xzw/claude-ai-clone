import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Message } from '../types';
import { useApp } from '../context/AppContext';

interface MessageBubbleProps {
  message: Message;
}

export default function MessageBubble({ message }: MessageBubbleProps) {
  const { preferences } = useApp();
  const [copied, setCopied] = useState(false);

  const isUser = message.role === 'user';
  const codeTheme = preferences.theme === 'dark' ? oneDark : oneLight;
  // Handle images being stored as string in database
  let messageImages: string[] = [];
  if (message.images) {
    if (Array.isArray(message.images)) {
      messageImages = message.images;
    } else if (typeof message.images === 'string') {
      try {
        messageImages = JSON.parse(message.images);
      } catch {
        messageImages = [];
      }
    }
  }

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`flex gap-4 ${isUser ? 'justify-end' : 'justify-start'} fade-in`}>
      {/* Avatar */}
      <div className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center ${
        isUser ? 'bg-gray-200 dark:bg-gray-700' : 'bg-claude-orange text-white'
      }`}>
        {isUser ? (
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        ) : (
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/>
          </svg>
        )}
      </div>

      {/* Content */}
      <div className={`flex-1 max-w-3xl ${isUser ? 'text-right' : 'text-left'}`}>
        <div className={`inline-block p-4 rounded-lg ${
          isUser
            ? 'bg-gray-100 dark:bg-gray-800'
            : ''
        }`}>
          {/* Images */}
          {messageImages.length > 0 && (
            <div className={`flex gap-2 mb-3 ${isUser ? 'flex-row-reverse' : ''}`}>
              {messageImages.map((img: string, idx: number) => (
                <img
                  key={idx}
                  src={img}
                  alt={`Uploaded ${idx + 1}`}
                  className="max-w-[200px] max-h-[200px] object-contain rounded-lg"
                />
              ))}
            </div>
          )}

          <div className="markdown-content">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                code({ node, className, children, ...props }) {
                  const match = /language-(\w+)/.exec(className || '');
                  const isInline = !match;

                  if (isInline) {
                    return <code className={className} {...props}>{children}</code>;
                  }

                  return (
                    <div className="relative group">
                      <button
                        onClick={() => handleCopyCode(String(children).replace(/\n$/, ''))}
                        className="absolute top-2 right-2 px-2 py-1 bg-gray-700 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        {copied ? 'Copied!' : 'Copy'}
                      </button>
                      <SyntaxHighlighter
                        style={codeTheme}
                        language={match[1]}
                        PreTag="div"
                        customStyle={{
                          margin: 0,
                          padding: '1rem',
                          borderRadius: '0.5rem',
                          fontSize: '0.875rem'
                        }}
                      >
                        {String(children).replace(/\n$/, '')}
                      </SyntaxHighlighter>
                    </div>
                  );
                }
              }}
            >
              {message.content}
            </ReactMarkdown>
          </div>

          {/* Message metadata */}
          {message.tokens && (
            <div className="text-xs text-gray-400 mt-2">
              {message.tokens} tokens
            </div>
          )}
        </div>
      </div>
    </div>
  );
}