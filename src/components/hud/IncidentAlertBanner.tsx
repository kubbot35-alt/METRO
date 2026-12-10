import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/LanguageContext';
import {
  sharedIncidentManager,
  type IIncidentManagerSnapshot,
} from '../../systems/IncidentManager';

export interface IIncidentAlertBannerProps {
  /** Optional custom manager instance (defaults to {@link sharedIncidentManager}). */
  readonly manager?: typeof sharedIncidentManager;
  /** Optional wrapper positioning class for module-specific HUD layout alignment. */
  readonly className?: string;
}

/**
 * Compact HUD emergency/operational alert banner for rare duty incidents and XP resolution feedback.
 */
export function IncidentAlertBanner({
  manager = sharedIncidentManager,
  className = '',
}: IIncidentAlertBannerProps) {
  const { tr } = useI18n();
  const [incidentSnap, setIncidentSnap] = useState<IIncidentManagerSnapshot>(() => manager.getSnapshot());

  useEffect(() => {
    setIncidentSnap(manager.getSnapshot());
    return manager.subscribe(setIncidentSnap);
  }, [manager]);

  const { activeIncident, lastResolution } = incidentSnap;
  if (!activeIncident && !lastResolution) {
    return null;
  }

  if (!activeIncident && lastResolution) {
    return (
      <div
        role="status"
        data-testid="incident-resolution-toast"
        className={`pointer-events-auto w-full max-w-xl rounded-xl border px-3.5 py-2 shadow-xl backdrop-blur-sm transition-all ${
          lastResolution.success
            ? 'border-emerald-400/75 bg-[#071913]/95 text-emerald-100'
            : 'border-amber-400/75 bg-[#1a1306]/95 text-amber-100'
        } ${className}`}
      >
        <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular font-bold">
          <span>
            {lastResolution.success ? '✓ ' : '⚠ '}
            {tr(lastResolution.messagePl, lastResolution.messageEn)}
          </span>
          <button
            type="button"
            onClick={() => manager.clearResolutionNotice()}
            className="cursor-pointer rounded border border-slate-700 bg-slate-900/80 px-1.5 py-0.5 text-[10px] text-slate-300 hover:text-white"
          >
            ×
          </button>
        </div>
      </div>
    );
  }

  if (!activeIncident) return null;

  const isSevere =
    activeIncident.kind === 'blocked_doors' ||
    (activeIncident.kind === 'occ_speed_limit' && activeIncident.speedViolated);

  const badgeLabel =
    activeIncident.kind === 'blocked_doors'
      ? tr('ALARM DRZWI', 'DOOR FAULT')
      : activeIncident.kind === 'occ_speed_limit'
        ? tr('OCC LIMIT 30', 'OCC LIMIT 30')
        : tr('TCMS BŁĄD', 'TCMS FAULT');

  const occProgressPct =
    activeIncident.kind === 'occ_speed_limit'
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(
              ((activeIncident.totalDistanceM - activeIncident.remainingDistanceM) /
                activeIncident.totalDistanceM) *
                100,
            ),
          ),
        )
      : 0;

  return (
    <section
      role="alert"
      data-testid="incident-alert-banner"
      data-incident-kind={activeIncident.kind}
      className={`pointer-events-auto w-full max-w-xl rounded-xl border px-3.5 py-2.5 shadow-2xl backdrop-blur-sm ${
        isSevere
          ? 'border-rose-400/85 bg-[#1b090d]/95 text-rose-50'
          : 'border-amber-400/85 bg-[#161005]/95 text-amber-50'
      } ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded px-2 py-0.5 font-mono-tabular text-[10px] font-black uppercase tracking-wider ${
                isSevere ? 'bg-rose-500 text-white' : 'bg-amber-400 text-slate-950'
              }`}
            >
              {badgeLabel}
            </span>
            <h3 className="font-display text-xs sm:text-sm font-extrabold tracking-tight text-white">
              {tr(activeIncident.titlePl, activeIncident.titleEn)}
            </h3>
          </div>
          <p
            data-testid="incident-alert-instruction"
            className="font-mono-tabular text-[11px] sm:text-xs text-slate-200 leading-snug"
          >
            {tr(activeIncident.instructionPl, activeIncident.instructionEn)}
          </p>
        </div>

        {activeIncident.kind === 'sensor_fault' && (
          <button
            type="button"
            tabIndex={-1}
            data-testid="incident-reset-sensor-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              manager.resetSensorFault();
            }}
            className="shrink-0 cursor-pointer rounded-lg border border-amber-300 bg-amber-400 px-3 py-1.5 font-mono-tabular text-xs font-extrabold text-slate-950 shadow hover:bg-amber-300 transition-colors"
          >
            {tr('Resetuj czujnik [R]', 'Reset Sensor [R]')}
          </button>
        )}

        {activeIncident.kind === 'occ_speed_limit' && (
          <div className="shrink-0 text-right font-mono-tabular">
            <div className="text-sm font-black text-amber-300">
              {Math.ceil(activeIncident.remainingDistanceM)} m
            </div>
            <div className="text-[10px] uppercase text-slate-300">max 30 km/h</div>
          </div>
        )}
      </div>

      {activeIncident.kind === 'occ_speed_limit' && (
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-900/90">
          <div
            className={`h-full transition-all duration-200 ${
              activeIncident.speedViolated ? 'bg-rose-500' : 'bg-amber-400'
            }`}
            style={{ width: `${occProgressPct}%` }}
          />
        </div>
      )}
    </section>
  );
}
