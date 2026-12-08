import type { CabRadioActionId } from '../../domain/cabRadioCatalog';
import type { ISimulationSnapshot } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

export interface PassengerIntercomAndEvacOverlayProps {
  readonly snapshot: ISimulationSnapshot;
  readonly onSelectIntercomChoice: (choiceIndex: 0 | 1 | 2) => void;
  readonly onToggleEmergencyLights: () => void;
  readonly onTransmitRadio: (actionId: CabRadioActionId) => void;
  readonly onDeployEvacuationRamp: () => void;
  readonly onToggleWalkAround: () => void;
}

export function PassengerIntercomAndEvacOverlay({
  snapshot,
  onSelectIntercomChoice,
  onToggleEmergencyLights,
  onTransmitRadio,
  onDeployEvacuationRamp,
  onToggleWalkAround,
}: PassengerIntercomAndEvacOverlayProps) {
  const { tr } = useI18n();
  const intercom = snapshot.passengerIntercom;
  const evac = snapshot.tunnelEvacuation;

  const showIntercom = Boolean(intercom && intercom.ringing);
  const showEvac = Boolean(evac && evac.active);

  if (!showIntercom && !showEvac) return null;

  const stopped = Math.abs(snapshot.kinematics.speedKmh) < 0.35;

  return (
    <div
      data-testid="passenger-intercom-evac-overlay"
      className="fixed top-[140px] right-3 z-30 pointer-events-auto w-full max-w-md space-y-3"
    >
      {/* Interactive Passenger Emergency Intercom Call Card */}
      {showIntercom && intercom && (
        <div
          data-testid="passenger-intercom-card"
          className="rounded-xl border-2 border-amber-400 bg-[#171107]/96 p-3.5 shadow-2xl space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-mono-tabular font-bold text-[10.5px] animate-pulse">
              {tr(
                `🔔 INTERKOM PASAŻERSKI · WAGON #${intercom.carNumber}`,
                `🔔 PASSENGER INTERCOM · CAR #${intercom.carNumber}`,
              )}
            </span>
            <span className="text-[11px] font-mono-tabular text-amber-200">
              {tr('WEZWANIE ALARMOWE', 'EMERGENCY CALL')}
            </span>
          </div>

          <p className="text-xs text-slate-100 italic bg-slate-900/80 rounded-lg p-2.5 border border-amber-500/40">
            {tr(intercom.callerQuotePl, intercom.callerQuoteEn)}
          </p>

          <div className="space-y-1.5">
            <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-amber-300 font-bold">
              {tr('Wybierz odpowiedź maszynisty:', 'Select driver response:')}
            </div>
            {intercom.choices.map((ch) => (
              <button
                key={ch.index}
                type="button"
                data-testid={`intercom-choice-btn-${ch.index}`}
                onClick={() => onSelectIntercomChoice(ch.index)}
                className="w-full text-left px-3 py-2 rounded-lg border border-amber-400/60 bg-amber-500/15 hover:bg-amber-400 hover:text-slate-950 text-xs font-medium text-slate-100 transition-colors cursor-pointer"
              >
                {tr(ch.labelPl, ch.labelEn)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 3-Step Full Tunnel Evacuation Protocol Card */}
      {showEvac && evac && (
        <div
          data-testid="tunnel-evacuation-protocol-card"
          className="rounded-xl border-2 border-rose-500 bg-[#18080c]/96 p-3.5 shadow-2xl space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="px-2 py-0.5 rounded bg-rose-600 text-white font-mono-tabular font-bold text-[10.5px]">
              {tr('🚨 PROTOKÓŁ EWAKUACJI PASAŻERÓW W TUNELU', '🚨 TUNNEL PASSENGER EVACUATION PROTOCOL')}
            </span>
            <span
              data-testid="evac-third-rail-voltage-badge"
              className={`px-2 py-0.5 rounded font-mono-tabular font-bold text-[10.5px] border ${
                evac.thirdRailDeenergized0V
                  ? 'border-emerald-400 bg-emerald-950 text-emerald-200'
                  : 'border-rose-400 bg-rose-950 text-rose-200 animate-pulse'
              }`}
            >
              {evac.thirdRailDeenergized0V
                ? tr('3. SZYNA: 0V POTWIERDZONE (BEZPIECZNIE)', '3RD RAIL: 0V CONFIRMED (SAFE)')
                : tr('3. SZYNA: 750V DC POD NAPIĘCIEM!', '3RD RAIL: 750V DC LIVE!')}
            </span>
          </div>

          {/* Step 1: Stop, Emergency Tunnel Lighting & PA Announcement */}
          <div className="rounded-lg border border-slate-700/80 bg-slate-900/85 p-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono-tabular font-bold">
              <span className={evac.emergencyTunnelLightsOn && evac.paEvacuationBroadcasted ? 'text-emerald-300' : 'text-amber-300'}>
                {tr('KROK 1: Zatrzymanie, Oświetlenie Awaryjne & PA', 'STEP 1: Stop, Emergency Lights & PA')}
              </span>
              <span>{evac.emergencyTunnelLightsOn && evac.paEvacuationBroadcasted ? '✓' : '1/3'}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                data-testid="evac-toggle-lights-btn"
                onClick={onToggleEmergencyLights}
                className={`px-2.5 py-1 rounded text-[11px] font-mono-tabular font-bold cursor-pointer ${
                  evac.emergencyTunnelLightsOn
                    ? 'bg-emerald-600 text-white'
                    : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                }`}
              >
                {evac.emergencyTunnelLightsOn
                  ? tr('✓ Oświetlenie tunelu ON', '✓ Tunnel Lights ON')
                  : tr('Włącz oświetlenie awaryjne tunelu', 'Turn ON Emergency Tunnel Lights')}
              </button>
              <button
                type="button"
                data-testid="evac-broadcast-pa-btn"
                onClick={() => onTransmitRadio('ch4_pa_tunnel_evacuation')}
                className={`px-2.5 py-1 rounded text-[11px] font-mono-tabular font-bold cursor-pointer ${
                  evac.paEvacuationBroadcasted
                    ? 'bg-emerald-600 text-white'
                    : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                }`}
              >
                {evac.paEvacuationBroadcasted
                  ? tr('✓ Komunikat PA nadany', '✓ PA Broadcast Sent')
                  : tr('[R · Kanał 4] Nadaj komunikat ewakuacji PA', '[R · Ch 4] Broadcast PA Evacuation')}
              </button>
            </div>
          </div>

          {/* Step 2: Request OCC 750V 3rd-Rail Power Cutoff */}
          <div className="rounded-lg border border-slate-700/80 bg-slate-900/85 p-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono-tabular font-bold">
              <span className={evac.thirdRailDeenergized0V ? 'text-emerald-300' : 'text-amber-300'}>
                {tr('KROK 2: Odcięcie 750V DC w OCC i wstrzymanie ruchu', 'STEP 2: OCC 750V DC Cutoff & Traffic Hold')}
              </span>
              <span>{evac.thirdRailDeenergized0V ? '✓ 0V' : '2/3'}</span>
            </div>
            <button
              type="button"
              data-testid="evac-request-750v-cutoff-btn"
              onClick={() => onTransmitRadio('ch1_request_750v_cutoff_evac')}
              className={`w-full py-1.5 px-3 rounded text-[11px] font-mono-tabular font-bold cursor-pointer ${
                evac.thirdRailDeenergized0V
                  ? 'bg-emerald-600 text-white'
                  : 'bg-rose-600 hover:bg-rose-500 text-white'
              }`}
            >
              {evac.thirdRailDeenergized0V
                ? tr('✓ OCC potwierdziło 0V na 3. szynie i blokadę sąsiedniego toru', '✓ OCC Confirmed 0V on 3rd Rail & Adjacent Track Hold')
                : tr('[R · Kanał 1] Żądaj odcięcia 750V DC w OCC przed ewakuacją!', '[R · Ch 1] Request OCC 750V DC Cutoff Before Evacuation!')}
            </button>
          </div>

          {/* Step 3: Deploy Sculpted 3D Evacuation Ramp & Guide Passengers */}
          <div className="rounded-lg border border-slate-700/80 bg-slate-900/85 p-2.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono-tabular font-bold">
              <span className={evac.completed ? 'text-emerald-300' : 'text-amber-300'}>
                {tr('KROK 3: Rozłożenie trapu 3D i ewakuacja na kładkę', 'STEP 3: Deploy 3D Ramp & Walkway Evacuation')}
              </span>
              <span data-testid="evac-passenger-counter" className="text-cyan-300">
                {evac.evacuatedCount} / {evac.totalToEvacuate}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                data-testid="evac-deploy-ramp-btn"
                disabled={!stopped}
                onClick={onDeployEvacuationRamp}
                className={`flex-1 py-1.5 px-2.5 rounded text-[11px] font-mono-tabular font-bold transition-colors ${
                  evac.rampDeployed
                    ? 'bg-emerald-600 text-white cursor-pointer'
                    : stopped
                      ? 'bg-[#f5c71a] hover:bg-amber-300 text-slate-950 cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                {evac.rampDeployed
                  ? tr('✓ Trap ewakuacyjny 3D rozłożony', '✓ 3D Evacuation Ramp Deployed')
                  : tr('[E] Rozłóż trap ewakuacyjny na kładkę', '[E] Deploy Evacuation Ramp to Walkway')}
              </button>
              <button
                type="button"
                data-testid="evac-walkway-fpp-btn"
                onClick={onToggleWalkAround}
                className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-[11px] font-mono-tabular font-bold cursor-pointer"
              >
                {tr('[C / F] Wyjdź z latarką', '[C / F] Exit with Flashlight')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
