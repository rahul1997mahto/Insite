import React, { useState } from 'react';
import { AuthView } from './components/AuthView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PortalShell } from './components/PortalShell';
import { SplashScreen } from './components/SplashScreen';
import { PortalProvider, usePortal } from './context/PortalContext';

const SPLASH_SESSION_KEY = 'insite_splash_seen';

const PortalGate: React.FC = () => {
  const { user } = usePortal();
  const params = new URLSearchParams(window.location.search);
  const shareToken = params.get('share');
  const skipSplash = params.get('autostart') === '1' || sessionStorage.getItem(SPLASH_SESSION_KEY) === '1';

  const [showSplash, setShowSplash] = useState(!skipSplash);

  const handleSplashDone = () => {
    sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    setShowSplash(false);
  };

  return (
    <>
      {showSplash && <SplashScreen onComplete={handleSplashDone} />}
      {user ? <PortalShell initialShareToken={shareToken} /> : <AuthView />}
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <PortalProvider>
        <PortalGate />
      </PortalProvider>
    </ErrorBoundary>
  );
}
