import { useState, useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import Sidebar from './components/Sidebar';
import ChatArea from './components/ChatArea';
import ArtifactPanel from './components/ArtifactPanel';
import SettingsModal from './components/SettingsModal';
import ProjectModal from './components/ProjectModal';
import PromptLibrary from './components/PromptLibrary';
import OnboardingModal from './components/OnboardingModal';

function AppContent() {
  const { currentConversation, artifacts } = useApp();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [promptLibraryOpen, setPromptLibraryOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  // Check for first visit (onboarding)
  useEffect(() => {
    const hasVisited = localStorage.getItem('has_visited');
    if (!hasVisited) {
      setOnboardingOpen(true);
      localStorage.setItem('has_visited', 'true');
    }
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd/Ctrl + K for prompt library
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setPromptLibraryOpen(true);
      }
      // / for prompt library when in input
      if (e.key === '/' && document.activeElement?.tagName === 'TEXTAREA') {
        // Don't interfere with input
      }
      // Escape to close modals
      if (e.key === 'Escape') {
        setPromptLibraryOpen(false);
        setSettingsOpen(false);
        setProjectModalOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSelectPrompt = (prompt: string) => {
    // This would need to be passed to ChatArea somehow
    // For now, we'll dispatch a custom event
    window.dispatchEvent(new CustomEvent('insert-prompt', { detail: prompt }));
  };

  return (
    <div className="flex h-screen">
      {/* Sidebar */}
      <Sidebar
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenProjectModal={() => setProjectModalOpen(true)}
        onOpenPromptLibrary={() => setPromptLibraryOpen(true)}
      />

      {/* Main Chat Area */}
      <ChatArea />

      {/* Artifact Panel */}
      {currentConversation && artifacts.length > 0 && (
        <ArtifactPanel />
      )}

      {/* Modals */}
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
      <ProjectModal
        isOpen={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
      />
      <PromptLibrary
        isOpen={promptLibraryOpen}
        onClose={() => setPromptLibraryOpen(false)}
        onSelectPrompt={handleSelectPrompt}
      />
      <OnboardingModal
        isOpen={onboardingOpen}
        onClose={() => setOnboardingOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
