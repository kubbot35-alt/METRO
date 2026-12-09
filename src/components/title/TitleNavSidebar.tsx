import type { ReactNode } from 'react';
import { getRankProgress } from '../../domain/driverProfile';
import { getLocalizedRank } from '../../domain/i18nCatalog';
import type { IDriverProfileStats, IGamepadStatus } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';
import type { MainMenuTabId } from './titleTypes';

interface ISidebarProps {
  readonly activeTab: MainMenuTabId;
  readonly driverProfile: IDriverProfileStats;
  readonly gamepadStatus: IGamepadStatus;
  readonly onSelectTab: (tab: MainMenuTabId) => void;
  readonly onToggleHelp: () => void;
  readonly onReturnToHub?: () => void;
}

const MENU_TABS: ReadonlyArray<{ readonly id: MainMenuTabId; readonly pl: string; readonly en: string; readonly shortPl: string; readonly shortEn: string }> = [
  { id: 'play', pl: 'Graj', en: 'Play', shortPl: 'Graj', shortEn: 'Play' },
  { id: 'special', pl: 'Tryby specjalne', en: 'Special Modes', shortPl: 'Tryby', shortEn: 'Modes' },
  { id: 'depot', pl: 'Zajezdnia', en: 'Depot', shortPl: 'Tabor', shortEn: 'Depot' },
  { id: 'career', pl: 'Kariera', en: 'Career', shortPl: 'Kariera', shortEn: 'Career' },
  { id: 'settings', pl: 'Ustawienia', en: 'Settings', shortPl: 'Opcje', shortEn: 'Setup' },
];

function MenuTabIcon({ id }: { readonly id: MainMenuTabId }): ReactNode {
  if (id === 'play') return <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>;
  if (id === 'special') return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="12 2 15 8.5 22 9.3 17 14 18.4 21 12 17.5 5.6 21 7 14 2 9.3 9 8.5 12 2" /></svg>;
  if (id === 'depot') return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="4" y="4" width="16" height="14" rx="3" /><path d="M4 12h16M8 18l-2 3M16 18l2 3" /></svg>;
  if (id === 'career') return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="8" r="5" /><path d="M9 13l-2 8 5-2.5L17 21l-2-8" /></svg>;
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" /></svg>;
}

function MetroBrandBadge() {
  const { tr } = useI18n();
  return (
    <div className="flex items-center gap-2.5">
      <div className="w-10 h-10 rounded-lg bg-[#d61f2c] border-2 border-[#f5c71a] flex items-center justify-center shadow-lg shrink-0">
        <span className="font-display text-lg font-bold text-[#f5c71a] leading-none">M</span>
      </div>
      <div className="min-w-0">
        <p className="text-[9.5px] font-mono-tabular uppercase tracking-[0.16em] text-[#f5c71a] font-bold truncate">METRO WARSZAWSKIE</p>
        <div className="flex items-center gap-1.5 mt-0.5">
          <h1 className="font-display text-base font-bold text-slate-50 leading-tight truncate">{tr('Symulator 3D', '3D Simulator')}</h1>
          <span
            data-testid="release-version-badge"
            className="px-1.5 py-0.5 rounded border border-emerald-400/50 bg-emerald-500/15 text-[8.5px] font-mono-tabular font-bold text-emerald-300 whitespace-nowrap shrink-0"
          >
            v1.0 FINAL
          </span>
        </div>
      </div>
    </div>
  );
}

function LanguageAndHelpRow({ onToggleHelp }: { readonly onToggleHelp: () => void }) {
  const { lang, setLanguage, tr } = useI18n();
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" data-testid="title-lang-toggle" onClick={() => setLanguage(lang === 'pl' ? 'en' : 'pl')} className="flex-1 px-2.5 py-1.5 rounded-md border border-slate-700/80 bg-slate-900/75 hover:border-[#f5c71a]/70 text-xs font-mono-tabular font-bold text-slate-200 cursor-pointer">
        {lang === 'pl' ? 'PL / EN' : 'EN / PL'}
      </button>
      <button type="button" data-testid="title-help-btn" aria-label={tr('Skróty Klawiszowe i Poradnik [H]', 'Controls & Quick Start Guide [H]')} onClick={onToggleHelp} className="px-2.5 h-8 rounded-md border border-slate-700/80 bg-slate-900/75 hover:border-[#f5c71a]/70 text-xs font-mono-tabular font-bold text-[#f5c71a] cursor-pointer whitespace-nowrap">
        {tr('Pomoc [H]', 'Help [H]')}
      </button>
    </div>
  );
}

