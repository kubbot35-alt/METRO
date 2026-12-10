import { useEffect, useState } from 'react';
import { isDevModeActive, setDevModeActive, toggleDevMode } from '../config/releaseConfig';

export function useDevMode() {
  const [devMode, setDevMode] = useState<boolean>(isDevModeActive);

  useEffect(() => {
    const handleStorageOrCustom = () => {
      setDevMode(isDevModeActive());
    };
    window.addEventListener('storage', handleStorageOrCustom);
    window.addEventListener('wtp-dev-mode-change', handleStorageOrCustom as EventListener);
    return () => {
      window.removeEventListener('storage', handleStorageOrCustom);
      window.removeEventListener('wtp-dev-mode-change', handleStorageOrCustom as EventListener);
    };
  }, []);

  return {
    devMode,
    setDevMode: (active: boolean) => {
      setDevModeActive(active);
      setDevMode(active);
    },
    toggleDevMode: () => {
      const next = toggleDevMode();
      setDevMode(next);
      return next;
    },
  };
}
