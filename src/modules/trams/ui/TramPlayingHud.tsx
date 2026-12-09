import React from 'react';
import type { LanguageId } from '../../../core';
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
  readonly onPause: () => void;
  readonly onReturnToHub: () => void;
  readonly onSetNotch: (notch: number) => void;
  readonly onBellDown: () => void;
  readonly onBellUp: () => void;
  readonly onToggleDoors: () => void;
  readonly onTogglePermit: () => void;
  readonly onTogglePantograph: () => void;
  readonly onResetBreaker: () => void;
  readonly onToggleSanding: () => void;
  readonly onSwitchTurnout: () => void;
  readonly onToggleTurnSignal: (dir: 'left' | 'right') => void;
  readonly onToggleWipers: () => void;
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
  onPause,
  onReturnToHub,
  onSetNotch,
  onBellDown,
  onBellUp,
  onToggleDoors,
  onTogglePermit,
  onTogglePantograph,
  onResetBreaker,
  onToggleSanding,
  onSwitchTurnout,
  onToggleTurnSignal,
  onToggleWipers,
  onTrackBrakeDown,
  onTrackBrakeUp,
}) => {
  const isEn = locale === 'en';
  const nextSb = snapshot.nextSbSignal;
  const sbDist = nextSb ? Math.max(0, Math.round(nextSb.spec.distanceM - snapshot.positionM)) : null;
  const alertText = isEn
    ? snapshot.hazardAheadAlertEn || snapshot.statusBannerEn
    : snapshot.hazardAheadAlertPl || snapshot.statusBannerPl;

  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-between p-4 pointer-events-none select-none">
      {/* Top Row: Compact Telemetry Pill (Left) + Utility Controls (Right) */}
      <div className="flex items-start justify-between gap-3">
        <div className="bg-slate-950/90 border border-slate-800 rounded-xl px-4 py-2.5 shadow-xl pointer-events-auto flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 font-mono font-black text-base">
              {snapshot.selectedLine}
            </span>
            <div>
              <div className="text-[10px] font-mono uppercase text-amber-400">
                {snapshot.selectedVehicle === 'konstal_105na' ? '105Na' : 'SWING'} ·{' '}
                {isEn ? 'NEXT STOP' : 'NASTĘPNY PRZYSTANEK'} · {snapshot.clockLabel}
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
        </div>

        {/* Top-Right Utility Bar */}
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
            onClick={onToggleDock}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-mono text-amber-300 cursor-pointer"
          >
            {dockCollapsed ? (isEn ? '▴ Show Desk [H]' : '▴ Pokaż pulpit [H]') : (isEn ? '▾ Hide Desk [H]' : '▾ Ukryj pulpit [H]')}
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
      </div>

      {/* Center Status / Hazard / Section Insulator Banner */}
      {alertText && (
        <div className="mx-auto bg-slate-950/95 border border-amber-400/60 text-amber-200 px-5 py-2 rounded-xl font-mono text-xs sm:text-sm font-bold shadow-xl">
          {alertText}
        </div>
      )}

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

            {/* Doors & Warm Button */}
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
