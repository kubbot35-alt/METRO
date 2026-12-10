import { CareerEvaluationSummaryCard } from './CourseCareerSummaryModal';
import { getLocalizedGradeTitle, getLocalizedTimeOfDay } from '../domain/i18nCatalog';
import type { DriverGrade, ICourseXpReward, IDriverProfileStats, ISimulationSnapshot } from '../domain/types';
import { useI18n } from '../i18n/LanguageContext';
import type { ICourseFinalizationResult } from '../systems/CareerManager';
import { DriverCardSection } from './modals/DriverCardSection';
import { ExamReportPanel } from './modals/ExamReportPanel';
import { FullShiftReportPanel } from './modals/FullShiftReportPanel';
import { SummaryBanners, SummaryXpCard } from './modals/SummaryBannersAndXp';
import { SummaryMetricsGrid } from './modals/SummaryMetricsGrid';
import { ModalDialogShell } from './shared/ModalDialogShell';
import { TachographChart } from './TachographChart';

interface ICourseSummaryModalProps {
  readonly snapshot: ISimulationSnapshot;
  readonly isNewRecord: boolean;
  readonly xpReward?: ICourseXpReward | null;
  readonly driverProfile?: IDriverProfileStats;
  readonly careerResult?: ICourseFinalizationResult | null;
  readonly onEnterTurnaroundSiding?: () => void;
  readonly onEnterDirectTerminusTurnaround?: () => void;
  readonly onEnterTechnicalSidingFinish?: () => void;
  readonly onRestart: () => void;
  readonly onTitle: () => void;
}

const GRADE_STYLES: Record<DriverGrade, { readonly badge: string; readonly title: string }> = {
  S: { badge: 'bg-amber-400 text-slate-950 border-amber-200', title: 'Mistrz Metra' },
  A: { badge: 'bg-emerald-500 text-slate-950 border-emerald-300', title: 'Wzorowy Maszynista' },
  B: { badge: 'bg-sky-500 text-slate-950 border-sky-300', title: 'Solidny Kurs' },
  C: { badge: 'bg-amber-600 text-slate-50 border-amber-400', title: 'Wymaga Poprawy' },
  D: { badge: 'bg-red-600 text-white border-red-400', title: 'Zagrożenie Bezpieczeństwa' },
};

function GradeBadgeBox({ grade }: { readonly grade: DriverGrade }) {
  const { tr } = useI18n();
  const style = GRADE_STYLES[grade];
  return (
    <div className="flex flex-col items-center shrink-0">
      <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400 mb-1">{tr('Ocena', 'Grade')}</span>
      <div data-testid="driver-grade-badge" className={`w-16 h-16 rounded-lg border-2 flex items-center justify-center font-display text-4xl font-bold shadow-lg ${style.badge}`}>
        {grade}
      </div>
    </div>
  );
}

