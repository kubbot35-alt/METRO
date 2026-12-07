import { useEffect, useMemo, useRef, useState } from 'react';
import type { ITachographSnapshot } from '../domain/types';
import { useI18n } from '../i18n/LanguageContext';
import {
  TACHO_EVENT_STYLES,
  TACHO_H,
  TACHO_W,
  findNearestSampleIndex,
  formatTachoTime,
  paintTachographCanvas,
  resolveUnifiedEvents,
} from './modals/tachographCanvasPainter';

interface ITachographChartProps {
  readonly tachograph: ITachographSnapshot;
}

export function TachographChart({ tachograph }: ITachographChartProps) {
  const { lang, tr } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const { samples, violationMarks, maxSpeedKmh, totalDurationSec } = tachograph;
  const durationAxis = Math.max(totalDurationSec, samples[samples.length - 1]?.timeSec ?? 1, 1);
  const events = useMemo(() => resolveUnifiedEvents(tachograph), [tachograph]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(TACHO_W * dpr);
    canvas.height = Math.round(TACHO_H * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    paintTachographCanvas(ctx, tachograph, hoverIdx);
    ctx.restore();
  }, [tachograph, hoverIdx]);

  const handlePointer = (clientX: number): void => {
    const canvas = canvasRef.current;
    if (!canvas || samples.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = ((clientX - rect.left) / rect.width) * TACHO_W;
    setHoverIdx(findNearestSampleIndex(samples, durationAxis, relX));
  };

  const inspectedSample = hoverIdx !== null ? samples[hoverIdx] ?? null : null;
  const nearbyEvents = useMemo(() => {
    if (!inspectedSample) return [];
    return events.filter((e) => Math.abs(e.timeSec - inspectedSample.timeSec) <= 3.5);
  }, [events, inspectedSample]);

  const perfectCount = events.filter((e) => e.kind === 'perfect_stop').length;
  const slipCount = events.filter((e) => e.kind === 'wheel_slip').length;
  const regenCount = events.filter((e) => e.kind === 'regen_brake').length;

  return (
    <section
      aria-label={tr('Interaktywny tachograf przejazdu — wykres prędkości', 'Interactive Run Tachograph — speed analyzer')}
      data-testid="tachograph-chart"
      className="mb-4 rounded-md border border-slate-700/90 bg-[#080c13] p-3 space-y-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular">
        <span className="text-slate-200 font-semibold uppercase tracking-wider">
          {tr('Tachograf przejazdu (1 Hz · V vs SOP-2)', 'Run Tachograph (1 Hz · Speed vs SOP-2)')}
        </span>
        <div className="flex flex-wrap items-center gap-3 text-[10px]">
          <span className="flex items-center gap-1 text-sky-300"><span className="inline-block w-3 h-0.5 bg-sky-400" />{tr('Prędkość', 'Speed')}</span>
          <span className="flex items-center gap-1 text-red-400"><span className="inline-block w-3 h-0.5 border-t border-dashed border-red-400" />SOP-2</span>
          <span className="flex items-center gap-1 text-emerald-300">● {tr('W4', 'W4')}: {perfectCount}</span>
          <span className="flex items-center gap-1 text-amber-300">◆ {tr('Poślizg', 'Slip')}: {slipCount}</span>
          <span className="flex items-center gap-1 text-teal-300">▲ {tr('Rekup.', 'Regen')}: {regenCount}</span>
          <span className="text-slate-400">Vmax: <strong className="text-slate-100">{Math.round(maxSpeedKmh)} km/h</strong></span>
          {violationMarks.length > 0 && <span className="text-rose-400 font-semibold">{tr('Naruszenia', 'Violations')}: {violationMarks.length}</span>}
        </div>
      </div>

      <canvas
        ref={canvasRef}
        data-testid="tachograph-canvas"
        style={{ width: '100%', height: 'auto', aspectRatio: `${TACHO_W} / ${TACHO_H}` }}
        className="block rounded border border-slate-800 cursor-crosshair touch-none"
        onMouseMove={(e) => handlePointer(e.clientX)}
        onClick={(e) => handlePointer(e.clientX)}
        onTouchMove={(e) => { if (e.touches[0]) handlePointer(e.touches[0].clientX); }}
        onMouseLeave={() => setHoverIdx(null)}
      />

      <div
        data-testid="tachograph-inspector-bar"
        className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-[#0c1320] border border-slate-800 text-[10.5px] font-mono-tabular"
      >
        {inspectedSample ? (
          <>
            <div className="flex flex-wrap items-center gap-3 text-slate-200">
              <span>{tr('Czas', 'Time')}: <strong className="text-white">{formatTachoTime(inspectedSample.timeSec)}</strong></span>
              <span>{tr('Dystans', 'Dist')}: <strong className="text-slate-100">{inspectedSample.distanceM} m</strong></span>
              <span>{tr('Prędkość', 'Speed')}: <strong className={inspectedSample.speedKmh > inspectedSample.speedLimitKmh + 2 ? 'text-rose-400' : 'text-sky-300'}>{inspectedSample.speedKmh.toFixed(1)} km/h</strong></span>
              <span>SOP-2: <strong className="text-red-300">{inspectedSample.speedLimitKmh} km/h</strong></span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {nearbyEvents.length > 0 ? nearbyEvents.slice(0, 2).map((ev, idx) => {
                const st = TACHO_EVENT_STYLES[ev.kind];
                const txt = lang === 'en' ? (ev.labelEn ?? st.labelEn) : (ev.labelPl ?? st.labelPl);
                return (
                  <span key={`${ev.kind}-${ev.timeSec}-${idx}`} className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px]" style={{ color: st.color }}>
                    {txt}
                  </span>
                );
              }) : (
                <span className="text-slate-500">{tr('Brak zdarzeń w tym punkcie', 'No events at this point')}</span>
              )}
            </div>
          </>
        ) : (
          <span className="text-slate-400">
            {tr(
              `Najedź lub kliknij wykres, aby przeanalizować punkt trasy (${samples.length} próbek · ${events.length} zdarzeń)`,
              `Hover or click chart to inspect any run point (${samples.length} samples · ${events.length} events)`,
            )}
          </span>
        )}
      </div>
    </section>
  );
}
