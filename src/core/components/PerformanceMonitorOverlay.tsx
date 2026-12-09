import { useEffect, useState } from 'react';
import { coreAssetRegistry, type IVramRegistryStats } from '../assets/assetRegistry';
import type { TransportModuleId } from '../contracts/transportModule';

export interface IPerformanceMonitorProps {
  readonly activeScope: 'hub' | TransportModuleId;
}

interface IPerfMetrics {
  readonly fps: number;
  readonly frameMs: number;
  readonly heapMb: number | null;
  readonly vram: IVramRegistryStats;
}

function readJsHeapMb(): number | null {
  const perf = performance as Performance & { memory?: { usedJSHeapSize?: number } };
  const bytes = perf.memory?.usedJSHeapSize;
  return typeof bytes === 'number' && Number.isFinite(bytes) ? Math.round(bytes / (1024 * 1024)) : null;
}

export function PerformanceMonitorOverlay({ activeScope }: IPerformanceMonitorProps) {
  const [visible, setVisible] = useState<boolean>(false);
  const [metrics, setMetrics] = useState<IPerfMetrics>(() => ({
    fps: 60,
    frameMs: 16.7,
    heapMb: readJsHeapMb(),
    vram: coreAssetRegistry.getStats(),
  }));

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.code !== 'F11' && event.key !== 'F11') return;
      if (event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      setVisible((prev) => !prev);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!visible) return undefined;
    let rafId = 0;
    let frames = 0;
    let lastSampleMs = performance.now();
    const tick = (now: number): void => {
      frames += 1;
      const elapsed = now - lastSampleMs;
      if (elapsed >= 500) {
        const fps = Math.max(1, Math.round((frames * 1000) / elapsed));
        const frameMs = Number((elapsed / frames).toFixed(1));
        setMetrics({ fps, frameMs, heapMb: readJsHeapMb(), vram: coreAssetRegistry.getStats() });
        frames = 0;
        lastSampleMs = now;
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [visible]);

  if (!visible) return null;

  return (
    <aside
      data-testid="perf-monitor-overlay"
      aria-label="Monitor Wydajności F11"
      className="fixed top-3 right-3 z-[85] pointer-events-none rounded-lg border border-slate-700/90 bg-[#060911]/92 px-3 py-2 text-[11px] font-mono-tabular text-slate-200 shadow-2xl min-w-[210px]"
    >
      <div className="flex items-center justify-between border-b border-slate-800 pb-1 mb-1.5">
        <span className="text-[10px] uppercase tracking-[0.16em] text-[#f5c71a] font-bold">
          WTP PERF [F11]
        </span>
        <span className="text-[10px] uppercase text-slate-400">{activeScope}</span>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-[11px]">
        <span className="text-slate-400">FPS</span>
        <span className={`text-right font-bold ${metrics.fps >= 50 ? 'text-emerald-400' : metrics.fps >= 30 ? 'text-amber-300' : 'text-rose-400'}`}>
          {metrics.fps} · {metrics.frameMs} ms
        </span>
        <span className="text-slate-400">VRAM REG</span>
        <span className="text-right text-slate-100">{metrics.vram.trackedCount} active</span>
        <span className="text-slate-400">DISPOSED</span>
        <span className="text-right text-slate-300">{metrics.vram.totalDisposed}</span>
        {metrics.heapMb !== null && (
          <>
            <span className="text-slate-400">JS HEAP</span>
            <span className="text-right text-slate-300">{metrics.heapMb} MB</span>
          </>
        )}
      </div>
    </aside>
  );
}
