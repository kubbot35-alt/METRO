import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AaaPreloaderOverlay } from './components/AaaPreloaderOverlay';
import {
  defaultHubSaveManager,
  ErrorBoundary,
  FirebaseProvider,
  LanguageProvider,
  PerformanceMonitorOverlay,
  SettingsStorageService,
  useFirebaseAuth,
  type IHubSaveProfile,
  type LanguageId,
  type TransportModuleId,
} from './core';
import type { HubActiveView, IHubModuleLaunchPreset } from './hub/hubTypes';
import { WtpHubScreen } from './hub/WtpHubScreen';
import { WtpSplashScreen } from './components/WtpSplashScreen';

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

function CloudProfileSyncBridge({
  profile,
  onProfileMerged,
}: {
  readonly profile: IHubSaveProfile;
  readonly onProfileMerged: (next: IHubSaveProfile) => void;
}) {
  const { user, isAuthReady, pullCloudProfile, scheduleProfileSync, syncProfileNow } =
    useFirebaseAuth();
  const pulledUidRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isAuthReady) return;
    if (!user) {
      pulledUidRef.current = null;
      return;
    }
    if (pulledUidRef.current === user.uid) return;
    pulledUidRef.current = user.uid;

    let cancelled = false;
    void pullCloudProfile().then((cloud) => {
      if (cancelled) return;
      if (cloud) {
        const merged = defaultHubSaveManager.mergeCloudProfileSnapshot(cloud);
        onProfileMerged(merged);
        void syncProfileNow(merged);
      } else {
        const displayName = user.displayName?.trim();
        const seeded =
          profile.driverName === 'Kierowca WTP' && displayName
            ? defaultHubSaveManager.setDriverName(displayName)
            : profile;
        if (seeded !== profile) {
          onProfileMerged(seeded);
        }
        void syncProfileNow(seeded);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isAuthReady, onProfileMerged, profile, pullCloudProfile, syncProfileNow, user]);

  useEffect(() => {
    if (!isAuthReady || !user || pulledUidRef.current !== user.uid) return;
    scheduleProfileSync(profile);
  }, [isAuthReady, profile, scheduleProfileSync, user]);

  return null;
}

export default function App() {
  const isCompanionUrl =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('mode') === 'companion';

  const [activeView, setActiveView] = useState<HubActiveView>(resolveInitialView);
  const [splashVisible, setSplashVisible] = useState<boolean>(true);
  const [quickDriveM1, setQuickDriveM1] = useState<boolean>(false);
  const [launchPreset, setLaunchPreset] = useState<IHubModuleLaunchPreset | undefined>(undefined);
  const [launchNonce, setLaunchNonce] = useState<number>(0);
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
      setLaunchNonce((n) => n + 1);
      setActiveView(moduleId);
    },
    [],
  );

  const handleLaunchPreset = useCallback((preset: IHubModuleLaunchPreset): void => {
    setQuickDriveM1(Boolean(preset.quickDrive));
    setLaunchPreset(preset);
    setLaunchNonce((n) => n + 1);
    setActiveView(preset.moduleId);
  }, []);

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
    <FirebaseProvider>
      <LanguageProvider language={language} onSetLanguage={handleSetLanguage}>
        <ErrorBoundary>
          <CloudProfileSyncBridge profile={hubProfile} onProfileMerged={setHubProfile} />
          <div
            className="relative w-full h-full overflow-hidden bg-[#060911]"
            data-testid="wtp-app-shell"
            data-active-view={activeView}
          >
            {activeView === 'hub' && (
              <>
                {splashVisible && <WtpSplashScreen onFinish={() => setSplashVisible(false)} />}
                <WtpHubScreen
                  profile={hubProfile}
                  onProfileChange={setHubProfile}
                  onLanguageChange={setLanguageState}
                  onLaunchModule={handleLaunchModule}
                />
              </>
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
                  key={`trams-${launchNonce}`}
                  initialQuickDriveLine9={quickDriveM1}
                  initialLaunchPreset={launchPreset}
                  onReturnToHub={handleReturnToHub}
                  onLaunchPreset={handleLaunchPreset}
                />
              </Suspense>
            )}

            {activeView === 'buses' && (
              <Suspense fallback={<ModuleLoadingFallback language={language} />}>
                <LazyBusesModule
                  key={`buses-${launchNonce}`}
                  initialQuickDriveLine175={quickDriveM1}
                  initialLaunchPreset={launchPreset}
                  onReturnToHub={handleReturnToHub}
                  onLaunchPreset={handleLaunchPreset}
                />
              </Suspense>
            )}

            <PerformanceMonitorOverlay activeScope={activeView} />
          </div>
        </ErrorBoundary>
      </LanguageProvider>
    </FirebaseProvider>
  );
}
