import {
  CUSTOM_LIVERY_SLOT_IDS,
  type CustomLiverySlotId,
  type CustomLiveryStore,
  type ICustomLiveryConfig,
  type LiveryFinishId,
} from '../../domain/customLiveryTypes';
import type { TrainModelId } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

interface ILiveryStudioModalProps {
  readonly open: boolean;
  readonly trainModelId: TrainModelId;
  readonly trainName: string;
  readonly editingSlotId: CustomLiverySlotId;
  readonly store: CustomLiveryStore;
  readonly onSelectSlot: (slotId: CustomLiverySlotId) => void;
  readonly onUpdateSlot: (slotId: CustomLiverySlotId, patch: Partial<ICustomLiveryConfig>) => void;
  readonly onResetSlot: (slotId: CustomLiverySlotId) => void;
  readonly onClose: () => void;
}

const QUICK_SWATCHES = ['#f1f5f9', '#d61f2c', '#f5c71a', '#1e293b', '#1d4ed8', '#0f766e', '#334155'] as const;

function ColorPickerRow({ label, value, testId, onChange }: {
  readonly label: string;
  readonly value: string;
  readonly testId: string;
  readonly onChange: (hex: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-slate-200">{label}</span>
        <div className="flex items-center gap-2">
          <span className="text-[10.5px] font-mono-tabular uppercase text-slate-400">{value}</span>
          <input type="color" data-testid={testId} value={value} onChange={(e) => onChange(e.target.value)} className="w-7 h-6 rounded border border-slate-600 bg-slate-900 cursor-pointer" />
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        {QUICK_SWATCHES.map((hex) => (
          <button key={hex} type="button" aria-label={hex} onClick={() => onChange(hex)} className={`w-5 h-5 rounded-full border cursor-pointer transition-transform hover:scale-110 ${value.toLowerCase() === hex ? 'border-[#f5c71a] ring-1 ring-[#f5c71a]' : 'border-slate-700'}`} style={{ backgroundColor: hex }} />
        ))}
      </div>
    </div>
  );
}

function FinishSelectorRow({ value, onChange }: { readonly value: LiveryFinishId; readonly onChange: (finish: LiveryFinishId) => void }) {
  const { tr } = useI18n();
  const options: readonly { readonly id: LiveryFinishId; readonly pl: string; readonly en: string }[] = [
    { id: 'gloss', pl: 'Połysk / Clearcoat', en: 'Gloss / Clearcoat' },
    { id: 'matte', pl: 'Matowy', en: 'Matte' },
    { id: 'metallic', pl: 'Metalik', en: 'Metallic' },
  ];
  return (
    <div className="space-y-1.5">
      <span className="block text-[11px] font-medium text-slate-200">{tr('Wykończenie lakieru PBR', 'PBR Paint Finish')}</span>
      <div className="grid grid-cols-3 gap-1.5">
        {options.map((opt) => {
          const active = value === opt.id;
          return (
            <button key={opt.id} type="button" data-testid={`livery-finish-${opt.id}`} aria-pressed={active} onClick={() => onChange(opt.id)} className={`px-2 py-2 rounded-lg border text-[10px] font-mono-tabular font-bold transition-colors cursor-pointer ${active ? 'border-[#f5c71a] bg-[#f5c71a]/16 text-[#f5c71a]' : 'border-slate-700 bg-slate-900/80 hover:border-slate-500 text-slate-300'}`}>
              {tr(opt.pl, opt.en)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function LiveryStudioModal({
  open, trainModelId, trainName, editingSlotId, store, onSelectSlot, onUpdateSlot, onResetSlot, onClose,
}: ILiveryStudioModalProps) {
  const { tr } = useI18n();
  if (!open) return null;
  const trainSlots = store[trainModelId];
  const cfg = trainSlots[editingSlotId];
  return (
    <aside data-testid="livery-studio-modal" aria-label={tr('Kreator Malowania 3D', '3D Livery Studio')} className="fixed top-3 bottom-3 left-3 w-[388px] max-w-[92vw] z-30 rounded-xl border border-slate-700/90 bg-[#080d17]/95 shadow-2xl flex flex-col overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2 bg-[#0b1220]">
        <div className="min-w-0">
          <p className="text-[9.5px] font-mono-tabular uppercase tracking-[0.18em] text-[#f5c71a] font-bold">{tr('Hala STP Kabaty · Podgląd na żywo', 'STP Kabaty Hall · Live 3D Preview')}</p>
          <h2 className="font-display text-base font-bold text-slate-50 truncate">{tr('Kreator Malowania 3D', '3D Livery Studio')} · {trainName}</h2>
        </div>
        <button type="button" data-testid="close-livery-studio-btn" onClick={onClose} className="px-2.5 py-1 rounded-md border border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-200 text-xs font-mono-tabular cursor-pointer">✕</button>
      </div>
      <div className="flex-1 overflow-y-auto metro-scroll p-4 space-y-3.5">
        <div className="grid grid-cols-3 gap-1.5" data-testid="livery-studio-slots">
          {CUSTOM_LIVERY_SLOT_IDS.map((slotId, idx) => {
            const slotCfg = trainSlots[slotId];
            const active = slotId === editingSlotId;
            return (
              <button key={slotId} type="button" data-testid={`studio-slot-${slotId}`} aria-pressed={active} onClick={() => onSelectSlot(slotId)} className={`rounded-lg border px-2 py-2 text-left transition-colors cursor-pointer ${active ? 'border-[#f5c71a] bg-[#f5c71a]/15 text-white' : 'border-slate-700/80 bg-slate-900/75 hover:border-slate-500 text-slate-300'}`}>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-mono-tabular font-bold">SLOT {idx + 1}</span>
                  <span className="flex -space-x-1">
                    <span className="w-2.5 h-2.5 rounded-full border border-slate-950" style={{ backgroundColor: slotCfg.bodyHex }} />
                    <span className="w-2.5 h-2.5 rounded-full border border-slate-950" style={{ backgroundColor: slotCfg.stripeHex }} />
                  </span>
                </div>
                <span className="block text-[9.5px] font-mono-tabular text-slate-400 truncate mt-0.5">#{slotCfg.fleetNumber}</span>
              </button>
            );
          })}
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#060a12]/90 p-3 space-y-3">
          <ColorPickerRow label={tr('Kolor nadwozia (baza)', 'Body Color (Base)')} value={cfg.bodyHex} testId="livery-color-body" onChange={(bodyHex) => onUpdateSlot(editingSlotId, { bodyHex })} />
          <ColorPickerRow label={tr('Kolor pasa i akcentów', 'Stripe & Accent Color')} value={cfg.stripeHex} testId="livery-color-stripe" onChange={(stripeHex) => onUpdateSlot(editingSlotId, { stripeHex })} />
          <ColorPickerRow label={tr('Kolor dachu i maski', 'Roof & Mask Color')} value={cfg.roofHex} testId="livery-color-roof" onChange={(roofHex) => onUpdateSlot(editingSlotId, { roofHex })} />
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#060a12]/90 p-3 space-y-3">
          <FinishSelectorRow value={cfg.finish} onChange={(finish) => onUpdateSlot(editingSlotId, { finish })} />
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800">
            <label className="col-span-1 space-y-1">
              <span className="block text-[10px] font-mono-tabular uppercase text-slate-400">{tr('Nr boczny', 'Fleet #')}</span>
              <input type="text" data-testid="livery-input-fleet-number" maxLength={6} value={cfg.fleetNumber} onChange={(e) => onUpdateSlot(editingSlotId, { fleetNumber: e.target.value })} className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs font-mono-tabular font-bold text-slate-100 focus:border-[#f5c71a] focus:outline-none" />
            </label>
            <label className="col-span-2 space-y-1">
              <span className="block text-[10px] font-mono-tabular uppercase text-slate-400">{tr('Napis na burcie', 'Side Lettering')}</span>
              <input type="text" data-testid="livery-input-side-text" maxLength={26} value={cfg.sideText} onChange={(e) => onUpdateSlot(editingSlotId, { sideText: e.target.value })} className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-mono-tabular text-slate-100 focus:border-[#f5c71a] focus:outline-none" />
            </label>
          </div>
        </div>
      </div>
      <div className="px-4 py-3 border-t border-slate-800 bg-[#0b1220] flex items-center justify-between gap-2">
        <button type="button" data-testid="livery-reset-slot-btn" onClick={() => onResetSlot(editingSlotId)} className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-300 text-xs font-medium cursor-pointer">{tr('Resetuj slot', 'Reset Slot')}</button>
        <button type="button" data-testid="livery-apply-close-btn" onClick={onClose} className="flex-1 py-2 rounded-lg bg-[#f5c71a] hover:bg-amber-300 text-slate-950 font-display font-bold text-xs cursor-pointer shadow-lg">{tr('Zapisz i wróć do Zajezdni', 'Save & Return to Depot')}</button>
      </div>
    </aside>
  );
}
