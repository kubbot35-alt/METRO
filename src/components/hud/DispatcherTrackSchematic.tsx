import type {
  IDispatcherSignal,
  IDispatcherTrain,
} from '../../domain/trafficDispatcherTypes';
import type { IStationSpec } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

interface IDispatcherTrackSchematicProps {
  readonly stations: readonly IStationSpec[];
  readonly totalLengthM: number;
  readonly signals: readonly IDispatcherSignal[];
  readonly trains: readonly IDispatcherTrain[];
  readonly onToggleSignal: (signalId: number) => void;
  readonly onToggleTrainHold: (trainId: string) => void;
}

function toX(distanceM: number, totalLengthM: number): number {
  const safeTotal = Math.max(1000, totalLengthM);
  return 65 + Math.max(0, Math.min(1, distanceM / safeTotal)) * 870;
}

export function DispatcherTrackSchematic({
  stations,
  totalLengthM,
  signals,
  trains,
  onToggleSignal,
  onToggleTrainHold,
}: IDispatcherTrackSchematicProps) {
  const { tr } = useI18n();
  const track1Y = 92;
  const track2Y = 178;

  return (
    <div className="rounded-lg border border-slate-700/90 bg-[#070b12] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-[11px] font-mono-tabular text-slate-300">
        <div className="flex items-center gap-3">
          <span className="text-emerald-300 font-bold">
            {tr('TOR 1 ▶ (Kierunek docelowy)', 'TRACK 1 ▶ (Outbound)')}
          </span>
          <span className="text-sky-300 font-bold">
            {tr('TOR 2 ◀ (Kierunek powrotny)', 'TRACK 2 ◀ (Inbound)')}
          </span>
        </div>
        <span className="text-amber-300">
          {tr(
            'Kliknij semafor SBL aby zmienić ZIELONE/CZERWONE · Kliknij pociąg aby WSTRZYMAJ/ZWOLNIJ na stacji',
            'Click SBL signal to toggle GREEN/RED · Click train to HOLD/RELEASE at station',
          )}
        </span>
      </div>

      <svg
        viewBox="0 0 1000 255"
        className="w-full h-auto select-none rounded border border-slate-800 bg-[#05080e]"
        data-testid="dispatcher-schematic-svg"
      >
        <line x1={55} y1={track1Y} x2={945} y2={track1Y} stroke="#1e293b" strokeWidth={7} strokeLinecap="round" />
        <line x1={55} y1={track2Y} x2={945} y2={track2Y} stroke="#1e293b" strokeWidth={7} strokeLinecap="round" />
        <line x1={55} y1={track1Y} x2={945} y2={track1Y} stroke="#0f766e" strokeWidth={2.2} strokeDasharray="8 6" />
        <line x1={55} y1={track2Y} x2={945} y2={track2Y} stroke="#0369a1" strokeWidth={2.2} strokeDasharray="8 6" />

        {stations.map((st, idx) => {
          const x = toX(st.distanceM, totalLengthM);
          const showLabel = stations.length <= 12 || idx % 2 === 0 || idx === stations.length - 1;
          return (
            <g key={st.code}>
              <line x1={x} y1={track1Y - 22} x2={x} y2={track2Y + 22} stroke="#334155" strokeWidth={1.3} strokeDasharray="3 3" />
              <rect x={x - 4} y={track1Y - 6} width={8} height={12} rx={2} fill="#0f172a" stroke="#94a3b8" strokeWidth={1.5} />
              <rect x={x - 4} y={track2Y - 6} width={8} height={12} rx={2} fill="#0f172a" stroke="#94a3b8" strokeWidth={1.5} />
              {showLabel && (
                <text
                  x={x}
                  y={idx % 2 === 0 ? 32 : 235}
                  textAnchor="middle"
                  fill="#cbd5e1"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {st.name}
                </text>
              )}
            </g>
          );
        })}

        {signals.map((sig) => {
          const x = toX(sig.distanceM, totalLengthM);
          const y = sig.direction === 'forward' ? track1Y - 24 : track2Y + 24;
          const fill = sig.aspect === 'green' ? '#10b981' : '#ef4444';
          return (
            <g
              key={sig.id}
              data-testid={`dispatcher-signal-${sig.id}`}
              onClick={() => onToggleSignal(sig.id)}
              className="cursor-pointer"
            >
              <circle cx={x} cy={y} r={9} fill="#090d16" stroke={sig.manualRedOverride ? '#f59e0b' : fill} strokeWidth={2.2} />
              <circle cx={x} cy={y} r={5} fill={fill} />
              <text x={x} y={y + (sig.direction === 'forward' ? -13 : 20)} textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
                {sig.code}
              </text>
            </g>
          );
        })}

        {trains.map((train) => {
          const x = toX(train.positionM, totalLengthM);
          const y = train.direction === 'forward' ? track1Y : track2Y;
          const fill = train.heldByDispatcher
            ? '#f59e0b'
            : train.stoppedAtSignal
              ? '#ef4444'
              : train.direction === 'forward'
                ? '#10b981'
                : '#38bdf8';
          return (
            <g
              key={train.id}
              data-testid={`dispatcher-train-node-${train.id}`}
              onClick={() => onToggleTrainHold(train.id)}
              className="cursor-pointer"
            >
              <rect x={x - 20} y={y - 11} width={40} height={22} rx={4} fill="#090d16" stroke={fill} strokeWidth={2.4} />
              <text x={x} y={y + 3.5} textAnchor="middle" fill="#f8fafc" fontSize="9.5" fontWeight="bold" fontFamily="JetBrains Mono, monospace">
                {train.code}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
