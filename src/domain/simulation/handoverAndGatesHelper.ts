import { resolveHandoverStationIndex, type StartupModeId } from '../crewHandoverSystem';
import { buildLiveTimeOfDaySpec } from '../liveWarsawClock';
import type { TcmsCarIsolationKind } from '../tcmsSystem';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';

export function applyStartupModeConfig(
  state: ISimulationState,
  sys: ISimulationSystems,
  mode: StartupModeId,
): void {
  state.startupMode = mode;
  state.coldDarkStart = mode === 'cold_dark';
  if (mode === 'cold_dark') {
    if (state.line.hasSurfaceStart) {
      state.depotHallStart = true;
    }
    sys.coldDark.setEnabled(true);
    sys.crewHandover.reset();
    return;
  }

  sys.coldDark.setEnabled(false);
  if (mode === 'platform_handover') {
    state.depotHallStart = false;
  } else {
    sys.crewHandover.reset();
  }
}

export function applyCrewHandoverOnSessionStart(
  state: ISimulationState,
  sys: ISimulationSystems,
): void {
  const handoverEligible =
    state.startupMode === 'platform_handover' &&
    (state.gameMode === 'duty' || state.gameMode === 'full_shift');

  if (!handoverEligible) {
    sys.crewHandover.reset();
    return;
  }

  const junctionIdx = resolveHandoverStationIndex(state.stations);
  const station = state.stations[junctionIdx] ?? state.stations[0];
  if (!station) {
    sys.crewHandover.reset();
    return;
  }

  state.stationIndex = junctionIdx;
  state.depotHallStart = false;
  state.kinematics = {
    ...state.kinematics,
    positionM: station.distanceM,
    speedMs: 0,
    speedKmh: 0,
    throttle: 0,
    serviceBrake: 0.45,
    emergencyBrake: false,
  };
  state.doorState = 'open';
  state.openDoorSide = station.platformSide ?? 'left';
  state.boardingCompleted = true;
  state.stopAwarded = true;
  sys.coldDark.reset(false);
  sys.lighting.reset('low');
  sys.crewHandover.start({
    enabled: true,
    trainModelId: state.trainModel.id,
    stationName: station.name,
  });
  sys.feedback.push(
    `Przejęcie służby na peronie: ${station.name} (strefa W4) — oczekiwanie na wjazd pociągu`,
    0,
    'neutral',
  );
}

export function executeBoardHandoverCab(state: ISimulationState, sys: ISimulationSystems): boolean {
  const boarded = sys.crewHandover.boardCab();
  if (!boarded) {
    return false;
  }
  state.cameraMode = 'cab';
  sys.feedback.push(
    'Wszedłeś do ciepłej kabiny! Sprawdź Elektroniczną Książkę Pojazdu i podpisz odbiór.',
    0,
    'success',
  );
  return true;
}

export function executeSignHandoverLogbook(state: ISimulationState, sys: ISimulationSystems): boolean {
  const signed = sys.crewHandover.signLogbook();
  if (!signed) {
    return false;
  }
  state.score += 120;
  state.pendingLiveDispatchAckChime = true;
  sys.schedule.addAuthorizedHoldSec?.(sys.crewHandover.getSnapshot().scheduleGraceSec);
  sys.feedback.push(
    'Książka Pojazdu podpisana (+120 pkt)! Służba przejęta — zamknij drzwi [Q/E] i ruszaj bez opóźnienia!',
    120,
    'success',
  );
  return true;
}

export function applyLiveWarsawClockConfig(
  state: ISimulationState,
  sys: ISimulationSystems,
  enabled: boolean,
  now: Date = new Date(),
): void {
  state.liveWarsawClock = enabled;
  if (!enabled) {
    state.liveWarsawClockSpec = null;
    return;
  }
  const { timeOfDay, liveClock } = buildLiveTimeOfDaySpec(now);
  state.timeOfDay = timeOfDay;
  state.timeOfDayConfigured = true;
  state.liveWarsawClockSpec = liveClock;
  state.activeScheduleStartClockSec = liveClock.startClockSec;
  sys.schedule.configure?.(liveClock.startClockSec, timeOfDay.boardingDurationSec);
  sys.traffic.setSpawnIntervalRange?.(liveClock.trafficSpawnMinSec, liveClock.trafficSpawnMaxSec);
}

