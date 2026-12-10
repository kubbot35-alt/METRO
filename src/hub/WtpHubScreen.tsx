import { useCallback, useEffect, useMemo, useState } from 'react';
import { SettingsModal } from '../components/SettingsModal';
import { sharedCareerManager } from '../systems/CareerManager';
import {
  createManagedWtpLiveService,
  defaultErrorRecoveryService,
  defaultHubSaveManager,
  HUB_SAVE_VERSION,
  releaseManagedWtpLiveService,
  SettingsStorageService,
  SurfaceOccPanel,
  useI18n,
  type IGamepadStatus,
  type IGameSettings,
  type IHubSaveProfile,
  type IWtpConfig,
  type IWtpLiveSnapshot,
  type LanguageId,
  type TransportModuleId,
} from '../core';
import { importCareerBackupJson } from '../domain/careerBackupService';
import { BUSES_MODULE_METADATA } from '../modules/buses/busesModuleManifest';
import { METRO_MODULE_METADATA } from '../modules/metro/metroModuleManifest';
import { TRAMS_MODULE_METADATA } from '../modules/trams/tramsModuleManifest';
import { HubModuleCard } from './HubModuleCard';
import { HubProfileBackupModal } from './HubProfileBackupModal';
import { HubTopProfileBar } from './HubTopProfileBar';
import type { HubMainSectionId, IHubModuleLaunchPreset } from './hubTypes';
import { WtpCareerAndContractsPanel } from './WtpCareerAndContractsPanel';
import { WtpNetworkMapPanel } from './WtpNetworkMapPanel';
import { HubAnimatedBackground } from './HubAnimatedBackground';
import { sharedWebAudioManager } from '../audio/AudioManager';
import { useDevMode } from '../hooks/useDevMode';
import { LOCK_WIP_MODULES } from '../config/releaseConfig';

export interface IWtpHubScreenProps {
  readonly profile: IHubSaveProfile;
  readonly onProfileChange: (profile: IHubSaveProfile) => void;
  readonly onLanguageChange: (language: LanguageId) => void;
  readonly onLaunchModule: (moduleId: TransportModuleId, quickDrive?: boolean, preset?: IHubModuleLaunchPreset) => void;
}

const HUB_MODULES = [
  METRO_MODULE_METADATA,
  TRAMS_MODULE_METADATA,
  BUSES_MODULE_METADATA,
] as const;

const IDLE_GAMEPAD_STATUS: IGamepadStatus = {
  connected: false,
  name: '',
  brand: 'generic',
  supportsVibration: false,
};

