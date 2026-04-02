import React from 'react';
import { useApp } from '../context/AppContext';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';

export default function ArtifactPanel() {
  const { currentArtifact, selectArtifact, preferences } = useApp();
  const codeTheme = preferences.theme === 'dark' ? oneDark : oneLight;

  if (!currentArtifact) {
    return null;
  }

  const handleDownload = () => {
    const blob = new Blob([currentArtifact.content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = currentArtifact.title || `artifact-${currentArtifact.id}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(currentArtifact.content);
  };

  const getLanguageLabel = (type: string) => {
    switch (type) {
      case 'react': return 'React Component';
      case 'html': return 'HTML';
      case 'svg': return 'SVG';
      case 'code': return currentArtifact.language || 'Code';
      case 'mermaid': return 'Mermaid';
      default: return 'Text';
    }
  };

  return (
    <div className="w-96 h-screen border-l border-claude-border dark:border-claude-border-dark bg-white dark:bg-claude-bg-dark flex flex-col slide-in-right">
      {/* Header */}
      <div className="px-4 py-3 border-b border-claude-border dark:border-claude-border-dark flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="font-semibold">{currentArtifact.title || 'Artifact'}</h2>
          <span className="px-2 py-0.5 bg-gray-100 dark:bg-gray-800 text-xs rounded">
            {getLanguageLabel(currentArtifact.type)}
          </span>
        </div>
        <button
          onClick={() => selectArtifact(null)}
          className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-4">
        {currentArtifact.type === 'html' || currentArtifact.type === 'svg' ? (
          <div
            className="border border-claude-border dark:border-claude-border-dark rounded-lg overflow-hidden"
            dangerouslySetInnerHTML={{ __html: currentArtifact.content }}
          />
        ) : currentArtifact.type === 'mermaid' ? (
          <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
            <pre className="text-sm font-mono whitespace-pre-wrap">{currentArtifact.content}</pre>
          </div>
        ) : (
          <SyntaxHighlighter
            style={codeTheme}
            language={currentArtifact.language || 'text'}
            PreTag="div"
            customStyle={{
              margin: 0,
              padding: '1rem',
              borderRadius: '0.5rem',
              fontSize: '0.875rem'
            }}
          >
            {currentArtifact.content}
          </SyntaxHighlighter>
        )}
      </div>

      {/* Actions */}
      <div className="px-4 py-3 border-t border-claude-border dark:border-claude-border-dark flex gap-2">
        <button
          onClick={handleCopy}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-gray-100 dark:bg-gray-800 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
          Copy
        </button>
        <button
          onClick={handleDownload}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-gray-100 dark:bg-gray-800 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          Download
        </button>
      </div>
    </div>
  );
}