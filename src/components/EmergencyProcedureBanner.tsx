import type { IEmergencyProcedureState } from '../domain/emergencyProceduresSystem';
import { useI18n } from '../i18n/LanguageContext';

function ClosedStationAlertCard({ emergency }: { readonly emergency: IEmergencyProcedureState }) {
  const { tr } = useI18n();
  if (emergency.closedStationIndex === null || !emergency.closedStationName) return null;
  return (
    <div
      data-testid="closed-station-banner"
      className="fixed top-[102px] left-1/2 -translate-x-1/2 z-20 pointer-events-none max-w-[92vw] px-3.5 py-1.5 rounded-md border-2 border-[#f5c71a] bg-[#171107]/95 text-amber-100 text-[11px] font-mono-tabular font-bold shadow-xl text-center"
    >
      {tr(
        `STACJA ZAMKNIĘTA: ${emergency.closedStationName} · PRZEJAZD ≤ ${emergency.closedStationLimitKmh} km/h · NIE OTWIERAĆ DRZWI`,
        `CLOSED STATION: ${emergency.closedStationName} · PASS ≤ ${emergency.closedStationLimitKmh} km/h · DO NOT OPEN DOORS`,
      )}
    </div>
  );
}

function PassengerBrakeAlertCard({ emergency }: { readonly emergency: IEmergencyProcedureState }) {
  const { tr } = useI18n();
  if (!emergency.passengerBrakeActive) return null;
  const pct = Math.round(emergency.passengerBrakeRechargeProgress * 100);
  return (
    <div
      data-testid="passenger-ebrake-banner"
      className="fixed top-[136px] left-1/2 -translate-x-1/2 z-20 pointer-events-none w-[min(94vw,460px)] rounded-lg border-2 border-[#d61f2c] bg-[#1a080c]/96 px-3.5 py-2 shadow-2xl text-rose-100 font-mono-tabular space-y-1.5"
    >
      <div className="flex items-center justify-between text-[11px] font-bold">
        <span className="flex items-center gap-1.5 text-rose-200">
          <span className="w-2 h-2 rounded-full bg-[#d61f2c] animate-ping" />
          {tr('HAMULEC PASAŻERSKI', 'PASSENGER E-BRAKE')}
        </span>
        <span className="text-[#f5c71a]">{emergency.brakePipeBar.toFixed(1)} bar</span>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[10px]">
        <span className={`px-2 py-0.5 rounded border ${emergency.passengerBrakePaChecked ? 'border-emerald-400 bg-emerald-950/70 text-emerald-200' : 'border-amber-400 bg-amber-950/70 text-amber-200'}`}>
          {emergency.passengerBrakePaChecked ? '✓ ' : '1. '}
          {tr('Sprawdź Interkom PA [I]', 'Check PA Intercom [I]')}
        </span>
        <span className={`px-2 py-0.5 rounded border ${emergency.passengerBrakeResetStarted ? 'border-cyan-400 bg-cyan-950/70 text-cyan-200' : 'border-white/20 bg-white/5 text-slate-300'}`}>
          {emergency.passengerBrakeResetStarted
            ? tr(`2. Odbudowa TCMS ${pct}%`, `2. TCMS Recharge ${pct}%`)
            : tr('2. Reset pętli w TCMS [T]', '2. Reset Loop in TCMS [T]')}
        </span>
      </div>
      {emergency.passengerBrakeResetStarted && (
        <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
          <div className="h-full bg-cyan-400 transition-all" style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}

export function EmergencyProcedureBanner({ emergency }: { readonly emergency: IEmergencyProcedureState }) {
  return (
    <>
      <ClosedStationAlertCard emergency={emergency} />
      <PassengerBrakeAlertCard emergency={emergency} />
    </>
  );
}