export function WtpHubScreen({
  profile,
  onProfileChange,
  onLanguageChange,
  onLaunchModule,
}: IWtpHubScreenProps) {
  const { tr } = useI18n();
  const settingsService = useMemo(() => new SettingsStorageService(), []);
  const wtpService = useMemo(() => createManagedWtpLiveService({ autoPolling: false }), []);
  const [settings, setSettings] = useState<IGameSettings>(() => settingsService.load());
  const [wtpConfig, setWtpConfig] = useState<IWtpConfig>(() => wtpService.getConfig());
  const [wtpSnapshot, setWtpSnapshot] = useState<IWtpLiveSnapshot>(() => wtpService.getSnapshot());
  const [wtpTesting, setWtpTesting] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [backupOpen, setBackupOpen] = useState<boolean>(false);
  const [activeSection, setActiveSection] = useState<HubMainSectionId>('modules');
  const { devMode, toggleDevMode } = useDevMode();

  const handleTabClick = (section: HubMainSectionId) => {
    if (section !== 'modules' && LOCK_WIP_MODULES && !devMode) {
      alert(
        tr(
          'Ta sekcja (Mapa Sieci / Kariera / OCC 2.0) zawiera zawartość Tramwajów i Autobusów i zostanie odblokowana w kolejnej aktualizacji WTP. W tej wersji publicznej gry dostępne są wyłącznie Moduły 3D (Metro).',
          'This section (Network Map / Career / OCC 2.0) contains Trams & Buses content and will be unlocked in the next WTP update. Only Metro 3D modules are available in this public release.',
        ),
      );
      return;
    }
    setActiveSection(section);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        e.preventDefault();
        const next = toggleDevMode();
        alert(next ? 'Tryb deweloperski: ON (moduły WIP odblokowane)' : 'Tryb deweloperski: OFF');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleDevMode]);

  const handleHubPointerEnter = useCallback((e: React.PointerEvent<HTMLDivElement>): void => {
    const target = e.target as HTMLElement | null;
    const interactive = target?.closest('button, article, [role="button"], a');
    if (interactive) {
      sharedWebAudioManager.playUiHover();
    }
  }, []);

  const handleHubClick = useCallback((e: React.MouseEvent<HTMLDivElement>): void => {
    sharedWebAudioManager.unlock();
    const target = e.target as HTMLElement | null;
    const interactive = target?.closest('button, article, [role="button"], a');
    if (interactive) {
      sharedWebAudioManager.playUiClick();
    }
  }, []);

  useEffect(() => {
    document.body.dataset.state = 'hub';
    const unsub = wtpService.subscribe(setWtpSnapshot);
    return () => {
      unsub();
      releaseManagedWtpLiveService(wtpService);
    };
  }, [wtpService]);

  useEffect(() => {
    if (!settingsOpen && !backupOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setSettingsOpen(false);
      setBackupOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [backupOpen, settingsOpen]);

  const handleUpdateSettings = useCallback((patch: Partial<IGameSettings>): void => {
    setSettings((prev) => {
      const next = settingsService.save({ ...prev, ...patch });
      if (patch.language) onLanguageChange(next.language);
      return next;
    });
  }, [onLanguageChange, settingsService]);

  const handleResetSettings = useCallback((): void => {
    const next = settingsService.reset();
    setSettings(next);
    onLanguageChange(next.language);
  }, [onLanguageChange, settingsService]);

  const handleUpdateWtpConfig = useCallback((patch: Partial<IWtpConfig>): void => {
    setWtpConfig(wtpService.updateConfig(patch));
  }, [wtpService]);

  const handleTestWtpConnection = useCallback(async (): Promise<void> => {
    setWtpTesting(true);
    try {
      if (!wtpService.getConfig().enabled) {
        setWtpConfig(wtpService.updateConfig({ enabled: true }));
      }
      await wtpService.testConnection();
    } finally {
      setWtpTesting(false);
    }
  }, [wtpService]);

  const handleLaunchFromPreset = useCallback(
    (preset: IHubModuleLaunchPreset): void => {
      onLaunchModule(preset.moduleId, Boolean(preset.quickDrive), preset);
    },
    [onLaunchModule],
  );

  const totalDistanceKm =
    profile.metro.totalDistanceKm + profile.trams.totalDistanceKm + profile.buses.totalDistanceKm;

  return (
    <div
      data-testid="wtp-hub-root"
      onPointerEnter={handleHubPointerEnter}
      onClick={handleHubClick}
      className="relative h-full w-full flex flex-col bg-[#060911] text-slate-100 overflow-hidden"
    >
      <HubAnimatedBackground />
      <HubTopProfileBar
        profile={profile}
        wtpSnapshot={wtpSnapshot}
        devMode={devMode}
        onToggleDevMode={toggleDevMode}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenBackup={() => setBackupOpen(true)}
      />

      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto metro-scroll px-4 py-5 sm:px-6 sm:py-6">
        <div className="mx-auto max-w-7xl space-y-5">
          {/* Header + Main Hub Section Switcher */}
          <section className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
            <div className="space-y-1 max-w-2xl">
              <p className="text-[11px] font-mono-tabular uppercase tracking-[0.2em] text-[#f5c71a] font-bold">
                {tr('CENTRUM SYMULACJI KOMUNIKACJI MIEJSKIEJ v2.0', 'WARSAW PUBLIC TRANSIT SIMULATION PLATFORM v2.0')}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 leading-tight">
                {tr('WTP Warszawa Simulator Hub – Metro, Tramwaje, Autobusy', 'WTP Warsaw Simulator Hub – Metro, Trams, Buses')}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="hub-tab-modules"
                onClick={() => setActiveSection('modules')}
                className={`cursor-pointer rounded-xl border px-3.5 py-2 font-display text-xs font-extrabold uppercase tracking-wide hub-btn-transition ${
                  activeSection === 'modules'
                    ? 'border-[#f5c71a] bg-[#f5c71a] text-slate-950 shadow-lg'
                    : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:border-slate-500'
                }`}
              >
                {tr('1. Moduły 3D (3)', '1. 3D Modules (3)')}
              </button>
              <button
                type="button"
                data-testid="hub-tab-network-map"
                onClick={() => handleTabClick('network_map')}
                className={`cursor-pointer rounded-xl border px-3.5 py-2 font-display text-xs font-extrabold uppercase tracking-wide hub-btn-transition ${
                  activeSection === 'network_map'
                    ? 'border-[#f5c71a] bg-[#f5c71a] text-slate-950 shadow-lg'
                    : LOCK_WIP_MODULES && !devMode
                      ? 'border-slate-800 bg-slate-900/50 text-slate-400 opacity-75'
                      : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:border-slate-500'
                }`}
              >
                {LOCK_WIP_MODULES && !devMode
                  ? tr('2. Mapa Sieci 🔒 (Wkrótce)', '2. Network Map 🔒 (Soon)')
                  : tr('2. Mapa Sieci Warszawa (Centrala WTP)', '2. Warsaw Network Map (WTP Central)')}
              </button>
              <button
                type="button"
                data-testid="hub-tab-career"
                onClick={() => handleTabClick('career_contracts')}
                className={`cursor-pointer rounded-xl border px-3.5 py-2 font-display text-xs font-extrabold uppercase tracking-wide hub-btn-transition ${
                  activeSection === 'career_contracts'
                    ? 'border-[#f5c71a] bg-[#f5c71a] text-slate-950 shadow-lg'
                    : LOCK_WIP_MODULES && !devMode
                      ? 'border-slate-800 bg-slate-900/50 text-slate-400 opacity-75'
                      : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:border-slate-500'
                }`}
              >
                {LOCK_WIP_MODULES && !devMode
                  ? tr('3. Kariera & Kontrakty 🔒 (Wkrótce)', '3. Career & Contracts 🔒 (Soon)')
                  : tr(
                      `3. Kariera & Kontrakty Dnia (${profile.dailyContractsState.completedModules.length}/3)`,
                      `3. Career & Daily Contracts (${profile.dailyContractsState.completedModules.length}/3)`,
                    )}
              </button>
              <button
                type="button"
                data-testid="hub-tab-occ"
                onClick={() => handleTabClick('occ')}
                className={`cursor-pointer rounded-xl border px-3.5 py-2 font-display text-xs font-extrabold uppercase tracking-wide hub-btn-transition ${
                  activeSection === 'occ'
                    ? 'border-[#f5c71a] bg-[#f5c71a] text-slate-950 shadow-lg'
                    : LOCK_WIP_MODULES && !devMode
                      ? 'border-slate-800 bg-slate-900/50 text-slate-400 opacity-75'
                      : 'border-emerald-500/60 bg-emerald-950/50 text-emerald-200 hover:border-emerald-400'
                }`}
              >
                {LOCK_WIP_MODULES && !devMode
                  ? tr('4. OCC 2.0 🔒 (Wkrótce)', '4. OCC 2.0 🔒 (Soon)')
                  : tr('4. Centrala Ruchu ZTM (OCC 2.0)', '4. ZTM Control Center (OCC 2.0)')}
              </button>
            </div>
          </section>

          {activeSection === 'modules' && (
            <section
              aria-label={tr('Moduły transportowe WTP', 'WTP Transport Modules')}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5"
            >
              {HUB_MODULES.map((meta) => (
                <HubModuleCard
                  key={meta.id}
                  metadata={meta}
                  profile={profile}
                  onLaunch={(quickDrive) => onLaunchModule(meta.id, quickDrive)}
                />
              ))}
            </section>
          )}

          {activeSection === 'network_map' && (
            <WtpNetworkMapPanel
              profile={profile}
              wtpSnapshot={wtpSnapshot}
              onLaunchWithPreset={handleLaunchFromPreset}
            />
          )}

          {activeSection === 'career_contracts' && (
            <WtpCareerAndContractsPanel
              profile={profile}
              onProfileChange={onProfileChange}
              onLaunchWithPreset={handleLaunchFromPreset}
            />
          )}

          {activeSection === 'occ' && (
            <SurfaceOccPanel
              onJumpIn={(target) =>
                handleLaunchFromPreset({
                  moduleId: target.moduleId,
                  lineId: target.lineId,
                  vehicleId: target.vehicleId,
                  quickDrive: true,
                  jumpInS: target.jumpInS,
                  jumpInSpeedKmh: target.jumpInSpeedKmh,
                  jumpInWeather: target.jumpInWeather,
                  jumpInTimeOfDay: target.jumpInTimeOfDay,
                })
              }
            />
          )}

          <footer className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] font-mono-tabular text-slate-500">
            <span>
              WTP Warszawa Simulator v2.0 FINAL ({HUB_SAVE_VERSION}) · {totalDistanceKm.toFixed(1)} km ·{' '}
              {tr('F11: Monitor wydajności', 'F11: Performance Monitor')}
            </span>
            <span>
              {tr(
                'Silnik Audio 4.0 · Auto-Scaler 60 FPS · Izolacja VRAM · Drugi Ekran (?mode=companion)',
                'Audio 4.0 Engine · 60 FPS Auto-Scaler · VRAM Isolation · Second Screen (?mode=companion)',
              )}
            </span>
          </footer>
        </div>
      </main>

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          gamepadStatus={IDLE_GAMEPAD_STATUS}
          onUpdate={handleUpdateSettings}
          onReset={handleResetSettings}
          onClose={() => setSettingsOpen(false)}
          wtpConfig={wtpConfig}
          wtpSnapshot={wtpSnapshot}
          wtpTesting={wtpTesting}
          onUpdateWtpConfig={handleUpdateWtpConfig}
          onTestWtpConnection={handleTestWtpConnection}
          onExportCareerSave={() => defaultHubSaveManager.exportHubProfileJson()}
          onImportCareerSave={(raw) => {
            const res = importCareerBackupJson(raw);
            if (res.ok) onProfileChange(defaultHubSaveManager.syncFromActiveStorage());
            return res;
          }}
          onResetProfileAndCache={() => {
            const removed = defaultErrorRecoveryService.clearCorruptedSaveData();
            sharedCareerManager.resetCareer();
            onProfileChange(defaultHubSaveManager.syncFromActiveStorage());
            handleResetSettings();
            return removed;
          }}
        />
      )}

      {backupOpen && (
        <HubProfileBackupModal
          profile={profile}
          onProfileUpdated={onProfileChange}
          onClose={() => setBackupOpen(false)}
        />
      )}
    </div>
  );
}
