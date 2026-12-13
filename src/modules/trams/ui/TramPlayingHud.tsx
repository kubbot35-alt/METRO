import React, { useState } from 'react';
import {
  getAcademyTrialById,
  OsmCabinGpsWidget,
  WARSAW_PASSENGER_TRANSFER_HUBS,
  type IPassengerTransferOption,
  type LanguageId,
} from '../../../core';
import { IncidentAlertBanner } from '../../../components/hud/IncidentAlertBanner';
import type { ITramSimulationSnapshot, TramCameraMode } from '../physics/tramPhysicsTypes';
import { TramR3StartupChecklist } from './TramR3StartupChecklist';

export interface ITramPlayingHudProps {
  readonly snapshot: ITramSimulationSnapshot;
  readonly locale: LanguageId;
  readonly muted: boolean;
  readonly dockCollapsed: boolean;
  readonly onToggleDock: () => void;
  readonly onToggleMute: () => void;
  readonly onCycleCamera: () => void;
  readonly onSetCamera: (mode: TramCameraMode) => void;
  readonly onOpenPhotoMode: () => void;
  readonly onOpenHelpModal: () => void;
  readonly onPause: () => void;
  readonly onReturnToHub: () => void;
  readonly onSetNotch: (notch: number) => void;
  readonly onBellDown: () => void;
  readonly onBellUp: () => void;
  readonly onToggleDoors: () => void;
  readonly onToggleLeftDoors?: () => void;
  readonly onToggleRightDoors?: () => void;
  readonly onSwitchCab?: () => void;
  readonly onTogglePermit: () => void;
  readonly onTogglePantograph: () => void;
  readonly onToggleBattery?: () => void;
  readonly onAcknowledgeCzuwak?: () => void;
  readonly onTestBrake?: () => void;
  readonly onResetBreaker: () => void;
  readonly onToggleSanding: () => void;
  readonly onSwitchTurnout: () => void;
  readonly onToggleTurnSignal: (dir: 'left' | 'right') => void;
  readonly onToggleWipers: () => void;
  readonly onToggleHvac: () => void;
  readonly onToggleDefogger: () => void;
  readonly onOpenRadio: () => void;
  readonly onManualTurnoutThrow: () => void;
  readonly onTrackBrakeDown: () => void;
  readonly onTrackBrakeUp: () => void;
  readonly onReturnToTitle?: () => void;
  readonly onPassengerBoard?: () => void;
  readonly onPassengerValidateTicket?: () => void;
  readonly onPassengerPressStop?: () => void;
  readonly onPassengerCycleSeat?: () => void;
  readonly onPassengerTransfer?: (hub: IPassengerTransferOption) => void;
}

