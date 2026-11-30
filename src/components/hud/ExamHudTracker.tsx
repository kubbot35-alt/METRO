import type { IExamCriterionResult, IExamState } from '../../domain/examCatalog';
import type { ICzuwakState, ISimulationSnapshot } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

interface IExamHudTrackerProps {
  readonly snapshot: ISimulationSnapshot;
  readonly onAcknowledgeCzuwak: () => void;
  readonly onOpenTcms?: () => void;
}

function getCriterionStyle(status: IExamCriterionResult['status']): { readonly icon: string; readonly cls: string } {
  if (status === 'passed') return { icon: '✓', cls: 'text-emerald-300' };
  if (status === 'failed') return { icon: '✕', cls: 'text-rose-400' };
  return { icon: '·', cls: 'text-amber-200' };
}

function ExamCriterionRow({ item }: { readonly item: IExamCriterionResult }) {
  const { lang } = useI18n();
  const style = getCriterionStyle(item.status);
  return (
    <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono-tabular">
      <span className={`truncate ${style.cls}`}>
        <span className="inline-block w-3 font-bold">{style.icon}</span>
        {lang === 'en' ? item.labelEn : item.labelPl}
      </span>
      <span className="text-slate-300 font-bold shrink-0">{item.earnedPoints}/{item.maxPoints}</span>
    </div>
  );
}

function ExamChecklistCard({ exam }: { readonly exam: IExamState }) {
  const { lang, tr } = useI18n();
  const passing = exam.liveScore >= exam.passThreshold;
  return (
    <aside
      data-testid="exam-hud-tracker"
      className="fixed top-[62px] left-2 sm:left-3 z-20 pointer-events-none w-[256px] rounded-lg border border-[#f5c71a]/65 bg-[#090e18]/94 px-3 py-2.5 shadow-2xl space-y-1.5"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
        <div className="min-w-0">
          <p className="text-[9.5px] font-mono-tabular uppercase tracking-[0.14em] text-[#f5c71a] font-bold">
            {tr('EGZAMIN · LICENCJA', 'LICENSE EXAM')}
          </p>
          <p className="font-display text-xs font-bold text-slate-100 truncate">
            {lang === 'en' ? exam.spec.badgeEn : exam.spec.badgePl}
          </p>
        </div>
        <span
          data-testid="exam-live-score"
          className={`px-2 py-0.5 rounded text-xs font-mono-tabular font-bold shrink-0 ${passing ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50' : 'bg-rose-500/20 text-rose-300 border border-rose-400/50'}`}
        >
          {exam.liveScore}/{exam.maxScore}
        </span>
      </div>
      <div className="space-y-1">
        {exam.criteria.map((item) => <ExamCriterionRow key={item.id} item={item} />)}
      </div>
    </aside>
  );
}

function CaShpAlertBanner({
  czuwak,
  onAcknowledge,
  onOpenTcms,
}: {
  readonly czuwak: ICzuwakState;
  readonly onAcknowledge: () => void;
  readonly onOpenTcms?: () => void;
}) {
  const { tr } = useI18n();
  if (czuwak.tcmsResetRequired) {
    return (
      <div
        data-testid="ca-shp-lockout-banner"
        className="fixed top-[106px] left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex items-center gap-2.5 px-3.5 py-2 rounded-lg border-2 border-red-400 bg-[#2a090d]/95 text-red-100 text-xs font-mono-tabular font-bold shadow-2xl"
      >
        <span>{tr('BLOKADA CA/SHP · BRAK TRAKCJI — Otwórz TCMS [T] i zresetuj', 'CA/SHP LOCKOUT · NO TRACTION — Open TCMS [T] to reset')}</span>
        {onOpenTcms && (
          <button
            type="button"
            onClick={onOpenTcms}
            className="px-2 py-0.5 rounded bg-red-500 hover:bg-red-400 text-white text-[10px] font-bold cursor-pointer"
          >
            TCMS [T]
          </button>
        )}
      </div>
    );
  }
  if (!czuwak.active) return null;
  const isBuzzer = czuwak.phase === 'buzzer';
  return (
    <button
      type="button"
      data-testid="ca-shp-live-alert"
      onClick={onAcknowledge}
      className={`fixed top-[106px] left-1/2 -translate-x-1/2 z-30 pointer-events-auto px-4 py-1.5 rounded-lg border-2 text-xs font-mono-tabular font-bold shadow-2xl cursor-pointer ${
        isBuzzer
          ? 'border-red-300 bg-red-600 text-white'
          : 'border-amber-200 bg-amber-500 text-slate-950'
      }`}
    >
      {isBuzzer
        ? tr(`CA/SHP BUCZER! ZBIJ [SPACJA]/[C] (${Math.ceil(czuwak.remainingSec)} s)`, `CA/SHP BUZZER! ACK [SPACE]/[C] (${Math.ceil(czuwak.remainingSec)} s)`)
        : tr(`CA/SHP CZUWAK — POTWIERDŹ [SPACJA]/[C] (${Math.ceil(czuwak.remainingSec)} s)`, `CA/SHP VIGILANCE — ACK [SPACE]/[C] (${Math.ceil(czuwak.remainingSec)} s)`)}
    </button>
  );
}

export function ExamHudTracker({ snapshot, onAcknowledgeCzuwak, onOpenTcms }: IExamHudTrackerProps) {
  if (snapshot.phase !== 'playing') return null;
  return (
    <>
      {snapshot.exam?.active && <ExamChecklistCard exam={snapshot.exam} />}
      <CaShpAlertBanner czuwak={snapshot.czuwak} onAcknowledge={onAcknowledgeCzuwak} onOpenTcms={onOpenTcms} />
    </>
  );
}
