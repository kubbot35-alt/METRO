import { useCallback, useEffect, useMemo, useState } from 'react';
import { SettingsModal } from '../components/SettingsModal';
import {
  createManagedWtpLiveService,
  defaultErrorRecoveryService,
  defaultHubSaveManager,
  HUB_SAVE_VERSION,
  releaseManagedWtpLiveService,
  SettingsStorageService,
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

export interface IWtpHubScreenProps {
  readonly profile: IHubSaveProfile;
  readonly onProfileChange: (profile: IHubSaveProfile) => void;
  readonly onLanguageChange: (language: LanguageId) => void;
  readonly onLaunchModule: (moduleId: TransportModuleId, quickDriveM1?: boolean) => void;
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

  const totalDistanceKm = profile.metro.totalDistanceKm + profile.trams.totalDistanceKm + profile.buses.totalDistanceKm;

  return (
    <div
      data-testid="wtp-hub-root"
      className="h-full w-full flex flex-col bg-[#060911] text-slate-100 overflow-hidden"
    >
      <HubTopProfileBar
        profile={profile}
        wtpSnapshot={wtpSnapshot}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenBackup={() => setBackupOpen(true)}
      />

      <main className="flex-1 min-h-0 overflow-y-auto metro-scroll px-4 py-6 sm:px-6 sm:py-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <section className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-[11px] font-mono-tabular uppercase tracking-[0.2em] text-[#f5c71a] font-bold">
                {tr('CENTRUM SYMULACJI KOMUNIKACJI MIEJSKIEJ', 'WARSAW PUBLIC TRANSIT SIMULATION PLATFORM')}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 leading-tight">
                {tr('Wybierz środek transportu WTP Warszawa', 'Select a WTP Warsaw Transport Mode')}
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">
                {tr(
                  'Wspólny profil kierowcy i maszynisty, zunifikowane ustawienia grafiki 60 FPS oraz odizolowane moduły ładowane na żądanie.',
                  'Unified driver & operator career profile, shared 60 FPS graphics settings, and isolated lazy-loaded transport modules.',
                )}
              </p>
            </div>

            <div className="flex items-center gap-5 text-xs font-mono-tabular text-slate-300 shrink-0">
              <div>
                <span className="text-slate-500 block text-[10px] uppercase">{tr('Łączny dystans', 'Total Distance')}</span>
                <strong className="text-sm text-slate-100">{totalDistanceKm.toFixed(1)} km</strong>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase">{tr('Kursy', 'Runs')}</span>
                <strong className="text-sm text-slate-100">{profile.metro.completedCourses + profile.trams.completedCourses + profile.buses.completedCourses}</strong>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase">{tr('Zapis', 'Save')}</span>
                <strong className="text-sm text-[#f5c71a]">{HUB_SAVE_VERSION}</strong>
              </div>
            </div>
          </section>

          <section
            aria-label={tr('Moduły transportowe WTP', 'WTP Transport Modules')}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5"
          >
            {HUB_MODULES.map((meta) => (
              <HubModuleCard
                key={meta.id}
                metadata={meta}
                profile={profile}
                onLaunch={(quickDriveM1) => onLaunchModule(meta.id, quickDriveM1)}
              />
            ))}
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] font-mono-tabular text-slate-500">
            <span>
              WTP Warszawa Simulator Hub · Metro v1.0 FINAL · {tr('F11: Monitor wydajności', 'F11: Performance Monitor')}
            </span>
            <span>
              {tr('Silnik Audio 4.0 · Auto-Scaler 60 FPS · Izolacja VRAM', 'Audio 4.0 Engine · 60 FPS Auto-Scaler · VRAM Isolation')}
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
