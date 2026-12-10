import React from 'react';
import { OsmCabinGpsWidget, type LanguageId } from '../../../core';
import type { ITramSimulationSnapshot, TramCameraMode } from '../physics/tramPhysicsTypes';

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
}) => {
  const isEn = locale === 'en';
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
      {/* Top Row: Compact Telemetry Pill (Left) + Utility Controls (Right) */}
      <div className="flex items-start justify-between gap-3">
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

          {snapshot.endlessShift.enabled && (
            <>
              <div className="h-7 w-px bg-slate-800" />
              <div className="font-mono text-xs font-bold text-amber-300">
                24H · #{snapshot.endlessShift.completedHalfTrips} · {snapshot.endlessShift.shiftMultiplier.toFixed(2)}x
              </div>
            </>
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
              {isEn ? `Cam: ${snapshot.cameraMode.toUpperCase()} [1-4/C]` : `Kamera: ${snapshot.cameraMode.toUpperCase()} [1-4/C]`}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-mono text-slate-200 cursor-pointer"
            >
              {muted ? (isEn ? 'Muted [M]' : 'Wyciszono [M]') : (isEn ? 'Audio [M]' : 'Dźwięk [M]')}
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
              {isEn ? 'Help [H]' : 'Pomoc [H]'}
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

      {/* Center Status / Hazard / Jammed Turnout Action */}
      <div className="mx-auto flex flex-col items-center gap-2 pointer-events-auto">
        {alertText && (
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

      {/* Bottom Collapsible Control Dock */}
      {!dockCollapsed ? (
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
              onMouseDown={onBellDown}
              onMouseUp={onBellUp}
              onMouseLeave={onBellUp}
              className={`px-3 py-1.5 rounded-xl font-mono text-xs font-bold border transition cursor-pointer ${
                snapshot.bellActive
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border-amber-500/40'
              }`}
            >
              {isEn ? '🔔 BELL [Space/B]' : '🔔 DZWONEK [Spacja/B]'}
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
              onClick={onTogglePantograph}
              className="px-2.5 py-1.5 rounded-xl font-mono text-xs bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 cursor-pointer"
            >
              {snapshot.pantographUp ? 'Panto: UP [P]' : 'Panto: DN [P]'}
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
              onMouseDown={onTrackBrakeDown}
              onMouseUp={onTrackBrakeUp}
              onMouseLeave={onTrackBrakeUp}
              className={`px-3 py-1.5 rounded-xl font-mono text-xs font-extrabold border transition cursor-pointer ${
                snapshot.trackBrakeActive
                  ? 'bg-red-500 text-white border-white'
                  : 'bg-red-600/25 hover:bg-red-600/40 text-red-300 border-red-500/50'
              }`}
            >
              {isEn ? '🛑 TRACK BRAKE' : '🛑 HAMULEC SZYNOWY'}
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
            {isEn ? '▴ Show Motorniczy Desk [H]' : '▴ Pokaż pulpit motorniczego [H]'}
          </button>
        </div>
      )}
    </div>
  );
};
