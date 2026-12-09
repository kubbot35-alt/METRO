import { lazy, Suspense, useCallback, useState } from 'react';
import { AaaPreloaderOverlay } from './components/AaaPreloaderOverlay';
import {
  defaultHubSaveManager,
  ErrorBoundary,
  LanguageProvider,
  PerformanceMonitorOverlay,
  SettingsStorageService,
  type IHubSaveProfile,
  type LanguageId,
  type TransportModuleId,
} from './core';
import type { HubActiveView, IHubModuleLaunchPreset } from './hub/hubTypes';
import { WtpHubScreen } from './hub/WtpHubScreen';

const LazyMetroModule = lazy(() => import('./modules/metro/MetroModule'));
const LazyTramsModule = lazy(() => import('./modules/trams/TramsModule'));
const LazyBusesModule = lazy(() => import('./modules/buses/BusesModule'));
const LazyCompanionDashboardApp = lazy(() =>
  import('./components/companion/CompanionDashboardApp').then((m) => ({
    default: m.CompanionDashboardApp,
  })),
);

function ModuleLoadingFallback({ language }: { readonly language: LanguageId }) {
  return (
    <div
      data-testid="module-lazy-fallback"
      className="flex h-full w-full items-center justify-center bg-[#060911] text-slate-200 font-mono-tabular text-xs uppercase tracking-[0.2em]"
    >
      {language === 'en' ? 'Loading WTP Module...' : 'Ładowanie modułu WTP...'}
    </div>
  );
}

function resolveInitialView(): HubActiveView {
  if (typeof window === 'undefined') return 'hub';
  const params = new URLSearchParams(window.location.search);
  if (params.get('autostart') === '1' || params.get('module') === 'metro') return 'metro';
  if (params.get('module') === 'trams') return 'trams';
  if (params.get('module') === 'buses') return 'buses';
  return 'hub';
}

export default function App() {
  const isCompanionUrl =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('mode') === 'companion';

  const [activeView, setActiveView] = useState<HubActiveView>(resolveInitialView);
  const [quickDriveM1, setQuickDriveM1] = useState<boolean>(false);
  const [launchPreset, setLaunchPreset] = useState<IHubModuleLaunchPreset | undefined>(undefined);
  const [language, setLanguageState] = useState<LanguageId>(() => new SettingsStorageService().load().language);
  const [hubProfile, setHubProfile] = useState<IHubSaveProfile>(() => defaultHubSaveManager.loadHubProfile());

  const handleSetLanguage = useCallback((next: LanguageId): void => {
    setLanguageState(next);
    const svc = new SettingsStorageService();
    const current = svc.load();
    if (current.language !== next) {
      svc.save({ ...current, language: next });
    }
  }, []);

  const handleSyncHubProfile = useCallback((): void => {
    setHubProfile(defaultHubSaveManager.syncFromActiveStorage());
  }, []);

  const handleLaunchModule = useCallback(
    (moduleId: TransportModuleId, launchQuick = false, preset?: IHubModuleLaunchPreset): void => {
      setQuickDriveM1(launchQuick);
      setLaunchPreset(preset);
      setActiveView(moduleId);
    },
    [],
  );

  const handleReturnToHub = useCallback((): void => {
    setQuickDriveM1(false);
    setLaunchPreset(undefined);
    setHubProfile(defaultHubSaveManager.syncFromActiveStorage());
    setActiveView('hub');
  }, []);

  if (isCompanionUrl) {
    return (
      <Suspense fallback={<ModuleLoadingFallback language={language} />}>
        <LazyCompanionDashboardApp />
      </Suspense>
    );
  }

  return (
    <LanguageProvider language={language} onSetLanguage={handleSetLanguage}>
      <ErrorBoundary>
        <div
          className="relative w-full h-full overflow-hidden bg-[#060911]"
          data-testid="wtp-app-shell"
          data-active-view={activeView}
        >
          {activeView === 'hub' && (
            <WtpHubScreen
              profile={hubProfile}
              onProfileChange={setHubProfile}
              onLanguageChange={setLanguageState}
              onLaunchModule={handleLaunchModule}
            />
          )}

          {activeView === 'metro' && (
            <Suspense fallback={<AaaPreloaderOverlay visible stageIndex={0} language={language} />}>
              <LazyMetroModule
                initialQuickDriveM1={quickDriveM1}
                onReturnToHub={handleReturnToHub}
                onLanguageSync={setLanguageState}
                onHubProfileSync={handleSyncHubProfile}
              />
            </Suspense>
          )}

          {activeView === 'trams' && (
            <Suspense fallback={<ModuleLoadingFallback language={language} />}>
              <LazyTramsModule
                initialQuickDriveLine9={quickDriveM1}
                initialLaunchPreset={launchPreset}
                onReturnToHub={handleReturnToHub}
              />
            </Suspense>
          )}

          {activeView === 'buses' && (
            <Suspense fallback={<ModuleLoadingFallback language={language} />}>
              <LazyBusesModule
                initialQuickDriveLine175={quickDriveM1}
                initialLaunchPreset={launchPreset}
                onReturnToHub={handleReturnToHub}
              />
            </Suspense>
          )}

          <PerformanceMonitorOverlay activeScope={activeView} />
        </div>
      </ErrorBoundary>
    </LanguageProvider>
  );
}
