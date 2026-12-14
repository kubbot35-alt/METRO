import type { IDailyShiftStreakState } from '../../domain/careerBackupService';
import type { IDailyShiftAssignment } from '../../domain/dailyShiftSystem';
import type { GameModeId } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';
import { DailyContractsQuickTile } from './DailyContractsQuickTile';
import { LineAndVariantSection } from './LineAndVariantSection';
import { TitlePlayConditionsRow } from './TitlePlayConditionsRow';
import type { ITitleOverlayProps } from './titleTypes';

type PlayPillId = 'duty' | 'full_shift' | 'daily_shift' | 'sandbox' | 'passenger';

interface IPlayModePillMeta {
  readonly id: PlayPillId;
  readonly pl: string;
  readonly en: string;
  readonly badgePl: string;
  readonly badgeEn: string;
}

const PLAY_MODE_PILLS: readonly IPlayModePillMeta[] = [
  { id: 'duty', pl: 'Tryb Służbowy', en: 'Duty Mode', badgePl: 'REKORDY', badgeEn: 'RECORDS' },
  { id: 'full_shift', pl: 'Pełna Służba', en: 'Full Shift', badgePl: '3 ETAPY · +150%', badgeEn: '3 STAGES · +150%' },
  { id: 'daily_shift', pl: 'Zmiana Dnia', en: 'Daily Shift', badgePl: '2× XP', badgeEn: '2× XP' },
  { id: 'sandbox', pl: 'Wolna Jazda', en: 'Sandbox', badgePl: 'ATO · SWOBODA', badgeEn: 'ATO · FREE' },
  { id: 'passenger', pl: 'Tryb Pasażera', en: 'Passenger Mode', badgePl: 'SWOBODNY · M1↔M2', badgeEn: 'FREE-ROAM · M1↔M2' },
];

function isPillSelected(pillId: PlayPillId, mode: GameModeId, dailyActive: boolean): boolean {
  if (pillId === 'daily_shift') return dailyActive;
  if (dailyActive) return false;
  return mode === pillId;
}

function PlayModePill({ meta, selected, onClick }: { readonly meta: IPlayModePillMeta; readonly selected: boolean; readonly onClick: () => void }) {
  const { tr } = useI18n();
  const cls = selected
    ? meta.id === 'daily_shift'
      ? 'border-[#f5c71a] bg-[#f5c71a]/18 text-white shadow'
      : 'border-emerald-400 bg-emerald-500/15 text-white shadow'
    : 'border-slate-700/80 bg-slate-900/75 text-slate-300 hover:border-slate-500';
  return (
    <button type="button" data-testid={`select-mode-${meta.id}`} aria-pressed={selected} onClick={(e) => { e.currentTarget.blur(); onClick(); }} className={`rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer flex flex-col items-start gap-1 ${cls}`}>
      <span className="font-display text-xs font-bold leading-tight">{tr(meta.pl, meta.en)}</span>
      <span className={`text-[9px] font-mono-tabular font-bold px-1.5 py-0.5 rounded ${selected ? 'bg-[#f5c71a] text-slate-950' : 'bg-slate-800 text-slate-400'}`}>
        {tr(meta.badgePl, meta.badgeEn)}
      </span>
    </button>
  );
}

function DailyShiftSummaryBanner({ assignment, streak }: { readonly assignment: IDailyShiftAssignment; readonly streak: IDailyShiftStreakState }) {
  const { tr } = useI18n();
  return (
    <div data-testid="daily-shift-banner" className="rounded-lg border border-[#f5c71a]/60 bg-[#f5c71a]/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="min-w-0">
        <span className="font-display font-bold text-[#f5c71a]">{tr(assignment.titlePl, assignment.titleEn)}</span>
        <span className="ml-2 font-mono-tabular text-slate-200">{assignment.lineId} · {assignment.trainModelId.toUpperCase()} · {assignment.weatherMode.toUpperCase()}</span>
      </div>
      <div className="flex items-center gap-2 font-mono-tabular text-[11px] shrink-0">
        <span className="px-1.5 py-0.5 rounded bg-[#d61f2c] text-white font-bold">+100% XP</span>
        <span className="text-amber-200 font-bold">{tr('Seria:', 'Streak:')} {streak.streakDays} {tr('dni', 'days')}</span>
      </div>
    </div>
  );
}

function resolveStartButtonLabel(props: ITitleOverlayProps, badge: string, tr: (pl: string, en: string) => string): string {
  if (props.dailyShiftActive) return tr(`ROZPOCZNIJ ZMIANĘ DNIA (${badge})`, `START DAILY SHIFT (${badge})`);
  if (props.selectedGameMode === 'full_shift') return tr(`ROZPOCZNIJ PEŁNĄ SŁUŻBĘ (${badge})`, `START FULL SHIFT (${badge})`);
  if (props.selectedGameMode === 'sandbox') return tr(`URUCHOM WOLNĄ JAZDĘ (${badge})`, `START SANDBOX (${badge})`);
  if (props.selectedGameMode === 'passenger') return tr(`URUCHOM TRYB PASAŻERA (${badge})`, `START PASSENGER MODE (${badge})`);
  return tr(`ROZPOCZNIJ SŁUŻBĘ (${badge})`, `START DUTY (${badge})`);
}