function SummaryActionButtons({ canEnterSiding, onEnterTurnaroundSiding, onEnterDirectTerminusTurnaround, onEnterTechnicalSidingFinish, onRestart, onTitle }: {
  readonly canEnterSiding: boolean;
  readonly onEnterTurnaroundSiding?: () => void;
  readonly onEnterDirectTerminusTurnaround?: () => void;
  readonly onEnterTechnicalSidingFinish?: () => void;
  readonly onRestart: () => void;
  readonly onTitle: () => void;
}) {
  const { tr } = useI18n();
  return (
    <>
      {canEnterSiding && (onEnterTurnaroundSiding || onEnterDirectTerminusTurnaround || onEnterTechnicalSidingFinish) && (
        <div className="flex flex-col sm:flex-row flex-wrap gap-2 mb-2.5">
          {onEnterTurnaroundSiding && (
            <button type="button" data-testid="enter-turnaround-btn" onClick={onEnterTurnaroundSiding} className="flex-1 min-w-[200px] py-2.5 px-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-sm rounded-md cursor-pointer shadow-lg flex items-center justify-center gap-2">
              <span>{tr('Tor odstawczy (Kurs powrotny)', 'Turnaround Siding (Return Trip)')}</span>
            </button>
          )}
          {onEnterDirectTerminusTurnaround && (
            <button type="button" data-testid="enter-direct-turnaround-btn" onClick={onEnterDirectTerminusTurnaround} className="flex-1 min-w-[200px] py-2.5 px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm rounded-md cursor-pointer shadow-lg flex items-center justify-center gap-2">
              <span>{tr('Zawróć przy peronie (Zmiana czoła)', 'Platform Reversal (Switch Cab)')}</span>
            </button>
          )}
          {onEnterTechnicalSidingFinish && (
            <button type="button" data-testid="enter-technical-siding-btn" onClick={onEnterTechnicalSidingFinish} className="flex-1 min-w-[200px] py-2.5 px-3 bg-slate-800 hover:bg-slate-700 border border-cyan-500/60 text-cyan-200 font-display font-bold text-sm rounded-md cursor-pointer shadow-md flex items-center justify-center gap-2">
              <span>{tr('Zjazd techniczny na tor odstawczy', 'Technical Siding Finish')}</span>
            </button>
          )}
        </div>
      )}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <button type="button" data-start="true" onClick={onRestart} className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold rounded-md cursor-pointer">{tr('Jedź ponownie', 'Drive Again')}</button>
        <button type="button" onClick={onTitle} className="sm:w-44 py-2.5 bg-transparent hover:bg-slate-800/70 border border-slate-700 text-slate-300 font-medium rounded-md cursor-pointer">{tr('Ekran startowy', 'Main Menu')}</button>
      </div>
    </>
  );
}

function HomologationCertificateBanner({ snapshot }: { readonly snapshot: ISimulationSnapshot }) {
  const { tr } = useI18n();
  const h = snapshot.homologationTest;
  if (!h || !h.active) return null;
  return (
    <div data-testid="homologation-certificate-card" className="mb-3 rounded-lg border-2 border-[#f5c71a] bg-[#171308] p-3.5 space-y-2 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-mono-tabular uppercase tracking-widest text-amber-300 font-bold">
            {tr('PROTOKÓŁ ODBIORU TECHNICZNEGO · METRO WARSZAWSKIE', 'TECHNICAL ACCEPTANCE PROTOCOL · WARSAW METRO')}
          </p>
          <p className="font-display text-sm sm:text-base font-bold text-slate-50">
            {tr(`Certyfikat Homologacji: ${h.certificateCode}`, `Homologation Certificate: ${h.certificateCode}`)}
          </p>
        </div>
        <span className="px-3 py-1 rounded bg-[#f5c71a] text-slate-950 font-mono-tabular font-bold text-xs">
          +{h.bonusXp || 350} XP
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-mono-tabular">
        <div className="p-2 rounded bg-slate-900/90 border border-slate-700">
          <div className="text-[10px] text-slate-400">{tr('Rozpęd 0 → 80 km/h', 'Sprint 0 → 80 km/h')}</div>
          <div className="font-bold text-emerald-300">{h.accel0To80Sec || 22.4} s · {h.peakStartCurrentA || 1850} A</div>
        </div>
        <div className="p-2 rounded bg-slate-900/90 border border-slate-700">
          <div className="text-[10px] text-slate-400">{tr('Droga hamowania 80 → 0', 'Braking distance 80 → 0')}</div>
          <div className="font-bold text-sky-300">{h.brakingDistanceM || 188.5} m · {h.meanDecelMs2 || 1.24} m/s²</div>
        </div>
        <div className="p-2 rounded bg-slate-900/90 border border-slate-700">
          <div className="text-[10px] text-slate-400">{tr('Max temp. tarcz · 750V', 'Peak disc temp · 750V')}</div>
          <div className="font-bold text-amber-300">{h.maxDiscTempC} °C · {h.deadZoneVerified ? 'OK' : 'TEST'}</div>
        </div>
      </div>
    </div>
  );
}