export const TramPlayingHud: React.FC<ITramPlayingHudProps> = ({
  snapshot,
  locale,
  muted,
  dockCollapsed,
  onToggleDock,
  onToggleMute,
  onCycleCamera,
  onOpenPhotoMode,
  onOpenHelpModal,
  onPause,
  onReturnToHub,
  onSetNotch,
  onBellDown,
  onBellUp,
  onToggleDoors,
  onToggleLeftDoors,
  onToggleRightDoors,
  onSwitchCab,
  onTogglePermit,
  onTogglePantograph,
  onToggleBattery,
  onAcknowledgeCzuwak,
  onTestBrake,
  onResetBreaker,
  onToggleSanding,
  onSwitchTurnout,
  onToggleTurnSignal,
  onToggleWipers,
  onToggleHvac,
  onToggleDefogger,
  onOpenRadio,
  onManualTurnoutThrow,
  onTrackBrakeDown,
  onTrackBrakeUp,
  onReturnToTitle,
  onPassengerBoard,
  onPassengerValidateTicket,
  onPassengerPressStop,
  onPassengerCycleSeat,
  onPassengerTransfer,
}) => {
  const isEn = locale === 'en';
  const [transferDrawerOpen, setTransferDrawerOpen] = useState<boolean>(false);
  const isWarsolino = snapshot.selectedVehicle === 'hyundai_140n_warsolino';
  const nextSb = snapshot.nextSbSignal;
  const sbDist = nextSb ? Math.max(0, Math.round(Math.abs(nextSb.spec.distanceM - snapshot.positionM))) : null;
  const alertText = isEn
    ? snapshot.hazardAheadAlertEn || snapshot.statusBannerEn
    : snapshot.hazardAheadAlertPl || snapshot.statusBannerPl;
  const edgeFog = snapshot.cabinEnv.windshieldEdgeFog;
  const fogAlpha = Math.min(0.42, Number((edgeFog * 0.42).toFixed(2)));
  const canManualThrow =
    snapshot.cityEvents.activeKind === 'jammed_turnout' && snapshot.walkAround.active;
  const activeTrialSpec = snapshot.academyTrial.trialId
    ? getAcademyTrialById(snapshot.academyTrial.trialId)
    : undefined;

  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-between p-4 pointer-events-none select-none">
      {/* Edge-only perimeter frost/condensation overlay when defogger is OFF (center stays 100% clear) */}
      {snapshot.cameraMode === 'cab' && edgeFog > 0.05 && (
        <div
          aria-hidden="true"
          data-testid="tram-edge-frost-overlay"
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle at 50% 45%, rgba(226,232,240,0) 64%, rgba(203,213,225,${fogAlpha}) 100%)`,
          }}
        />
      )}
      {/* Top Row: Compact Telemetry Pill + R-3 Checklist (Left) + Utility Controls (Right) */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col items-start">
          <div className="bg-slate-950/90 border border-slate-800 rounded-xl px-4 py-2.5 shadow-xl pointer-events-auto flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-mono font-black text-base">
              {snapshot.selectedLine}
            </span>
            <div>
              <div className="text-[10px] font-mono uppercase text-amber-400">
                {snapshot.selectedVehicle === 'konstal_105na'
                  ? '105Na'
                  : isWarsolino
                    ? `WARSOLINO · ${isEn ? 'CAB' : 'KAB'} ${snapshot.activeCab ?? 'A'}`
                    : 'SWING'}{' '}
                · {isEn ? 'NEXT STOP' : 'NASTĘPNY PRZYSTANEK'} · {snapshot.clockLabel}
              </div>
              <div className="text-sm font-bold text-white">
                {isEn ? snapshot.nextStop.nameEn : snapshot.nextStop.namePl}{' '}
                <span className="text-amber-300 font-mono">
                  ({Math.max(0, Math.round(snapshot.distanceToNextStopM))} m)
                </span>
              </div>
            </div>
          </div>

          <div className="h-7 w-px bg-slate-800" />

          <div className="font-mono">
            <div className="text-[10px] uppercase text-slate-400">
              {isEn ? 'SPEED / LIMIT' : 'PRĘDKOŚĆ / LIMIT'}
            </div>
            <div className="text-sm font-bold text-white">
              {Math.round(snapshot.speedKmh)} km/h{' '}
              <span className="text-xs text-slate-400">/ {snapshot.splineSample.speedLimitKmh}</span>
            </div>
          </div>

          <div className="h-7 w-px bg-slate-800" />

          <div className="font-mono">
            <div className="text-[10px] uppercase text-slate-400">
              {snapshot.selectedVehicle === 'konstal_105na'
                ? `600V DC · STYCZNIK [${snapshot.contactorNotchStep >= 0 ? `+${snapshot.contactorNotchStep}` : snapshot.contactorNotchStep}]`
                : isWarsolino
                  ? `600V SiC · ${snapshot.collisionAssistWarning ? '⚠ RADAR FCA' : 'RADAR FCA OK'}`
                  : '600V DC · REKUPERACJA'}
            </div>
            <div className="text-xs font-bold text-emerald-400">
              {snapshot.lineVoltageV}V · {snapshot.tractionCurrentA}A · +{snapshot.ecoRegenKwh.toFixed(2)} kWh
            </div>
          </div>

          {nextSb && sbDist !== null && sbDist < 240 && (
            <>
              <div className="h-7 w-px bg-slate-800" />
              <div className="font-mono flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded text-xs font-black ${
                    nextSb.aspect === 'stop'
                      ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                      : nextSb.aspect === 'go_straight'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  }`}
                >
                  {nextSb.aspect === 'stop' ? 'SB: — STOP' : nextSb.aspect === 'go_straight' ? 'SB: | JEDŹ' : 'SB: ••• UWAGA'}
                </span>
                <span className="text-xs text-slate-300">{sbDist} m</span>
              </div>
            </>
          )}

          <div className="h-7 w-px bg-slate-800" />
          <div className="font-mono">
            <div className="text-[10px] uppercase text-slate-400">
              {isEn ? 'CAB / COMFORT' : 'KLIMA / KOMFORT'}
            </div>
            <div className="text-xs font-bold text-cyan-300">
              {snapshot.cabinEnv.cabinTempC.toFixed(1)}°C · {Math.round(snapshot.cabinEnv.passengerComfortPct)}%
              {snapshot.rushHour.isRushHour && (
                <span className="ml-1.5 text-amber-300">{isEn ? 'PEAK' : 'SZCZYT'}</span>
              )}
            </div>
          </div>

          {snapshot.wheelSlipActive && (
            <>
              <div className="h-7 w-px bg-slate-800" />
              <span
                data-testid="tram-wheel-slip-badge"
                className="rounded border border-orange-400/70 bg-orange-500/20 px-2 py-0.5 font-mono text-xs font-black text-orange-300"
              >
                {isEn ? '⚠ WHEEL SLIP [X] SAND' : '⚠ POŚLIZG KÓŁ [X] PIASEK'}
              </span>
            </>
          )}

          {snapshot.endlessShift.enabled && (
            <>
              <div className="h-7 w-px bg-slate-800" />
              <div className="font-mono text-xs font-bold text-amber-300">
                24H · #{snapshot.endlessShift.completedHalfTrips} · {snapshot.endlessShift.shiftMultiplier.toFixed(2)}x
              </div>
            </>
          )}
          </div>

          {!snapshot.passengerMode.enabled && (
            <TramR3StartupChecklist
              state={snapshot.r3Startup}
              locale={locale}
              onToggleBattery={() => onToggleBattery?.()}
              onTogglePantograph={onTogglePantograph}
              onTestBrake={() => onTestBrake?.()}
              onTestBell={() => {
                onBellDown();
                setTimeout(onBellUp, 220);
              }}
            />
          )}
        </div>

        {/* Top-Right Utility Bar + Onboard GPS OpenStreetMap */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5 bg-slate-950/90 border border-slate-800 rounded-xl p-1.5 shadow-xl pointer-events-auto">
            <button
              type="button"
              onClick={onCycleCamera}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-mono text-slate-200 cursor-pointer"
            >
              {isEn ? `Cam: ${snapshot.cameraMode.toUpperCase()} [1-5/C]` : `Kamera: ${snapshot.cameraMode.toUpperCase()} [1-5/C]`}
            </button>
            <button
              type="button"
              data-testid="tram-mute-btn"
              aria-pressed={muted}
              aria-label={muted ? (isEn ? 'Unmute audio [M]' : 'Włącz dźwięk [M]') : (isEn ? 'Mute audio [M]' : 'Wycisz dźwięk [M]')}
              title={muted ? (isEn ? 'Unmute audio [M]' : 'Włącz dźwięk [M]') : (isEn ? 'Mute audio [M]' : 'Wycisz dźwięk [M]')}
              onClick={onToggleMute}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono cursor-pointer transition-colors ${
                muted
                  ? 'bg-rose-950/70 hover:bg-rose-900/70 text-rose-200 border border-rose-500/50'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-200'
              }`}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                {muted ? (
                  <path d="M23 9l-6 6M17 9l6 6" />
                ) : (
                  <path d="M15.5 8.5a5 5 0 010 7M19 5a9.5 9.5 0 010 14" />
                )}
              </svg>
              <span>{muted ? (isEn ? 'Mute [M]' : 'WYŁ [M]') : (isEn ? 'Audio [M]' : 'WŁ [M]')}</span>
            </button>
            <button
              type="button"
              data-testid="tram-photo-mode-btn"
              onClick={onOpenPhotoMode}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-mono text-sky-300 cursor-pointer"
            >
              {isEn ? 'Photo [F10]' : 'Foto [F10]'}
            </button>
            <button
              type="button"
              data-testid="tram-help-modal-btn"
              onClick={onOpenHelpModal}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-mono text-amber-300 cursor-pointer"
            >
              {isEn ? 'Help [F1]' : 'Pomoc [F1]'}
            </button>
            <button
              type="button"
              onClick={onToggleDock}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-mono text-slate-300 cursor-pointer"
            >
              {dockCollapsed ? (isEn ? '▴ Desk' : '▴ Pulpit') : (isEn ? '▾ Desk' : '▾ Pulpit')}
            </button>
            <button
              type="button"
              onClick={onPause}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-mono text-slate-200 cursor-pointer"
            >
              {isEn ? 'Pause [Esc]' : 'Pauza [Esc]'}
            </button>
            <button
              type="button"
              onClick={onReturnToHub}
              className="px-2.5 py-1.5 rounded-lg bg-red-950/80 hover:bg-red-900/80 border border-red-700/40 text-xs font-mono text-red-200 cursor-pointer"
            >
              Hub
            </button>
          </div>

          <OsmCabinGpsWidget
            corridorId={snapshot.selectedLine === '17' ? 'line_17' : 'line_9'}
            sM={snapshot.positionM}
            headingYawRad={
              snapshot.endlessShift.routeDirection === -1
                ? snapshot.splineSample.yawRad + Math.PI
                : snapshot.splineSample.yawRad
            }
            nextStopName={isEn ? snapshot.nextStop.nameEn : snapshot.nextStop.namePl}
            distanceToNextStopM={snapshot.distanceToNextStopM}
            lineCode={snapshot.selectedLine}
          />
        </div>
      </div>

      {/* Top-Center Status / Academy Exam / Hazard / Jammed Turnout Action (anchored above horizon) */}
      <div className="mx-auto mb-auto mt-1 flex w-full max-w-2xl flex-col items-center gap-1.5 pointer-events-auto">
        {snapshot.academyTrial.active && activeTrialSpec && (
          <div
            data-testid="tram-academy-exam-hud"
            className="w-full rounded-xl border border-emerald-400/80 bg-[#071512]/95 px-4 py-2.5 text-slate-100 shadow-xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  {isEn ? activeTrialSpec.depotLabelEn : activeTrialSpec.depotLabelPl} · {isEn ? 'LICENSE EXAM' : 'EGZAMIN LICENCYJNY'}
                </p>
                <p className="text-sm font-extrabold text-white">
                  {isEn ? activeTrialSpec.titleEn : activeTrialSpec.titlePl}
                </p>
              </div>
              <span className="rounded bg-emerald-500 px-2.5 py-1 font-mono text-xs font-extrabold text-slate-950">
                {snapshot.academyTrial.scorePct}%
              </span>
            </div>
            <p className="mt-1 font-mono text-xs text-emerald-200">
              {isEn ? snapshot.academyTrial.stepProgressLabelEn : snapshot.academyTrial.stepProgressLabelPl}
            </p>
            {snapshot.academyTrial.status === 'passed' && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-700/60 pt-2">
                <span className="text-xs font-extrabold text-emerald-300">
                  {isEn
                    ? `EXAM PASSED! Official TW License Granted (+${activeTrialSpec.xpReward} XP)`
                    : `EGZAMIN ZDANY! Przyznano Licencję TW (+${activeTrialSpec.xpReward} XP)`}
                </span>
                {onReturnToTitle && (
                  <button
                    type="button"
                    onClick={onReturnToTitle}
                    className="cursor-pointer rounded bg-emerald-400 px-3 py-1 font-mono text-[11px] font-extrabold text-slate-950"
                  >
                    {isEn ? 'Next Trial' : 'Kolejna próba'}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
        <IncidentAlertBanner />
        {alertText && !snapshot.passengerMode.enabled && (
          <div
            data-testid={snapshot.collisionAssistWarning ? 'tram-fca-warning' : undefined}
            className={`px-5 py-2 rounded-xl font-mono text-xs sm:text-sm font-bold shadow-xl border ${
              snapshot.collisionAssistWarning
                ? 'bg-red-950/95 border-red-400 text-red-100'
                : 'bg-slate-950/95 border-amber-400/60 text-amber-200'
            }`}
          >
            {alertText}
          </div>
        )}
        {canManualThrow && (
          <button
            type="button"
            data-testid="tram-manual-throw-btn"
            onClick={onManualTurnoutThrow}
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-mono text-xs font-extrabold uppercase shadow-xl cursor-pointer"
          >
            {isEn
              ? '🔧 Throw Jammed Turnout with Iron Bar [E]'
              : '🔧 Przestaw zablokowaną zwrotnicę drągiem [E]'}
          </button>
        )}
      </div>

      {/* Bottom Dock: Passenger Mode Bar OR Motorniczy Control Dock */}
      {snapshot.passengerMode.enabled ? (
        <div
          data-testid="tram-passenger-hud"
          className="pointer-events-auto mx-auto w-full max-w-3xl space-y-2 rounded-xl border border-sky-400/70 bg-slate-950/95 p-3 text-slate-100 shadow-2xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-sky-400">
                {isEn ? 'WTP PASSENGER MODE · TW AI MOTORMAN OPERATING' : 'TRYB PASAŻERA WTP · MOTORNICZY AI TW PROWADZI SKŁAD'}
              </p>
              <p className="text-sm font-bold text-white">
                {snapshot.passengerMode.phase === 'waiting_at_stop'
                  ? isEn
                    ? `Waiting at stop: ${snapshot.passengerMode.currentStopNameEn} — board the tram!`
                    : `Czekasz na przystanku: ${snapshot.passengerMode.currentStopNamePl} — wsiądź do tramwaju!`
                  : isEn
                    ? `Riding Line ${snapshot.selectedLine} · Next: ${snapshot.nextStop.nameEn}`
                    : `Podróż Linią ${snapshot.selectedLine} · Następny: ${snapshot.nextStop.namePl}`}
              </p>
            </div>
            <span
              data-testid="tram-passenger-ticket-badge"
              className={`rounded px-2.5 py-1 font-mono text-xs font-extrabold ${
                snapshot.passengerMode.ticketValidated
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-amber-400 text-slate-950'
              }`}
            >
              {snapshot.passengerMode.ticketValidated
                ? isEn
                  ? 'TICKET VALIDATED ✓'
                  : 'BILET SKASOWANY ✓'
                : isEn
                  ? 'VALIDATE ZTM TICKET'
                  : 'SKASUJ BILET ZTM'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {snapshot.passengerMode.phase === 'waiting_at_stop' ? (
              <button
                type="button"
                data-testid="tram-passenger-board-btn"
                onClick={onPassengerBoard}
                className="cursor-pointer rounded-lg bg-amber-400 px-4 py-2 text-xs font-extrabold uppercase text-slate-950 hover:bg-amber-300"
              >
                {isEn ? '▶ Board Tram [E]' : '▶ Wsiądź do tramwaju [E]'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  data-testid="tram-passenger-validate-btn"
                  onClick={onPassengerValidateTicket}
                  className={`cursor-pointer rounded-lg px-3.5 py-2 font-mono text-xs font-extrabold uppercase ${
                    snapshot.passengerMode.ticketValidated
                      ? 'border border-emerald-500 bg-emerald-500/20 text-emerald-300'
                      : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  }`}
                >
                  {snapshot.passengerMode.ticketValidated
                    ? isEn
                      ? '✓ ZTM Validator: OK'
                      : '✓ Kasownik ZTM: OK'
                    : isEn
                      ? '🎫 Validate Ticket [E]'
                      : '🎫 Skasuj bilet ZTM [E]'}
                </button>
                <button
                  type="button"
                  data-testid="tram-passenger-stop-btn"
                  onClick={onPassengerPressStop}
                  className={`cursor-pointer rounded-lg px-3.5 py-2 font-mono text-xs font-extrabold uppercase ${
                    snapshot.passengerMode.stopButtonPressed
                      ? 'bg-red-600 text-white ring-2 ring-red-300'
                      : 'border border-red-500/80 bg-red-600/20 text-red-200 hover:bg-red-600/40'
                  }`}
                >
                  {snapshot.passengerMode.stopButtonPressed
                    ? isEn
                      ? '● STOP REQUESTED'
                      : '● STOP ZGŁOSZONY'
                    : isEn
                      ? 'Handrail STOP [Space]'
                      : 'Przycisk STOP [Spacja]'}
                </button>
                <button
                  type="button"
                  onClick={onPassengerCycleSeat}
                  className="cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs font-bold text-slate-200 hover:border-sky-400"
                >
                  {isEn ? `Seat #${snapshot.passengerMode.seatIndex + 1} [V]` : `Miejsce #${snapshot.passengerMode.seatIndex + 1} [V]`}
                </button>
                <button
                  type="button"
                  onClick={() => setTransferDrawerOpen((prev) => !prev)}
                  className="ml-auto cursor-pointer rounded-lg border border-sky-500/80 bg-sky-500/15 px-3 py-2 font-mono text-xs font-bold text-sky-200 hover:bg-sky-500/25"
                >
                  {isEn ? '⇄ Alight & WTP Transfer' : '⇄ Wysiądź i Przesiadka WTP'}
                </button>
              </>
            )}
          </div>
          {transferDrawerOpen && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border-t border-slate-800 pt-2">
              {WARSAW_PASSENGER_TRANSFER_HUBS.map((hub) => (
                <button
                  key={hub.id}
                  type="button"
                  onClick={() => onPassengerTransfer?.(hub)}
                  className="cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-left hover:border-amber-400"
                >
                  <p className="font-mono text-[10px] font-bold uppercase text-amber-400">
                    {isEn ? hub.hubNameEn : hub.hubNamePl}
                  </p>
                  <p className="text-xs font-bold text-slate-100">
                    {isEn ? hub.labelEn : hub.labelPl}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : !dockCollapsed ? (
        <div className="max-w-5xl mx-auto w-full bg-slate-950/92 border border-slate-800 rounded-2xl p-3 shadow-2xl pointer-events-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Traction / Brake Joystick Slider */}
            <div className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-800">
              <span className="text-[11px] font-mono text-slate-300">
                {isEn ? 'JOYSTICK [W/S]:' : 'ZADAJNIK [W/S]:'}{' '}
                <strong className="text-amber-400">{Math.round(snapshot.controllerNotch * 100)}%</strong>
              </span>
              <input
                type="range"
                min={-100}
                max={100}
                step={5}
                value={Math.round(snapshot.controllerNotch * 100)}
                onChange={(e) => onSetNotch(Number(e.target.value) / 100)}
                className="w-28 accent-amber-400 cursor-pointer"
              />
            </div>

            {/* Tram Bell Button */}
            <button
              type="button"
              data-testid="tram-bell-btn"
              onMouseDown={onBellDown}
              onMouseUp={onBellUp}
              onMouseLeave={onBellUp}
              className={`px-3 py-1.5 rounded-xl font-mono text-xs font-bold border transition cursor-pointer ${
                snapshot.bellActive
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border-amber-500/40'
              }`}
            >
              {isEn ? '🔔 BELL [H/B]' : '🔔 DZWONEK [H/B]'}
            </button>

            {/* Doors & Warm Button (or Warsolino Independent Left/Right Doors + Cab A↔B) */}
            {isWarsolino ? (
              <>
                <button
                  type="button"
                  data-testid="tram-doors-left-btn"
                  onClick={onToggleLeftDoors ?? onToggleDoors}
                  className={`px-2.5 py-1.5 rounded-xl font-mono text-xs font-bold border transition cursor-pointer ${
                    snapshot.leftDoorsOpen
                      ? 'bg-sky-400 text-slate-950 border-sky-300'
                      : snapshot.canBoardAtStop
                        ? 'bg-sky-500/25 text-sky-200 border-sky-400'
                        : 'bg-slate-900 text-slate-300 border-slate-700'
                  }`}
                >
                  {isEn ? '◀ L DOORS [[]' : '◀ DRZWI L [[]'}
                </button>
                <button
                  type="button"
                  data-testid="tram-doors-right-btn"
                  onClick={onToggleRightDoors ?? onToggleDoors}
                  className={`px-2.5 py-1.5 rounded-xl font-mono text-xs font-bold border transition cursor-pointer ${
                    snapshot.rightDoorsOpen
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                      : snapshot.canBoardAtStop
                        ? 'bg-emerald-500/25 text-emerald-300 border-emerald-400'
                        : 'bg-slate-900 text-slate-300 border-slate-700'
                  }`}
                >
                  {isEn ? 'R DOORS []] ▶' : 'DRZWI P []] ▶'}
                </button>
                <button
                  type="button"
                  data-testid="tram-switch-cab-btn"
                  onClick={onSwitchCab}
                  className={`px-2.5 py-1.5 rounded-xl font-mono text-xs font-bold border transition cursor-pointer ${
                    snapshot.stubCrossoverAvailable
                      ? 'bg-amber-400 text-slate-950 border-amber-200'
                      : 'bg-slate-900 text-amber-300 border-amber-500/40'
                  }`}
                >
                  {isEn
                    ? `⇄ CAB ${snapshot.activeCab ?? 'A'} [K]`
                    : `⇄ KABINA ${snapshot.activeCab ?? 'A'} [K]`}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onToggleDoors}
                className={`px-3 py-1.5 rounded-xl font-mono text-xs font-bold border transition cursor-pointer ${
                  snapshot.doorState !== 'closed'
                    ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                    : snapshot.canBoardAtStop
                      ? 'bg-emerald-500/25 text-emerald-300 border-emerald-400'
                      : 'bg-slate-900 text-slate-300 border-slate-700'
                }`}
              >
                {isEn ? `DOORS (${snapshot.doorState.toUpperCase()}) [D]` : `DRZWI (${snapshot.doorState.toUpperCase()}) [D]`}
              </button>
            )}

            <button
              type="button"
              onClick={onTogglePermit}
              className={`px-2.5 py-1.5 rounded-xl font-mono text-xs border transition cursor-pointer ${
                snapshot.passengerDoorPermit
                  ? 'bg-sky-500/25 text-sky-300 border-sky-500/50'
                  : 'bg-slate-900 text-slate-400 border-slate-800'
              }`}
            >
              {isEn ? 'Warm Btn' : 'Ciepły guzik'}
            </button>

            {/* Turnout Switch [Z], Sanding [X], Pantograph [P], Breaker [G] */}
            <button
              type="button"
              onClick={onSwitchTurnout}
              className="px-2.5 py-1.5 rounded-xl font-mono text-xs bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 border border-purple-500/40 cursor-pointer"
            >
              {isEn ? 'Turnout [Z]' : 'Zwrotnica [Z]'}
            </button>

            <button
              type="button"
              onClick={onToggleSanding}
              className={`px-2.5 py-1.5 rounded-xl font-mono text-xs border cursor-pointer ${
                snapshot.sandingActive
                  ? 'bg-amber-400 text-slate-950 font-bold border-amber-300'
                  : 'bg-slate-900 text-slate-300 border-slate-700'
              }`}
            >
              {isEn ? 'Sand [X]' : 'Piasek [X]'}
            </button>

            <button
              type="button"
              data-testid="tram-battery-btn"
              onClick={() => onToggleBattery?.()}
              className={`px-2.5 py-1.5 rounded-xl font-mono text-xs border cursor-pointer ${
                snapshot.batteryConverterOn
                  ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/60 font-bold'
                  : 'bg-slate-900 text-slate-300 border-slate-700'
              }`}
            >
              {snapshot.batteryConverterOn
                ? isEn
                  ? 'Bat: ON [U]'
                  : 'Bat: ZAŁ [U]'
                : isEn
                  ? 'Bat: OFF [U]'
                  : 'Bat: WYŁ [U]'}
            </button>

            <button
              type="button"
              data-testid="tram-panto-btn"
              onClick={onTogglePantograph}
              className="px-2.5 py-1.5 rounded-xl font-mono text-xs bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 cursor-pointer"
            >
              {snapshot.pantographUp ? 'Panto: UP [P]' : 'Panto: DN [P]'}
            </button>

            <button
              type="button"
              data-testid="tram-czuwak-btn"
              onClick={() => onAcknowledgeCzuwak?.()}
              className={`px-2.5 py-1.5 rounded-xl font-mono text-xs border cursor-pointer ${
                snapshot.czuwakAlertActive
                  ? 'bg-amber-400 text-slate-950 font-black border-amber-200 animate-pulse'
                  : 'bg-slate-900 text-slate-300 border-slate-700'
              }`}
            >
              {isEn ? 'Vigilance [Y]' : 'Czuwak [Y]'}
            </button>

            {snapshot.wsBreakerTripped && (
              <button
                type="button"
                onClick={onResetBreaker}
                className="px-3 py-1.5 rounded-xl font-mono text-xs font-bold bg-red-500 text-white border border-red-300 cursor-pointer"
              >
                {isEn ? 'RESET 600V WS [G]' : 'ZAŁĄCZ WS 600V [G]'}
              </button>
            )}

            <button
              type="button"
              onClick={() => onToggleTurnSignal('left')}
              className="px-2 py-1.5 rounded-lg font-mono text-xs bg-slate-900 text-amber-300 border border-slate-700 cursor-pointer"
            >
              ◀ [Q]
            </button>
            <button
              type="button"
              onClick={() => onToggleTurnSignal('right')}
              className="px-2 py-1.5 rounded-lg font-mono text-xs bg-slate-900 text-amber-300 border border-slate-700 cursor-pointer"
            >
              [E] ▶
            </button>
            <button
              type="button"
              onClick={onToggleWipers}
              className="px-2 py-1.5 rounded-lg font-mono text-xs bg-slate-900 text-slate-300 border border-slate-700 cursor-pointer"
            >
              {isEn ? 'Wipers [V]' : 'Wycier. [V]'}
            </button>
            <button
              type="button"
              data-testid="tram-hvac-btn"
              onClick={onToggleHvac}
              className={`px-2 py-1.5 rounded-lg font-mono text-xs border cursor-pointer ${
                snapshot.cabinEnv.hvacOn
                  ? 'bg-orange-500/25 text-orange-200 border-orange-400/50'
                  : 'bg-slate-900 text-slate-400 border-slate-700'
              }`}
            >
              {isEn ? 'HVAC [O]' : 'Klima [O]'}
            </button>
            <button
              type="button"
              data-testid="tram-defog-btn"
              onClick={onToggleDefogger}
              className={`px-2 py-1.5 rounded-lg font-mono text-xs border cursor-pointer ${
                snapshot.cabinEnv.defoggerOn
                  ? 'bg-sky-500/25 text-sky-200 border-sky-400/50'
                  : 'bg-slate-900 text-slate-400 border-slate-700'
              }`}
            >
              {isEn ? 'Defog [F]' : 'Szyba [F]'}
            </button>
            <button
              type="button"
              data-testid="tram-radio-btn"
              onClick={onOpenRadio}
              className={`px-2.5 py-1.5 rounded-lg font-mono text-xs font-bold border cursor-pointer ${
                snapshot.cityEvents.activeKind
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-slate-900 text-amber-300 border-amber-500/40'
              }`}
            >
              {isEn ? '📻 ZTM [R]' : '📻 Radio [R]'}
            </button>

            {/* Emergency Magnetic Track Brake Mushroom */}
            <button
              type="button"
              data-testid="tram-track-brake-btn"
              onMouseDown={onTrackBrakeDown}
              onMouseUp={onTrackBrakeUp}
              onMouseLeave={onTrackBrakeUp}
              className={`px-3 py-1.5 rounded-xl font-mono text-xs font-extrabold border transition cursor-pointer ${
                snapshot.trackBrakeActive
                  ? 'bg-red-500 text-white border-white'
                  : 'bg-red-600/25 hover:bg-red-600/40 text-red-300 border-red-500/50'
              }`}
            >
              {isEn ? '🛑 TRACK BRAKE [T]' : '🛑 SZYNOWY [T]'}
            </button>
          </div>
        </div>
      ) : (
        <div className="mx-auto pointer-events-auto">
          <button
            type="button"
            onClick={onToggleDock}
            className="px-4 py-1.5 rounded-full bg-slate-950/90 border border-slate-700 text-xs font-mono text-amber-300 cursor-pointer"
          >
            {isEn ? '▴ Show Motorniczy Desk' : '▴ Pokaż pulpit motorniczego'}
          </button>
        </div>
      )}
    </div>
  );
};