export function executeToggleTcmsCarIsolation(
  state: ISimulationState,
  sys: ISimulationSystems,
  carNumber: number,
  kind: TcmsCarIsolationKind,
): boolean {
  const outcome = sys.tcms.toggleCarIsolation(carNumber, kind);
  if (!outcome.changed) {
    return false;
  }
  if (outcome.faultCleared) {
    if (kind === 'doors') {
      sys.incidents.clearDoorFault?.();
      state.doorFaultsResolvedCount += 1;
    }
    state.score += outcome.bonusPoints;
    state.pendingTcmsResolvedChime = true;
  }
  sys.feedback.push(
    outcome.messagePl,
    outcome.bonusPoints,
    outcome.faultCleared ? 'success' : outcome.nowIsolated ? 'warning' : 'neutral',
  );
  return true;
}

export function executeToggleCouplerCamera(state: ISimulationState, sys: ISimulationSystems): boolean {
  const active = sys.rescueTowing.toggleCouplerCamera();
  if (active) {
    sys.equipmentCabinet.setCabinetView(false);
    state.cameraNotice = {
      id: state.cameraNoticeId,
      label: 'Kamera Sprzęgu Scharfenberga [8]',
      remainingSec: 2.5,
    };
    state.cameraNoticeId += 1;
  } else {
    state.cameraNotice = {
      id: state.cameraNoticeId,
      label: 'Powrót do kabiny maszynisty',
      remainingSec: 2.0,
    };
    state.cameraNoticeId += 1;
  }
  return active;
}

export function executeTriggerHermeticGateTest(
  state: ISimulationState,
  sys: ISimulationSystems,
): boolean {
  const triggered = sys.hermeticGates.triggerTest(state.kinematics.positionM);
  if (!triggered) {
    sys.feedback.push(
      'Wrota Hermetyczne występują wyłącznie na odcinku linii M1 (Kabaty – Politechnika).',
      0,
      'warning',
    );
    return false;
  }
  const snap = sys.hermeticGates.getSnapshot();
  sys.feedback.push(
    `TEST WRÓT HERMETYCZNYCH: ${snap.activeGateLabelPl} — zamykanie hydrauliczne, zachowaj odstęp!`,
    0,
    'warning',
  );
  return true;
}

export function stepHandoverAndHermeticSubsystems(
  state: ISimulationState,
  sys: ISimulationSystems,
  dtSec: number,
): {
  readonly hermeticHydraulicsPulse: boolean;
  readonly pneumaticCouplerHiss: boolean;
} {
  const prevHydraulics = sys.hermeticGates.getSnapshot().hydraulicsAudioActive;
  sys.crewHandover.step(dtSec);
  sys.hermeticGates.step(dtSec, state.kinematics.positionM);

  const nextHydraulics = sys.hermeticGates.getSnapshot().hydraulicsAudioActive;
  const hermeticHydraulicsPulse = nextHydraulics && !prevHydraulics;

  const pneumaticCouplerHiss = state.pendingPneumaticCouplerHiss;
  state.pendingPneumaticCouplerHiss = false;

  // Auto-trigger a Hermetic Gate test once during Night Service on M1 when approaching the first bulkhead
  if (
    !state.nightHermeticAutoTriggered &&
    sys.nightInspection.getState().active &&
    sys.hermeticGates.getSnapshot().equippedOnLine
  ) {
    const firstGate = sys.hermeticGates.getSnapshot().gates[0];
    if (firstGate && state.kinematics.positionM >= firstGate.distanceM - 220) {
      state.nightHermeticAutoTriggered = true;
      executeTriggerHermeticGateTest(state, sys);
    }
  }

  return { hermeticHydraulicsPulse, pneumaticCouplerHiss };
}
