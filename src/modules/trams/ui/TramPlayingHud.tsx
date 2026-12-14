import React, { useState } from 'react';
import {
  getAcademyTrialById,
  OsmCabinGpsWidget,
  WARSAW_PASSENGER_TRANSFER_HUBS,
  type IPassengerTransferOption,
  type LanguageId,
} from '../../../core';
import {
  formatTramNotchLabelEn,
  formatTramNotchLabelPl,
} from '../physics/tramControllerAndDriveModel';
import type { ITramSimulationSnapshot, TramCameraMode } from '../physics/tramPhysicsTypes';
import {
  formatTramTopBarPowerAndDoors,
  resolveTramCriticalBanner,
} from './tramHudVisibilityRules';

export interface ITramPlayingHudProps {
  readonly snapshot: ITramSimulationSnapshot;
  readonly locale: LanguageId;
  readonly muted: boolean;
  readonly dockCollapsed: boolean;
  readonly onToggleDock: () => void;
  readonly onHideHud?: () => void;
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
  onHideHud,
  onToggleMute,
  onSetCamera,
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
  onTogglePantograph,
  onToggleBattery,
  onAcknowledgeCzuwak,
  onResetBreaker,
  onToggleSanding,
  onSwitchTurnout,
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
  const criticalBanner = resolveTramCriticalBanner(snapshot);
  const topBadges = formatTramTopBarPowerAndDoors(snapshot);
  const edgeFog = snapshot.cabinEnv.windshieldEdgeFog;
  const fogAlpha = Math.min(0.42, Number((edgeFog * 0.42).toFixed(2)));
  const canManualThrow =
    snapshot.cityEvents.activeKind === 'jammed_turnout' && snapshot.walkAround.active;
  const activeTrialSpec = snapshot.academyTrial.trialId
    ? getAcademyTrialById(snapshot.academyTrial.trialId)
    : undefined;
  const overSpeedLimit = snapshot.speedKmh > snapshot.splineSample.speedLimitKmh + 2;
  const needsPowerStartup = !snapshot.batteryConverterOn || !snapshot.pantographUp;

