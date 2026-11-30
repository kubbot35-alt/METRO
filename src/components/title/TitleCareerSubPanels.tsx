import { useRef, useState, type ChangeEvent } from 'react';
import type { ICareerBackupImportResult, IDailyShiftStreakState } from '../../domain/careerBackupService';
import { DRIVER_RANKS, getPunctualityPercent, getRankProgress } from '../../domain/driverProfile';
import { getLocalizedAchievement, getLocalizedRank } from '../../domain/i18nCatalog';
import type { ISavedTachographRecord } from '../../domain/lastTachographStorage';
import { formatLeaderboardDate } from '../../domain/leaderboard';
import type { IAchievementRecord, IAchievementSpec, IDriverProfileStats, ILeaderboardEntry } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';
import { LeaderboardPanel } from '../LeaderboardPanel';
import { ProfilePromotionGrid } from '../modals/ProfilePromotionGrid';
import { TachographChart } from '../TachographChart';
import { TrainLicenseBadgesRow } from './TrainLicenseBadgesRow';

function formatTimeShort(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m ${Math.floor(sec % 60)}s`;
}

function CareerStatCard({ label, value, sub }: { readonly label: string; readonly value: string; readonly sub?: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/75 px-3 py-2">
      <p className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400">{label}</p>
      <p className="text-base font-mono-tabular font-bold text-slate-50 mt-0.5">{value}</p>
      {sub && <p className="text-[10px] font-mono-tabular text-slate-400">{sub}</p>}
    </div>
  );
}

function CareerRankBox({ xp }: { readonly xp: number }) {
  const { lang } = useI18n();
  const progress = getRankProgress(xp);
  const rankLoc = getLocalizedRank(lang, progress.currentRank.id, progress.currentRank);
  const rankIdx = DRIVER_RANKS.findIndex((r) => r.id === progress.currentRank.id) + 1;
  return (
    <div className="rounded-lg border border-slate-700/80 bg-slate-900/75 p-3.5 space-y-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-10 h-10 rounded-md flex items-center justify-center font-display text-lg font-bold text-slate-950" style={{ backgroundColor: progress.currentRank.badgeColor }}>{rankIdx}</span>
          <div><p className="font-display text-lg font-bold text-slate-50 leading-tight">{rankLoc.title}</p><p className="text-[11px] text-slate-400">{rankLoc.description}</p></div>
        </div>
        <span data-testid="profile-xp-total" className="font-mono-tabular text-lg font-bold text-[#f5c71a]">{xp} XP</span>
      </div>
      <div className="w-full h-2 bg-slate-800 rounded overflow-hidden"><div className="h-full transition-all" style={{ width: `${Math.round(progress.progressRatio * 100)}%`, backgroundColor: progress.currentRank.badgeColor }} /></div>
    </div>
  );
}

export function CareerOverviewPanel({ profile, dailyShiftState }: { readonly profile: IDriverProfileStats; readonly dailyShiftState: IDailyShiftStreakState }) {
  const { tr } = useI18n();
  const progress = getRankProgress(profile.xp);
  const pct = getPunctualityPercent(profile);
  return (
    <div data-testid="career-overview-panel" className="space-y-3">
      <CareerRankBox xp={profile.xp} />
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <CareerStatCard label={tr('Przejechane km', 'Distance')} value={`${profile.totalDistanceKm.toFixed(1)} km`} />
        <CareerStatCard label={tr('Pasażerowie', 'Passengers')} value={String(profile.totalPassengers)} />
        <CareerStatCard label={tr('Kursy', 'Runs')} value={String(profile.completedCourses)} />
        <CareerStatCard label={tr('Czas jazdy', 'Drive Time')} value={formatTimeShort(profile.totalDriveTimeSec)} />
        <CareerStatCard label={tr('Najwyższa ocena', 'Best Grade')} value={profile.highestGrade ?? '—'} />
        <CareerStatCard label={tr('Punktualność', 'Punctuality')} value={pct !== null ? `${pct}%` : '—'} sub={`${tr('Zmiana Dnia:', 'Daily Streak:')} ${dailyShiftState.streakDays}d`} />
      </div>
      <TrainLicenseBadgesRow profile={profile} />
      <ProfilePromotionGrid xp={profile.xp} currentRankId={progress.currentRank.id} />
    </div>
  );
}

function CareerAchievementRow({ spec, unlockedIso }: { readonly spec: IAchievementSpec; readonly unlockedIso?: string }) {
  const { lang } = useI18n();
  const loc = getLocalizedAchievement(lang, spec.id, spec);
  return (
    <div className={`rounded-lg border p-2.5 ${unlockedIso ? 'border-[#f5c71a]/55 bg-[#f5c71a]/10' : 'border-slate-800 bg-slate-950/60 opacity-70'}`}>
      <div className="flex items-center justify-between gap-2">
        <span className={`font-display text-xs font-bold ${unlockedIso ? 'text-[#f5c71a]' : 'text-slate-300'}`}>{loc.title}</span>
        {unlockedIso && <span className="text-[10px] font-mono-tabular text-emerald-300">{formatLeaderboardDate(unlockedIso)}</span>}
      </div>
      <p className="text-[11px] text-slate-400 mt-1 leading-snug">{loc.description}</p>
    </div>
  );
}

export function CareerAchievementsPanel({ catalog, unlocked }: { readonly catalog: readonly IAchievementSpec[]; readonly unlocked: readonly IAchievementRecord[] }) {
  const { tr } = useI18n();
  const map = new Map(unlocked.map((r) => [r.id, r.unlockedAtIso]));
  const pct = catalog.length > 0 ? Math.round((map.size / catalog.length) * 100) : 0;
  return (
    <div data-testid="career-achievements-panel" className="space-y-3">
      <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-3">
        <div className="flex items-center justify-between text-xs font-mono-tabular mb-1.5">
          <span className="text-slate-300 uppercase">{tr('Odznaki maszynisty', 'Driver Badges')}</span>
          <span className="font-bold text-[#f5c71a]">{map.size} / {catalog.length} ({pct}%)</span>
        </div>
        <div className="w-full h-2 bg-slate-800 rounded overflow-hidden"><div className="h-full bg-[#f5c71a]" style={{ width: `${pct}%` }} /></div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[360px] overflow-y-auto metro-scroll pr-1">
        {catalog.map((spec) => <CareerAchievementRow key={spec.id} spec={spec} unlockedIso={map.get(spec.id)} />)}
      </div>
    </div>
  );
}

export function CareerRecordsPanel({ entries, lastTachograph }: { readonly entries: readonly ILeaderboardEntry[]; readonly lastTachograph: ISavedTachographRecord | null }) {
  const { tr } = useI18n();
  return (
    <div data-testid="career-records-panel" className="space-y-3">
      <LeaderboardPanel entries={entries} />
      <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <p className="text-[10px] font-mono-tabular uppercase tracking-[0.16em] text-[#f5c71a] font-bold">{tr('Ostatni zapis tachografu', 'Last Saved Tachograph')}</p>
          {lastTachograph && <span className="text-xs font-mono-tabular text-slate-200">{lastTachograph.lineId} · {lastTachograph.trainName} · {lastTachograph.score} {tr('pkt', 'pts')} ({lastTachograph.grade})</span>}
        </div>
        {lastTachograph ? <TachographChart tachograph={lastTachograph.tachograph} /> : (
          <p className="text-xs text-slate-400 py-4 text-center">{tr('Brak zapisanego wykresu prędkości. Ukończ kurs, aby zobaczyć tachograf.', 'No saved speed trace yet. Complete a run to view the tachograph.')}</p>
        )}
      </div>
    </div>
  );
}

function triggerBackupDownload(json: string): void {
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `warsaw-metro-career-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function CareerResetRow({ onConfirm }: { readonly onConfirm: () => void }) {
  const { tr } = useI18n();
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="pt-3 border-t border-slate-800 flex items-center gap-2">
      {confirm ? (
        <>
          <button type="button" data-testid="profile-confirm-reset-btn" onClick={() => { onConfirm(); setConfirm(false); }} className="px-3 py-1.5 rounded bg-[#d61f2c] text-white text-xs font-mono-tabular font-bold cursor-pointer">{tr('Tak, wyzeruj', 'Confirm Reset')}</button>
          <button type="button" onClick={() => setConfirm(false)} className="px-3 py-1.5 rounded border border-slate-700 text-slate-300 text-xs font-mono-tabular cursor-pointer">{tr('Anuluj', 'Cancel')}</button>
        </>
      ) : (
        <button type="button" data-testid="profile-reset-btn" onClick={() => setConfirm(true)} className="px-3 py-1.5 rounded border border-slate-700 text-slate-400 hover:text-rose-300 text-xs font-mono-tabular cursor-pointer">{tr('Resetuj statystyki kariery', 'Reset Career Stats')}</button>
      )}
    </div>
  );
}

