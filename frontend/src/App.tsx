import React, { useState, useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import Sidebar from './components/Sidebar';
import ChatArea from './components/ChatArea';
import ArtifactPanel from './components/ArtifactPanel';
import SettingsModal from './components/SettingsModal';
import ProjectModal from './components/ProjectModal';

function AppContent() {
  const { currentConversation, artifacts, selectArtifact } = useApp();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);

  // Check for artifacts in messages to auto-open panel
  useEffect(() => {
    if (artifacts.length > 0 && !selectArtifact) {
      // If there's an artifact and no current artifact selected, select the first one
    }
  }, [artifacts]);

  return (
    <div className="flex h-screen">
      {/* Sidebar */}
      <Sidebar
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenProjectModal={() => setProjectModalOpen(true)}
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