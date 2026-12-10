import { CareerEvaluationSummaryCard } from '../../../components/CourseCareerSummaryModal';
import { useI18n } from '../../../core';
import type { ICourseFinalizationResult } from '../../../systems/CareerManager';
import type { IBusSimulationSnapshot } from '../physics/busPhysicsTypes';

export interface IBusModalsProps {
  readonly snapshot: IBusSimulationSnapshot;
  readonly careerResult?: ICourseFinalizationResult | null;
  readonly onResume: () => void;
  readonly onOpenOcc?: () => void;
  readonly onRestartCourse: () => void;
  readonly onReturnToTitle: () => void;
  readonly onReturnToHub: () => void;
}

export function BusModals({
  snapshot,
  careerResult,
  onResume,
  onOpenOcc,
  onRestartCourse,
  onReturnToTitle,
  onReturnToHub,
}: IBusModalsProps) {
  const { tr } = useI18n();

  if (snapshot.phase === 'paused') {
    return (
      <div
        data-testid="bus-pause-modal"
        className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4"
      >
        <div className="w-full max-w-md space-y-4 rounded-xl border border-slate-700 bg-[#090d16] p-6 text-slate-100">
          <p className="font-mono-tabular text-[11px] font-bold uppercase tracking-widest text-[#f5c71a]">
            MZA WARSZAWA · LINIA {snapshot.selectedLine} ·{' '}
            {snapshot.selectedVehicle === 'ikarus_280'
              ? 'IKARUS 280.26'
              : snapshot.selectedVehicle === 'solaris_urbino_18_diesel'
                ? 'SOLARIS URBINO 18'
                : 'SOLARIS URBINO 12 ELECTRIC'}
          </p>
          <h2 className="font-display text-2xl font-bold">
            {tr('Służba wstrzymana', 'Shift Paused')}
          </h2>
          <p className="text-xs text-slate-300">
            {tr(
              'Możesz wznowić jazdę, rozpocząć kurs od nowa lub wrócić do głównego Hubu WTP.',
              'Resume driving, restart the shift, or return to the main WTP Hub.',
            )}
          </p>
          <div className="space-y-2 pt-2">
            <button
              type="button"
              data-testid="bus-resume-btn"
              onClick={onResume}
              className="w-full cursor-pointer rounded-lg bg-[#f5c71a] py-2.5 font-display text-sm font-bold uppercase text-slate-950 hover:bg-amber-300"
            >
              {tr('Wznów jazdę [Esc]', 'Resume Shift [Esc]')}
            </button>
            {onOpenOcc && (
              <button
                type="button"
                data-testid="bus-pause-open-occ-btn"
                onClick={onOpenOcc}
                className="w-full cursor-pointer rounded-lg border border-sky-500/80 bg-sky-500/15 py-2 font-mono-tabular text-xs font-extrabold uppercase text-sky-200 hover:bg-sky-500/25"
              >
                {tr('📡 Centrala Ruchu ZTM (OCC 2.0 · Jump-In)', '📡 ZTM Control Center (OCC 2.0 · Jump-In)')}
              </button>
            )}
            <button
              type="button"
              onClick={onRestartCourse}
              className="w-full cursor-pointer rounded-lg border border-slate-700 bg-slate-900 py-2 font-mono-tabular text-xs font-bold uppercase text-slate-200 hover:border-sky-400"
            >
              {tr(`Restartuj kurs Linii ${snapshot.selectedLine}`, `Restart Line ${snapshot.selectedLine} Course`)}
            </button>
            <button
              type="button"
              onClick={onReturnToTitle}
              className="w-full cursor-pointer rounded-lg border border-slate-700 bg-slate-900 py-2 font-mono-tabular text-xs font-bold uppercase text-slate-200 hover:border-slate-500"
            >
              {tr('Ekran tytułowy Autobusów', 'Buses Title Screen')}
            </button>
            <button
              type="button"
              onClick={onReturnToHub}
              className="w-full cursor-pointer rounded-lg border border-slate-700 bg-slate-900 py-2 font-mono-tabular text-xs font-bold uppercase text-[#f5c71a] hover:border-[#f5c71a]"
            >
              {tr('← Wróć do Hubu WTP Warszawa', '← Return to WTP Warsaw Hub')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (snapshot.phase === 'gameover' && snapshot.driverCard) {
    const card = snapshot.driverCard;
    return (
      <div
        data-testid="bus-driver-card-modal"
        className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4"
      >
        <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto space-y-4 rounded-xl border border-[#f5c71a]/70 bg-[#090d16] p-6 text-slate-100">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <p className="font-mono-tabular text-[11px] font-bold uppercase tracking-widest text-[#f5c71a]">
                {tr(`KARTA KIEROWCY MZA · RAPORT LINII ${snapshot.selectedLine}`, `MZA DRIVER CARD · LINE ${snapshot.selectedLine} REPORT`)}
              </p>
              <h2 className="font-display text-2xl font-extrabold text-slate-50">
                {tr('Służba ukończona', 'Shift Completed')}
              </h2>
            </div>
            <div className="rounded-lg bg-[#f5c71a] px-4 py-2 text-center font-mono-tabular text-2xl font-black text-slate-950">
              {card.grade}
            </div>
          </div>

          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono-tabular text-xs">
            <div className="rounded border border-slate-800 bg-slate-900/80 p-2.5">
              <dt className="text-[10px] text-slate-400">{tr('Wynik łączny', 'Total Score')}</dt>
              <dd className="mt-0.5 text-sm font-bold text-slate-100">{card.totalScore} pkt</dd>
            </div>
            <div className="rounded border border-slate-800 bg-slate-900/80 p-2.5">
              <dt className="text-[10px] text-slate-400">{tr('Zdobyte PD WTP', 'WTP XP Earned')}</dt>
              <dd className="mt-0.5 text-sm font-bold text-[#f5c71a]">+{card.xpEarned} XP</dd>
            </div>
            <div className="rounded border border-slate-800 bg-slate-900/80 p-2.5">
              <dt className="text-[10px] text-slate-400">{tr('Precyzja krawężnika', 'Curb Precision')}</dt>
              <dd className="mt-0.5 text-sm font-bold text-emerald-400">±{card.curbPrecisionAvgM.toFixed(2)} m</dd>
            </div>
            <div className="rounded border border-slate-800 bg-slate-900/80 p-2.5">
              <dt className="text-[10px] text-slate-400">{tr('Przyklęk ECAS / Rampa', 'ECAS Kneel / Ramp')}</dt>
              <dd className="mt-0.5 text-sm font-bold text-sky-300">{card.kneelingAndRampBonusCount}</dd>
            </div>
            <div className="rounded border border-slate-800 bg-slate-900/80 p-2.5">
              <dt className="text-[10px] text-slate-400">{tr('Błędy NŻ / Sygnalizacja', 'NŻ / Signal Faults')}</dt>
              <dd className="mt-0.5 text-sm font-bold text-amber-300">
                {card.onDemandMistakes} / {card.trafficLightViolations}
              </dd>
            </div>
            <div className="rounded border border-slate-800 bg-slate-900/80 p-2.5">
              <dt className="text-[10px] text-slate-400">{tr('Rekuperacja / SoC', 'Regen / Final SoC')}</dt>
              <dd className="mt-0.5 text-sm font-bold text-emerald-300">
                +{card.ecoRegenKwh.toFixed(2)} kWh ({card.finalSocPct.toFixed(0)}%)
              </dd>
            </div>
            <div className="rounded border border-slate-800 bg-slate-900/80 p-2.5">
              <dt className="text-[10px] text-slate-400">{tr('Komfort pasażerów', 'Passenger Comfort')}</dt>
              <dd className="mt-0.5 text-sm font-bold text-cyan-300">{card.passengerComfortPct ?? 97}%</dd>
            </div>
            <div className="rounded border border-slate-800 bg-slate-900/80 p-2.5">
              <dt className="text-[10px] text-slate-400">{tr('Zdarzenia ZTM / NR', 'ZTM / NR Events')}</dt>
              <dd className="mt-0.5 text-sm font-bold text-amber-300">
                +{card.emergencyYieldBonuses ?? 0} SIR · +{card.nrInterventionsCompleted ?? 0} NR
              </dd>
            </div>
            {(card.completedHalfTrips ?? 0) > 0 && (
              <div className="rounded border border-amber-400/40 bg-amber-500/10 p-2.5">
                <dt className="text-[10px] text-amber-300">{tr('Ciągła Służba 24h', '24h Endless Shift')}</dt>
                <dd className="mt-0.5 text-sm font-bold text-white">
                  {card.completedHalfTrips} · {(card.shiftMultiplier ?? 1).toFixed(2)}x XP
                </dd>
              </div>
            )}
          </dl>

          {careerResult && (
            <CareerEvaluationSummaryCard
              evaluation={careerResult.evaluation}
              profile={careerResult.profile}
            />
          )}

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={onRestartCourse}
              className="flex-1 cursor-pointer rounded-lg bg-[#f5c71a] py-2.5 font-display text-xs font-extrabold uppercase text-slate-950 hover:bg-amber-300"
            >
              {tr(`Nowy kurs Linii ${snapshot.selectedLine}`, `New Line ${snapshot.selectedLine} Shift`)}
            </button>
            <button
              type="button"
              onClick={onReturnToHub}
              className="flex-1 cursor-pointer rounded-lg border border-slate-700 bg-slate-900 py-2.5 font-display text-xs font-bold uppercase text-slate-100 hover:border-[#f5c71a]"
            >
              {tr('Wróć do Hubu WTP', 'Return to WTP Hub')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
