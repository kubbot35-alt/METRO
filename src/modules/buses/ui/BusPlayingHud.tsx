import { OsmCabinGpsWidget, useI18n } from '../../../core';
import type { BusSimulationEngine } from '../physics/busSimulationEngine';
import type { BusCameraMode, IBusSimulationSnapshot } from '../physics/busPhysicsTypes';
import { BusDriverDock } from './BusDriverDock';

export interface IBusPlayingHudProps {
  readonly snapshot: IBusSimulationSnapshot;
  readonly engine: BusSimulationEngine;
  readonly dockVisible: boolean;
  readonly muted: boolean;
  readonly onToggleDock: () => void;
  readonly onToggleMute: () => void;
  readonly onTriggerHorn: () => void;
  readonly onOpenRadio: () => void;
  readonly onOpenPhotoMode: () => void;
  readonly onOpenHelpModal: () => void;
  readonly onReturnToHub: () => void;
}

const CAMERA_ORDER: readonly BusCameraMode[] = ['cab', 'exterior', 'curb_doors', 'junction_look', 'walk'];

export function BusPlayingHud({
  snapshot,
  engine,
  dockVisible,
  muted,
  onToggleDock,
  onToggleMute,
  onTriggerHorn,
  onOpenRadio,
  onOpenPhotoMode,
  onOpenHelpModal,
  onReturnToHub,
}: IBusPlayingHudProps) {
  const { tr } = useI18n();
  const nextSig = snapshot.nextTrafficSignal;
  const overSpeed = snapshot.speedKmh > snapshot.splineSample.speedLimitKmh + 2;
  const edgeFog = snapshot.cabinEnv.windshieldEdgeFog;
  const fogAlpha = Math.min(0.42, Number((edgeFog * 0.42).toFixed(2)));

  const cycleCamera = (): void => {
    const idx = CAMERA_ORDER.indexOf(snapshot.cameraMode);
    const next = CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
    engine.setCameraMode(next);
  };

  return (
    <div
      data-testid="bus-playing-hud"
      className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-4"
    >
      {snapshot.cameraMode === 'cab' && edgeFog > 0.05 && (
        <div
          aria-hidden="true"
          data-testid="bus-edge-frost-overlay"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(circle at 50% 45%, rgba(226,232,240,0) 64%, rgba(203,213,225,${fogAlpha}) 100%)`,
          }}
        />
      )}
      <div className="flex items-start justify-between gap-2">
        {/* Top-left compact telemetry */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-lg border border-slate-700/90 bg-[#080c15]/95 px-3 py-2 text-xs text-slate-100 min-w-0">
          <div className="flex items-center gap-2 border-r border-slate-800 pr-3">
            <span className="rounded bg-[#f5c71a] px-2 py-0.5 font-mono-tabular text-xs font-extrabold text-slate-950">
              {snapshot.selectedLine}
            </span>
            <div>
              <p className="font-mono-tabular text-[10px] uppercase text-slate-400">
                {snapshot.selectedVehicle === 'ikarus_280'
                  ? 'IKARUS 280'
                  : snapshot.selectedVehicle === 'solaris_urbino_18_diesel'
                    ? 'URBINO 18'
                    : 'URBINO 12'}{' '}
                · {tr('Następny', 'Next')} ({Math.max(0, snapshot.distanceToNextStopM).toFixed(0)} m) · {snapshot.clockLabel}
              </p>
              <p className="font-display text-xs font-bold text-slate-50 flex items-center gap-1.5">
                {tr(snapshot.nextStop.namePl, snapshot.nextStop.nameEn)}
                {snapshot.nextStop.isOnDemand && (
                  <span className="rounded bg-red-600 px-1.5 py-0.2 font-mono-tabular text-[9px] font-extrabold text-white">
                    {tr('NŻ', 'REQ')}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="border-r border-slate-800 pr-3 font-mono-tabular">
            <span className={`text-base font-extrabold ${overSpeed ? 'text-red-400' : 'text-slate-50'}`}>
              {snapshot.speedKmh.toFixed(1)}
            </span>{' '}
            <span className="text-[10px] text-slate-400">
              km/h (lim {snapshot.splineSample.speedLimitKmh}) ·{' '}
              {snapshot.selectedVehicle === 'ikarus_280' && snapshot.gear === 'D'
                ? `${snapshot.ikarusGear ?? 1}B (${snapshot.engineRpm} RPM)`
                : snapshot.selectedVehicle === 'solaris_urbino_18_diesel' && snapshot.gear === 'D'
                  ? `D${snapshot.zfGear} (${snapshot.engineRpm} RPM)`
                  : snapshot.gear}
            </span>
            {snapshot.absActive && (
              <span className="ml-1.5 rounded bg-red-600 px-1.5 py-0.2 text-[9px] font-extrabold text-white">
                ABS
              </span>
            )}
            {snapshot.curbImpactActive && (
              <span
                data-testid="bus-curb-impact-badge"
                className="ml-1.5 rounded bg-amber-500 px-1.5 py-0.2 text-[9px] font-extrabold text-slate-950"
              >
                {tr('KRAWĘŻNIK!', 'CURB HIT!')}
              </span>
            )}
            <p className="text-[10px] text-slate-400">
              {snapshot.projection.inBuspas
                ? tr('PAS: BUSPAS MZA', 'LANE: BUSPAS')
                : snapshot.projection.inStopBay
                  ? `${tr('ZATOCZKA · Krawężnik:', 'BAY · Curb:')} ${snapshot.projection.distanceToCurbM.toFixed(2)}m`
                  : tr('PAS OGÓLNY', 'GENERAL LANE')}
            </p>
          </div>

          <div className="border-r border-slate-800 pr-3 font-mono-tabular text-[11px]">
            {snapshot.selectedVehicle === 'solaris_urbino_18_diesel' || snapshot.selectedVehicle === 'ikarus_280' ? (
              <>
                <p className={snapshot.dieselRefuelingActive ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'}>
                  ON: {snapshot.dieselFuelPct.toFixed(1)}% · {snapshot.coolantTempC.toFixed(0)}°C
                </p>
                <p className={`text-[10px] ${snapshot.antiJackknifeActive ? 'text-red-400 font-bold' : 'text-slate-400'}`}>
                  {tr('Przegub:', 'Articulation:')} {snapshot.articulationAngleDeg.toFixed(1)}° · {snapshot.airPressureBar.toFixed(1)} bar
                </p>
              </>
            ) : (
              <>
                <p className={snapshot.fastChargingActive ? 'text-emerald-400 font-bold' : 'text-sky-300 font-bold'}>
                  SoC: {snapshot.batterySocPct.toFixed(1)}% ({snapshot.powerKw > 0 ? `+${snapshot.powerKw}` : snapshot.powerKw} kW)
                </p>
                <p className="text-[10px] text-slate-400">
                  Regen: +{snapshot.ecoRegenKwh.toFixed(2)} kWh · {snapshot.airPressureBar.toFixed(1)} bar
                </p>
              </>
            )}
          </div>

          <div className="border-r border-slate-800 pr-3 font-mono-tabular text-[11px]">
            <p className="text-cyan-300 font-bold">
              {snapshot.cabinEnv.cabinTempC.toFixed(1)}°C · {Math.round(snapshot.cabinEnv.passengerComfortPct)}%
            </p>
            <p className="text-[10px] text-slate-400">
              {snapshot.rushHour.isRushHour ? tr('SZCZYT MIEJSKI', 'RUSH HOUR') : tr('Komfort WTP', 'WTP Comfort')}
              {snapshot.endlessShift.enabled
                ? ` · 24H #${snapshot.endlessShift.completedHalfTrips} (${snapshot.endlessShift.shiftMultiplier.toFixed(2)}x)`
                : ''}
            </p>
          </div>

          {snapshot.onDemandState.mustStop && (
            <div
              data-testid="bus-nz-stop-alert"
              className="rounded border border-red-500 bg-red-600/90 px-2.5 py-1 font-mono-tabular text-[11px] font-extrabold text-white"
            >
              STOP – NA ŻĄDANIE!
            </div>
          )}

          {nextSig && (
            <div className="font-mono-tabular text-[11px]">
              <span className="text-slate-400">{tr('Sygnalizator:', 'Signal:')} </span>
              <strong
                className={
                  nextSig.phase === 'green'
                    ? 'text-emerald-400'
                    : nextSig.phase === 'red'
                      ? 'text-red-400'
                      : 'text-amber-300'
                }
              >
                {nextSig.phase.toUpperCase()}
              </strong>
              {nextSig.s2ArrowActive && <span className="ml-1 text-emerald-300">[S-2 ➔]</span>}
            </div>
          )}
        </div>

        {/* Top-right utility buttons + Onboard GPS OpenStreetMap */}
        <div className="ml-auto flex flex-col items-end gap-2 shrink-0">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              data-testid="bus-camera-btn"
              onClick={cycleCamera}
              className="cursor-pointer rounded-lg border border-slate-700 bg-[#080c15]/95 px-2 py-1.5 font-mono-tabular text-[11px] font-bold text-slate-100 hover:border-[#f5c71a] whitespace-nowrap"
            >
              {tr('Kamera [1-4/C]:', 'Cam [1-4/C]:')} {snapshot.cameraMode.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="cursor-pointer rounded-lg border border-slate-700 bg-[#080c15]/95 px-2 py-1.5 font-mono-tabular text-[11px] font-bold text-slate-200 hover:border-sky-400 whitespace-nowrap"
            >
              {muted ? tr('Audio: WYŁ [M]', 'Audio: OFF [M]') : tr('Audio: WŁ [M]', 'Audio: ON [M]')}
            </button>
            <button
              type="button"
              data-testid="bus-photo-mode-btn"
              onClick={onOpenPhotoMode}
              className="cursor-pointer rounded-lg border border-slate-700 bg-[#080c15]/95 px-2 py-1.5 font-mono-tabular text-[11px] font-bold text-sky-300 hover:border-sky-400 whitespace-nowrap"
            >
              {tr('Foto [F10]', 'Photo [F10]')}
            </button>
            <button
              type="button"
              data-testid="bus-help-modal-btn"
              onClick={onOpenHelpModal}
              className="cursor-pointer rounded-lg border border-slate-700 bg-[#080c15]/95 px-2 py-1.5 font-mono-tabular text-[11px] font-bold text-amber-300 hover:border-amber-400 whitespace-nowrap"
            >
              {tr('Pomoc [H]', 'Help [H]')}
            </button>
            <button
              type="button"
              data-testid="bus-toggle-dock-btn"
              onClick={onToggleDock}
              className="cursor-pointer rounded-lg border border-slate-700 bg-[#080c15]/95 px-2 py-1.5 font-mono-tabular text-[11px] font-bold text-slate-200 hover:border-sky-400 whitespace-nowrap"
            >
              {dockVisible ? tr('▾ Pulpit', '▾ Desk') : tr('▴ Pulpit', '▴ Desk')}
            </button>
            <button
              type="button"
              data-testid="bus-pause-btn"
              onClick={() => engine.togglePause()}
              className="cursor-pointer rounded-lg border border-slate-700 bg-[#080c15]/95 px-2 py-1.5 font-mono-tabular text-[11px] font-bold text-slate-200 hover:border-amber-400 whitespace-nowrap"
            >
              {tr('Pauza [Esc]', 'Pause [Esc]')}
            </button>
            <button
              type="button"
              data-testid="bus-hud-hub-btn"
              onClick={onReturnToHub}
              className="cursor-pointer rounded-lg border border-slate-700 bg-[#080c15]/95 px-2 py-1.5 font-mono-tabular text-[11px] font-bold text-[#f5c71a] hover:border-[#f5c71a] whitespace-nowrap"
            >
              Hub WTP
            </button>
          </div>

          <OsmCabinGpsWidget
            corridorId={snapshot.selectedLine === '179' ? 'line_179' : 'line_175'}
            sM={snapshot.sM}
            lateralOffsetM={snapshot.lateralOffsetM}
            headingYawRad={snapshot.busYawRad}
            nextStopName={tr(snapshot.nextStop.namePl, snapshot.nextStop.nameEn)}
            distanceToNextStopM={snapshot.distanceToNextStopM}
            lineCode={snapshot.selectedLine}
          />
        </div>
      </div>

      {/* Status banner */}
      {(snapshot.statusBannerPl || snapshot.canBoardAtStop) && (
        <div className="mx-auto max-w-2xl rounded-lg border border-[#f5c71a]/70 bg-[#080c15]/95 px-4 py-2 text-center font-mono-tabular text-xs font-bold text-[#f5c71a]">
          {snapshot.statusBannerPl
            ? tr(snapshot.statusBannerPl, snapshot.statusBannerEn ?? snapshot.statusBannerPl)
            : tr(
                `Strefa przystanku ${snapshot.nextStop.namePl} (krawężnik ${snapshot.projection.distanceToCurbM.toFixed(2)}m) — otwórz drzwi [D] oraz włącz przyklęk ECAS [K].`,
                `Stop zone ${snapshot.nextStop.nameEn} (curb ${snapshot.projection.distanceToCurbM.toFixed(2)}m) — open doors [D] and engage ECAS kneeling [K].`,
              )}
        </div>
      )}

      {dockVisible && (
        <BusDriverDock
          snapshot={snapshot}
          engine={engine}
          onTriggerHorn={onTriggerHorn}
          onOpenRadio={onOpenRadio}
        />
      )}
    </div>
  );
}