export function TitleNavSidebar({ activeTab, driverProfile, gamepadStatus, onSelectTab, onToggleHelp, onReturnToHub }: ISidebarProps) {
  const { lang, tr } = useI18n();
  const progress = getRankProgress(driverProfile.xp);
  const rankTitle = getLocalizedRank(lang, progress.currentRank.id, progress.currentRank).title;
  return (
    <>
      <aside className="hidden lg:flex flex-col justify-between w-[236px] shrink-0 metro-glass-panel rounded-xl p-3.5 shadow-2xl h-full max-h-full overflow-y-auto metro-scroll">
        <div className="space-y-4">
          <MetroBrandBadge />
          {onReturnToHub && (
            <button
              type="button"
              data-testid="return-to-wtp-hub-btn"
              onClick={onReturnToHub}
              className="w-full px-3 py-2 rounded-lg border border-[#f5c71a]/45 bg-[#f5c71a]/10 hover:bg-[#f5c71a]/20 text-left text-[11px] font-mono-tabular font-bold uppercase tracking-wide text-[#f5c71a] transition-colors cursor-pointer whitespace-nowrap truncate"
            >
              {tr('← WRÓĆ DO HUBU WTP', '← RETURN TO WTP HUB')}
            </button>
          )}
          <div className="rounded-lg bg-slate-900/70 border border-slate-800 px-3 py-2">
            <p className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400">{rankTitle}</p>
            <div className="flex items-center justify-between text-xs font-mono-tabular mt-0.5">
              <span className="font-bold text-[#f5c71a]">{driverProfile.xp} XP</span>
              <span className="text-slate-400">{driverProfile.completedCourses} {tr('kursów', 'runs')}</span>
            </div>
          </div>
          <nav aria-label={tr('Menu główne', 'Main menu')} className="flex flex-col gap-1.5">
            {MENU_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button key={tab.id} type="button" data-testid={`menu-tab-${tab.id}`} aria-current={active ? 'page' : undefined} onClick={() => onSelectTab(tab.id)} className={`w-full px-3 py-2.5 rounded-lg border text-left flex items-center gap-2.5 text-sm font-semibold transition-all cursor-pointer ${active ? 'bg-[#f5c71a]/16 border-[#f5c71a] text-[#f5c71a] shadow' : 'bg-slate-900/50 border-slate-800/80 text-slate-300 hover:text-white hover:border-slate-600'}`}>
                  <MenuTabIcon id={tab.id} />
                  <span>{tr(tab.pl, tab.en)}</span>
                </button>
              );
            })}
          </nav>
        </div>
        <div className="space-y-2.5 pt-3 border-t border-slate-800/80">
          <LanguageAndHelpRow onToggleHelp={onToggleHelp} />
          <p className="text-[10px] font-mono-tabular text-slate-400 truncate">
            {gamepadStatus.connected ? `PAD: ${gamepadStatus.name}` : tr('STP Kabaty · Podgląd na żywo', 'STP Kabaty · Live 3D View')}
          </p>
        </div>
      </aside>
      <header className="lg:hidden flex items-center justify-between gap-2 metro-glass-panel rounded-xl px-3 py-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {onReturnToHub && (
            <button
              type="button"
              data-testid="mobile-return-to-wtp-hub-btn"
              onClick={onReturnToHub}
              className="px-2 py-1.5 rounded-md border border-[#f5c71a]/50 bg-[#f5c71a]/10 text-[10px] font-mono-tabular font-bold text-[#f5c71a] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {tr('← HUB', '← HUB')}
            </button>
          )}
          <MetroBrandBadge />
        </div>
        <div className="shrink-0"><LanguageAndHelpRow onToggleHelp={onToggleHelp} /></div>
      </header>
      <nav aria-label={tr('Nawigacja mobilna', 'Mobile navigation')} className="lg:hidden fixed bottom-2 inset-x-2 z-30 metro-glass-panel rounded-xl p-1 grid grid-cols-5 gap-1 shadow-2xl">
        {MENU_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button key={tab.id} type="button" data-testid={`mobile-menu-tab-${tab.id}`} aria-current={active ? 'page' : undefined} onClick={() => onSelectTab(tab.id)} className={`py-1.5 px-1 rounded-lg flex flex-col items-center justify-center gap-0.5 text-[10px] font-mono-tabular font-bold transition-colors cursor-pointer ${active ? 'bg-[#f5c71a] text-slate-950' : 'text-slate-300 hover:text-white'}`}>
              <MenuTabIcon id={tab.id} />
              <span className="truncate max-w-full">{tr(tab.shortPl, tab.shortEn)}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
