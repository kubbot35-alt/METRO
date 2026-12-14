import type { ISemaphoreProgress, SignalAspect, WarsawSignalCode } from '../domain/types';
import { useI18n } from '../i18n/LanguageContext';

interface ISignalIndicatorProps {
  readonly nextSignal: ISemaphoreProgress | null;
  readonly atpActive: boolean;
  readonly highlighted?: boolean;
}

function resolveDisplayCode(nextSignal: ISemaphoreProgress | null): WarsawSignalCode {
  if (nextSignal?.signal.code) return nextSignal.signal.code;
  const aspect: SignalAspect = nextSignal?.signal.aspect ?? 'green';
  return aspect === 'red' ? 'S1' : aspect === 'yellow' ? 'S5' : 'S2';
}

function getSignalStatus(
  code: WarsawSignalCode,
  waitSec: number | null,
  _lang: 'pl' | 'en',
  tr: (pl: string, en: string) => string,
): { readonly text: string; readonly toneClass: string } {
  if (code === 'S1' && waitSec !== null) {
    return { text: `${tr('S1 CZEKAJ', 'S1 WAIT')} ${waitSec.toFixed(0)}s`, toneClass: 'text-amber-300 font-bold' };
  }
  if (code === 'Sz') return { text: tr('Sz · ZASTĘPCZY 20', 'Sz · SUBST. 20'), toneClass: 'text-slate-100 font-bold animate-pulse' };
  if (code === 'S1') return { text: tr('S1 · STÓJ', 'S1 · STOP'), toneClass: 'text-red-400 font-bold' };
  if (code === 'S5') return { text: tr('S5 · 30 km/h', 'S5 · 30 km/h'), toneClass: 'text-amber-400 font-bold' };
  if (code === 'S10') return { text: tr('S10 · 40 km/h', 'S10 · 40 km/h'), toneClass: 'text-lime-300 font-bold' };
  if (code === 'S13') return { text: tr('S13 · 20 km/h', 'S13 · 20 km/h'), toneClass: 'text-lime-300 font-bold' };
  if (code === 'Ms1') return { text: tr('Ms1 · STÓJ (M)', 'Ms1 · SHUNT STOP'), toneClass: 'text-blue-400 font-bold' };
  if (code === 'Ms2') return { text: tr('Ms2 · MANEWR', 'Ms2 · SHUNT'), toneClass: 'text-sky-100 font-bold' };
  return { text: tr('S2 · WOLNA', 'S2 · CLEAR'), toneClass: 'text-emerald-400 font-semibold' };
}

function SignalLampSvg({ code, speedStripKmh }: { readonly code: WarsawSignalCode; readonly speedStripKmh: 20 | 40 | null }) {
  if (code === 'Ms1' || code === 'Ms2') {
    const isMs1 = code === 'Ms1';
    return (
      <svg width="20" height="52" viewBox="0 0 22 54" aria-hidden="true" className="shrink-0">
        <rect x="2" y="10" width="18" height="36" rx="4" fill="#090c12" stroke="#475569" strokeWidth="1.5" />
        <circle cx="11" cy="21" r="4.6" fill={isMs1 ? '#3b82f6' : '#f8fafc'} />
        <circle cx="11" cy="35" r="4.6" fill={isMs1 ? '#1e293b' : '#f8fafc'} />
      </svg>
    );
  }
  const greenOn = code === 'S2' || code === 'S10' || code === 'S13';
  const redOn = code === 'S1' || code === 'Sz';
  const amberOn = code === 'S5' || code === 'S10' || code === 'S13';
  const szOn = code === 'Sz';
  return (
    <svg width="20" height="54" viewBox="0 0 22 56" aria-hidden="true" className="shrink-0">
      <rect x="2" y="1" width="18" height="44" rx="5" fill="#090c12" stroke="#334155" strokeWidth="1.5" />
      <circle cx="11" cy="10" r="4.5" fill={greenOn ? '#10b981' : '#123328'} />
      <circle cx="11" cy="23" r="4.5" fill={redOn ? '#ef4444' : '#3f1d1d'} />
      <circle cx="11" cy="36" r="4.5" fill={szOn ? '#f8fafc' : amberOn ? '#f59e0b' : '#3b2d12'} className={szOn ? 'animate-pulse' : ''} />
      {speedStripKmh !== null && (
        <rect x="4" y="47" width="14" height="7" rx="1.5" fill={speedStripKmh === 20 ? '#f97316' : '#f5c71a'} />
      )}
    </svg>
  );
}

export function SignalIndicator({ nextSignal, atpActive, highlighted = false }: ISignalIndicatorProps) {
  const { lang, tr } = useI18n();
  const code = resolveDisplayCode(nextSignal);
  const designation = nextSignal?.signal.designation ?? (code === 'Ms1' || code === 'Ms2' ? 'Tm1' : 'S2');
  const speedStrip = nextSignal?.signal.speedStripKmh ?? (code === 'S13' ? 20 : code === 'S10' ? 40 : null);
  const distM = nextSignal ? Math.max(0, Math.round(nextSignal.distanceAheadM)) : null;
  const status = getSignalStatus(code, nextSignal?.signal.waitRemainingSec ?? null, lang, tr);
  const hlCls = highlighted ? 'ring-2 ring-cyan-300 bg-cyan-500/10 shadow-[0_0_16px_rgba(34,211,238,0.65)]' : '';
  const ariaLabel = nextSignal
    ? tr(`Semafor ${designation} sygnał ${code}, odległość ${distM} metrów`, `Signal ${designation} aspect ${code}, distance ${distM} meters`)
    : tr('Brak kolejnych semaforów', 'No further signals');
  return (
    <div
      data-testid="signal-indicator"
      data-signal-code={code}
      data-academy-highlight={highlighted ? '1' : '0'}
      className={`border-l border-slate-800 pl-2.5 flex items-center gap-2 shrink-0 rounded-md py-0.5 pr-1 ${hlCls}`}
      aria-label={ariaLabel}
    >
      <SignalLampSvg code={code} speedStripKmh={speedStrip} />
      <div className="flex flex-col leading-tight w-[98px]">
        <div className="flex items-center justify-between gap-1">
          <span className="px-1 py-0.2 rounded bg-slate-800 border border-slate-600 text-[9px] font-mono-tabular font-bold text-slate-100">
            {designation}
          </span>
          {speedStrip !== null && (
            <span className="px-1 rounded bg-amber-400 text-slate-950 text-[8.5px] font-mono-tabular font-bold">
              {speedStrip}
            </span>
          )}
          <span className="font-mono-tabular text-[11px] font-bold text-slate-100 ml-auto">{distM !== null ? `${distM}m` : '—'}</span>
        </div>
        <span className={`text-[10.5px] font-mono-tabular mt-1 whitespace-nowrap ${status.toneClass}`}>
          {atpActive ? tr('SOP-2 STOP', 'SOP-2 STOP') : status.text}
        </span>
        <span className="text-[9.5px] font-mono-tabular text-slate-500 mt-0.5 truncate">
          {atpActive ? tr('Hamowanie ATP', 'ATP Braking') : code === 'Sz' ? tr('Zastępczy ≤20 km/h', 'Substitute ≤20') : (code === 'Ms1' || code === 'Ms2') ? tr('Tarcza manewr.', 'Shunt dwarf') : tr('Semafor MW', 'Metro signal')}
        </span>
      </div>
    </div>
  );
}
