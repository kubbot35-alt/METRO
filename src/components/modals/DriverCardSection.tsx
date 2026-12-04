import { buildDriverRunReportCard } from '../../domain/driverRunReportCard';
import type { IDriverRunReportCard, ISimulationSnapshot } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

interface IDriverCardSectionProps {
  readonly snapshot: ISimulationSnapshot;
}

function resolveScoreColor(percent: number): string {
  if (percent >= 88) return 'bg-emerald-500';
  if (percent >= 68) return 'bg-amber-400';
  return 'bg-rose-500';
}

function DriverCardBarTile({
  label,
  valueText,
  detailText,
  progressPercent,
  testId,
}: {
  readonly label: string;
  readonly valueText: string;
  readonly detailText: string;
  readonly progressPercent: number;
  readonly testId: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(progressPercent)));
  return (
    <div data-testid={testId} className="rounded border border-slate-800 bg-[#0a0f18] p-2.5 flex flex-col justify-between gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400">{label}</span>
        <span className="text-sm font-mono-tabular font-bold text-slate-100">{valueText}</span>
      </div>
      <div className="w-full h-1.5 rounded bg-slate-800 overflow-hidden">
        <div className={`h-full ${resolveScoreColor(pct)}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="text-[10px] font-mono-tabular text-slate-400 leading-snug">{detailText}</p>
    </div>
  );
}

function getEcoPercent(grade: IDriverRunReportCard['ecoGrade']): number {
  if (grade === 'A+') return 100;
  if (grade === 'A') return 88;
  if (grade === 'B') return 72;
  return 54;
}

export function DriverCardSection({ snapshot }: IDriverCardSectionProps) {
  const { tr } = useI18n();
  const card = snapshot.driverReportCard ?? buildDriverRunReportCard(snapshot);
  const technicalDone = snapshot.turnaround.technicalDiversionCompleted === true;
  return (
    <section
      data-testid="driver-card-section"
      className="mb-5 rounded-md border border-slate-700/85 bg-[#0d131f] p-3.5 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div>
          <span className="text-[10px] font-mono-tabular uppercase tracking-[0.16em] text-[#f5c71a] font-bold">
            {tr('KARTA MASZYNISTY · RAPORT PRZEJAZDU', 'DRIVER CARD · RUN SCORECARD')}
          </span>
          {technicalDone && (
            <p className="text-[11px] font-mono-tabular text-cyan-300 mt-0.5">
              {tr('Zjazd techniczny na tor odstawczy zakończony prawidłowo', 'Technical siding finish completed')}
            </p>
          )}
        </div>
        <div className="flex items-baseline gap-2 font-mono-tabular">
          <span className="text-[10px] uppercase text-slate-400">{tr('Ocena służby', 'Shift Score')}</span>
          <span data-testid="driver-card-overall" className="text-lg font-bold text-slate-50">
            {card.overallScorePercent}%
          </span>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <DriverCardBarTile
          testId="driver-card-punctuality"
          label={tr('Punktualność', 'Punctuality')}
          valueText={`${card.punctualityScorePercent}%`}
          progressPercent={card.punctualityScorePercent}
          detailText={tr(
            `Na czas: ${card.punctualArrivalsCount} · Opóźn.: ${card.lateArrivalsCount} · Przedcz.: ${card.earlyDeparturesCount}`,
            `On time: ${card.punctualArrivalsCount} · Late: ${card.lateArrivalsCount} · Early dep.: ${card.earlyDeparturesCount}`,
          )}
        />
        <DriverCardBarTile
          testId="driver-card-comfort"
          label={tr('Komfort jazdy', 'Ride Comfort')}
          valueText={`${card.comfortScorePercent}%`}
          progressPercent={card.comfortScorePercent}
          detailText={tr(
            `Szarpnięcia / hamowania awaryjne: ${card.harshEventsCount}`,
            `Harsh jolts / emergency events: ${card.harshEventsCount}`,
          )}
        />
        <DriverCardBarTile
          testId="driver-card-signaling"
          label={tr('Sygnalizacja i SOP-2', 'Signaling & SOP-2')}
          valueText={`${card.signalingScorePercent}%`}
          progressPercent={card.signalingScorePercent}
          detailText={tr(
            `SOP-2: ${card.sop2InterventionsCount} · Przekr. V: ${card.overspeedViolations} · S1: ${card.redSignalViolations}`,
            `SOP-2: ${card.sop2InterventionsCount} · Overspeed: ${card.overspeedViolations} · S1: ${card.redSignalViolations}`,
          )}
        />
        <DriverCardBarTile
          testId="driver-card-events-energy"
          label={tr('Zdarzenia i Energia', 'Events & Energy')}
          valueText={`${card.ecoGrade} · ${card.netEnergyKwh.toFixed(1)} kWh`}
          progressPercent={getEcoPercent(card.ecoGrade)}
          detailText={tr(
            `Zdarzenia: ${card.operationalEventsResolvedCount} · ${card.distanceKm.toFixed(2)} km (+${card.energyConsumedKwh.toFixed(1)} / -${card.energyRegeneratedKwh.toFixed(1)} kWh)`,
            `Events: ${card.operationalEventsResolvedCount} · ${card.distanceKm.toFixed(2)} km (+${card.energyConsumedKwh.toFixed(1)} / -${card.energyRegeneratedKwh.toFixed(1)} kWh)`,
          )}
        />
      </div>
    </section>
  );
}
