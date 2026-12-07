import { EXAM_PASS_THRESHOLD_PTS, LICENSE_EXAM_CATALOG, type IExamSpec } from '../../domain/examCatalog';
import { getLiverySpec } from '../../domain/trainLiveryCatalog';
import type { ExamId, IDriverProfileStats } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

interface ILicenseExamSectionProps {
  readonly driverProfile: IDriverProfileStats;
  readonly onStartLicenseExam: (examId: ExamId) => void;
}

function ExamCardHeader({ spec, passed, bestScore }: {
  readonly spec: IExamSpec;
  readonly passed: boolean;
  readonly bestScore: number | undefined;
}) {
  const { lang, tr } = useI18n();
  return (
    <div className="flex items-start justify-between gap-2">
      <span className={`inline-block px-2 py-0.5 rounded text-[9.5px] font-mono-tabular font-bold uppercase tracking-wider ${passed ? 'bg-emerald-400 text-slate-950' : 'bg-[#f5c71a] text-slate-950'}`}>
        {passed ? `✓ ${lang === 'en' ? spec.badgeEn : spec.badgePl}` : (lang === 'en' ? spec.badgeEn : spec.badgePl)}
      </span>
      <span className="text-[10.5px] font-mono-tabular font-bold text-slate-300">
        {bestScore !== undefined ? `${bestScore}/100` : tr('Brak podejść', 'Not taken')}
      </span>
    </div>
  );
}

function LicenseExamCard({ spec, passed, bestScore, onStart }: {
  readonly spec: IExamSpec;
  readonly passed: boolean;
  readonly bestScore: number | undefined;
  readonly onStart: () => void;
}) {
  const { lang, tr } = useI18n();
  const livery = getLiverySpec(spec.rewardLiveryId);
  const reqs = lang === 'en' ? spec.requirementsEn : spec.requirementsPl;
  return (
    <article
      data-testid={`license-exam-card-${spec.id}`}
      className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${passed ? 'border-emerald-400/65 bg-[#081512]/92' : 'border-[#f5c71a]/40 bg-[#0b101a]/92 hover:border-[#f5c71a]/80'}`}
    >
      <div className="space-y-2">
        <ExamCardHeader spec={spec} passed={passed} bestScore={bestScore} />
        <div>
          <h4 className="font-display text-sm font-bold text-slate-50 leading-snug">{lang === 'en' ? spec.titleEn : spec.titlePl}</h4>
          <p className="text-[11px] text-slate-300 leading-snug mt-0.5">{lang === 'en' ? spec.subtitleEn : spec.subtitlePl}</p>
        </div>
        <ul className="space-y-1 text-[10.5px] text-slate-300 border-t border-slate-800/90 pt-2">
          {reqs.map((req, idx) => (
            <li key={idx} className="flex items-start gap-1.5 leading-snug">
              <span className="text-[#f5c71a] font-bold shrink-0">›</span>
              <span>{req}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="space-y-2 pt-1 border-t border-slate-800/80">
        <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular">
          <span className="text-slate-400">{tr('Nagroda:', 'Reward:')}</span>
          <span className="text-amber-300 font-bold truncate">{lang === 'en' ? livery.nameEn : livery.name}</span>
        </div>
        <button
          type="button"
          data-testid={`launch-exam-${spec.id}`}
          onClick={onStart}
          className="w-full py-2 rounded-md bg-[#f5c71a] hover:bg-amber-300 text-slate-950 text-xs font-display font-bold transition-colors cursor-pointer"
        >
          {passed ? tr('Popraw wynik egzaminu', 'Retake Exam') : tr('Rozpocznij Egzamin', 'Start Exam')}
        </button>
      </div>
    </article>
  );
}

export function LicenseExamSection({ driverProfile, onStartLicenseExam }: ILicenseExamSectionProps) {
  const { tr } = useI18n();
  const licensed = driverProfile.licensedTrains ?? [];
  const bestScores = driverProfile.examBestScores ?? {};
  return (
    <div data-testid="license-exam-section" className="rounded-xl border border-[#f5c71a]/45 bg-[#090d16]/92 p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-[#f5c71a] font-bold">
            {tr('Tryb Egzaminacyjny · Próg zaliczenia 85/100 pkt', `Exam Mode · Pass Threshold ${EXAM_PASS_THRESHOLD_PTS}/100 pts`)}
          </p>
          <h3 className="font-display text-lg font-bold text-slate-50 mt-0.5">
            {tr('Licencja Maszynisty Metra Warszawskiego', 'Warsaw Metro Driver License')}
          </h3>
        </div>
        <span className="px-2.5 py-1 rounded-md border border-slate-700 bg-slate-900/90 text-[11px] font-mono-tabular font-bold text-emerald-300">
          {tr(`Zdobyte licencje: ${licensed.length} / ${LICENSE_EXAM_CATALOG.length}`, `Earned Licenses: ${licensed.length} / ${LICENSE_EXAM_CATALOG.length}`)}
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {LICENSE_EXAM_CATALOG.map((spec) => (
          <LicenseExamCard
            key={spec.id}
            spec={spec}
            passed={licensed.includes(spec.trainModelId)}
            bestScore={bestScores[spec.id]}
            onStart={() => onStartLicenseExam(spec.id)}
          />
        ))}
      </div>
    </div>
  );
}
