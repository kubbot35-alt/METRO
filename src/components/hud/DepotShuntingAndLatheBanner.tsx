import type { ISimulationSnapshot } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

export interface DepotShuntingAndLatheBannerProps {
  readonly snapshot: ISimulationSnapshot;
  readonly onRequestOpenGates: () => void;
  readonly onStartWheelReprofiling: () => void;
  readonly onToggleWipers: () => void;
}

export function DepotShuntingAndLatheBanner({
  snapshot,
  onRequestOpenGates,
  onStartWheelReprofiling,
  onToggleWipers,
}: DepotShuntingAndLatheBannerProps) {
  const { tr } = useI18n();
  const state = snapshot.depotLatheWash;
  if (!state) return null;

  const posM = snapshot.kinematics.positionM;
  const depotModeEligible =
    snapshot.gameMode !== 'passenger' &&
    snapshot.gameMode !== 'station_duty' &&
    snapshot.gameMode !== 'trainspotting';
  const inDepotArea =
    snapshot.challenge?.id === 'depot_shunting' ||
    snapshot.depotZone.inHall ||
    snapshot.depotZone.inWashZone ||
    snapshot.depotZone.inTurnout ||
    (posM <= 12 && snapshot.trackProfile.outdoorBlend > 0.25);

  if (!depotModeEligible || (!inDepotArea && state.wheelConditionPct >= 95 && state.windshieldFoamMist01 < 0.05)) {
    return null;
  }

  const gatesClosed = !state.hallGateOpen || !state.washGateOpen;
  const latheAligned = state.inLatheAlignmentZone && Math.abs(snapshot.kinematics.speedKmh) < 0.35;
  const washActive = state.washCyclePhase === 'washing';
  const washAborted = state.washCyclePhase === 'aborted_overspeed';
  const needsDepotBanner =
    snapshot.challenge?.id === 'depot_shunting' ||
    gatesClosed ||
    washActive ||
    washAborted ||
    latheAligned ||
    state.latheActive ||
    state.wheelConditionPct < 95;
  const suppressBannerForPullout =
    !needsDepotBanner || (Boolean(snapshot.stpPullout?.active) && snapshot.challenge?.id !== 'depot_shunting');

  return (
    <>
      {/* Windshield Foam/Water Mist Overlay during 3D Train Wash */}
      {state.windshieldFoamMist01 > 0.04 && (
        <div
          data-testid="windshield-foam-mist-overlay"
          className="fixed inset-0 z-10 pointer-events-none transition-opacity duration-300"
          style={{
            opacity: Math.min(0.55, state.windshieldFoamMist01 * 0.6),
            background:
              'radial-gradient(circle at 50% 45%, rgba(224,242,254,0.35) 0%, rgba(125,211,252,0.55) 60%, rgba(14,116,144,0.65) 100%)',
          }}
        />
      )}

      {inDepotArea && !suppressBannerForPullout && (
        <div
          data-testid="depot-shunting-lathe-banner"
          className="pointer-events-auto rounded-lg border border-cyan-500/60 bg-[#07111b]/95 px-3 py-1.5 shadow-xl flex flex-wrap items-center gap-2.5 text-xs max-w-[95vw]"
        >
          {/* Segmented Gates Control */}
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/60 font-mono-tabular font-bold text-cyan-200 text-[10.5px]">
              {tr('ZAJEZDNIA 2.0', 'DEPOT 2.0')}
            </span>
            <button
              type="button"
              data-testid="depot-open-gates-btn"
              onClick={onRequestOpenGates}
              className={`px-2.5 py-1 rounded font-mono-tabular font-bold text-[11px] cursor-pointer transition-colors ${
                gatesClosed
                  ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                  : 'bg-emerald-950/80 border border-emerald-400/70 text-emerald-200'
              }`}
            >
              {gatesClosed
                ? tr('[R / N] Otwórz bramy segmentowe hali i myjni', '[R / N] Open Hall & Wash Segmented Gates')
                : tr('✓ Bramy hali i myjni otwarte', '✓ Hall & Wash Gates Open')}
            </button>
          </div>

          {/* 3D Automatic Wash Telemetry */}
          {(washActive || washAborted || snapshot.depotZone.inWashZone) && (
            <div
              data-testid="depot-wash-status-pill"
              className={`px-2.5 py-1 rounded border font-mono-tabular font-bold text-[11px] flex items-center gap-2 ${
                washAborted
                  ? 'border-rose-400 bg-rose-950/90 text-rose-200'
                  : 'border-sky-400 bg-sky-950/90 text-sky-100'
              }`}
            >
              <span>
                {washAborted
                  ? tr('⚠ PRZEKROCZONO 8 KM/H — CYKL MYJNI PRZERWANY!', '⚠ EXCEEDED 8 KM/H — WASH CYCLE ABORTED!')
                  : tr(
                      `MYJNIA 3D (2–5 km/h) · DOCISK SZCZOTEK: ${Math.round(state.brushContact01 * 100)}%`,
                      `3D WASH (2–5 km/h) · BRUSH CONTACT: ${Math.round(state.brushContact01 * 100)}%`,
                    )}
              </span>
              {state.windshieldFoamMist01 > 0.08 && (
                <button
                  type="button"
                  data-testid="depot-wash-wipers-btn"
                  onClick={onToggleWipers}
                  className="px-2 py-0.5 rounded bg-sky-400 text-slate-950 text-[10px] font-bold cursor-pointer"
                >
                  {tr('[X] Wycieraczki', '[X] Wipers')}
                </button>
              )}
            </div>
          )}

          {/* Wheel Rim Condition & Underfloor Wheel Lathe (-94 m) */}
          <div className="flex flex-wrap items-center gap-2 border-l border-slate-700 pl-3 font-mono-tabular">
            <span
              data-testid="depot-wheel-condition-badge"
              className={`text-[11px] font-bold ${
                state.wheelConditionPct < 85 ? 'text-amber-300' : 'text-emerald-300'
              }`}
            >
              {tr('Obręcze kół:', 'Wheel Rims:')} {Math.round(state.wheelConditionPct)}%
            </span>
            <span className="text-[10.5px] text-slate-400">
              ({tr('Tokarka podtorowa: -94 m', 'Underfloor Lathe: -94 m')} · {tr('Poz.:', 'Pos:')} {posM.toFixed(1)} m)
            </span>
            {state.latheActive ? (
              <span
                data-testid="depot-lathe-progress-badge"
                className="px-2.5 py-1 rounded bg-amber-500 text-slate-950 text-[11px] font-bold"
              >
                {tr(
                  `⚙ PRZETACZANIE OBRĘCZY KÓŁ: ${Math.round(state.latheProgress01 * 100)}%`,
                  `⚙ REPROFILING WHEEL RIMS: ${Math.round(state.latheProgress01 * 100)}%`,
                )}
              </span>
            ) : (
              <button
                type="button"
                data-testid="depot-start-lathe-btn"
                disabled={!latheAligned}
                onClick={onStartWheelReprofiling}
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors ${
                  latheAligned
                    ? 'bg-[#f5c71a] hover:bg-amber-300 text-slate-950 cursor-pointer shadow-md'
                    : 'bg-slate-800 border border-slate-700 text-slate-400 cursor-not-allowed'
                }`}
              >
                {latheAligned
                  ? tr('⚙ URUCHOM TOKARKĘ PODTOROWĄ (→ 100%)', '⚙ START UNDERFLOOR WHEEL LATHE (→ 100%)')
                  : tr('Zatrzymaj na stanowisku tokarki (-94 m ±2.2 m)', 'Stop on Wheel Lathe Pit (-94 m ±2.2 m)')}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
