import type { CabRadioActionId, CabRadioChannelId } from '../cabRadioCatalog';
import { computeDepotZoneState } from '../depotHallSystem';
import { getStationPlatformSide } from '../trackGeometry';
import type { IWalkAroundContext, IWalkAroundMoveInput, IWalkInteractOutcome, WalkInteractableId, WalkSurfaceType } from '../walkAroundTypes';
import type { ISimulationCommandHandler } from './simulationCommandHandler';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';
import { buildNextSignalProgress, buildStationProgress } from './simulationHelpers';

export interface IWalkRadioStepOutput {
  readonly footstepSurface: WalkSurfaceType | null;
  readonly radioSquelchClick: boolean;
  readonly inspectionCheckChime: boolean;
}

export function buildWalkAroundContext(state: ISimulationState, sys: ISimulationSystems): IWalkAroundContext {
  const posM = state.kinematics.positionM;
  const progress = buildStationProgress(state);
  let nearest = progress.station;
  let nearestDistM = Math.abs(progress.distanceToTargetM);
  for (const st of state.stations) {
    const d = Math.abs(st.distanceM - posM);
    if (d < nearestDistM) { nearest = st; nearestDistM = d; }
  }
  const depotEnabled = state.depotHallStart || (state.gameMode === 'full_shift' && state.line.hasSurfaceStart);
  const depotZone = computeDepotZoneState(posM, state.kinematics.speedKmh, state.alignment.hasSurfaceStart, depotEnabled);
  const turnaround = sys.turnaround.getState(posM);
  return {
    phase: state.phase,
    gameMode: state.gameMode,
    trainModelId: state.trainModel.id,
    speedKmh: state.kinematics.speedKmh,
    positionM: posM,
    hasSurfaceStart: state.alignment.hasSurfaceStart,
    inDepotArea: depotZone.inHall || depotZone.inTurnout || depotZone.inWashZone,
    distanceToStationM: nearestDistM,
    platformSide: getStationPlatformSide(nearest),
    doorState: state.doorState,
    turnaroundPhase: turnaround.phase,
    turnaroundStep1Secured: turnaround.procedure?.step1Complete ?? true,
    coldDarkEnabled: sys.coldDark.getState().enabled,
  };
}

export function isWaitingAtRedSignal(state: ISimulationState, sys: ISimulationSystems): boolean {
  if (state.kinematics.speedKmh > 2.0 || state.doorState === 'open') return false;
  const next = buildNextSignalProgress(state, sys);
  return next !== null && next.signal.aspect === 'red' && next.distanceAheadM >= -8 && next.distanceAheadM <= 190;
}

export function executeToggleWalkAround(state: ISimulationState, sys: ISimulationSystems): boolean {
  const ctx = buildWalkAroundContext(state, sys);
  const current = sys.walkAround.getState(ctx);
  if (current.active) {
    sys.walkAround.exit();
    sys.feedback.push('Powrót do kabiny maszynisty', 0, 'neutral');
    return false;
  }
  const entered = sys.walkAround.enter(ctx);
  if (!entered) {
    sys.feedback.push('Tryb pieszy [C] dostępny na postoju (0 km/h) w STP Kabaty, na stacji lub torze odstawczym', 0, 'warning');
    return false;
  }
  sys.feedback.push('Tryb Pieszy FPP aktywny — WSAD ruch, mysz rozglądanie, [E] interakcja, [C] powrót', 0, 'neutral');
  return true;
}

export function executeWalkAroundInteract(
  state: ISimulationState, sys: ISimulationSystems, commands: ISimulationCommandHandler, explicitTarget?: WalkInteractableId,
): IWalkInteractOutcome {
  const ctx = buildWalkAroundContext(state, sys);
  const outcome = sys.walkAround.interact(ctx, explicitTarget);
  if (outcome.action === 'inspected') {
    if (outcome.bonusPoints) state.score += outcome.bonusPoints;
    state.pendingInspectionChime = true;
    if (outcome.feedbackPl) sys.feedback.push(outcome.feedbackPl, outcome.bonusPoints ?? 0, 'success');
  } else if (outcome.action === 'board_front_cab') {
    if (outcome.feedbackPl) sys.feedback.push(outcome.feedbackPl, 0, 'neutral');
  } else if (outcome.action === 'board_rear_cab') {
    const marked = sys.turnaround.markWalkAroundCabTransfer?.() ?? false;
    if (marked) {
      const bonus = outcome.bonusPoints ?? 50;
      state.score += bonus;
      state.pendingCabSwitchChime = true;
      if (outcome.feedbackPl) sys.feedback.push(outcome.feedbackPl, bonus, 'success');
    } else {
      commands.beginCabSwitch(state, sys);
      if (outcome.feedbackPl) sys.feedback.push(outcome.feedbackPl, 25, 'success');
      state.score += 25;
    }
  } else if (outcome.action === 'none' && outcome.feedbackPl) {
    sys.feedback.push(outcome.feedbackPl, 0, 'warning');
  }
  return outcome;
}

export function executeSetCabRadioChannel(state: ISimulationState, sys: ISimulationSystems, channel: CabRadioChannelId): boolean {
  const changed = sys.cabRadio.setChannel(channel);
  if (changed) state.pendingRadioSquelch = true;
  return changed;
}

export function executeTransmitCabRadio(
  state: ISimulationState, sys: ISimulationSystems, commands: ISimulationCommandHandler, actionId: CabRadioActionId,
): boolean {
  const hasDispatch = sys.radio.getState().active;
  const res = sys.cabRadio.transmit(actionId, hasDispatch);
  if (!res.accepted) return false;
  state.pendingRadioSquelch = true;
  if (res.bonusPoints > 0) state.score += res.bonusPoints;
  if (res.acknowledgeActiveDispatch) {
    const ackRes = sys.radio.step(state.stationIndex, state.kinematics.positionM, state.kinematics.speedKmh, true, 0);
    if (ackRes.acknowledgedNow) state.score += ackRes.bonusPoints;
  }
  if (actionId === 'ch1_confirm_dispatch' || actionId === 'ch2_confirm_dispatch') {
    const ord = sys.liveDispatcher.getState();
    if (ord.active && !ord.confirmed) {
      commands.confirmLiveDispatchOrder(state, sys);
    }
  }
  if ((actionId === 'ch1_request_departure' || actionId === 'ch2_request_departure') && sys.turnaround.markRadioDepartureReported?.()) {
    state.score += 20;
  }
  if (res.paAnnouncementId) {
    commands.triggerPaAnnouncement(state, sys, res.paAnnouncementId);
  } else {
    sys.feedback.push(res.feedbackPl, res.bonusPoints, 'success');
  }
  return true;
}

export function stepWalkAroundAndRadio(
  state: ISimulationState, sys: ISimulationSystems, move: IWalkAroundMoveInput, dtSec: number,
): IWalkRadioStepOutput {
  const ctx = buildWalkAroundContext(state, sys);
  const walkStep = sys.walkAround.step(move, ctx, dtSec);
  sys.cabRadio.step(dtSec, isWaitingAtRedSignal(state, sys));
  const radioSquelchClick = state.pendingRadioSquelch;
  const inspectionCheckChime = state.pendingInspectionChime;
  state.pendingRadioSquelch = false;
  state.pendingInspectionChime = false;
  return {
    footstepSurface: walkStep.footstepTriggered ? walkStep.surfaceType : null,
    radioSquelchClick,
    inspectionCheckChime,
  };
}
