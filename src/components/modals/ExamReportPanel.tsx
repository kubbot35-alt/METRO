import type { IExamCriterionResult, IExamReport } from '../../domain/examCatalog';
import { getLiverySpec } from '../../domain/trainLiveryCatalog';
import type { ISimulationSnapshot } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

interface IExamReportPanelProps {
  readonly snapshot: ISimulationSnapshot;
}

function CriterionResultRow({ item }: { readonly item: IExamCriterionResult }) {
  const { lang } = useI18n();
  const tone = item.status === 'passed'
    ? 'border-emerald-500/40 bg-emerald-950/35 text-emerald-200'
    : item.status === 'failed'
      ? 'border-rose-500/40 bg-rose-950/35 text-rose-200'
      : 'border-slate-700/70 bg-slate-900/70 text-slate-300';
  return (
    <div className={`rounded-md border px-3 py-2 flex items-center justify-between gap-3 ${tone}`}>
      <div className="min-w-0">
        <p className="text-xs font-display font-bold truncate">{lang === 'en' ? item.labelEn : item.labelPl}</p>
        <p className="text-[10.5px] opacity-85 truncate">{lang === 'en' ? item.detailEn : item.detailPl}</p>
      </div>
      <span className="font-mono-tabular text-xs font-bold shrink-0">
        {item.earnedPoints} / {item.maxPoints}
      </span>
    </div>
  );
}

function ExamResultHeader({ report }: { readonly report: IExamReport }) {
  const { lang, tr } = useI18n();
  const livery = getLiverySpec(report.rewardLiveryId);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700/80 pb-3">
      <div className="min-w-0">
        <p className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-[#f5c71a] font-bold">
          {tr('Protokół Komisji Egzaminacyjnej', 'Examination Board Report')}
        </p>
        <p className="text-xs text-slate-200 mt-1">{lang === 'en' ? report.summaryEn : report.summaryPl}</p>
        {report.passed && (
          <p className="text-[11px] font-mono-tabular text-emerald-300 font-bold mt-1">
            {tr(
              `Odblokowano malowanie w Zajezdni: ${livery.name}`,
              `Unlocked Exclusive Depot Livery: ${livery.nameEn}`,
            )}
          </p>
        )}
      </div>
      <div className={`px-3.5 py-2 rounded-lg border-2 text-center shrink-0 ${report.passed ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200' : 'border-rose-400 bg-rose-500/20 text-rose-200'}`}>
        <span className="block text-[10px] font-mono-tabular uppercase font-bold">
          {report.passed ? tr('ZDANY', 'PASSED') : tr('NIEZDANY', 'FAILED')}
        </span>
        <span data-testid="exam-report-score" className="block font-mono-tabular text-xl font-bold leading-tight">
          {report.totalScore}/{report.maxScore}
        </span>
      </div>
    </div>
  );
}

export function ExamReportPanel({ snapshot }: IExamReportPanelProps) {
  const { tr } = useI18n();
  const report = snapshot.exam?.report;
  return (
    <>
      {snapshot.s1Aborted && (
        <div
          data-testid="s1-abort-banner"
          className="mb-4 px-3.5 py-2.5 rounded-md border-2 border-red-500 bg-red-950/60 text-red-100 text-center"
        >
          <p className="font-display font-bold text-sm uppercase tracking-wide text-red-300">
            {tr('KURS PRZERWANY — PRZEJECHANIE SEMAFORA S1 (STÓJ)', 'RUN ABORTED — SIGNAL S1 PASSED AT DANGER (SPAD)')}
          </p>
          <p className="text-xs mt-0.5 text-red-100/90">
            {tr('System SOP-2 wdrożył natychmiastowe hamowanie awaryjne do zatrzymania pociągu.', 'SOP-2 safety system triggered immediate emergency braking to a full stop.')}
          </p>
        </div>
      )}
      {report && (
        <section
          data-testid="exam-report-panel"
          className="mb-4 rounded-lg border border-[#f5c71a]/55 bg-[#0a0f18] p-3.5 space-y-3"
        >
          <ExamResultHeader report={report} />
          <div className="space-y-1.5">
            {report.criteria.map((item) => <CriterionResultRow key={item.id} item={item} />)}
          </div>
        </section>
      )}
    </>
  );
}
