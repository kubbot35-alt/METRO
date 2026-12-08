import type { IRescueTowingState } from '../../domain/rescueTowingSystem';
import { useI18n } from '../../i18n/LanguageContext';

interface IRescueTowingHudBannerProps {
  readonly rescue: IRescueTowingState;
  readonly speedKmh: number;
  readonly onCoupleConsist: () => void;
  readonly onToggleCouplerCamera: () => void;
}

export function RescueTowingHudBanner({
  rescue,
  speedKmh,
  onCoupleConsist,
  onToggleCouplerCamera,
}: IRescueTowingHudBannerProps) {
  const { tr } = useI18n();
  if (!rescue.active) {
    return null;
  }

  const distM = Math.max(0, rescue.distanceToCouplerM);
  const showApproachHud = !rescue.coupled && distM <= 120;
  const limitLabel =
    rescue.activeSpeedLimitKmh !== null ? `${rescue.activeSpeedLimitKmh} km/h` : '60 km/h';
  const isVistulaM2 = rescue.variant === 'vistula_m2';
  const inSweetSpot = speedKmh >= rescue.sweetSpotMinKmh && speedKmh <= rescue.sweetSpotMaxKmh;
  const impactDanger = !rescue.coupled && distM <= 15 && speedKmh > rescue.safeImpactMaxKmh;
  const closenessPct = Math.max(0, Math.min(100, Math.round((1 - Math.min(distM, 25) / 25) * 100)));

  return (
    <div
      data-testid="rescue-towing-banner"
      className="fixed top-[84px] left-1/2 -translate-x-1/2 z-20 pointer-events-auto w-[min(95vw,690px)] rounded-lg border-2 border-amber-400/90 bg-[#10141d]/96 px-3.5 py-2.5 shadow-2xl text-slate-100"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-mono-tabular font-bold text-[10px] tracking-wider uppercase">
            {isVistulaM2 ? tr('HOLOWANIE 2.0 · POD WISŁĄ (M2)', 'TOWING 2.0 · UNDER VISTULA (M2)') : tr('HOLOWANIE 2.0 · POGOTOWIE', 'TOWING 2.0 · RESCUE')}
          </span>
          <span className="font-display font-bold text-xs sm:text-sm text-amber-200">
            {rescue.coupled
              ? tr(
                  `HOLOWANIE DO STACJI: ${rescue.targetStationName.toUpperCase()}`,
                  `TOWING TO STATION: ${rescue.targetStationName.toUpperCase()}`,
                )
              : tr(
                  'PRECYZYJNE SPRZĘGANIE SCHARFENBERGA 3D',
                  'PRECISION 3D SCHARFENBERG COUPLING',
                )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono-tabular text-[11px]">
          <span className="px-2 py-0.5 rounded border border-slate-700 bg-slate-900 text-cyan-300 font-bold">
            {tr('LIMIT:', 'LIMIT:')} {limitLabel}
          </span>
          <span
            data-testid="rescue-mass-badge"
            className={`px-2 py-0.5 rounded border font-bold ${
              rescue.coupled
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            {rescue.coupled
              ? tr(`2.0× MASA (${rescue.totalConsistCars} WAGONÓW)`, `2.0× MASS (${rescue.totalConsistCars} CARS)`)
              : tr('MASA: 1.0×', 'MASS: 1.0×')}
          </span>
          <button
            type="button"
            data-testid="rescue-coupler-cam-btn"
            aria-pressed={rescue.couplerCameraActive}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCouplerCamera();
            }}
            className={`px-2 py-0.5 rounded border font-bold transition-colors cursor-pointer ${
              rescue.couplerCameraActive
                ? 'border-cyan-300 bg-cyan-400 text-slate-950'
                : 'border-cyan-500/60 bg-cyan-950/70 hover:bg-cyan-900/80 text-cyan-200'
            }`}
          >
            {tr('KAMERA SPRZĘGU [8]', 'COUPLER CAM [8]')}
          </button>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-800 pt-2">
        {!rescue.coupled ? (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
            <div className="shrink-0">
              <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400 block">
                {tr('Dystans do głowicy sprzęgu', 'Distance to Coupler Head')}
              </span>
              <div className="flex items-baseline gap-2">
                <span
                  data-testid="rescue-coupler-distance"
                  className={`font-mono-tabular text-lg font-bold ${
                    impactDanger ? 'text-rose-400' : distM <= 15 ? 'text-amber-300' : showApproachHud ? 'text-cyan-300' : 'text-slate-200'
                  }`}
                >
                  {distM.toFixed(1)} m
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-bold ${
                    impactDanger
                      ? 'bg-rose-600 text-white'
                      : inSweetSpot
                        ? 'bg-emerald-500/25 border border-emerald-400 text-emerald-200'
                        : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {tr('CEL: 1–3 km/h', 'TARGET: 1–3 km/h')}
                </span>
              </div>
              {distM <= 25 && (
                <div className="w-36 h-1.5 bg-slate-800 rounded overflow-hidden mt-1">
                  <div
                    className={`h-full transition-all ${impactDanger ? 'bg-rose-500' : inSweetSpot ? 'bg-emerald-400' : 'bg-amber-400'}`}
                    style={{ width: `${closenessPct}%` }}
                  />
                </div>
              )}
            </div>
            <div className="text-[11px] text-slate-300 leading-snug max-w-[340px]">
              {rescue.canCoupleNow
                ? tr(
                    'Głowice sprzęgu Scharfenberga w strefie złączenia! Naciśnij [G] lub dojedź z 1–3 km/h.',
                    'Scharfenberg coupler heads aligned! Press [G] or close at 1–3 km/h.',
                  )
                : distM <= 15
                  ? tr(
                      'Ostatnie 15 m: utrzymuj 1–3 km/h (uderzenie >5 km/h uszkadza sprzęg!). Włącz Kamerę Sprzęgu [8].',
                      'Final 15 m: hold 1–3 km/h (impact >5 km/h damages coupler!). Toggle Coupler Cam [8].',
                    )
                  : distM <= 100
                    ? tr(
                        'Strefa 100 m przed uszkodzonym składem — zwolnij do 10 km/h.',
                        '100 m zone before disabled consist — slow down to 10 km/h.',
                      )
                    : tr(
                        `Dojedź do uszkodzonego składu stojącego w tunelu (${Math.round(distM)} m przed Tobą).`,
                        `Approach the disabled consist halted in the tunnel (${Math.round(distM)} m ahead).`,
                      )}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div>
              <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400 block">
                {tr('Dystans do peronu docelowego', 'Distance to Target Platform')}
              </span>
              <span data-testid="rescue-target-distance" className="font-mono-tabular text-base font-bold text-emerald-300">
                {Math.round(rescue.distanceToTargetStationM)} m · {rescue.targetStationName}
              </span>
            </div>
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono-tabular font-bold">
                {rescue.pneumaticHoseConnected && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/70 text-emerald-200">
                    {tr('PRZEWÓD PNEUM. OK', 'AIR PIPE OK')}
                  </span>
                )}
                {rescue.tcmsCouplingConfirmed && (
                  <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/70 text-cyan-200">
                    {tr('TCMS 12 WAGONÓW OK', 'TCMS 12 CARS OK')}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-300 leading-snug max-w-[360px]">
                {tr(
                  'Pchasz/wyciągasz 12-wagonowy skład (podwójna masa, 2× droga hamowania). Zatrzymaj przy peronie (≤ 1 km/h).',
                  'Hauling 12-car consist (double mass, 2× braking distance). Stop cleanly at the platform (≤ 1 km/h).',
                )}
              </p>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2">
          {rescue.couplerDamaged && (
            <span
              data-testid="rescue-coupler-damaged"
              className="px-2 py-1 rounded border border-rose-500 bg-rose-950/90 text-rose-200 font-mono-tabular text-[10px] font-bold"
            >
              {tr(`USZKODZENIE SPRZĘGU (${rescue.damageCount}×)`, `COUPLER DAMAGED (${rescue.damageCount}×)`)}
            </span>
          )}
          {!rescue.coupled && (
            <button
              type="button"
              data-testid="rescue-couple-btn"
              disabled={!rescue.canCoupleNow && distM > 4.2}
              onClick={onCoupleConsist}
              className={`px-3.5 py-1.5 rounded font-display font-bold text-xs tracking-wide transition-colors cursor-pointer ${
                rescue.canCoupleNow || (distM <= 4.2 && speedKmh <= rescue.safeImpactMaxKmh + 0.2)
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg border border-emerald-200'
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
