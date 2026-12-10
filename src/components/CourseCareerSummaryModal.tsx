import { useEffect, useState } from 'react';
import { useI18n } from '../i18n/LanguageContext';
import {
  sharedCareerManager,
  type ICareerPersistentProfile,
  type ICourseEvaluationResult,
} from '../systems/CareerManager';

/**
 * Props for {@link CareerEvaluationSummaryCard}.
 */
export interface ICareerEvaluationSummaryCardProps {
  readonly evaluation: ICourseEvaluationResult;
  readonly profile: ICareerPersistentProfile;
}

/**
 * Props for {@link CourseCareerSummaryModal}.
 */
export interface ICourseCareerSummaryModalProps {
  readonly evaluation: ICourseEvaluationResult;
  readonly profile: ICareerPersistentProfile;
  readonly titlePl?: string;
  readonly titleEn?: string;
  readonly subtitlePl?: string;
  readonly subtitleEn?: string;
  readonly onNewCourse: () => void;
  readonly onReturnToMenu: () => void;
}

function resolveScoreColorClass(pct: number): string {
  if (pct >= 85) return 'text-emerald-400';
  if (pct >= 65) return 'text-sky-400';
  if (pct >= 45) return 'text-amber-400';
  return 'text-red-400';
}

function resolveBarColorClass(pct: number): string {
  if (pct >= 85) return 'bg-emerald-500';
  if (pct >= 65) return 'bg-sky-500';
  if (pct >= 45) return 'bg-amber-500';
  return 'bg-red-500';
}

/**
 * Reusable high-contrast course evaluation and persistent career card
 * rendering overall percentage (0-100%), 3 category breakdowns, XP, rank, and career totals.
 */