export function CareerSavePanel({ onExport, onImport, onReset }: { readonly onExport: () => string; readonly onImport: (raw: string) => ICareerBackupImportResult; readonly onReset: () => void }) {
  const { tr } = useI18n();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [status, setStatus] = useState<{ readonly ok: boolean; readonly text: string } | null>(null);
  const handleFile = (e: ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((raw) => {
      const res = onImport(raw);
      setStatus({ ok: res.ok, text: res.ok ? tr(`Przywrócono zapis (${res.summary.xp} XP).`, `Save restored (${res.summary.xp} XP).`) : tr(res.errorPl, res.errorEn) });
    });
    e.target.value = '';
  };
  return (
    <div data-testid="career-save-panel" className="rounded-lg border border-slate-800 bg-slate-900/75 p-4 space-y-3">
      <p className="text-xs text-slate-300 leading-relaxed">{tr('Eksportuj lub przywróć cały postęp kariery (XP, rangi, malowania, odznaki, TOP 5, Zmiana Dnia i własne linie) jako plik .json.', 'Export or restore your full career progress (XP, ranks, liveries, badges, TOP 5, Daily Shift, and custom lines) as a .json file.')}</p>
      {status && <p data-testid="profile-backup-status" className={`text-xs font-mono-tabular font-bold ${status.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{status.text}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" data-testid="profile-export-save-btn" onClick={() => { triggerBackupDownload(onExport()); setStatus({ ok: true, text: tr('Pobrano plik zapisu (.json).', 'Save file (.json) downloaded.') }); }} className="px-3.5 py-2 rounded-md border border-cyan-400/70 bg-cyan-950/75 hover:bg-cyan-900 text-cyan-100 text-xs font-mono-tabular font-bold cursor-pointer">{tr('Eksportuj zapis (.json)', 'Export Save (.json)')}</button>
        <button type="button" data-testid="profile-import-save-btn" onClick={() => fileRef.current?.click()} className="px-3.5 py-2 rounded-md border border-emerald-400/70 bg-emerald-950/75 hover:bg-emerald-900 text-emerald-100 text-xs font-mono-tabular font-bold cursor-pointer">{tr('Importuj zapis (.json)', 'Import Save (.json)')}</button>
        <input ref={fileRef} type="file" accept=".json,application/json" data-testid="profile-import-file-input" onChange={handleFile} className="hidden" />
      </div>
      <CareerResetRow onConfirm={() => { onReset(); setStatus({ ok: true, text: tr('Zresetowano karierę.', 'Career reset.') }); }} />
    </div>
  );
}