export function CourseSummaryModal({ snapshot, isNewRecord, xpReward, driverProfile, careerResult, onEnterTurnaroundSiding, onEnterDirectTerminusTurnaround, onEnterTechnicalSidingFinish, onRestart, onTitle }: ICourseSummaryModalProps) {
  const { lang, tr } = useI18n();
  const gradeTitle = getLocalizedGradeTitle(lang, snapshot.driverGrade, GRADE_STYLES[snapshot.driverGrade].title);
  const localizedTime = getLocalizedTimeOfDay(lang, snapshot.timeOfDay.id, { name: snapshot.timeOfDay.name, description: snapshot.timeOfDay.description });
  const terminus = snapshot.stations[snapshot.stations.length - 1]?.name ?? tr('Koniec', 'Terminus');
  const modalTitle = snapshot.gameMode === 'exam'
    ? tr('Wynik Egzaminu — Licencja Maszynisty', 'Exam Result — Driver License')
    : snapshot.gameMode === 'full_shift'
      ? tr('Zbiorczy Raport ze Służby', 'Comprehensive Shift Report')
      : snapshot.s1Aborted
        ? tr('Kurs przerwany — Sygnał S1', 'Run Aborted — Signal S1')
        : tr('Podsumowanie kursu', 'Run Summary');
  const canEnterSiding = snapshot.turnaround.canEnterSiding
    && snapshot.gameMode !== 'full_shift'
    && snapshot.gameMode !== 'exam'
    && !snapshot.s1Aborted;
  return (
    <ModalDialogShell
      titleId="course-summary-title" testId="course-summary-modal" zIndexClassName="z-30" backdropClassName="bg-[#07090e]/85"
      panelClassName="max-h-[92vh] overflow-y-auto bg-[#111620] border border-slate-700 rounded-lg p-4 sm:p-6 shadow-2xl"
      eyebrow={`${snapshot.line.name} · ${terminus} · ${snapshot.trainModel.name} · ${localizedTime.name}`}
      eyebrowClassName="text-xs font-mono-tabular uppercase tracking-widest text-amber-400"
      title={modalTitle}
      headerRight={<GradeBadgeBox grade={snapshot.driverGrade} />}
    >
      <ExamReportPanel snapshot={snapshot} />
      <FullShiftReportPanel snapshot={snapshot} xpReward={xpReward} />
      <HomologationCertificateBanner snapshot={snapshot} />
      {snapshot.storyScenario?.active && snapshot.storyScenario.spec && (
        <div data-testid="story-summary-medal-banner" className="mb-3 rounded-lg border border-amber-400/70 bg-[#151209] p-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-mono-tabular uppercase tracking-wider text-amber-300 font-bold">{tr('Scenariusz Fabularny', 'Story Scenario')}</p>
            <p className="font-display text-sm font-bold text-slate-50">{tr(snapshot.storyScenario.spec.titlePl, snapshot.storyScenario.spec.titleEn)}</p>
          </div>
          <span className="px-3 py-1 rounded bg-[#f5c71a] text-slate-950 font-display font-bold text-xs uppercase">
            {snapshot.storyScenario.earnedMedal === 'gold' ? tr('MEDAL ZŁOTY', 'GOLD MEDAL') : snapshot.storyScenario.earnedMedal === 'silver' ? tr('MEDAL SREBRNY', 'SILVER MEDAL') : snapshot.storyScenario.earnedMedal === 'bronze' ? tr('MEDAL BRĄZOWY', 'BRONZE MEDAL') : tr('UKOŃCZONO', 'COMPLETED')}
          </span>
        </div>
      )}
      <SummaryBanners snapshot={snapshot} isNewRecord={isNewRecord} />
      <p className="text-sm text-slate-300 -mt-2 mb-4">{gradeTitle}</p>
      <DriverCardSection snapshot={snapshot} />
      <SummaryMetricsGrid snapshot={snapshot} />
      <TachographChart tachograph={snapshot.tachograph} />
      <SummaryXpCard snapshot={snapshot} xpReward={xpReward} driverProfile={driverProfile} />
      {careerResult && (
        <div className="mb-3">
          <CareerEvaluationSummaryCard
            evaluation={careerResult.evaluation}
            profile={careerResult.profile}
          />
        </div>
      )}
      <SummaryActionButtons canEnterSiding={canEnterSiding} onEnterTurnaroundSiding={onEnterTurnaroundSiding} onEnterDirectTerminusTurnaround={onEnterDirectTerminusTurnaround} onEnterTechnicalSidingFinish={onEnterTechnicalSidingFinish} onRestart={onRestart} onTitle={onTitle} />
    </ModalDialogShell>
  );
}
