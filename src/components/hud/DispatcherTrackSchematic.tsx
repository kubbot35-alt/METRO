import { useState, type PointerEvent, type WheelEvent } from 'react';
import type { IDispatcherSignal, IDispatcherSwitch, IDispatcherTrain } from '../../domain/trafficDispatcherTypes';
import type { IStationSpec, TrainModelId } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

interface IDispatcherTrackSchematicProps {
  readonly stations: readonly IStationSpec[];
  readonly totalLengthM: number;
  readonly signals: readonly IDispatcherSignal[];
  readonly switches: readonly IDispatcherSwitch[];
  readonly trains: readonly IDispatcherTrain[];
  readonly selectedTrainId: string | null;
  readonly onToggleSignal: (signalId: number) => void;
  readonly onToggleSwitch: (switchId: string) => void;
  readonly onSelectTrain: (trainId: string) => void;
}

const SHORT_MODEL: Readonly<Record<TrainModelId, string>> = {
  seria81: 'S81',
  alstom: '98B',
  inspiro: 'INS',
  varsovia: 'VAR',
};

function toX(distanceM: number, totalLengthM: number): number {
  const safeTotal = Math.max(1000, totalLengthM);
  return 95 + Math.max(0, Math.min(1, distanceM / safeTotal)) * 845;
}

function resolveTrainY(train: IDispatcherTrain): number {
  if (train.branch === 'siding') return 36;
  if (train.branch === 'connector') return 212;
  if (train.branch === 'M2') return train.direction === 'forward' ? 248 : 284;
  return train.direction === 'forward' ? 86 : 154;
}

