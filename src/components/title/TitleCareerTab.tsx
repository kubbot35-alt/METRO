import type { ICareerBackupImportResult, IDailyShiftStreakState } from '../../domain/careerBackupService';
import type { DailyContractMetricId } from '../../domain/dailyContractsCatalog';
import type { IDailyContractsState, IDailyContractViewItem } from '../../domain/dailyContractsSystem';
import type { ISavedTachographRecord } from '../../domain/lastTachographStorage';
import type { IAchievementRecord, IAchievementSpec, IDriverProfileStats, ILeaderboardEntry } from '../../domain/types';
import type { IWeeklyRosterState, RosterDayIndex } from '../../domain/weeklyRosterTypes';
import { useI18n } from '../../i18n/LanguageContext';
import { DailyContractsPanel } from './DailyContractsPanel';
import {
  CareerAchievementsPanel,
  CareerOverviewPanel,
  CareerRecordsPanel,
  CareerSavePanel,
} from './TitleCareerSubPanels';
import { WeeklyRosterPanel } from './WeeklyRosterPanel';

export type CareerSubTabId = 'overview' | 'contracts' | 'roster' | 'achievements' | 'records' | 'save';

interface ITitleCareerTabProps {
  readonly activeSubTab: CareerSubTabId;
  readonly onSelectSubTab: (tab: CareerSubTabId) => void;
  readonly driverProfile: IDriverProfileStats;
  readonly dailyShiftState: IDailyShiftStreakState;
  readonly dailyContractsState: IDailyContractsState;
  readonly dailyContractItems: readonly IDailyContractViewItem[];
  readonly onApplyDailyContractQuickSetup: (contractId: DailyContractMetricId) => void;
  readonly weeklyRosterState: IWeeklyRosterState;
  readonly achievementCatalog: readonly IAchievementSpec[];
  readonly unlockedAchievements: readonly IAchievementRecord[];
  readonly leaderboard: readonly ILeaderboardEntry[];
  readonly lastTachographRecord: ISavedTachographRecord | null;
  readonly onStartRosterDay: (dayIndex: RosterDayIndex) => void;
  readonly onResetWeeklyRoster: () => void;
  readonly onExportCareerSave: () => string;
  readonly onImportCareerSave: (rawJson: string) => ICareerBackupImportResult;
  readonly onResetCareer: () => void;
}

const CAREER_TABS: ReadonlyArray<{ readonly id: CareerSubTabId; readonly pl: string; readonly en: string }> = [
  { id: 'overview', pl: 'Podsumowanie', en: 'Overview' },
  { id: 'contracts', pl: 'Codzienne Kontrakty', en: 'Daily Contracts' },
  { id: 'roster', pl: 'Grafik Tygodniowy', en: 'Weekly Roster' },
  { id: 'achievements', pl: 'Osiągnięcia', en: 'Achievements' },
  { id: 'records', pl: 'Rekordy i Tachograf', en: 'Records & Tachograph' },
  { id: 'save', pl: 'Zapis Gry', en: 'Save Backup' },
];

export function TitleCareerTab(props: ITitleCareerTabProps) {
  const { tr } = useI18n();
  const subTab = props.activeSubTab;
  return (
    <section data-testid="title-career-tab" className="w-full max-w-[820px] metro-glass-panel rounded-xl p-4 sm:p-5 space-y-4 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-[#f5c71a] font-bold">{tr('Akta Maszynisty', 'Driver Dossier')}</p>
          <h2 className="font-display text-xl font-bold text-slate-50 mt-0.5">{tr('Kariera i Osiągnięcia', 'Career & Achievements')}</h2>
        </div>
        <div className="flex flex-wrap gap-1.5" role="tablist">
          {CAREER_TABS.map((tab) => (
            <button key={tab.id} type="button" data-testid={`career-subtab-${tab.id}`} aria-selected={subTab === tab.id} onClick={() => props.onSelectSubTab(tab.id)} className={`px-2.5 py-1 rounded-md border text-xs font-mono-tabular font-bold transition-colors cursor-pointer ${subTab === tab.id ? 'border-[#f5c71a] bg-[#f5c71a]/16 text-[#f5c71a]' : 'border-slate-700/80 bg-slate-900/75 text-slate-300 hover:text-white'}`}>
              {tr(tab.pl, tab.en)}
            </button>
          ))}
        </div>
      </div>
      {subTab === 'overview' && <CareerOverviewPanel profile={props.driverProfile} dailyShiftState={props.dailyShiftState} />}
      {subTab === 'contracts' && (
        <DailyContractsPanel
          state={props.dailyContractsState}
          items={props.dailyContractItems}
          onQuickSetup={props.onApplyDailyContractQuickSetup}
        />
      )}
      {subTab === 'roster' && <WeeklyRosterPanel state={props.weeklyRosterState} onStartDay={props.onStartRosterDay} onResetWeek={props.onResetWeeklyRoster} />}
      {subTab === 'achievements' && <CareerAchievementsPanel catalog={props.achievementCatalog} unlocked={props.unlockedAchievements} />}
      {subTab === 'records' && <CareerRecordsPanel entries={props.leaderboard} lastTachograph={props.lastTachographRecord} />}
      {subTab === 'save' && <CareerSavePanel onExport={props.onExportCareerSave} onImport={props.onImportCareerSave} onReset={props.onResetCareer} />}
    </section>
  );
}
