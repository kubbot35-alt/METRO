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
    return { label: tr('WTP Live: Online', 'WTP Live: Online'), colorClass: 'text-emerald-400' };
  }
  if (status === 'hybrid_cache') {
    return { label: tr('WTP Live: Cache', 'WTP Live: Cached'), colorClass: 'text-amber-300' };
  }
  if (status === 'offline_fallback') {
    return { label: tr('WTP Live: Tryb Offline', 'WTP Live: Offline Fallback'), colorClass: 'text-amber-300' };
  }
  return { label: tr('WTP Live: Wyłączony', 'WTP Live: Disabled'), colorClass: 'text-slate-400' };
}

export function HubTopProfileBar({
  profile,
  wtpSnapshot,
  onOpenSettings,
  onOpenBackup,
}: IHubTopProfileBarProps) {
  const { lang, setLanguage, tr } = useI18n();
  const { user, isSigningIn, syncStatus, signInWithGoogle, signOutUser, syncProfileNow } =
    useFirebaseAuth();
  const [clockWarsaw, setClockWarsaw] = useState<string>(() => formatWarsawClock(new Date()));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClockWarsaw(formatWarsawClock(new Date()));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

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
      className="border-b border-slate-800/90 bg-[#080c16]/95 px-4 py-2.5 sm:px-6"
    >
      <div className="mx-auto max-w-7xl space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-lg bg-[#d61f2c] border-2 border-[#f5c71a] flex items-center justify-center shrink-0">
              <span className="font-display text-sm font-bold tracking-tight text-[#f5c71a]">WTP</span>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-[#f5c71a] font-bold truncate">
                WARSZAWSKI TRANSPORT PUBLICZNY · RELEASE v2.0
              </p>
              <h1 className="font-display text-base sm:text-lg font-bold text-slate-50 leading-tight truncate">
                {tr('WTP Warszawa Simulator v2.0 – Metro, Tramwaje, Autobusy', 'WTP Warsaw Simulator v2.0 – Metro, Trams, Buses')}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 lg:gap-6">
            <div className="min-w-[190px] sm:min-w-[225px]">
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <span className="font-semibold text-slate-100 truncate">
                  {profile.driverName}
                  {profile.isMasterDispatcherUnlocked ? ' ★' : ''}
                </span>
                <span className="font-mono-tabular font-bold text-[#f5c71a] shrink-0">
                  {profile.totalXp.toLocaleString('pl-PL')} XP
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-[#f5c71a] transition-all duration-300"
                  style={{ width: `${Math.max(4, xpPercent)}%` }}
                />
              </div>
              <div className="mt-1 flex items-center justify-between gap-2 text-[10px] font-mono-tabular text-slate-400">
                <span className="truncate">
                  {profile.isMasterDispatcherUnlocked
                    ? tr('Mistrz WTP Warszawa', 'Master of WTP Warsaw')
                    : rankTitle}
                </span>
                <span className={`shrink-0 font-semibold ${wtpMeta.colorClass}`}>{wtpMeta.label}</span>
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
                    className="px-3 py-2 rounded-lg border border-emerald-500/50 bg-emerald-950/45 hover:bg-emerald-900/60 text-xs font-semibold text-emerald-200 cursor-pointer whitespace-nowrap shrink-0 transition-colors disabled:opacity-60"
                  >
                    {syncStatus === 'syncing'
                      ? tr('Zapisuję...', 'Syncing...')
                      : tr('Chmura ✓', 'Cloud ✓')}
                  </button>
                  <button
                    type="button"
                    data-testid="hub-firebase-signout-btn"
                    onClick={() => void signOutUser()}
                    className="px-2.5 py-2 rounded-lg border border-slate-700/80 bg-slate-900/80 hover:border-rose-400/70 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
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
                  className="px-3 py-2 rounded-lg border border-sky-400/60 bg-sky-500/20 hover:bg-sky-500/30 text-xs font-semibold text-sky-100 cursor-pointer whitespace-nowrap shrink-0 transition-colors disabled:opacity-60"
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
                className="px-2.5 py-2 rounded-lg border border-slate-700/80 bg-slate-900/80 hover:border-[#f5c71a]/70 text-xs font-mono-tabular font-bold text-slate-200 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                {lang === 'pl' ? 'PL / EN' : 'EN / PL'}
              </button>
              <button
                type="button"
                data-testid="hub-settings-btn"
                onClick={onOpenSettings}
                className="px-3 py-2 rounded-lg border border-slate-700/80 bg-slate-900/80 hover:border-slate-500 text-xs font-semibold text-slate-100 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                {tr('Ustawienia', 'Settings')}
              </button>
              <button
                type="button"
                data-testid="hub-backup-btn"
                onClick={onOpenBackup}
                className="px-3 py-2 rounded-lg border border-[#f5c71a]/45 bg-[#f5c71a]/10 hover:bg-[#f5c71a]/20 text-xs font-semibold text-[#f5c71a] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                {tr('Zapis (.json)', 'Save (.json)')}
              </button>
            </div>
          </div>
        </div>

        {/* Live Warsaw Status Bar (Europe/Warsaw Clock, Weather, Total km & WTP Live Bulletin) */}
        <div
          data-testid="hub-live-warsaw-statusbar"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/90 bg-slate-950/90 px-3 py-1.5 font-mono-tabular text-[11px] text-slate-300"
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[#f5c71a] font-bold">
              🕒 Europe/Warsaw: {clockWarsaw}
            </span>
            <span className="text-sky-300">
              {tr('☀ Warszawa: 19°C · Pogodnie (Przyczepność 100%)', '☀ Warsaw: 19°C · Clear (Adhesion 100%)')}
            </span>
            <span className="text-emerald-300 font-bold" data-testid="hub-total-km-badge">
              {tr('Łączny przebieg WTP:', 'Total WTP Distance:')} {totalKm} km
            </span>
          </div>
          <div className="truncate max-w-xl text-slate-300">
            <span className="text-amber-300 font-bold">{tr('Biuletyn WTP:', 'WTP Bulletin:')}</span>{' '}
            {bulletinText}
          </div>
        </div>
      </div>
    </header>
  );
}