export function TitlePlayTab(props: ITitleOverlayProps & { readonly onOpenCareerContracts?: () => void }) {
  const { tr } = useI18n();
  const badge = props.activeLine.badgeCode ?? props.activeLine.id;
  const ctaLabel = resolveStartButtonLabel(props, badge, tr);
  const handlePill = (id: PlayPillId): void => (id === 'daily_shift' ? props.onSelectDailyShift() : props.onSelectGameMode(id));
  return (
    <section data-testid="title-play-tab" className="w-full max-w-[780px] metro-glass-panel rounded-xl p-4 sm:p-5 space-y-3 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-[#f5c71a] font-bold">{tr('Konfigurator Kursu', 'Course Configurator')}</p>
          <h2 className="font-display text-lg sm:text-xl font-bold text-slate-50 leading-tight">{tr('Dyspozycja wyjazdu na linię', 'Line Dispatch Briefing')}</h2>
        </div>
        <span className="px-2.5 py-1 rounded-md border border-slate-700/80 bg-slate-900/75 text-[11px] font-mono-tabular text-slate-200">
          {props.selectedModelId.toUpperCase()} · {badge}
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          data-testid="quick-drive-m1-varsovia-btn"
          onClick={(e) => { e.currentTarget.blur(); props.onStartQuickDriveVarsoviaM1(); }}
          className="px-3 py-2.5 rounded-lg bg-[#f5c71a] hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-display font-bold text-xs tracking-wide shadow-lg transition-colors cursor-pointer flex items-center justify-between gap-2"
        >
          <span>{tr('SZYBKA JAZDA (M1)', 'QUICK DRIVE (M1)')}</span>
          <span className="px-1.5 py-0.5 rounded bg-slate-950/15 text-[9.5px] font-mono-tabular font-bold shrink-0">{tr('1 KLIK', '1-CLICK')}</span>
        </button>
        <button
          type="button"
          data-testid="launch-stp-kabaty-pullout-btn"
          onClick={(e) => { e.currentTarget.blur(); props.onStartStpKabatyPullout?.(); }}
          className="px-3 py-2.5 rounded-lg border border-amber-400/75 bg-amber-500/18 hover:bg-amber-500/30 text-amber-100 font-display font-bold text-xs tracking-wide shadow transition-colors cursor-pointer flex items-center justify-between gap-2"
        >
          <span>{tr('WYJAZD Z STP KABATY', 'STP KABATY PULL-OUT')}</span>
          <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-[9.5px] font-mono-tabular font-bold shrink-0">{tr('HALA → A1', 'DEPOT → A1')}</span>
        </button>
        <button
          type="button"
          data-testid="quick-start-academy-btn"
          onClick={(e) => { e.currentTarget.blur(); props.onStartAcademy(); }}
          className="px-3 py-2.5 rounded-lg border border-cyan-400/70 bg-cyan-500/18 hover:bg-cyan-500/28 text-cyan-100 font-display font-bold text-xs tracking-wide shadow transition-colors cursor-pointer flex items-center justify-between gap-2"
        >
          <span>{tr('AKADEMIA MASZYNISTY', 'DRIVER ACADEMY')}</span>
          <span className="px-1.5 py-0.5 rounded bg-cyan-400/20 text-[9.5px] font-mono-tabular font-bold shrink-0">{tr('PORADNIK', 'TUTORIAL')}</span>
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
        {PLAY_MODE_PILLS.map((m) => <PlayModePill key={m.id} meta={m} selected={isPillSelected(m.id, props.selectedGameMode, props.dailyShiftActive)} onClick={() => handlePill(m.id)} />)}
      </div>
      {props.dailyShiftActive && <DailyShiftSummaryBanner assignment={props.dailyShiftAssignment} streak={props.dailyShiftState} />}
      <LineAndVariantSection activeLine={props.activeLine} baseLineSpec={props.baseLineSpec} routeDirection={props.routeDirection} startStationIndex={props.startStationIndex} depotHallStart={props.depotHallStart} customLines={props.customLines} onSelectLine={props.onSelectLine} onSelectRouteDirection={props.onSelectRouteDirection} onSelectStartStation={props.onSelectStartStation} onToggleDepotHallStart={props.onToggleDepotHallStart} onOpenLineBuilder={props.onOpenLineBuilder} onEditCustomLine={props.onEditCustomLine} onDeleteCustomLine={props.onDeleteCustomLine} />
      <TitlePlayConditionsRow
        selectedTimeOfDayId={props.selectedTimeOfDayId}
        selectedWeatherMode={props.selectedWeatherMode}
        selectedGameMode={props.selectedGameMode}
        coldDarkStart={props.coldDarkStart}
        startupMode={props.startupMode}
        liveWarsawClock={props.liveWarsawClock}
        liveWarsawClockLabel={props.liveWarsawClockLabel}
        dynamicTimeRate={props.dynamicTimeRate}
        wtpSnapshot={props.wtpSnapshot}
        onToggleWtpLive={props.onToggleWtpLive}
        onSelectTimeOfDay={props.onSelectTimeOfDay}
        onSelectWeatherMode={props.onSelectWeatherMode}
        onToggleColdDarkStart={props.onToggleColdDarkStart}
        onSelectStartupMode={props.onSelectStartupMode}
        onToggleLiveWarsawClock={props.onToggleLiveWarsawClock}
        onSetDynamicTimeRate={props.onSetDynamicTimeRate}
      />
      <DailyContractsQuickTile
        state={props.dailyContractsState}
        items={props.dailyContractItems}
        onQuickSetup={props.onApplyDailyContractQuickSetup}
        onOpenCareerContracts={props.onOpenCareerContracts}
      />
      <button type="button" data-start="true" onClick={(e) => { e.currentTarget.blur(); if (props.dailyShiftActive) { props.onStartDailyShift(); } else { props.onStart(); } }} className="w-full py-3 rounded-lg bg-[#f5c71a] hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-display font-bold text-base tracking-wide shadow-xl transition-colors cursor-pointer">
        {ctaLabel}
      </button>
    </section>
  );
}
