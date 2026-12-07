import { LICENSE_EXAM_CATALOG } from '../../domain/examCatalog';
import type { IDriverProfileStats, TrainModelId } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

const TRAIN_LABELS: Record<TrainModelId, string> = {
  seria81: 'Seria 81',
  alstom: 'Alstom Metropolis 98B',
  inspiro: 'Siemens Inspiro',
  varsovia: 'Škoda Varsovia',
};

export function TrainLicenseBadgesRow({ profile }: { readonly profile: IDriverProfileStats }) {
  const { tr } = useI18n();
  const licensed = profile.licensedTrains ?? [];
  const bestScores = profile.examBestScores ?? {};
  return (
    <div data-testid="career-license-badges" className="rounded-lg border border-slate-800 bg-slate-900/75 p-3 space-y-2">
      <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase tracking-wider">
        <span className="text-[#f5c71a] font-bold">{tr('Licencje na tabor (Egzaminy)', 'Train Driver Licenses (Exams)')}</span>
        <span className="text-emerald-300 font-bold">{licensed.length} / {LICENSE_EXAM_CATALOG.length}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        {LICENSE_EXAM_CATALOG.map((spec) => {
          const earned = licensed.includes(spec.trainModelId);
          const best = bestScores[spec.id];
          return (
            <div
              key={spec.id}
              data-testid={`career-license-${spec.trainModelId}`}
              data-earned={earned ? '1' : '0'}
              className={`rounded-md border px-2.5 py-2 ${earned ? 'border-emerald-400/70 bg-emerald-950/40 text-emerald-100' : 'border-slate-800 bg-slate-950/60 text-slate-400'}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-display text-xs font-bold truncate">{TRAIN_LABELS[spec.trainModelId]}</span>
                <span className={`text-[9.5px] font-mono-tabular font-bold px-1.5 py-0.5 rounded ${earned ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-400'}`}>
                  {earned ? tr('LICENCJA', 'LICENSED') : tr('BRAK', 'LOCKED')}
                </span>
              </div>
              <p className="text-[10px] font-mono-tabular mt-1 opacity-85">
                {best !== undefined ? `${tr('Najlepszy wynik:', 'Best score:')} ${best}/100` : tr('Próg zdania: 85/100', 'Pass mark: 85/100')}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
