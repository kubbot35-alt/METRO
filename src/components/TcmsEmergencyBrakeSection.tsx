import type { IEmergencyProcedureState } from '../domain/emergencyProceduresSystem';
import { useI18n } from '../i18n/LanguageContext';

interface ITcmsEmergencyBrakeSectionProps {
  readonly emergency: IEmergencyProcedureState;
  readonly onResetBrakeLoop?: () => void;
}

export function TcmsEmergencyBrakeSection({ emergency, onResetBrakeLoop }: ITcmsEmergencyBrakeSectionProps) {
  const { tr } = useI18n();
  if (!emergency.passengerBrakeActive) return null;
  const pct = Math.round(emergency.passengerBrakeRechargeProgress * 100);
  const canReset = emergency.passengerBrakePaChecked && !emergency.passengerBrakeResetStarted;
  return (
    <div
      data-testid="tcms-pax-brake-card"
      className="rounded border-2 border-[#d61f2c] bg-[#1a090d] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="space-y-1 flex-1">
        <div className="flex items-center gap-2 text-xs font-mono-tabular font-bold text-rose-200">
          <span className="px-2 py-0.5 rounded bg-[#d61f2c] text-white text-[10px]">
            {tr('HAMULEC PASAŻERSKI', 'PASSENGER E-BRAKE')}
          </span>
          <span className="text-[#f5c71a]">{emergency.brakePipeBar.toFixed(1)} / 5.0 bar</span>
        </div>
        <p className="text-[11px] text-rose-100">
          {!emergency.passengerBrakePaChecked
            ? tr('Krok 1: Otwórz Interkom PA [I] i skontaktuj się z pasażerami przed resetem.', 'Step 1: Open PA Intercom [I] and contact passengers before resetting.')
            : emergency.passengerBrakeResetStarted
              ? tr(`Odbudowa ciśnienia w przewodzie głównym (${pct}%)...`, `Recharging main brake pipe (${pct}%)...`)
              : tr('Krok 2: Interkom potwierdzony — naciśnij Reset Pętli, aby napełnić przewód.', 'Step 2: Intercom verified — press Reset Loop to recharge pipe.')}
        </p>
        {emergency.passengerBrakeResetStarted && (
          <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
            <div className="h-full bg-cyan-400 transition-all" style={{ width: `${pct}%` }} />
          </div>
        )}
      </div>
      <button
        type="button"
        data-testid="tcms-pax-brake-reset-btn"
        disabled={!canReset || !onResetBrakeLoop}
        onClick={onResetBrakeLoop}
        className={`px-3 py-1.5 rounded border text-xs font-mono-tabular font-bold shrink-0 transition-colors ${canReset && onResetBrakeLoop ? 'bg-[#f5c71a] hover:bg-amber-300 border-amber-300 text-slate-950 cursor-pointer' : 'bg-slate-800 border-slate-700 text-slate-400 cursor-not-allowed'}`}
      >
        {emergency.passengerBrakeResetStarted
          ? tr(`NAPEŁNIANIE ${pct}%`, `RECHARGING ${pct}%`)
          : tr('RESET PĘTLI (3 s · +150 pkt)', 'RESET BRAKE LOOP (3 s · +150 pts)')}
      </button>
    </div>
  );
}
