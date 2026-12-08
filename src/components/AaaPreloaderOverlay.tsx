import React, { useEffect, useState } from 'react';
import { getPreloaderStage, getPreloaderTip } from '../domain/preloaderCatalog';
import type { LanguageId } from '../domain/types';

export interface IAaaPreloaderOverlayProps {
  readonly visible: boolean;
  readonly stageIndex: number;
  readonly language: LanguageId;
}

export const AaaPreloaderOverlay: React.FC<IAaaPreloaderOverlayProps> = ({
  visible,
  stageIndex,
  language,
}) => {
  const [tipIdx, setTipIdx] = useState(0);
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      const id = window.setInterval(() => setTipIdx((prev) => prev + 1), 3200);
      return () => window.clearInterval(id);
    }
    const hideTimer = window.setTimeout(() => setMounted(false), 320);
    return () => window.clearTimeout(hideTimer);
  }, [visible]);

  if (!mounted) return null;

  const stage = getPreloaderStage(stageIndex);
  const tip = getPreloaderTip(tipIdx, language);
  const stageLabel = language === 'en' ? stage.labelEn : stage.labelPl;

  return (
    <div
      data-testid="aaa-preloader"
      className={`fixed inset-0 z-[90] flex flex-col items-center justify-center bg-[#060911] text-slate-100 transition-opacity duration-300 ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      <div className="w-full max-w-xl px-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3.5">
            <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-amber-400 via-yellow-500 to-red-600 flex items-center justify-center shadow-lg shadow-amber-500/20">
              <span className="font-black text-xl tracking-tighter text-slate-950">M</span>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.26em] text-amber-400/90 font-semibold">
                {language === 'en' ? 'WARSAW METRO SIMULATOR 3D' : 'SYMULATOR METRA WARSZAWSKIEGO 3D'}
              </div>
              <div className="text-lg font-bold tracking-tight text-white">
                {language === 'en' ? 'Initializing Simulation Engine' : 'Inicjalizacja Silnika Symulacji'}
              </div>
            </div>
          </div>
          <div className="font-mono text-2xl font-bold text-amber-400 tabular-nums">
            {stage.progressPercent}%
          </div>
        </div>

        <div className="h-2 w-full rounded-full bg-slate-800/90 overflow-hidden border border-slate-700/70 mb-3">
          <div
            className="h-full bg-gradient-to-r from-red-500 via-amber-400 to-emerald-400 transition-all duration-300 ease-out"
            style={{ width: `${stage.progressPercent}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400 mb-7">
          <span className="truncate pr-4">{stageLabel}</span>
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500 shrink-0">
            M1 · M2 · STP KABATY
          </span>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 shadow-xl">
          <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-400 mb-1">
            {language === 'en' ? 'DRIVER BRIEFING' : 'PORADA MASZYNISTY'} · {tip.title}
          </div>
          <p className="text-xs leading-relaxed text-slate-300">{tip.body}</p>
        </div>
      </div>
    </div>
  );
};
