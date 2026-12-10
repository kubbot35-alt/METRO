import { useEffect, useState } from 'react';
import {
  getLocalizedRank,
  getRankProgress,
  useFirebaseAuth,
  useI18n,
  type IHubSaveProfile,
  type IWtpLiveSnapshot,
} from '../core';

export interface IHubTopProfileBarProps {
  readonly profile: IHubSaveProfile;
  readonly wtpSnapshot: IWtpLiveSnapshot;
  readonly devMode: boolean;
  readonly onToggleDevMode: () => boolean;
  readonly onOpenSettings: () => void;
  readonly onOpenBackup: () => void;
}

function formatWarsawClock(now: Date): string {
  try {
    return new Intl.DateTimeFormat('pl-PL', {
      timeZone: 'Europe/Warsaw',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(now);
  } catch {
    return now.toTimeString().slice(0, 8);
  }
}

function resolveWtpStatusPresentation(
  status: IWtpLiveSnapshot['status'],
  tr: (pl: string, en: string) => string,
): { readonly label: string; readonly colorClass: string } {
  if (status === 'online') {
    return { label: tr('WTP Live: Online', 'WTP Live: Online'), colorClass: 'text-emerald-400 font-bold' };
  }
  if (status === 'hybrid_cache') {
    return { label: tr('WTP Live: Cache', 'WTP Live: Cached'), colorClass: 'text-amber-300 font-bold' };
  }
  if (status === 'offline_fallback') {
    return { label: tr('WTP Live: Tryb Offline', 'WTP Live: Offline Fallback'), colorClass: 'text-amber-300 font-bold' };
  }
  return { label: tr('WTP Live: Wyłączony', 'WTP Live: Disabled'), colorClass: 'text-slate-300 font-bold' };
}

export function HubTopProfileBar({
  profile,
  wtpSnapshot,
  devMode,
  onToggleDevMode,
  onOpenSettings,
  onOpenBackup,
}: IHubTopProfileBarProps) {
  const { lang, setLanguage, tr } = useI18n();
  const { user, isSigningIn, syncStatus, signInWithGoogle, signOutUser, syncProfileNow } =
    useFirebaseAuth();
  const [clockWarsaw, setClockWarsaw] = useState<string>(() => formatWarsawClock(new Date()));
  const [clickCount, setClickCount] = useState<number>(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClockWarsaw(formatWarsawClock(new Date()));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const handleVersionClick = () => {
    const nextCount = clickCount + 1;
    setClickCount(nextCount);
    if (nextCount >= 5) {
      setClickCount(0);
      const active = onToggleDevMode();
      alert(active ? 'Tryb deweloperski: ON (moduły WIP odblokowane)' : 'Tryb deweloperski: OFF');
    }
  };

  const rankProgress = getRankProgress(profile.totalXp);
  const rankTitle = getLocalizedRank(lang, rankProgress.currentRank.id, rankProgress.currentRank).title;
  const xpPercent = Math.round(rankProgress.progressRatio * 100);
  const wtpMeta = resolveWtpStatusPresentation(wtpSnapshot.status, tr);
  const totalKm = (
    profile.metro.totalDistanceKm +
    profile.trams.totalDistanceKm +
    profile.buses.totalDistanceKm
  ).toFixed(1);
  const firstAlert = wtpSnapshot.alerts[0];
  const bulletinText = firstAlert
    ? tr(firstAlert.titlePl, firstAlert.titleEn)
    : tr(
        'M1/M2/M3, Tramwaje 9/17 i Autobusy 175/179 kursują zgodnie z rozkładem WTP Warszawa.',
        'M1/M2/M3, Trams 9/17, and Buses 175/179 are operating on schedule across Warsaw.',
      );

  return (
    <header
      data-testid="wtp-hub-topbar"
      className="relative z-35 border-b border-slate-700/70 bg-[#080d1a]/95 backdrop-blur-md px-4 py-3 sm:px-6 shadow-2xl"
    >
      <div className="mx-auto max-w-7xl space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-lg bg-[#d61f2c] border-2 border-[#f5c71a] flex items-center justify-center shrink-0 shadow-md">
              <span className="font-display text-sm font-bold tracking-tight text-[#f5c71a]">WTP</span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p
                  onClick={handleVersionClick}
                  className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-[#f5c71a] font-extrabold truncate cursor-pointer select-none"
                  title="WTP Warszawa v2.0"
                >
                  WARSZAWSKI TRANSPORT PUBLICZNY · RELEASE v2.0
                </p>
                {devMode && (
                  <button
                    type="button"
                    onClick={() => {
                      onToggleDevMode();
                      alert('Tryb deweloperski: OFF');
                    }}
                    className="rounded bg-amber-500/20 border border-amber-400 px-1.5 py-0.5 font-mono-tabular text-[9px] font-extrabold text-amber-300 hover:bg-amber-500/30 cursor-pointer whitespace-nowrap shadow"
                    title="Kliknij, aby wyłączyć Dev Mode"
                  >
                    DEV MODE
                  </button>
                )}
              </div>
              <h1 className="font-display text-base sm:text-lg font-bold text-slate-100 leading-tight truncate">
                {tr('WTP Warszawa Simulator v2.0 – Metro, Tramwaje, Autobusy', 'WTP Warsaw Simulator v2.0 – Metro, Trams, Buses')}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 lg:gap-6">
            <div className="min-w-[190px] sm:min-w-[225px] bg-slate-900/80 rounded-xl p-2.5 border border-slate-800 shadow-inner">
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <span className="font-bold text-slate-100 truncate">
                  {profile.driverName}
                  {profile.isMasterDispatcherUnlocked ? ' ★' : ''}
                </span>
                <span className="font-mono-tabular font-extrabold text-[#f5c71a] shrink-0">
                  {profile.totalXp.toLocaleString('pl-PL')} XP
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-[#f5c71a] transition-all duration-300 shadow"
                  style={{ width: `${Math.max(4, xpPercent)}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] font-mono-tabular text-slate-300">
                <span className="truncate font-medium">
                  {profile.isMasterDispatcherUnlocked
                    ? tr('Mistrz WTP Warszawa', 'Master of WTP Warsaw')
                    : rankTitle}
                </span>
                <span className={`shrink-0 font-bold ${wtpMeta.colorClass}`}>{wtpMeta.label}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {user ? (
                <>
                  <button
                    type="button"
                    data-testid="hub-cloud-sync-btn"
                    onClick={() => void syncProfileNow(profile)}
                    disabled={syncStatus === 'syncing'}
                    className="px-3 py-2 rounded-lg border border-emerald-500/70 bg-emerald-950/90 hover:bg-emerald-900 text-xs font-bold text-emerald-100 cursor-pointer whitespace-nowrap shrink-0 hub-btn-transition disabled:opacity-60 shadow-md"
                  >
                    {syncStatus === 'syncing'
                      ? tr('Zapisuję...', 'Syncing...')
                      : tr('Chmura ✓', 'Cloud ✓')}
                  </button>
                  <button
                    type="button"
                    data-testid="hub-firebase-signout-btn"
                    onClick={() => void signOutUser()}
                    className="px-2.5 py-2 rounded-lg border border-slate-700 bg-slate-900/95 hover:border-rose-400/80 text-xs font-bold text-slate-100 cursor-pointer whitespace-nowrap shrink-0 hub-btn-transition shadow-md"
                  >
                    {tr('Wyloguj', 'Sign out')}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  data-testid="hub-firebase-signin-btn"
                  onClick={() => void signInWithGoogle()}
                  disabled={isSigningIn}
                  className="px-3 py-2 rounded-lg border border-sky-400/70 bg-sky-950/90 hover:bg-sky-900 text-xs font-bold text-sky-100 cursor-pointer whitespace-nowrap shrink-0 hub-btn-transition disabled:opacity-60 shadow-md"
                >
                  {isSigningIn
                    ? tr('Logowanie...', 'Signing in...')
                    : tr('Konto Google (Chmura)', 'Google Sign-In (Cloud)')}
                </button>
              )}
              <button
                type="button"
                data-testid="hub-lang-toggle"
                onClick={() => setLanguage(lang === 'pl' ? 'en' : 'pl')}
                className="px-2.5 py-2 rounded-lg border border-slate-700 bg-slate-900/95 hover:border-[#f5c71a]/80 text-xs font-mono-tabular font-extrabold text-slate-100 cursor-pointer whitespace-nowrap shrink-0 hub-btn-transition shadow-md"
              >
                {lang === 'pl' ? 'PL / EN' : 'EN / PL'}
              </button>
              <button
                type="button"
                data-testid="hub-settings-btn"
                onClick={onOpenSettings}
                className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900/95 hover:border-slate-400 text-xs font-bold text-slate-100 cursor-pointer whitespace-nowrap shrink-0 hub-btn-transition shadow-md"
              >
                {tr('Ustawienia', 'Settings')}
              </button>
              <button
                type="button"
                data-testid="hub-backup-btn"
                onClick={onOpenBackup}
                className="px-3 py-2 rounded-lg border border-[#f5c71a]/70 bg-[#f5c71a]/20 hover:bg-[#f5c71a]/30 text-xs font-bold text-[#f5c71a] cursor-pointer whitespace-nowrap shrink-0 hub-btn-transition shadow-md"
              >
                {tr('Zapis (.json)', 'Save (.json)')}
              </button>
            </div>
          </div>
        </div>

        {/* Live Warsaw Status Bar (Europe/Warsaw Clock, Weather, Total km & WTP Live Bulletin) */}
        <div
          data-testid="hub-live-warsaw-statusbar"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700/80 bg-slate-950/95 px-3 py-2 font-mono-tabular text-[11px] text-slate-200 shadow"
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[#f5c71a] font-bold">
              🕒 Europe/Warsaw: {clockWarsaw}
            </span>
            <span className="text-sky-300 font-medium">
              {tr('☀ Warszawa: 19°C · Pogodnie (Przyczepność 100%)', '☀ Warsaw: 19°C · Clear (Adhesion 100%)')}
            </span>
            <span className="text-emerald-300 font-bold" data-testid="hub-total-km-badge">
              {tr('Łączny przebieg WTP:', 'Total WTP Distance:')} {totalKm} km
            </span>
          </div>
          <div className="truncate max-w-xl text-slate-200">
            <span className="text-amber-300 font-bold">{tr('Biuletyn WTP:', 'WTP Bulletin:')}</span>{' '}
            {bulletinText}
          </div>
        </div>
      </div>
    </header>
  );
}
