import type { CabRadioActionId, CabRadioChannelId } from '../cabRadioCatalog';
import { computeDepotZoneState } from '../depotHallSystem';
import type { StationDutyTaskKind } from '../stationDutyCatalog';
import { getStationPlatformLayout, getStationPlatformSide } from '../trackGeometry';
import type { TunnelInterventionKind } from '../tunnelInterventionSystem';
import type {
  IWalkAroundContext,
  IWalkAroundMoveInput,
  IWalkInteractOutcome,
  SomInteractableId,
  TunnelInteractableId,
  WalkInteractableId,
  WalkSurfaceType,
} from '../walkAroundTypes';
import type { ISimulationCommandHandler } from './simulationCommandHandler';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';
import { buildNextSignalProgress, buildStationProgress } from './simulationHelpers';

export interface IWalkRadioStepOutput {
  readonly footstepSurface: WalkSurfaceType | null;
  readonly radioSquelchClick: boolean;
  readonly inspectionCheckChime: boolean;
  readonly flashlightToggleClick: boolean;
  readonly somTaskChime: boolean;
}

function mapTunnelKindToInteractable(kind: TunnelInterventionKind | null): TunnelInteractableId | null {
  if (kind === 'brake_valve_car3') return 'tunnel_valve';
  if (kind === 'collector_shoe_bogie') return 'tunnel_shoe';
  if (kind === 'track_obstacle') return 'tunnel_obstacle';
  return null;
}

function mapInteractableToTunnelKind(id: TunnelInteractableId): TunnelInterventionKind {
  if (id === 'tunnel_valve') return 'brake_valve_car3';
  if (id === 'tunnel_shoe') return 'collector_shoe_bogie';
  return 'track_obstacle';
}

function mapSomKindToInteractable(kind: StationDutyTaskKind | null): SomInteractableId | null {
  if (kind === 'escalator_reset') return 'som_escalator';
  if (kind === 'sos_phone') return 'som_sos';
  if (kind === 'unattended_luggage') return 'som_luggage';
  if (kind === 'aed_psd_check') return 'som_aed';
  return null;
}

function mapInteractableToSomKind(id: SomInteractableId): StationDutyTaskKind {
  if (id === 'som_escalator') return 'escalator_reset';
  if (id === 'som_sos') return 'sos_phone';
  if (id === 'som_luggage') return 'unattended_luggage';
  return 'aed_psd_check';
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
  const tunnelInt = sys.tunnelIntervention.getState();
  const somDuty = sys.stationDuty.getState();
  const paxFreeRoam = sys.passengerFreeRoam.getState();
  const brakeSecured =
    state.kinematics.speedKmh <= 0.35 &&
    (state.kinematics.serviceBrake >= 0.05 || state.kinematics.emergencyBrake || state.leverTarget <= 0.01);
  return {
    phase: state.phase,
    gameMode: state.gameMode,
    trainModelId: state.trainModel.id,
    speedKmh: state.kinematics.speedKmh,
    positionM: posM,
    hasSurfaceStart: state.alignment.hasSurfaceStart,
    inDepotArea: depotZone.inHall || depotZone.inTurnout || depotZone.inWashZone,
    distanceToStationM: nearestDistM,
    nearestStationDistanceM: nearest.distanceM,
    platformLayout: getStationPlatformLayout(nearest),
    passengerPlatformRoamActive: state.gameMode === 'passenger' && paxFreeRoam.subMode === 'platform_roam',
    platformSide: somDuty.active ? somDuty.platformSide : getStationPlatformSide(nearest),
    doorState: state.doorState,
    turnaroundPhase: turnaround.phase,
    turnaroundStep1Secured: turnaround.procedure?.step1Complete ?? true,
    coldDarkEnabled: sys.coldDark.getState().enabled,
    parkingBrakeSecured: brakeSecured,
    tunnelInterventionActive: tunnelInt.active,
    tunnelTargetId: mapTunnelKindToInteractable(tunnelInt.kind),
    tunnelTargetLocalX: tunnelInt.targetLocalX,
    tunnelTargetLocalZ: tunnelInt.targetLocalZ,
    tunnelVestEquipped: tunnelInt.vestEquipped,
    somTargetId: somDuty.active ? mapSomKindToInteractable(somDuty.activeTaskKind) : null,
    somTargetLocalX: somDuty.targetLocalX,
    somTargetLocalZ: somDuty.targetLocalZ,
  };
}

export function isWaitingAtRedSignal(state: ISimulationState, sys: ISimulationSystems): boolean {
  if (state.kinematics.speedKmh > 2.0 || state.doorState === 'open') return false;
  const next = buildNextSignalProgress(state, sys);
  return next !== null && next.signal.aspect === 'red' && next.distanceAheadM >= -8 && next.distanceAheadM <= 190;
}

