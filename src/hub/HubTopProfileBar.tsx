import {
  getLocalizedRank,
  getRankProgress,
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

function resolveWtpStatusPresentation(
  status: IWtpLiveSnapshot['status'],
  tr: (pl: string, en: string) => string,
): { readonly label: string; readonly colorClass: string } {
  if (status === 'online') {
    return { label: tr('WTP Live: Online', 'WTP Live: Online'), colorClass: 'text-emerald-400' };
  }
  if (status === 'hybrid_cache') {
    return { label: tr('WTP Live: Pamięć podręczna', 'WTP Live: Cached'), colorClass: 'text-amber-300' };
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
  const rankProgress = getRankProgress(profile.totalXp);
  const rankTitle = getLocalizedRank(lang, rankProgress.currentRank.id, rankProgress.currentRank).title;
  const xpPercent = Math.round(rankProgress.progressRatio * 100);
  const wtpMeta = resolveWtpStatusPresentation(wtpSnapshot.status, tr);

  return (
    <header
      data-testid="wtp-hub-topbar"
      className="border-b border-slate-800/90 bg-[#080c16]/95 px-4 py-3 sm:px-6"
    >
      <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-lg bg-[#d61f2c] border-2 border-[#f5c71a] flex items-center justify-center shrink-0">
            <span className="font-display text-sm font-bold tracking-tight text-[#f5c71a]">WTP</span>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-[#f5c71a] font-bold truncate">
              WARSZAWSKI TRANSPORT PUBLICZNY
            </p>
            <h1 className="font-display text-base sm:text-lg font-bold text-slate-50 leading-tight truncate">
              {tr('WTP Warszawa Simulator Hub', 'WTP Warsaw Simulator Hub')}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 lg:gap-6">
          <div className="min-w-[180px] sm:min-w-[215px]">
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <span className="font-semibold text-slate-100 truncate">{profile.driverName}</span>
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
              <span className="truncate">{rankTitle}</span>
              <span className={`shrink-0 font-semibold ${wtpMeta.colorClass}`}>{wtpMeta.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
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
    </header>
  );
}