  return (
    <div
      data-testid="tram-playing-hud-root"
      className="absolute inset-0 z-10 flex flex-col justify-between p-2.5 pointer-events-none select-none"
    >
      {/* Subtle perimeter condensation only when defogger is off (center remains 100% clear) */}
      {snapshot.cameraMode === 'cab' && edgeFog > 0.05 && (
        <div
          aria-hidden="true"
          data-testid="tram-edge-frost-overlay"
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle at 50% 45%, rgba(226,232,240,0) 66%, rgba(203,213,225,${fogAlpha}) 100%)`,
          }}
        />
      )}

      {/* ELEMENT 1 + ELEMENT 2: Thin Top Status Strip & Compact Collapsible GPS (Zero Floating Procedure Cards) */}
      <div className="flex items-start justify-between gap-2 min-w-0">
        <div
          data-testid="tram-compact-top-bar"
          className="bg-slate-950/90 border border-slate-800/80 rounded-xl px-3 py-1.5 shadow-lg pointer-events-auto flex items-center gap-2.5 whitespace-nowrap min-w-0 max-w-[calc(100%-390px)] overflow-hidden"
        >
          <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 font-mono font-black text-xs leading-tight shrink-0">
            {snapshot.selectedLine}
          </span>

          <div className="flex items-baseline gap-1.5 min-w-0">
            <span className="text-xs font-bold text-white truncate max-w-[220px]">
              {isEn ? snapshot.nextStop.nameEn : snapshot.nextStop.namePl}
            </span>
            <span className="text-[11px] font-mono tabular-nums text-amber-300 shrink-0">
              {Math.max(0, Math.round(snapshot.distanceToNextStopM))} m
            </span>
          </div>

          <div className="h-3.5 w-px bg-slate-700/80 shrink-0" />

          <div className="font-mono tabular-nums text-xs flex items-baseline gap-1 shrink-0">
            <strong className={overSpeedLimit ? 'text-red-400 text-sm' : 'text-white text-sm'}>
              {Math.round(snapshot.speedKmh)}
            </strong>
            <span className="text-slate-400 text-[11px]">/ {snapshot.splineSample.speedLimitKmh} km/h</span>
          </div>

          <div className="h-3.5 w-px bg-slate-700/80 shrink-0" />

          <span
            data-testid="tram-top-doors-status"
            className={`font-mono text-[11px] font-bold shrink-0 ${
              topBadges.doorsOpen ? 'text-amber-300' : 'text-emerald-300'
            }`}
          >
            {isEn ? topBadges.doorsLabelEn : topBadges.doorsLabelPl}
          </span>

          <div className="h-3.5 w-px bg-slate-700/80 shrink-0" />

          <span
            data-testid="tram-top-power-status"
            className={`font-mono text-[11px] font-bold shrink-0 ${
              topBadges.powerTone === 'danger'
                ? 'text-red-400'
                : topBadges.powerTone === 'warn'
                  ? 'text-amber-300'
                  : 'text-emerald-300'
            }`}
          >
            {isEn ? topBadges.powerLabelEn : topBadges.powerLabelPl}
          </span>

          {nextSb && sbDist !== null && sbDist < 220 && nextSb.aspect === 'stop' && (
            <>
              <div className="h-3.5 w-px bg-slate-700/80 shrink-0" />
              <span className="font-mono text-[11px] font-black text-red-400 shrink-0">
                SB STOP · {sbDist} m
              </span>
            </>
          )}

          {snapshot.wheelSlipActive && (
            <>
              <div className="h-3.5 w-px bg-slate-700/80 shrink-0" />
              <span
                data-testid="tram-wheel-slip-badge"
                className="font-mono text-[11px] font-black text-orange-300 shrink-0"
              >
                {isEn ? 'SLIP [X]' : 'POŚLIZG [X]'}
              </span>
            </>
          )}

          {criticalBanner && (
            <>
              <div className="h-3.5 w-px bg-slate-700/80 shrink-0" />
              <span
                data-testid={criticalBanner.testId ?? 'tram-critical-alert'}
                className={`font-mono text-[11px] font-black truncate min-w-0 max-w-[230px] ${
                  criticalBanner.severity === 'danger' ? 'text-red-400' : 'text-amber-300'
                }`}
              >
                {isEn ? criticalBanner.textEn : criticalBanner.textPl}
              </span>
            </>
          )}
        </div>

        {/* Top-Right Compact Controls + Collapsible GPS */}
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <div className="flex items-center gap-1 bg-slate-950/90 border border-slate-800/80 rounded-xl p-1 shadow-lg pointer-events-auto whitespace-nowrap">
            {(
              [
                ['cab', isEn ? '1:Cab' : '1:Kab'],
                ['mirror_left', '2:L'],
                ['mirror_right', isEn ? '3:R' : '3:P'],
                ['exterior', isEn ? '4:Ext' : '4:Zew'],
                ['pantograph', '5:Panto'],
              ] as readonly [TramCameraMode, string][]
            ).map(([camMode, camLabel]) => {
              const active =
                snapshot.cameraMode === camMode ||
                (camMode === 'mirror_right' && snapshot.cameraMode === 'mirror');
              return (
                <button
                  key={camMode}
                  type="button"
                  data-testid={`tram-cam-${camMode}`}
                  onClick={() => onSetCamera(camMode)}
                  className={`px-1.5 py-0.5 rounded-lg text-[11px] font-mono transition cursor-pointer ${
                    active
                      ? 'bg-amber-400 text-slate-950 font-bold'
                      : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200'
                  }`}
                >
                  {camLabel}
                </button>
              );
            })}
            <button
              type="button"
              data-testid="tram-hud-hide-btn"
              title={isEn ? 'Hide HUD [H]' : 'Ukryj HUD [H]'}
              onClick={() => onHideHud?.()}
              className="px-1.5 py-0.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-[11px] font-mono text-sky-300 cursor-pointer"
            >
              [H]
            </button>
            <button
              type="button"
              data-testid="tram-mute-btn"
              aria-pressed={muted}
              title={muted ? (isEn ? 'Unmute [M]' : 'Włącz dźwięk [M]') : (isEn ? 'Mute [M]' : 'Wycisz [M]')}
              onClick={onToggleMute}
              className={`px-1.5 py-0.5 rounded-lg text-[11px] font-mono cursor-pointer ${
                muted ? 'bg-rose-950/80 text-rose-200 border border-rose-500/50' : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200'
              }`}
            >
              [M]
            </button>
            <button
              type="button"
              data-testid="tram-help-modal-btn"
              onClick={onOpenHelpModal}
              className="px-1.5 py-0.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-[11px] font-mono text-amber-300 cursor-pointer"
            >
              [F1]
            </button>
            <button
              type="button"
              onClick={onPause}
              className="px-1.5 py-0.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-[11px] font-mono text-slate-200 cursor-pointer"
            >
              [Esc]
            </button>
            <button
              type="button"
              onClick={onReturnToHub}
              className="px-1.5 py-0.5 rounded-lg bg-red-950/80 hover:bg-red-900/80 border border-red-700/40 text-[11px] font-mono text-red-200 cursor-pointer"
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
            defaultExpanded={false}
            compact
            translucent
          />
        </div>
      </div>

      {/* Special Context Controls ONLY (Academy License Exam or Walk-Around Jammed Turnout Throw) */}
      {(snapshot.academyTrial.active || canManualThrow) && (
        <div className="mx-auto mb-auto mt-1 flex w-full max-w-lg flex-col items-center gap-1.5 pointer-events-auto">
          {snapshot.academyTrial.active && activeTrialSpec && (
            <div
              data-testid="tram-academy-exam-hud"
              className="w-full rounded-xl border border-emerald-400/80 bg-[#071512]/92 px-3.5 py-2 text-slate-100 shadow-xl"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-white">
                  {isEn ? activeTrialSpec.titleEn : activeTrialSpec.titlePl}
                </p>
                <span className="rounded bg-emerald-500 px-2 py-0.5 font-mono text-[11px] font-extrabold text-slate-950">
                  {snapshot.academyTrial.scorePct}%
                </span>
              </div>
              <p className="mt-0.5 font-mono text-[11px] text-emerald-200">
                {isEn ? snapshot.academyTrial.stepProgressLabelEn : snapshot.academyTrial.stepProgressLabelPl}
              </p>
              {snapshot.academyTrial.status === 'passed' && onReturnToTitle && (
                <button
                  type="button"
                  onClick={onReturnToTitle}
                  className="mt-1.5 cursor-pointer rounded bg-emerald-400 px-2.5 py-1 font-mono text-[11px] font-extrabold text-slate-950"
                >
                  {isEn ? 'Next Trial' : 'Kolejna próba'}
                </button>
              )}
            </div>
          )}
          {canManualThrow && (
            <button
              type="button"
              data-testid="tram-manual-throw-btn"
              onClick={onManualTurnoutThrow}
              className="px-4 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-mono text-xs font-extrabold uppercase shadow-xl cursor-pointer"
            >
              {isEn ? 'Throw Jammed Turnout [E]' : 'Przestaw zwrotnicę drągiem [E]'}
            </button>
          )}
        </div>
      )}

      {/* ELEMENT 3: Single Clean Bottom Control Bar (Key Actions Only) */}
      {snapshot.passengerMode.enabled ? (
        <div
          data-testid="tram-passenger-hud"
          className="pointer-events-auto mx-auto w-full max-w-3xl space-y-2 rounded-xl border border-sky-400/70 bg-slate-950/92 p-2.5 text-slate-100 shadow-2xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-white">
              {snapshot.passengerMode.phase === 'waiting_at_stop'
                ? isEn
                  ? `Waiting at stop: ${snapshot.passengerMode.currentStopNameEn}`
                  : `Przystanek: ${snapshot.passengerMode.currentStopNamePl}`
                : isEn
                  ? `Passenger · Line ${snapshot.selectedLine} → ${snapshot.nextStop.nameEn}`
                  : `Pasażer · Linia ${snapshot.selectedLine} → ${snapshot.nextStop.namePl}`}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {snapshot.passengerMode.phase === 'waiting_at_stop' ? (
                <button
                  type="button"
                  data-testid="tram-passenger-board-btn"
                  onClick={onPassengerBoard}
                  className="cursor-pointer rounded-lg bg-amber-400 px-3 py-1 text-xs font-extrabold uppercase text-slate-950"
                >
                  {isEn ? 'Board [E]' : 'Wsiądź [E]'}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    data-testid="tram-passenger-validate-btn"
                    onClick={onPassengerValidateTicket}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold ${
                      snapshot.passengerMode.ticketValidated
                        ? 'border border-emerald-500 bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-400 text-slate-950'
                    }`}
                  >
                    {snapshot.passengerMode.ticketValidated ? 'Bilet OK ✓' : isEn ? 'Ticket [E]' : 'Skasuj [E]'}
                  </button>
                  <button
                    type="button"
                    data-testid="tram-passenger-stop-btn"
                    onClick={onPassengerPressStop}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold ${
                      snapshot.passengerMode.stopButtonPressed
                        ? 'bg-red-600 text-white'
                        : 'border border-red-500/70 bg-red-600/20 text-red-200'
                    }`}
                  >
                    STOP [Spacja]
                  </button>
                  <button
                    type="button"
                    onClick={onPassengerCycleSeat}
                    className="cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-[11px] text-slate-200"
                  >
                    {isEn ? `Seat #${snapshot.passengerMode.seatIndex + 1} [V]` : `Miejsce #${snapshot.passengerMode.seatIndex + 1} [V]`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransferDrawerOpen((prev) => !prev)}
                    className="cursor-pointer rounded-lg border border-sky-500/70 bg-sky-500/15 px-2.5 py-1 font-mono text-[11px] text-sky-200"
                  >
                    {isEn ? '⇄ Transfer' : '⇄ Przesiadka'}
                  </button>
                </>
              )}
            </div>
          </div>
          {transferDrawerOpen && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 border-t border-slate-800 pt-2">
              {WARSAW_PASSENGER_TRANSFER_HUBS.map((hub) => (
                <button
                  key={hub.id}
                  type="button"
                  onClick={() => onPassengerTransfer?.(hub)}
                  className="cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-left hover:border-amber-400"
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
        <div
          data-testid="tram-bottom-desk"
          className="mx-auto w-fit max-w-[98vw] bg-slate-950/90 border border-slate-800/80 rounded-xl px-2.5 py-1.5 shadow-xl pointer-events-auto"
        >
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {/* Master Controller W/S */}
            <div className="flex items-center gap-1.5 bg-slate-900/90 px-2 py-1 rounded-lg border border-slate-800">
              <span className="text-[11px] font-mono text-slate-300">
                {isEn ? 'W/S:' : 'W/S:'}{' '}
                <strong
                  data-testid="tram-notch-readout"
                  className={
                    snapshot.trackBrakeActive || snapshot.controllerNotch <= -0.75
                      ? 'text-red-400'
                      : snapshot.controllerNotch > 0
                        ? 'text-emerald-400'
                        : 'text-amber-400'
                  }
                >
                  {isEn
                    ? formatTramNotchLabelEn(snapshot.controllerNotch, snapshot.trackBrakeActive)
                    : formatTramNotchLabelPl(snapshot.controllerNotch, snapshot.trackBrakeActive)}
                </strong>
              </span>
              <input
                type="range"
                min={-100}
                max={100}
                step={25}
                value={Math.round(snapshot.controllerNotch * 100)}
                onChange={(e) => onSetNotch(Number(e.target.value) / 100)}
                className="w-24 accent-amber-400 cursor-pointer"
              />
            </div>

            {/* Doors */}
            {isWarsolino ? (
              <>
                <button
                  type="button"
                  data-testid="tram-doors-left-btn"
                  onClick={onToggleLeftDoors ?? onToggleDoors}
                  className={`px-2 py-1 rounded-lg font-mono text-[11px] font-bold border transition cursor-pointer ${
                    snapshot.leftDoorsOpen
                      ? 'bg-sky-400 text-slate-950 border-sky-300'
                      : 'bg-slate-900 text-slate-200 border-slate-700'
                  }`}
                >
                  {isEn ? '◀ L [[]' : '◀ Drzwi L [[]'}
                </button>
                <button
                  type="button"
                  data-testid="tram-doors-right-btn"
                  onClick={onToggleRightDoors ?? onToggleDoors}
                  className={`px-2 py-1 rounded-lg font-mono text-[11px] font-bold border transition cursor-pointer ${
                    snapshot.rightDoorsOpen
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                      : 'bg-slate-900 text-slate-200 border-slate-700'
                  }`}
                >
                  {isEn ? 'R []] ▶' : 'Drzwi P []] ▶'}
                </button>
                <button
                  type="button"
                  data-testid="tram-switch-cab-btn"
                  onClick={onSwitchCab}
                  className="px-2 py-1 rounded-lg font-mono text-[11px] font-bold border bg-slate-900 text-amber-300 border-amber-500/40 cursor-pointer"
                >
                  {isEn ? `Cab ${snapshot.activeCab ?? 'A'} [K]` : `Kab ${snapshot.activeCab ?? 'A'} [K]`}
                </button>
              </>
            ) : (
              <button
                type="button"
                data-testid="tram-doors-btn"
                onClick={onToggleDoors}
                className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold border transition cursor-pointer ${
                  snapshot.doorState !== 'closed'
                    ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                    : snapshot.canBoardAtStop
                      ? 'bg-emerald-500/25 text-emerald-300 border-emerald-400'
                      : 'bg-slate-900 text-slate-200 border-slate-700'
                }`}
              >
                {isEn ? 'Doors [D]' : 'Drzwi [D]'}
              </button>
            )}

            {/* Bell [B] */}
            <button
              type="button"
              data-testid="tram-bell-btn"
              onMouseDown={onBellDown}
              onMouseUp={onBellUp}
              onMouseLeave={onBellUp}
              className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold border transition cursor-pointer ${
                snapshot.bellActive
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/40'
              }`}
            >
              {isEn ? 'Bell [B]' : 'Dzwonek [B]'}
            </button>

            {/* Turnout [Z] */}
            <button
              type="button"
              onClick={onSwitchTurnout}
              className="px-2.5 py-1 rounded-lg font-mono text-[11px] bg-slate-900 hover:bg-slate-800 text-purple-200 border border-purple-500/40 cursor-pointer"
            >
              {isEn ? 'Turnout [Z]' : 'Zwrotnica [Z]'}
            </button>

            {/* Sand [X] */}
            <button
              type="button"
              onClick={onToggleSanding}
              className={`px-2.5 py-1 rounded-lg font-mono text-[11px] border cursor-pointer ${
                snapshot.sandingActive
                  ? 'bg-amber-400 text-slate-950 font-bold border-amber-300'
                  : 'bg-slate-900 text-slate-200 border-slate-700'
              }`}
            >
              {isEn ? 'Sand [X]' : 'Piasek [X]'}
            </button>

            {/* Power / Startup actions when cold-dark or tripped */}
            {(needsPowerStartup || snapshot.startMode === 'depot_r3_cold_dark') && (
              <>
                <button
                  type="button"
                  data-testid="tram-battery-btn"
                  onClick={() => onToggleBattery?.()}
                  className={`px-2 py-1 rounded-lg font-mono text-[11px] border cursor-pointer ${
                    snapshot.batteryConverterOn
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                      : 'bg-amber-400 text-slate-950 font-bold border-amber-300'
                  }`}
                >
                  {isEn ? 'Bat [U]' : 'Bateria [U]'}
                </button>
                <button
                  type="button"
                  data-testid="tram-panto-btn"
                  onClick={onTogglePantograph}
                  className={`px-2 py-1 rounded-lg font-mono text-[11px] border cursor-pointer ${
                    snapshot.pantographUp
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                      : snapshot.batteryConverterOn
                        ? 'bg-amber-400 text-slate-950 font-bold border-amber-300'
                        : 'bg-slate-900 text-slate-300 border-slate-700'
                  }`}
                >
                  {isEn ? 'Panto [P]' : 'Panto [P]'}
                </button>
              </>
            )}

            {(snapshot.wsBreakerTripped || needsPowerStartup || snapshot.startMode === 'depot_r3_cold_dark') && (
              <button
                type="button"
                data-testid="tram-ws-breaker-btn"
                onClick={onResetBreaker}
                className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold border cursor-pointer ${
                  snapshot.wsBreakerTripped
                    ? 'bg-red-500 text-white border-red-300'
                    : snapshot.pantographUp && snapshot.batteryConverterOn
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                      : 'bg-slate-900 text-slate-300 border-slate-700'
                }`}
              >
                WS 600V [G]
              </button>
            )}

            {snapshot.czuwakAlertActive && (
              <button
                type="button"
                data-testid="tram-czuwak-btn"
                onClick={() => onAcknowledgeCzuwak?.()}
                className="px-2.5 py-1 rounded-lg font-mono text-[11px] font-black bg-amber-400 text-slate-950 border border-amber-200 animate-pulse cursor-pointer"
              >
                {isEn ? 'Vigilance [Y]' : 'Czuwak [Y]'}
              </button>
            )}

            {/* Emergency Brake */}
            <button
              type="button"
              data-testid="tram-track-brake-btn"
              onMouseDown={onTrackBrakeDown}
              onMouseUp={onTrackBrakeUp}
              onMouseLeave={onTrackBrakeUp}
              className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-extrabold border transition cursor-pointer ${
                snapshot.trackBrakeActive
                  ? 'bg-red-500 text-white border-white'
                  : 'bg-red-600/25 hover:bg-red-600/40 text-red-300 border-red-500/50'
              }`}
            >
              {isEn ? 'Brake [Space]' : 'Hamulec [Spacja]'}
            </button>

            <button
              type="button"
              onClick={onToggleDock}
              title={isEn ? 'Collapse bar' : 'Zwiń pasek'}
              className="px-1.5 py-1 rounded-lg font-mono text-[11px] bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800 cursor-pointer"
            >
              ▾
            </button>
          </div>
        </div>
      ) : (
        <div className="mx-auto pointer-events-auto">
          <button
            type="button"
            onClick={onToggleDock}
            className="px-3 py-1 rounded-full bg-slate-950/85 border border-slate-700 text-[11px] font-mono text-amber-300 cursor-pointer"
          >
            {isEn ? '▴ Controls' : '▴ Sterowanie'}
          </button>
        </div>
      )}
    </div>
  );
};
