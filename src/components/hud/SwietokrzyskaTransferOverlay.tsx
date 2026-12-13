import {
  resolveSwietokrzyskaTransferOffer,
  type ISwietokrzyskaWalkthroughState,
} from '../../domain/swietokrzyskaTransferHub';
import type { ISimulationSnapshot } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

interface ISwietokrzyskaTransferOverlayProps {
  readonly snapshot: ISimulationSnapshot;
  readonly walkthrough: ISwietokrzyskaWalkthroughState;
  readonly onStartTransfer: () => void;
}

/**
 * Presentation-only overlay for the Świętokrzyska M1 ↔ M2 transfer hub:
 * - Shows a discreet WTP transfer button strictly when stopped at Świętokrzyska with doors open.
 * - Renders the smooth cross-fade scrim and corridor walkthrough caption during the FPP transition.
 */
export function SwietokrzyskaTransferOverlay({
  snapshot,
  walkthrough,
  onStartTransfer,
}: ISwietokrzyskaTransferOverlayProps) {
  const { tr } = useI18n();

  if (walkthrough.active) {
    const pct = Math.round(walkthrough.progress01 * 100);
    const isToM2 = walkthrough.direction === 'm1_to_m2';
    return (
      <>
        <div
          data-testid="swietokrzyska-walkthrough-fade"
          aria-hidden="true"
          className="fixed inset-0 z-40 pointer-events-none bg-[#070d18] transition-opacity duration-75"
          style={{ opacity: walkthrough.fadeOpacity }}
        />
        <div
          data-testid="swietokrzyska-walkthrough-banner"
          className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-4 py-2.5 rounded-lg border border-[#f5c71a]/80 bg-[#0b1322]/92 shadow-2xl min-w-[300px] max-w-[92vw]"
        >
          <div className="flex items-center justify-between gap-3 mb-1.5">
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-mono-tabular font-bold uppercase tracking-wider text-slate-200">
              <span className="px-1.5 py-0.5 rounded bg-[#1d4ed8] text-white">M1</span>
              <span className="text-[#f5c71a]">{isToM2 ? '→' : '←'}</span>
              <span className="px-1.5 py-0.5 rounded bg-[#f5c71a] text-slate-950">M2</span>
              <span className="text-slate-300">{tr('ŁĄCZNIK ŚWIĘTOKRZYSKA', 'ŚWIĘTOKRZYSKA TRANSFER')}</span>
            </span>
            <span className="text-[10.5px] font-mono-tabular font-bold text-[#f5c71a]">{pct}%</span>
          </div>
          <p className="text-xs font-display font-semibold text-slate-100 mb-2">
            {tr(walkthrough.captionPl, walkthrough.captionEn)}
          </p>
          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#2563eb] via-[#f5c71a] to-[#f5c71a] transition-all duration-75"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </>
    );
  }

  const offer = resolveSwietokrzyskaTransferOffer(snapshot);
  if (!offer) return null;

  const isToM2 = offer.targetLine === 'M2';

  return (
    <div
      data-testid="swietokrzyska-transfer-prompt"
      className="fixed top-[104px] right-3 z-30 pointer-events-auto max-w-[290px] rounded-lg border border-slate-500/70 bg-[#0b1322]/94 backdrop-blur-md shadow-2xl px-3 py-2.5"
    >
      <div className="flex items-center gap-1.5 mb-1">
        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-black bg-[#1d4ed8] text-white">
          M1
        </span>
        <span className="text-[11px] font-mono-tabular font-bold text-[#f5c71a]">↔</span>
        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono-tabular font-black bg-[#f5c71a] text-slate-950">
          M2
        </span>
        <span className="text-[10px] font-mono-tabular font-bold uppercase tracking-wider text-slate-300 truncate">
          {tr('Łącznik Świętokrzyska', 'Świętokrzyska Hub')}
        </span>
      </div>
      <p className="text-[10.5px] font-mono-tabular text-slate-300 mb-2 leading-snug">
        {tr(offer.subtitlePl, offer.subtitleEn)}
      </p>
      <button
        type="button"
        data-testid="swietokrzyska-transfer-btn"
        onClick={(e) => {
          e.currentTarget.blur();
          onStartTransfer();
        }}
        className={`w-full px-2.5 py-1.5 rounded text-[11px] font-mono-tabular font-bold cursor-pointer transition-colors shadow-md ${
          isToM2
            ? 'bg-[#f5c71a] hover:bg-amber-300 text-slate-950'
            : 'bg-[#2563eb] hover:bg-blue-500 text-white'
        }`}
      >
        {tr(offer.buttonLabelPl, offer.buttonLabelEn)}
      </button>
    </div>
  );
}
