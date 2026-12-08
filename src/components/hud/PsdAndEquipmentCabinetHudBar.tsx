import type { McbCircuitId } from '../../domain/equipmentCabinetSystem';
import type { ISimulationSnapshot } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

interface IPsdAndEquipmentCabinetHudBarProps {
  readonly snapshot: ISimulationSnapshot;
  readonly onToggleCabinetView: () => void;
  readonly onToggleMcbBreaker: (id: McbCircuitId) => void;
}

function renderPsdPrecisionBanner(
  snapshot: ISimulationSnapshot,
  tr: (pl: string, en: string) => string,
) {
  const psd = snapshot.psd;
  if (!psd || !psd.equippedOnLine) return null;
  const distAbs = Math.abs(psd.w4OffsetM);
  const showBanner = psd.alignmentFaultActive || distAbs <= 42 || psd.status !== 'closed';
  if (!showBanner) return null;

  if (psd.alignmentFaultActive) {
    return (
      <div
        data-testid="psd-alignment-fault-banner"
        className="pointer-events-none px-3.5 py-1.5 rounded border-2 border-rose-500 bg-rose-950/95 text-rose-100 text-[11px] font-mono-tabular font-bold shadow-xl animate-pulse"
      >
        {tr(
          psd.warningTextPl ?? `Błąd pozycjonowania PSD (${psd.w4OffsetM >= 0 ? '+' : ''}${psd.w4OffsetM.toFixed(2)} m) — podjedź / cofnij (wymagane ±1.0 m od W4)`,
          psd.warningTextEn ?? `PSD Alignment Fault (${psd.w4OffsetM >= 0 ? '+' : ''}${psd.w4OffsetM.toFixed(2)} m) — pull forward / reverse (required ±1.0 m of W4)`,
        )}
      </div>
    );
  }

  const aligned = psd.withinW4Window;
  const badgeCls = aligned
    ? 'border-emerald-400/90 bg-[#071f18]/92 text-emerald-200'
    : 'border-amber-400/85 bg-[#1f1607]/92 text-amber-200';
  const statusTxt = psd.status === 'open'
    ? tr('PSD OTWARTE', 'PSD OPEN')
    : psd.status === 'opening' || psd.status === 'closing'
      ? tr('PSD RUCH', 'PSD MOVING')
      : aligned
        ? tr('W4 PSD W NORMIE (±1.0 m)', 'W4 PSD ALIGNED (±1.0 m)')
        : tr('DOJAZD DO W4 PSD (±1.0 m)', 'APPROACHING W4 PSD (±1.0 m)');

  return (
    <div
      data-testid="psd-w4-precision-banner"
      className={`pointer-events-none px-3 py-1 rounded border text-[11px] font-mono-tabular font-bold shadow-md flex items-center gap-2 ${badgeCls}`}
    >
      <span className={`w-2 h-2 rounded-full ${aligned ? 'bg-emerald-400' : 'bg-amber-400'}`} />
      <span>{statusTxt}</span>
      <span className="text-slate-100">
        ΔW4: {psd.w4OffsetM >= 0 ? '+' : ''}{psd.w4OffsetM.toFixed(2)} m
      </span>
    </div>
  );
}

export function PsdAndEquipmentCabinetHudBar({
  snapshot,
  onToggleCabinetView,
  onToggleMcbBreaker,
}: IPsdAndEquipmentCabinetHudBarProps) {
  const { tr } = useI18n();
  const cab = snapshot.equipmentCabinet;
  const psdNode = renderPsdPrecisionBanner(snapshot, tr);
  if (!cab) return psdNode;

  const hasTripped = cab.trippedCount > 0;
  const showBreakerBar = cab.cabinetViewActive || hasTripped;

  return (
    <div className="fixed top-[66px] right-3 z-20 flex flex-col items-end gap-1.5 pointer-events-none">
      {psdNode}
      {snapshot.cameraMode === 'cab' && (
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            data-testid="toggle-mcb-cabinet-view-btn"
            onClick={onToggleCabinetView}
            className={`px-2.5 py-1 rounded border text-[11px] font-mono-tabular font-bold shadow-lg cursor-pointer transition-colors ${
              hasTripped
                ? 'border-rose-500 bg-rose-950/95 text-rose-100 animate-pulse'
                : cab.cabinetViewActive
                  ? 'border-amber-400 bg-amber-500 text-slate-950'
                  : 'border-slate-700 bg-[#0b101b]/90 hover:border-slate-500 text-slate-200'
            }`}
          >
            {hasTripped
              ? tr('⚡ SZAFA MCB [7] — WYBITY BEZPIECZNIK!', '⚡ MCB CABINET [7] — BREAKER TRIPPED!')
              : cab.cabinetViewActive
                ? tr('← Powrót na pulpit [7]', '← Return to Desk [7]')
                : tr('Szafa Aparaturowa MCB [7]', 'MCB Equipment Cabinet [7]')}
          </button>
        </div>
      )}
      {showBreakerBar && (
        <div
          data-testid="mcb-cabinet-breaker-strip"
          className="pointer-events-auto rounded-lg border border-slate-700/95 bg-[#090e18]/95 p-2 shadow-2xl max-w-[420px]"
        >
          <div className="flex items-center justify-between gap-2 mb-1.5 text-[10px] font-mono-tabular">
            <span className="font-bold uppercase tracking-wider text-amber-300">
              {tr('Szafa Aparaturowa 3D · Bezpieczniki MCB [7]', '3D Equipment Cabinet · MCB Breakers [7]')}
            </span>
            <span className="text-slate-400">
              {tr('Kliknij dźwignię 3D lub przycisk:', 'Click 3D lever or button:')}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {cab.breakers.map((b) => (
              <button
                key={b.id}
                type="button"
                data-testid={`hud-mcb-breaker-${b.id}`}
                onClick={() => onToggleMcbBreaker(b.id)}
                className={`px-2 py-1 rounded border text-left font-mono-tabular text-[10px] cursor-pointer transition-colors flex items-center justify-between gap-1.5 ${
                  b.on
                    ? 'border-emerald-500/60 bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-100'
                    : b.trippedByFault
                      ? 'border-2 border-rose-500 bg-rose-950/90 hover:bg-rose-900 text-rose-100 animate-pulse'
                      : 'border-rose-500/70 bg-rose-950/65 hover:bg-rose-900/75 text-rose-200'
                }`}
              >
                <span className="truncate font-bold">{b.code} {tr(b.labelPl, b.labelEn)}</span>
                <span className={`px-1 py-0.2 rounded text-[9px] font-bold shrink-0 ${b.on ? 'bg-emerald-400 text-slate-950' : 'bg-rose-500 text-white'}`}>
                  {b.on ? 'ON' : 'OFF'}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
