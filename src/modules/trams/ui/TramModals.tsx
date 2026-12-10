import React from 'react';
import { CareerEvaluationSummaryCard } from '../../../components/CourseCareerSummaryModal';
import type { LanguageId } from '../../../core';
import type { ICourseFinalizationResult } from '../../../systems/CareerManager';
import type { ITramDriverCardReport } from '../physics/tramPhysicsTypes';

export interface ITramPauseModalProps {
  readonly locale: LanguageId;
  readonly selectedLine?: '9' | '17';
  readonly onResume: () => void;
  readonly onOpenOcc?: () => void;
  readonly onRestart: () => void;
  readonly onReturnToTitle: () => void;
  readonly onReturnToHub: () => void;
}

export const TramPauseModal: React.FC<ITramPauseModalProps> = ({
  locale,
  selectedLine = '9',
  onResume,
  onOpenOcc,
  onRestart,
  onReturnToTitle,
  onReturnToHub,
}) => {
  const isEn = locale === 'en';
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4 select-none">
      <div className="max-w-md w-full bg-slate-900 border border-amber-400/40 rounded-2xl p-6 shadow-2xl">
        <div className="text-xs font-mono uppercase tracking-widest text-amber-400 mb-1">
          TRAMWAJE WARSZAWSKIE · LINIA {selectedLine}
        </div>
        <h2 className="text-2xl font-extrabold text-white mb-4">
          {isEn ? 'Duty Paused' : 'Służba Wstrzymana'}
        </h2>
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm uppercase cursor-pointer"
          >
            {isEn ? '▶ Resume Tram Duty [Esc]' : '▶ Wznów służbę [Esc]'}
          </button>
          {onOpenOcc && (
            <button
              type="button"
              data-testid="tram-pause-open-occ-btn"
              onClick={onOpenOcc}
              className="w-full py-2.5 rounded-xl border border-sky-500/80 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 font-mono text-xs font-extrabold uppercase cursor-pointer"
            >
              {isEn ? '📡 ZTM Control Center (OCC 2.0 · Jump-In)' : '📡 Centrala Ruchu ZTM (OCC 2.0 · Jump-In)'}
            </button>
          )}
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-mono text-xs uppercase cursor-pointer"
          >
            {isEn ? `↺ Restart Line ${selectedLine} Course` : `↺ Restart kursu Linii ${selectedLine}`}
          </button>
          <button
            type="button"
            onClick={onReturnToTitle}
            className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-mono text-xs uppercase cursor-pointer"
          >
            {isEn ? 'Tram Title Screen' : 'Ekran tytułowy Tramwajów'}
          </button>
          <button
            type="button"
            onClick={onReturnToHub}
            className="w-full py-2.5 rounded-xl bg-red-950/70 hover:bg-red-900/70 border border-red-700/40 text-red-200 font-mono text-xs uppercase cursor-pointer"
          >
            {isEn ? '← Return to WTP Hub' : '← Wróć do Hubu WTP'}
          </button>
        </div>
      </div>
    </div>
  );
};

export interface ITramDriverCardModalProps {
  readonly report: ITramDriverCardReport;
  readonly careerResult?: ICourseFinalizationResult | null;
  readonly locale: LanguageId;
  readonly selectedLine?: '9' | '17';
  readonly onPlayAgain: () => void;
  readonly onReturnToHub: () => void;
}

export const TramDriverCardModal: React.FC<ITramDriverCardModalProps> = ({
  report,
  careerResult,
  locale,
  selectedLine = '9',
  onPlayAgain,
  onReturnToHub,
}) => {
  const isEn = locale === 'en';
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/85 p-4 select-none">
      <div className="max-w-xl w-full max-h-[92vh] overflow-y-auto bg-slate-900 border border-amber-400/50 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="text-xs font-mono uppercase tracking-widest text-amber-400">
              WTP WARSZAWA · KARTA MOTORNICZEGO
            </div>
            <h2 className="text-2xl font-extrabold text-white">
              {isEn ? `Line ${selectedLine} Course Completed!` : `Kurs Linii ${selectedLine} Ukończony!`}
            </h2>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-mono font-black text-3xl shadow-lg">
            {report.grade}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 my-4 font-mono text-xs">
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
            <div className="text-slate-400">{isEn ? 'TOTAL SCORE' : 'WYNIK KOŃCOWY'}</div>
            <div className="text-lg font-bold text-white">{report.totalScore} pkt</div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
            <div className="text-slate-400">{isEn ? 'WTP CAREER XP' : 'PD KARIERY WTP'}</div>
            <div className="text-lg font-bold text-amber-400">+{report.xpEarned} XP</div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
            <div className="text-slate-400">{isEn ? 'STOP PRECISION' : 'PRECYZJA ZATRZYMAŃ'}</div>
            <div className="text-sm font-bold text-emerald-400">±{report.stopPrecisionAvgM} m</div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
            <div className="text-slate-400">{isEn ? 'PUNCTUALITY' : 'PUNKTUALNOŚĆ'}</div>
            <div className="text-sm font-bold text-sky-400">{report.punctualityPct}%</div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
            <div className="text-slate-400">{isEn ? 'SB SIGNAL VIOLATIONS' : 'NARUSZENIA SYGNAŁÓW SB'}</div>
            <div className="text-sm font-bold text-slate-200">{report.sbSignalViolations}</div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
            <div className="text-slate-400">{isEn ? '600V REGEN SAVED' : 'REKUPERACJA 600V'}</div>
            <div className="text-sm font-bold text-emerald-300">+{report.ecoRegenKwh.toFixed(2)} kWh</div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
            <div className="text-slate-400">{isEn ? 'PASSENGER COMFORT' : 'KOMFORT PASAŻERÓW'}</div>
            <div className="text-sm font-bold text-cyan-300">{report.passengerComfortPct ?? 97}%</div>
          </div>
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
            <div className="text-slate-400">{isEn ? 'ZTM / NR & TURNOUTS' : 'ZDARZENIA ZTM / NR'}</div>
            <div className="text-sm font-bold text-amber-300">
              +{report.emergencyYieldBonuses ?? 0} SIR · +{report.nrInterventionsCompleted ?? 0} NR · +{report.manualTurnoutThrows ?? 0} ZWR
            </div>
          </div>
          {(report.completedHalfTrips ?? 0) > 0 && (
            <div className="col-span-2 bg-amber-500/10 border border-amber-400/40 rounded-xl p-3 flex items-center justify-between">
              <span className="text-amber-300">{isEn ? '24H ENDLESS SHIFT BONUS' : 'CIĄGŁA SŁUŻBA 24H'}</span>
              <span className="font-bold text-white">
                {report.completedHalfTrips} {isEn ? 'half-trips' : 'półkursów'} · {(report.shiftMultiplier ?? 1).toFixed(2)}x XP
              </span>
            </div>
          )}
        </div>

        {careerResult && (
          <CareerEvaluationSummaryCard
            evaluation={careerResult.evaluation}
            profile={careerResult.profile}
          />
        )}

        <div className="flex gap-3 mt-5">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex-1 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm uppercase cursor-pointer"
          >
            {isEn ? `↺ Drive Line ${selectedLine} Again` : `↺ Nowy kurs Linii ${selectedLine}`}
          </button>
          <button
            type="button"
            onClick={onReturnToHub}
            className="flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-mono text-xs sm:text-sm uppercase cursor-pointer"
          >
            {isEn ? '← Return to WTP Hub' : '← Wróć do Hubu WTP'}
          </button>
        </div>
      </div>
    </div>
  );
};
