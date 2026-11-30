import type { ICzuwakState } from '../domain/types';
import { useI18n } from '../i18n/LanguageContext';

interface ICzuwakIndicatorProps {
  readonly czuwak: ICzuwakState;
  readonly highlighted?: boolean;
  readonly onAcknowledge: () => void;
}

function getCzuwakAppearance(
  czuwak: ICzuwakState,
  highlighted: boolean,
  tr: (pl: string, en: string) => string,
): { readonly cls: string; readonly dotCls: string; readonly label: string } {
  const ringCls = highlighted ? 'ring-2 ring-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.85)]' : '';
  if (czuwak.tcmsResetRequired) {
    return {
      cls: `bg-red-700 border-red-300 text-white font-bold shadow-lg ${ringCls}`,
      dotCls: 'bg-white',
      label: tr('TCMS [T]', 'TCMS [T]'),
    };
  }
  if (czuwak.active && czuwak.phase === 'buzzer') {
    return {
      cls: `bg-red-600 border-red-200 text-white font-bold shadow-lg animate-pulse ${ringCls}`,
      dotCls: 'bg-amber-200',
      label: `${tr('BUCZER', 'BUZZER')} ${Math.ceil(czuwak.remainingSec)}s`,
    };
  }
  if (czuwak.active) {
    return {
      cls: `bg-amber-400 border-amber-200 text-slate-950 font-bold shadow-lg ${ringCls}`,
      dotCls: 'bg-slate-950',
      label: `CA/SHP ${Math.ceil(czuwak.remainingSec)}s`,
    };
  }
  return {
    cls: `bg-slate-900 border-slate-700 text-slate-400 hover:bg-slate-800 ${ringCls}`,
    dotCls: czuwak.enabled === false ? 'bg-slate-600' : 'bg-amber-900',
    label: czuwak.enabled === false ? tr('CA WYŁ.', 'CA OFF') : 'CA/SHP',
  };
}

export function CzuwakIndicator({ czuwak, highlighted = false, onAcknowledge }: ICzuwakIndicatorProps) {
  const { tr } = useI18n();
  const ui = getCzuwakAppearance(czuwak, highlighted, tr);
  return (
    <button
      type="button"
      data-testid="czuwak-button"
      data-czuwak-phase={czuwak.phase ?? (czuwak.active ? 'lamp' : 'idle')}
      data-academy-highlight={highlighted ? '1' : '0'}
      aria-pressed={czuwak.active}
      onClick={(e) => {
        e.currentTarget.blur();
        onAcknowledge();
      }}
      className={`flex-1 px-1 py-1 rounded text-[10px] font-mono-tabular font-semibold whitespace-nowrap cursor-pointer flex items-center justify-center gap-1 border ${ui.cls}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${ui.dotCls}`} aria-hidden="true" />
      <span>{ui.label}</span>
    </button>
  );
}