export function executeToggleWalkAround(state: ISimulationState, sys: ISimulationSystems): boolean {
  if (state.gameMode === 'station_duty') {
    return true;
  }
  const ctx = buildWalkAroundContext(state, sys);
  const current = sys.walkAround.getState(ctx);
  if (current.active) {
    sys.walkAround.exit();
    sys.feedback.push('Powrót do kabiny maszynisty', 0, 'neutral');
    return false;
  }
  const entered = sys.walkAround.enter(ctx);
  if (!entered) {
    sys.feedback.push('Tryb pieszy [C] dostępny na postoju (0 km/h) z zabezpieczonym hamulcem', 0, 'warning');
    return false;
  }
  const nextState = sys.walkAround.getState(ctx);
  if (nextState.location === 'tunnel') {
    sys.feedback.push(
      'Wyjście na kładkę ewakuacyjną w tunelu — włącz latarkę [F], WSAD ruch, [E] interakcja, [C] powrót do kabiny',
      0,
      'neutral',
    );
  } else {
    sys.feedback.push('Tryb Pieszy FPP aktywny — WSAD ruch, [F] latarka, [E] interakcja, [C] powrót', 0, 'neutral');
  }
  return true;
}

export function executeToggleFlashlight(state: ISimulationState, sys: ISimulationSystems): boolean {
  const ctx = buildWalkAroundContext(state, sys);
  const current = sys.walkAround.getState(ctx);
  if (!current.active) return false;
  const nowOn = sys.walkAround.toggleFlashlight();
  state.pendingFlashlightClick = true;
  sys.feedback.push(nowOn ? 'Latarka FPP: WŁĄCZONA [F]' : 'Latarka FPP: WYŁĄCZONA [F]', 0, 'neutral');
  return nowOn;
}

export function executeWalkAroundInteract(
  state: ISimulationState, sys: ISimulationSystems, commands: ISimulationCommandHandler, explicitTarget?: WalkInteractableId,
): IWalkInteractOutcome {
  const ctx = buildWalkAroundContext(state, sys);
  const outcome = sys.walkAround.interact(ctx, explicitTarget);
  if (outcome.action === 'tunnel_repair' && outcome.tunnelTargetId) {
    const res = sys.tunnelIntervention.performFieldRepair(mapInteractableToTunnelKind(outcome.tunnelTargetId));
    if (res.accepted) {
      state.score += res.bonusPoints;
      state.pendingInspectionChime = true;
      if (res.feedbackPl) sys.feedback.push(res.feedbackPl, res.bonusPoints, 'success');
    }
    return outcome;
  }
  if (outcome.action === 'som_interact' && outcome.somTargetId) {
    const res = sys.stationDuty.interactWithTask(mapInteractableToSomKind(outcome.somTargetId));
    if (res.accepted) {
      state.score += res.scoreDelta;
      state.pendingSomTaskChime = true;
      if (res.feedbackPl) sys.feedback.push(res.feedbackPl, res.scoreDelta, 'success');
    } else if (res.feedbackPl) {
      sys.feedback.push(res.feedbackPl, 0, 'warning');
    }
    return outcome;
  }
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
  if (actionId === 'ch1_request_750v_cutoff_evac' || actionId === 'ch2_request_750v_cutoff_evac') {
    const eRes = sys.intercomEvac.requestOcc750vCutoff();
    if (eRes.accepted) {
      state.score += 120;
      sys.feedback.push(eRes.messagePl, 120, 'success');
      return true;
    }
    sys.feedback.push(eRes.messagePl, 0, 'warning');
    return true;
  }
  if (actionId === 'ch3_open_depot_gates' || actionId === 'ch3_report_wash') {
    const opened = sys.depotLatheWash.requestOpenGatesViaRadio();
    sys.feedback.push(
      opened
        ? 'Kanał 3 (STP): Bramy segmentowe hali i myjni 3D otwierają się...'
        : 'Kanał 3 (STP): Bramy segmentowe hali i myjni są otwarte.',
      res.bonusPoints,
      'success',
    );
    return true;
  }
  if (actionId === 'ch4_pa_tunnel_evacuation') {
    sys.intercomEvac.markEvacuationPaBroadcasted();
  }
  if (actionId === 'ch1_report_tunnel_exit' || actionId === 'ch2_report_tunnel_exit') {
    const tRes = sys.tunnelIntervention.reportExitToDispatcher();
    if (tRes.accepted) {
      state.score += tRes.bonusPoints;
      if (tRes.feedbackPl) sys.feedback.push(tRes.feedbackPl, tRes.bonusPoints, 'success');
      return true;
    }
  }
  if (actionId === 'som_report_luggage_occ') {
    const sRes = sys.stationDuty.reportLuggageToOcc();
    if (sRes.accepted) {
      state.score += sRes.scoreDelta;
      state.pendingSomTaskChime = true;
      if (sRes.feedbackPl) sys.feedback.push(sRes.feedbackPl, sRes.scoreDelta, 'success');
      return true;
    }
    if (sRes.feedbackPl) {
      sys.feedback.push(sRes.feedbackPl, 0, 'warning');
      return true;
    }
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
  const flashlightToggleClick = state.pendingFlashlightClick;
  const somTaskChime = state.pendingSomTaskChime;
  state.pendingRadioSquelch = false;
  state.pendingInspectionChime = false;
  state.pendingFlashlightClick = false;
  state.pendingSomTaskChime = false;
  return {
    footstepSurface: walkStep.footstepTriggered ? walkStep.surfaceType : null,
    radioSquelchClick,
    inspectionCheckChime,
    flashlightToggleClick,
    somTaskChime,
  };
}
