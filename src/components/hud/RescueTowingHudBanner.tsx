import type { IRescueTowingState } from '../../domain/rescueTowingSystem';
import { useI18n } from '../../i18n/LanguageContext';

interface IRescueTowingHudBannerProps {
  readonly rescue: IRescueTowingState;
  readonly speedKmh: number;
  readonly onCoupleConsist: () => void;
}

export function RescueTowingHudBanner({
  rescue,
  speedKmh,
  onCoupleConsist,
}: IRescueTowingHudBannerProps) {
  const { tr } = useI18n();
  if (!rescue.active) {
    return null;
  }

  const distM = Math.max(0, rescue.distanceToCouplerM);
  const showApproachHud = !rescue.coupled && distM <= 120;
  const limitLabel =
    rescue.activeSpeedLimitKmh !== null ? `${rescue.activeSpeedLimitKmh} km/h` : '60 km/h';

  return (
    <div
      data-testid="rescue-towing-banner"
      className="fixed top-[84px] left-1/2 -translate-x-1/2 z-20 pointer-events-auto w-[min(94vw,640px)] rounded-lg border-2 border-amber-400/90 bg-[#10141d]/96 px-3.5 py-2.5 shadow-2xl text-slate-100"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-mono-tabular font-bold text-[10px] tracking-wider uppercase">
            {tr('POGOTOWIE TECHNICZNE', 'TECHNICAL RESCUE')}
          </span>
          <span className="font-display font-bold text-xs sm:text-sm text-amber-200">
            {rescue.coupled
              ? tr(
                  `HOLOWANIE DO STACJI: ${rescue.targetStationName.toUpperCase()}`,
                  `TOWING TO STATION: ${rescue.targetStationName.toUpperCase()}`,
                )
              : tr(
                  'DOJAZD I SPRZĘGANIE Z USZKODZONYM SKŁADEM AI',
                  'APPROACH & COUPLING WITH DISABLED AI CONSIST',
                )}
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono-tabular text-xs">
          <span className="px-2 py-0.5 rounded border border-slate-700 bg-slate-900 text-cyan-300 font-bold">
            {tr('LIMIT SOP-2:', 'SOP-2 LIMIT:')} {limitLabel}
          </span>
          <span
            data-testid="rescue-mass-badge"
            className={`px-2 py-0.5 rounded border font-bold ${
              rescue.coupled
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            {rescue.coupled ? tr('MASA: 2.0x (12 WAGONÓW)', 'MASS: 2.0x (12 CARS)') : tr('MASA: 1.0x', 'MASS: 1.0x')}
          </span>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-800 pt-2">
        {!rescue.coupled ? (
          <div className="flex items-center gap-3">
            <div>
              <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400 block">
                {tr('Odległość do sprzęgu Scharfenberga', 'Distance to Scharfenberg Coupler')}
              </span>
              <span
                data-testid="rescue-coupler-distance"
                className={`font-mono-tabular text-base font-bold ${
                  distM <= 15 ? 'text-amber-300' : showApproachHud ? 'text-cyan-300' : 'text-slate-200'
                }`}
              >
                {distM.toFixed(1)} m
              </span>
            </div>
            <div className="text-[11px] text-slate-300 leading-snug max-w-[330px]">
              {rescue.canCoupleNow
                ? tr(
                    'Zatrzask mechaniczny w pozycji sprzęgania! Naciśnij [G], aby połączyć składy.',
                    'Mechanical latch in coupling position! Press [G] to couple consists.',
                  )
                : distM <= 15
                  ? tr(
                      'Ostatnie 15 m: podjedź płynnie z prędkością 3–5 km/h (uderzenie >6 km/h uszkodzi sprzęg!).',
                      'Final 15 m: approach smoothly at 3–5 km/h (impact >6 km/h damages the coupler!).',
                    )
                  : distM <= 100
                    ? tr(
                        'Strefa 100 m przed uszkodzonym składem — zwolnij do 10 km/h.',
                        '100 m zone before disabled consist — slow down to 10 km/h.',
                      )
                    : tr(
                        `Dojedź do unieruchomionego składu stojącego w tunelu (${Math.round(distM)} m przed Tobą).`,
                        `Approach the disabled consist halted in the tunnel (${Math.round(distM)} m ahead).`,
                      )}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div>
              <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400 block">
                {tr('Dystans do peronu docelowego', 'Distance to Target Platform')}
              </span>
              <span data-testid="rescue-target-distance" className="font-mono-tabular text-base font-bold text-emerald-300">
                {Math.round(rescue.distanceToTargetStationM)} m · {rescue.targetStationName}
              </span>
            </div>
            <p className="text-[11px] text-slate-300 leading-snug max-w-[360px]">
              {tr(
                'Pchasz oba 6-wagonowe składy (2x dłuższa droga hamowania). Zatrzymaj się przy peronie (≤ 1 km/h).',
                'Pushing both 6-car consists (2x braking distance). Come to a complete stop at the platform (≤ 1 km/h).',
              )}
            </p>
          </div>
        )}

        <div className="flex items-center gap-2">
          {rescue.couplerDamaged && (
            <span
              data-testid="rescue-coupler-damaged"
              className="px-2 py-1 rounded border border-rose-500 bg-rose-950/90 text-rose-200 font-mono-tabular text-[10px] font-bold"
            >
              {tr(`USZKODZENIE SPRZĘGU (${rescue.damageCount}x)`, `COUPLER DAMAGED (${rescue.damageCount}x)`)}
            </span>
          )}
          {!rescue.coupled && (
            <button
              type="button"
              data-testid="rescue-couple-btn"
              disabled={!rescue.canCoupleNow && distM > 4.2}
              onClick={onCoupleConsist}
              className={`px-3.5 py-1.5 rounded font-display font-bold text-xs tracking-wide transition-colors cursor-pointer ${
                rescue.canCoupleNow || (distM <= 4.2 && speedKmh <= 6.2)
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg animate-pulse'
                  : 'border border-slate-700 bg-slate-900 text-slate-400 opacity-75'
              }`}
            >
              {tr('SPRZĘGNIJ SKŁAD [G]', 'COUPLE CONSIST [G]')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
