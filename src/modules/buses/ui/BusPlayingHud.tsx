import { useState } from 'react';
import {
  getAcademyTrialById,
  OsmCabinGpsWidget,
  useI18n,
  WARSAW_PASSENGER_TRANSFER_HUBS,
  type IPassengerTransferOption,
} from '../../../core';
import { IncidentAlertBanner } from '../../../components/hud/IncidentAlertBanner';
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
  readonly onRepeatAnnouncement?: () => void;
  readonly onTriggerHorn: () => void;
  readonly onOpenRadio: () => void;
  readonly onOpenPhotoMode: () => void;
  readonly onOpenHelpModal: () => void;
  readonly onPassengerTransfer?: (opt: IPassengerTransferOption) => void;
  readonly onSyncSnapshot?: () => void;
  readonly onReturnToHub: () => void;
}

const CAMERA_ORDER: readonly BusCameraMode[] = ['cab', 'exterior', 'curb_doors', 'junction_look', 'cinematic', 'walk'];

export function BusPlayingHud({
  snapshot,
  engine,
  dockVisible,
  muted,
  onToggleDock,
  onToggleMute,
  onRepeatAnnouncement,
  onTriggerHorn,
  onOpenRadio,
  onOpenPhotoMode,
  onOpenHelpModal,
  onPassengerTransfer,
  onSyncSnapshot,
  onReturnToHub,
}: IBusPlayingHudProps) {
  const { tr } = useI18n();
  const [transferDrawerOpen, setTransferDrawerOpen] = useState<boolean>(false);
  const nextSig = snapshot.nextTrafficSignal;
  const overSpeed = snapshot.speedKmh > snapshot.splineSample.speedLimitKmh + 2;
  const edgeFog = snapshot.cabinEnv.windshieldEdgeFog;
  const fogAlpha = Math.min(0.42, Number((edgeFog * 0.42).toFixed(2)));
  const activeTrialSpec = snapshot.academyTrial.trialId
    ? getAcademyTrialById(snapshot.academyTrial.trialId)
    : undefined;
  const zlotMins = Math.floor(snapshot.nightGathering.countdownSec / 60);
  const zlotSecs = Math.floor(snapshot.nightGathering.countdownSec % 60);
  const zlotCountdownLabel = `${String(zlotMins).padStart(2, '0')}:${String(zlotSecs).padStart(2, '0')}`;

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
              {tr('Kamera [1-5/C]:', 'Cam [1-5/C]:')} {snapshot.cameraMode.toUpperCase()}
            </button>
            <button
              type="button"
              data-testid="bus-mute-btn"
              aria-pressed={muted}
              aria-label={muted ? tr('Włącz dźwięk [M]', 'Unmute audio [M]') : tr('Wycisz dźwięk [M]', 'Mute audio [M]')}
              title={muted ? tr('Włącz dźwięk [M]', 'Unmute audio [M]') : tr('Wycisz dźwięk [M]', 'Mute audio [M]')}
              onClick={onToggleMute}
              className={`cursor-pointer inline-flex items-center gap-1.5 rounded-lg border bg-[#080c15]/95 px-2.5 py-1.5 font-mono-tabular text-[11px] font-bold whitespace-nowrap transition-colors ${
                muted
                  ? 'border-rose-500/70 text-rose-300 hover:border-rose-400'
                  : 'border-slate-700 text-slate-200 hover:border-sky-400'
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
              <span>{muted ? tr('WYŁ [M]', 'MUTE [M]') : tr('WŁ [M]', 'ON [M]')}</span>
            </button>
            <button
              type="button"
              data-testid="bus-repeat-announcement-btn"
              title={tr('Powtórz zapowiedź przystanku [G]', 'Repeat stop announcement [G]')}
              onClick={onRepeatAnnouncement}
              className="cursor-pointer rounded-lg border border-amber-500/60 bg-[#080c15]/95 px-2.5 py-1.5 font-mono-tabular text-[11px] font-bold text-amber-300 hover:border-amber-400 whitespace-nowrap"
            >
              📢 {tr('Zapowiedź [G]', 'Announce [G]')}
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
            corridorId={
              snapshot.selectedLine === 'N37'
                ? 'line_n37'
                : snapshot.selectedLine === '179'
                  ? 'line_179'
                  : 'line_175'
            }
            sM={snapshot.sM}
            lateralOffsetM={snapshot.lateralOffsetM}
            headingYawRad={snapshot.busYawRad}
            nextStopName={tr(snapshot.nextStop.namePl, snapshot.nextStop.nameEn)}
            distanceToNextStopM={snapshot.distanceToNextStopM}
            lineCode={snapshot.selectedLine}
          />
        </div>
      </div>

      {/* Top-Center Special Mode Banners: Night N37 Zlot + MZA Academy Yard Exam (anchored above horizon so 3D gauges stay unobstructed) */}
      <div className="mx-auto mb-auto mt-1 flex w-full max-w-2xl flex-col items-center gap-1.5">
        {snapshot.selectedLine === 'N37' && (
          <div
            data-testid="bus-n37-zlot-banner"
            className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-lg border border-indigo-400/70 bg-[#070b1a]/95 px-4 py-1.5 font-mono-tabular text-xs text-indigo-100"
          >
            <span className="rounded bg-indigo-500 px-2 py-0.5 text-[10px] font-extrabold text-white">
              {tr('ZLOT NOCNY · DW. CENTRALNY', 'NIGHT GATHERING · CENTRAL ST.')}
            </span>
            <span>
              {tr('Odjazd', 'Departure')} <strong className="text-amber-300">{snapshot.nightGathering.targetClockLabel}</strong>
            </span>
            <span className="text-base font-extrabold text-[#f5c71a]">{zlotCountdownLabel}</span>
            <span className="text-[11px] text-slate-300">
              {snapshot.nightGathering.phase === 'departing_convoy'
                ? tr('KONWÓJ NOCNY RUSZA! (N31/N34/N35/N42/N88)', 'NIGHT CONVOY DEPARTING! (N31/N34/N35/N42/N88)')
                : snapshot.nightGathering.phase === 'boarding_zlot'
                  ? tr('Przesiadki na peronach 1–4 · Włącz lewy kierunkowskaz!', 'Transfers at bays 1–4 · Engage left blinker!')
                  : tr('Dojazd do Pętli Zlotowej (wszystkie pośrednie NŻ)', 'Approaching Zlot Hub (all intermediate stops NŻ)')}
            </span>
          </div>
        )}

        {snapshot.academyTrial.active && activeTrialSpec && (
          <div
            data-testid="bus-academy-exam-hud"
            className="pointer-events-auto w-full rounded-lg border border-emerald-400/80 bg-[#071512]/95 px-4 py-2.5 text-slate-100"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  {tr(activeTrialSpec.depotLabelPl, activeTrialSpec.depotLabelEn)} · {tr('EGZAMIN LICENCYJNY', 'LICENSE EXAM')}
                </p>
                <p className="font-display text-sm font-extrabold text-white">
                  {tr(activeTrialSpec.titlePl, activeTrialSpec.titleEn)}
                </p>
              </div>
              <div className="flex items-center gap-3 font-mono-tabular text-xs">
                <span className="rounded bg-slate-900 px-2 py-1 text-amber-300">
                  {tr('Pachołki:', 'Cones:')} {snapshot.academyTrial.coneStrikes}
                </span>
                <span className="rounded bg-emerald-500 px-2.5 py-1 font-extrabold text-slate-950">
                  {snapshot.academyTrial.scorePct}%
                </span>
              </div>
            </div>
            <p className="mt-1 font-mono-tabular text-xs text-emerald-200">
              {tr(snapshot.academyTrial.stepProgressLabelPl, snapshot.academyTrial.stepProgressLabelEn)}
            </p>
            {snapshot.academyTrial.status === 'passed' && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-700/60 pt-2">
                <span className="font-display text-xs font-extrabold text-emerald-300">
                  {tr(
                    `EGZAMIN ZDANY! Przyznano Licencję MZA (+${activeTrialSpec.xpReward} XP)`,
                    `EXAM PASSED! Official MZA License Granted (+${activeTrialSpec.xpReward} XP)`,
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => engine.returnToTitle()}
                  className="cursor-pointer rounded bg-emerald-400 px-3 py-1 font-mono-tabular text-[11px] font-extrabold text-slate-950"
                >
                  {tr('Wybierz kolejną próbę', 'Next Trial')}
                </button>
              </div>
            )}
          </div>
        )}

        <IncidentAlertBanner />

        {/* Status banner */}
        {(snapshot.statusBannerPl || snapshot.canBoardAtStop) && !snapshot.passengerMode.enabled && (
          <div className="rounded-lg border border-[#f5c71a]/70 bg-[#080c15]/95 px-4 py-2 text-center font-mono-tabular text-xs font-bold text-[#f5c71a]">
            {snapshot.statusBannerPl
              ? tr(snapshot.statusBannerPl, snapshot.statusBannerEn ?? snapshot.statusBannerPl)
              : tr(
                  `Strefa przystanku ${snapshot.nextStop.namePl} (krawężnik ${snapshot.projection.distanceToCurbM.toFixed(2)}m) — otwórz drzwi [D] oraz włącz przyklęk ECAS [K].`,
                  `Stop zone ${snapshot.nextStop.nameEn} (curb ${snapshot.projection.distanceToCurbM.toFixed(2)}m) — open doors [D] and engage ECAS kneeling [K].`,
                )}
          </div>
        )}
      </div>

      {snapshot.passengerMode.enabled ? (
        <div
          data-testid="bus-passenger-hud"
          className="pointer-events-auto mx-auto w-full max-w-3xl space-y-2 rounded-xl border border-sky-400/70 bg-[#080d19]/95 p-3 text-slate-100"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <div>
              <p className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-sky-400">
                {tr('TRYB PASAŻERA WTP · KIEROWCA AI MZA PROWADZI POJAZD', 'WTP PASSENGER MODE · MZA AI DRIVER OPERATING')}
              </p>
              <p className="font-display text-sm font-bold text-white">
                {snapshot.passengerMode.phase === 'waiting_at_stop'
                  ? tr(
                      `Czekasz na przystanku: ${snapshot.passengerMode.currentStopNamePl} — wsiądź do autobusu!`,
                      `Waiting at stop: ${snapshot.passengerMode.currentStopNameEn} — board the bus!`,
                    )
                  : tr(
                      `Podróż Linią ${snapshot.selectedLine} · Następny: ${snapshot.nextStop.namePl}${snapshot.nextStop.isOnDemand ? ' (NŻ)' : ''}`,
                      `Riding Line ${snapshot.selectedLine} · Next: ${snapshot.nextStop.nameEn}${snapshot.nextStop.isOnDemand ? ' (REQ)' : ''}`,
                    )}
              </p>
            </div>
            <div className="flex items-center gap-2 font-mono-tabular text-xs">
              <span
                data-testid="passenger-ticket-badge"
                className={`rounded px-2.5 py-1 font-extrabold ${
                  snapshot.passengerMode.ticketValidated
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-amber-400 text-slate-950'
                }`}
              >
                {snapshot.passengerMode.ticketValidated
                  ? tr('BILET SKASOWANY ✓', 'TICKET VALIDATED ✓')
                  : tr('SKASUJ BILET ZTM', 'VALIDATE ZTM TICKET')}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {snapshot.passengerMode.phase === 'waiting_at_stop' ? (
              <button
                type="button"
                data-testid="passenger-board-btn"
                onClick={() => {
                  engine.boardAsPassenger();
                  onSyncSnapshot?.();
                }}
                className="cursor-pointer rounded-lg bg-[#f5c71a] px-4 py-2 font-display text-xs font-extrabold uppercase text-slate-950 hover:bg-amber-300"
              >
                {tr('▶ Wsiądź do autobusu [E]', '▶ Board Bus [E]')}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  data-testid="passenger-validate-ticket-btn"
                  onClick={() => {
                    engine.validatePassengerTicket();
                    onSyncSnapshot?.();
                  }}
                  className={`cursor-pointer rounded-lg px-3.5 py-2 font-mono-tabular text-xs font-extrabold uppercase ${
                    snapshot.passengerMode.ticketValidated
                      ? 'border border-emerald-500 bg-emerald-500/20 text-emerald-300'
                      : 'bg-[#f5c71a] text-slate-950 hover:bg-amber-300'
                  }`}
                >
                  {snapshot.passengerMode.ticketValidated
                    ? tr('✓ Kasownik ZTM: OK', '✓ ZTM Validator: OK')
                    : tr('🎫 Skasuj bilet w żółtym kasowniku [E]', '🎫 Validate Ticket [E]')}
                </button>
                <button
                  type="button"
                  data-testid="passenger-stop-btn"
                  onClick={() => {
                    engine.pressPassengerStop();
                    onSyncSnapshot?.();
                  }}
                  className={`cursor-pointer rounded-lg px-3.5 py-2 font-mono-tabular text-xs font-extrabold uppercase ${
                    snapshot.passengerMode.stopButtonPressed
                      ? 'bg-red-600 text-white ring-2 ring-red-300'
                      : 'border border-red-500/80 bg-red-600/20 text-red-200 hover:bg-red-600/40'
                  }`}
                >
                  {snapshot.passengerMode.stopButtonPressed
                    ? tr('● STOP ZGŁOSZONY (NŻ)', '● STOP REQUESTED (REQ)')
                    : tr('Przycisk STOP na poręczy [Spacja]', 'Handrail STOP Button [Space]')}
                </button>
                <button
                  type="button"
                  data-testid="passenger-seat-btn"
                  onClick={() => {
                    engine.cyclePassengerSeatView();
                    onSyncSnapshot?.();
                  }}
                  className="cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono-tabular text-xs font-bold text-slate-200 hover:border-sky-400"
                >
                  {tr(`Miejsce #${snapshot.passengerMode.seatIndex + 1} [V]`, `Seat #${snapshot.passengerMode.seatIndex + 1} [V]`)}
                </button>
                <button
                  type="button"
                  data-testid="passenger-transfer-toggle-btn"
                  onClick={() => setTransferDrawerOpen((prev) => !prev)}
                  className="ml-auto cursor-pointer rounded-lg border border-sky-500/80 bg-sky-500/15 px-3 py-2 font-mono-tabular text-xs font-bold text-sky-200 hover:bg-sky-500/25"
                >
                  {tr('⇄ Wysiądź i Przesiadka WTP', '⇄ Alight & WTP Transfer')}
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
                  data-testid={`transfer-${hub.id}`}
                  onClick={() => {
                    engine.alightAsPassenger();
                    onPassengerTransfer?.(hub);
                  }}
                  className="cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-left hover:border-[#f5c71a]"
                >
                  <p className="font-mono-tabular text-[10px] font-bold uppercase text-[#f5c71a]">
                    {tr(hub.hubNamePl, hub.hubNameEn)}
                  </p>
                  <p className="font-display text-xs font-bold text-slate-100">
                    {tr(hub.labelPl, hub.labelEn)}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        dockVisible && (
          <BusDriverDock
            snapshot={snapshot}
            engine={engine}
            onTriggerHorn={onTriggerHorn}
            onOpenRadio={onOpenRadio}
          />
        )
      )}
    </div>
  );
}