export function CareerEvaluationSummaryCard({
  evaluation,
  profile,
}: ICareerEvaluationSummaryCardProps) {
  const { tr } = useI18n();

  const categories = [
    {
      id: 'punctuality',
      label: tr('Punktualność', 'Punctuality'),
      value: evaluation.punctualityPct,
    },
    {
      id: 'safety',
      label: tr('Bezpieczeństwo', 'Safety'),
      value: evaluation.safetyPct,
    },
    {
      id: 'comfort',
      label: tr('Komfort', 'Comfort'),
      value: evaluation.comfortPct,
    },
  ] as const;

  return (
    <section
      data-testid="career-evaluation-card"
      className="rounded-lg border border-slate-700/80 bg-[#0b111e] p-4 space-y-3.5 font-mono-tabular"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.18em] text-[#f5c71a] font-bold">
            {tr('OCENA KURSU I KARIERA WTP', 'COURSE EVALUATION & WTP CAREER')}
          </p>
          <div className="flex items-baseline gap-2.5 mt-1">
            <span
              data-testid="career-overall-score"
              className={`text-3xl font-black tabular-nums ${resolveScoreColorClass(evaluation.overallPct)}`}
            >
              {evaluation.overallPct}%
            </span>
            <span className="text-xs text-slate-400">
              {tr('Wynik ogólny', 'Overall Score')}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="rounded border border-slate-700 bg-slate-900/90 px-3 py-1.5 text-right">
            <div className="text-[10px] uppercase text-slate-400">
              {tr('Przyznane XP', 'Awarded XP')}
            </div>
            <div
              data-testid="career-xp-earned"
              className="text-sm font-extrabold text-[#f5c71a] tabular-nums"
            >
              +{evaluation.xpEarned} XP
            </div>
          </div>
          <div className="rounded border border-[#f5c71a]/60 bg-[#181408] px-3 py-1.5 text-right">
            <div className="text-[10px] uppercase text-amber-300/80">
              {tr('Aktualna ranga', 'Current Rank')}
            </div>
            <div
              data-testid="career-current-rank"
              className="text-xs sm:text-sm font-bold text-slate-50"
            >
              {evaluation.rank}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        {categories.map((cat) => (
          <div key={cat.id} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-semibold">{cat.label}</span>
              <span
                data-testid={`career-cat-${cat.id}`}
                className={`font-bold tabular-nums ${resolveScoreColorClass(cat.value)}`}
              >
                {cat.value}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded bg-slate-800/90">
              <div
                className={`h-full transition-all duration-300 ${resolveBarColorClass(cat.value)}`}
                style={{ width: `${cat.value}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
        <div className="rounded border border-slate-800 bg-slate-900/75 p-2">
          <dt className="text-[10px] text-slate-400">
            {tr('Przekroczenia prędkości', 'Overspeeds')}
          </dt>
          <dd className="mt-0.5 font-bold text-slate-100 tabular-nums">
            {evaluation.overspeedCount}
          </dd>
        </div>
        <div className="rounded border border-slate-800 bg-slate-900/75 p-2">
          <dt className="text-[10px] text-slate-400">
            {tr('Hamowania awaryjne', 'Emergency Brakes')}
          </dt>
          <dd className="mt-0.5 font-bold text-slate-100 tabular-nums">
            {evaluation.emergencyBrakeCount}
          </dd>
        </div>
        <div className="rounded border border-slate-800 bg-slate-900/75 p-2">
          <dt className="text-[10px] text-slate-400">
            {tr('Precyzja zatrzymania', 'Stop Precision')}
          </dt>
          <dd className="mt-0.5 font-bold text-emerald-400 tabular-nums">
            ±{evaluation.avgStopPrecisionM.toFixed(2)} m
          </dd>
        </div>
        <div className="rounded border border-slate-800 bg-slate-900/75 p-2">
          <dt className="text-[10px] text-slate-400">
            {tr('Dystans kursu', 'Course Distance')}
          </dt>
          <dd className="mt-0.5 font-bold text-sky-300 tabular-nums">
            {evaluation.distanceKm.toFixed(2)} km
          </dd>
        </div>
      </dl>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-t border-slate-800 pt-2.5 text-[11px]">
        <div>
          <span className="text-slate-500 block">{tr('Łączny dystans', 'Total Distance')}</span>
          <span className="font-bold text-slate-200 tabular-nums">
            {profile.totalDistanceKm.toFixed(1)} km
          </span>
        </div>
        <div>
          <span className="text-slate-500 block">{tr('Ukończone kursy', 'Completed Runs')}</span>
          <span className="font-bold text-slate-200 tabular-nums">
            {profile.completedCourses}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block">{tr('Suma XP', 'Total XP')}</span>
          <span className="font-bold text-[#f5c71a] tabular-nums">
            {profile.totalXp} XP
          </span>
        </div>
        <div>
          <span className="text-slate-500 block">{tr('Najlepszy wynik', 'Best Score')}</span>
          <span className="font-bold text-emerald-400 tabular-nums">
            {profile.bestScorePct}%
          </span>
        </div>
      </div>
    </section>
  );
}

/**
 * Standalone modal presenting the completed course evaluation and persistent career progression
 * with New Course and Return to Menu actions.
 */
export function CourseCareerSummaryModal({
  evaluation,
  profile,
  titlePl = 'Podsumowanie kursu',
  titleEn = 'Course Summary',
  subtitlePl = 'RAPORT SŁUŻBOWY · ZAPIS KARIERY',
  subtitleEn = 'DUTY REPORT · CAREER SAVE',
  onNewCourse,
  onReturnToMenu,
}: ICourseCareerSummaryModalProps) {
  const { tr } = useI18n();

  return (
    <div
      data-testid="course-career-summary-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 select-none"
    >
      <div className="w-full max-w-xl space-y-4 rounded-xl border border-[#f5c71a]/70 bg-[#090d16] p-5 sm:p-6 text-slate-100 shadow-2xl">
        <div className="border-b border-slate-800 pb-3">
          <p className="font-mono-tabular text-[11px] font-bold uppercase tracking-widest text-[#f5c71a]">
            {tr(subtitlePl, subtitleEn)}
          </p>
          <h2 className="font-display text-2xl font-extrabold text-slate-50 mt-0.5">
            {tr(titlePl, titleEn)}
          </h2>
        </div>

        <CareerEvaluationSummaryCard evaluation={evaluation} profile={profile} />

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            data-testid="career-new-course-btn"
            onClick={onNewCourse}
            className="flex-1 cursor-pointer rounded-lg bg-[#f5c71a] py-2.5 font-display text-xs sm:text-sm font-extrabold uppercase text-slate-950 hover:bg-amber-300"
          >
            {tr('Nowy kurs', 'New Course')}
          </button>
          <button
            type="button"
            data-testid="career-return-menu-btn"
            onClick={onReturnToMenu}
            className="flex-1 cursor-pointer rounded-lg border border-slate-700 bg-slate-900 py-2.5 font-display text-xs sm:text-sm font-bold uppercase text-slate-100 hover:border-[#f5c71a]"
          >
            {tr('Powrót do menu', 'Return to Menu')}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Persistent career overview strip with two-step confirmed reset for the Settings modal.
 */
export function SettingsCareerResetStrip() {
  const { tr } = useI18n();
  const [profile, setProfile] = useState<ICareerPersistentProfile>(() =>
    sharedCareerManager.getProfile(),
  );
  const [confirmOpen, setConfirmOpen] = useState<boolean>(false);
  const [resetNotice, setResetNotice] = useState<boolean>(false);

  useEffect(() => {
    setProfile(sharedCareerManager.getProfile());
    return sharedCareerManager.subscribeProfile((next) => {
      setProfile(next);
    });
  }, []);

  const handleConfirmReset = (): void => {
    const empty = sharedCareerManager.resetCareer();
    setProfile(empty);
    setConfirmOpen(false);
    setResetNotice(true);
  };

  return (
    <section
      data-testid="settings-career-strip"
      className="mt-4 rounded-lg border border-slate-700/80 bg-[#0b111e] p-3.5 space-y-2.5 font-mono-tabular"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] uppercase tracking-[0.18em] text-[#f5c71a] font-bold">
            {tr('KARIERA KIEROWCY / MASZYNISTY (LOCALSTORAGE)', 'DRIVER CAREER PROGRESS (LOCALSTORAGE)')}
          </p>
          <p className="text-xs text-slate-300 mt-0.5">
            {tr('Ranga:', 'Rank:')}{' '}
            <strong data-testid="settings-career-rank" className="text-slate-50">
              {profile.rank}
            </strong>
            {' · '}
            <span data-testid="settings-career-xp" className="text-[#f5c71a] font-bold tabular-nums">
              {profile.totalXp} XP
            </span>
          </p>
        </div>

        {!confirmOpen && (
          <button
            type="button"
            data-testid="career-reset-btn"
            onClick={() => {
              setConfirmOpen(true);
              setResetNotice(false);
            }}
            className="cursor-pointer rounded border border-red-500/60 bg-red-950/50 px-3 py-1.5 text-xs font-bold text-red-200 hover:bg-red-900/60"
          >
            {tr('Resetuj karierę', 'Reset Career')}
          </button>
        )}
      </div>

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
        <div className="rounded border border-slate-800 bg-slate-900/80 px-2.5 py-1.5">
          <dt className="text-slate-400">{tr('Dystans łączny', 'Total Distance')}</dt>
          <dd data-testid="settings-career-distance" className="font-bold text-slate-100 tabular-nums">
            {profile.totalDistanceKm.toFixed(1)} km
          </dd>
        </div>
        <div className="rounded border border-slate-800 bg-slate-900/80 px-2.5 py-1.5">
          <dt className="text-slate-400">{tr('Ukończone kursy', 'Completed Runs')}</dt>
          <dd data-testid="settings-career-courses" className="font-bold text-slate-100 tabular-nums">
            {profile.completedCourses}
          </dd>
        </div>
        <div className="rounded border border-slate-800 bg-slate-900/80 px-2.5 py-1.5">
          <dt className="text-slate-400">{tr('Suma XP', 'Total XP')}</dt>
          <dd className="font-bold text-[#f5c71a] tabular-nums">{profile.totalXp} XP</dd>
        </div>
        <div className="rounded border border-slate-800 bg-slate-900/80 px-2.5 py-1.5">
          <dt className="text-slate-400">{tr('Najlepszy wynik', 'Best Score')}</dt>
          <dd data-testid="settings-career-best" className="font-bold text-emerald-400 tabular-nums">
            {profile.bestScorePct}%
          </dd>
        </div>
      </dl>

      {confirmOpen && (
        <div
          data-testid="career-reset-confirm-box"
          className="flex flex-wrap items-center justify-between gap-2 rounded border border-red-500/70 bg-red-950/60 px-3 py-2 text-xs"
        >
          <span className="text-red-100">
            {tr(
              'Czy na pewno usunąć postęp kariery, dystans, XP i rangę?',
              'Are you sure you want to reset distance, courses, XP, and rank?',
            )}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="career-confirm-reset-btn"
              onClick={handleConfirmReset}
              className="cursor-pointer rounded bg-red-600 px-3 py-1 font-bold text-white hover:bg-red-500"
            >
              {tr('Tak, resetuj karierę', 'Yes, Reset Career')}
            </button>
            <button
              type="button"
              data-testid="career-cancel-reset-btn"
              onClick={() => setConfirmOpen(false)}
              className="cursor-pointer rounded border border-slate-600 bg-slate-900 px-3 py-1 text-slate-200 hover:bg-slate-800"
            >
              {tr('Anuluj', 'Cancel')}
            </button>
          </div>
        </div>
      )}

      {resetNotice && (
        <p data-testid="career-reset-done-msg" className="text-[11px] text-emerald-400">
          {tr('Kariera została wyzerowana (ranga: Praktykant).', 'Career progress has been reset.')}
        </p>
      )}
    </section>
  );
}