export function DispatcherTrackSchematic({
  stations, totalLengthM, signals, switches, trains, selectedTrainId,
  onToggleSignal, onToggleSwitch, onSelectTrain,
}: IDispatcherTrackSchematicProps) {
  const { tr } = useI18n();
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragOrigin, setDragOrigin] = useState<{ x: number; y: number } | null>(null);
  const track1Y = 86;
  const track2Y = 154;
  const m2Y1 = 248;
  const m2Y2 = 284;

  const handleWheel = (e: WheelEvent<SVGSVGElement>): void => {
    e.preventDefault();
    setZoom((z) => Number(Math.max(0.8, Math.min(2.2, z + (e.deltaY > 0 ? -0.14 : 0.14))).toFixed(2)));
  };
  const handlePointerDown = (e: PointerEvent<SVGSVGElement>): void => {
    setDragOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };
  const handlePointerMove = (e: PointerEvent<SVGSVGElement>): void => {
    if (!dragOrigin) return;
    setPan({ x: Math.max(-360, Math.min(360, e.clientX - dragOrigin.x)), y: Math.max(-140, Math.min(140, e.clientY - dragOrigin.y)) });
  };

  return (
    <div className="rounded-lg border border-slate-700/90 bg-[#070b12] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-[11px] font-mono-tabular text-slate-300">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-emerald-300 font-bold">M1 TOR 1/2</span>
          <span className="text-sky-300 font-bold">M2 + {tr('Łącznica Świętokrzyska', 'Świętokrzyska Connector')}</span>
          <span className="text-amber-300 font-bold">STP KABATY</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-slate-400 hidden md:inline">{tr('Przeciągnij: przesuń · Scroll: zoom', 'Drag: pan · Scroll: zoom')}</span>
          <button type="button" data-testid="occ-zoom-out" onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.2).toFixed(2))))} className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 cursor-pointer">−</button>
          <span data-testid="occ-zoom-value" className="text-cyan-300 font-bold w-11 text-center">{Math.round(zoom * 100)}%</span>
          <button type="button" data-testid="occ-zoom-in" onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(2))))} className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 cursor-pointer">+</button>
          <button type="button" data-testid="occ-zoom-reset" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} className="px-2 py-0.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer">100%</button>
        </div>
      </div>
      <div className="overflow-hidden rounded border border-slate-800 bg-[#05080e]">
        <svg
          viewBox="0 0 1000 325"
          className="w-full h-auto select-none cursor-grab active:cursor-grabbing"
          data-testid="dispatcher-schematic-svg"
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={() => setDragOrigin(null)}
          onPointerLeave={() => setDragOrigin(null)}
        >
          <g transform={`translate(${500 + pan.x}, ${162 + pan.y}) scale(${zoom}) translate(-500, -162)`}>
            {/* STP Kabaty Reserve Yard & Siding */}
            <rect x={12} y={64} width={74} height={112} rx={6} fill="#0e1726" stroke="#f59e0b" strokeWidth={1.6} strokeDasharray="4 3" />
            <text x={49} y={82} textAnchor="middle" fill="#fbbf24" fontSize="8.5" fontWeight="bold" fontFamily="JetBrains Mono, monospace">STP</text>
            <text x={49} y={94} textAnchor="middle" fill="#fbbf24" fontSize="8" fontFamily="JetBrains Mono, monospace">KABATY</text>
            <path d="M 86 108 L 122 86 M 440 86 L 478 36 L 635 36 L 672 86" stroke="#f59e0b" strokeWidth={2.4} fill="none" strokeDasharray="5 3" />
            <text x={556} y={28} textAnchor="middle" fill="#fbbf24" fontSize="8.5" fontFamily="JetBrains Mono, monospace">{tr('TOR ODSTAWCZY', 'SIDING TRACK')}</text>

            {/* Line M1 */}
            <line x1={88} y1={track1Y} x2={948} y2={track1Y} stroke="#1e293b" strokeWidth={7} strokeLinecap="round" />
            <line x1={88} y1={track2Y} x2={948} y2={track2Y} stroke="#1e293b" strokeWidth={7} strokeLinecap="round" />
            <line x1={88} y1={track1Y} x2={948} y2={track1Y} stroke="#10b981" strokeWidth={2.2} strokeDasharray="8 6" />
            <line x1={88} y1={track2Y} x2={948} y2={track2Y} stroke="#38bdf8" strokeWidth={2.2} strokeDasharray="8 6" />

            {/* Świętokrzyska Connector M1 <-> M2 */}
            <path d="M 485 154 C 520 185, 520 220, 558 248" stroke="#c084fc" strokeWidth={3.2} fill="none" strokeDasharray="6 3" />
            <text x={575} y={208} fill="#d8b4fe" fontSize="8.5" fontWeight="bold" fontFamily="JetBrains Mono, monospace">{tr('ŁĄCZNICA ŚWIĘTOKRZYSKA', 'ŚWIĘTOKRZYSKA CONNECTOR')}</text>

            {/* Line M2 */}
            <line x1={120} y1={m2Y1} x2={910} y2={m2Y1} stroke="#1e293b" strokeWidth={6} strokeLinecap="round" />
            <line x1={120} y1={m2Y2} x2={910} y2={m2Y2} stroke="#1e293b" strokeWidth={6} strokeLinecap="round" />
            <line x1={120} y1={m2Y1} x2={910} y2={m2Y1} stroke="#ef4444" strokeWidth={2} strokeDasharray="7 5" />
            <line x1={120} y1={m2Y2} x2={910} y2={m2Y2} stroke="#f97316" strokeWidth={2} strokeDasharray="7 5" />
            <text x={96} y={252} textAnchor="end" fill="#fca5a5" fontSize="9.5" fontWeight="bold" fontFamily="JetBrains Mono, monospace">M2</text>
            <text x={150} y={306} fill="#94a3b8" fontSize="8.5" fontFamily="JetBrains Mono, monospace">Bemowo</text>
            <text x={520} y={306} textAnchor="middle" fill="#e2e8f0" fontSize="8.5" fontWeight="bold" fontFamily="JetBrains Mono, monospace">Świętokrzyska C11</text>
            <text x={885} y={306} textAnchor="end" fill="#94a3b8" fontSize="8.5" fontFamily="JetBrains Mono, monospace">Bródno</text>

            {/* Stations on M1 */}
            {stations.map((st, idx) => {
              const x = toX(st.distanceM, totalLengthM);
              const showLabel = stations.length <= 12 || idx % 2 === 0 || idx === stations.length - 1;
              return (
                <g key={st.code}>
                  <line x1={x} y1={track1Y - 12} x2={x} y2={track2Y + 12} stroke="#334155" strokeWidth={1.2} strokeDasharray="3 3" />
                  <rect x={x - 3.5} y={track1Y - 5.5} width={7} height={11} rx={2} fill="#0f172a" stroke="#94a3b8" strokeWidth={1.4} />
                  <rect x={x - 3.5} y={track2Y - 5.5} width={7} height={11} rx={2} fill="#0f172a" stroke="#94a3b8" strokeWidth={1.4} />
                  {showLabel && (
                    <text x={x} y={123} textAnchor="middle" fill="#cbd5e1" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
                      {st.name}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Switches */}
            {switches.map((sw) => {
              const x = sw.branch === 'stp_kabaty' ? 102 : sw.branch === 'siding' ? 454 : 528;
              const y = sw.branch === 'connector' ? 210 : sw.branch === 'siding' ? 54 : 102;
              const div = sw.diverted;
              const lblX = sw.branch === 'connector' ? x + 15 : sw.branch === 'stp_kabaty' ? x - 14 : x - 16;
              const lblY = sw.branch === 'connector' ? y + 3 : y - 10;
              const anchor = sw.branch === 'connector' ? 'start' : 'end';
              return (
                <g key={sw.id} onClick={(e) => { e.stopPropagation(); onToggleSwitch(sw.id); }} className="cursor-pointer">
                  <polygon points={`${x},${y - 7.5} ${x + 9.5},${y} ${x},${y + 7.5} ${x - 9.5},${y}`} fill={div ? '#f59e0b' : '#1e293b'} stroke="#f8fafc" strokeWidth={1.4} />
                  <text x={lblX} y={lblY} textAnchor={anchor} fill={div ? '#fde68a' : '#cbd5e1'} fontSize="7.5" fontWeight="bold" fontFamily="JetBrains Mono, monospace">{sw.code}</text>
                </g>
              );
            })}

            {/* Signals */}
            {signals.map((sig) => {
              const x = toX(sig.distanceM, totalLengthM);
              const y = sig.direction === 'forward' ? track1Y - 24 : track2Y + 24;
              const fill = sig.szAuthorized ? '#22d3ee' : sig.aspect === 'green' ? '#10b981' : '#ef4444';
              return (
                <g key={sig.id} data-testid={`dispatcher-signal-${sig.id}`} onClick={(e) => { e.stopPropagation(); onToggleSignal(sig.id); }} className="cursor-pointer">
                  <circle cx={x} cy={y} r={7.5} fill="#090d16" stroke={sig.manualRedOverride ? '#f59e0b' : fill} strokeWidth={2} />
                  <circle cx={x} cy={y} r={4.2} fill={fill} />
                  <text x={x} y={y + (sig.direction === 'forward' ? -11 : 17)} textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="JetBrains Mono, monospace">
                    {sig.szAuthorized ? `${sig.code}·Sz` : sig.code}
                  </text>
                </g>
              );
            })}

            {/* Trains */}
            {trains.map((train) => {
              const x = toX(train.positionM, totalLengthM);
              const y = resolveTrainY(train);
              const selected = train.id === selectedTrainId;
              const stroke = selected ? '#f5c71a' : train.heldByDispatcher ? '#f59e0b' : train.stoppedAtSignal ? '#ef4444' : train.branch === 'M2' ? '#f87171' : '#10b981';
              return (
                <g key={train.id} data-testid={`dispatcher-train-node-${train.id}`} onClick={(e) => { e.stopPropagation(); onSelectTrain(train.id); }} className="cursor-pointer">
                  <rect x={x - 30} y={y - 12} width={60} height={24} rx={4} fill="#0b1322" stroke={stroke} strokeWidth={selected ? 2.8 : 2} />
                  <text x={x} y={y - 1} textAnchor="middle" fill="#f8fafc" fontSize="8.5" fontWeight="bold" fontFamily="JetBrains Mono, monospace">
                    {train.code}·{SHORT_MODEL[train.modelId]}
                  </text>
                  <text x={x} y={y + 8.5} textAnchor="middle" fill="#94a3b8" fontSize="7.2" fontFamily="JetBrains Mono, monospace">
                    {Math.round(train.speedKmh)}k · {train.loadPercent}%
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </div>
  );
}
