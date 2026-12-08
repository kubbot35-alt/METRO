import type { IControlInput } from '../../domain/types';
import { canEnableAtoForMode, canEnableAtoForTrainAndMode, type IAtoContext } from '../systems/atoSystem';
import { getStationPlatformSide } from '../tracks/trackGeometry';
import type { ISimulationState, ISimulationSystems } from './runtimeContracts';
import {
  buildNextSignalProgress,
  buildStationProgress,
  canToggleDoorsNow,
  computeEffectiveSpeedLimit,
  shouldSkipPassengerStations,
} from './simulationHelpers';

export interface IAtoInputResolver {
  resolveEffectiveInput(state: ISimulationState, sys: ISimulationSystems, input: IControlInput): IControlInput;
}

function hasManualLeverTakeover(input: IControlInput): boolean {
  return Boolean(
    input.throttleUp ||
      input.throttleDown ||
      input.serviceBrake ||
      input.emergencyBrakePressed ||
      (input.manualLeverAxis !== undefined && input.manualLeverAxis !== null),
  );
}

function buildAtoStationDoorContext(state: ISimulationState, sys: ISimulationSystems) {
  const progress = buildStationProgress(state);
  return {
    currentStation: progress,
    expectedPlatformSide: getStationPlatformSide(progress.station),
    doorState: state.doorState,
    openDoorSide: state.openDoorSide,
    canToggleDoors: canToggleDoorsNow(state, progress),
    boardingCompletedForCurrent: state.boardingCompleted,
    doorFaultPhase: sys.incidents.getDoorFaultState().phase,
    czuwakActive: sys.incidents.getCzuwakState().active,
    radioActive: sys.radio.getState().active,
  };
}

function buildAtoContext(state: ISimulationState, sys: ISimulationSystems): IAtoContext {
  const posM = state.kinematics.positionM;
  const trackSample = state.alignment.sample(posM);
  const upcomingCurve = state.alignment.getUpcomingCurveLimit(posM, 180);
  const weatherState = sys.weather.getState();
  const dz = sys.deadZones.getState();
  return {
    speedKmh: state.kinematics.speedKmh,
    speedLimitKmh: computeEffectiveSpeedLimit(state, sys),
    gradePercent: trackSample.gradePercent,
    nextSignal: buildNextSignalProgress(state, sys),
    upcomingCurveLimitKmh: upcomingCurve?.limitKmh ?? null,
    upcomingCurveDistanceM: upcomingCurve?.distanceAheadM ?? null,
    upcomingTrackworkDistanceM: sys.incidents.getUpcomingTrackworkDistance(posM),
    activeTrackworkZone: sys.incidents.getActiveTrackworkZone(posM),
    headlightsOn: sys.lighting.getState().headlightMode !== 'off',
    rainIntensity: weatherState.rainIntensity,
    wipersOn: weatherState.wipersOn,
    skipStations: shouldSkipPassengerStations(state),
    isEveningOrTunnel: state.timeOfDay.id !== 'rush' || trackSample.outdoorBlend < 0.35,
    inDeadZone: dz.activeZone !== null,
    upcomingDeadZoneDistanceM: dz.upcomingDistanceM,
    supervisedMode: !canEnableAtoForMode(state.gameMode),
    ...buildAtoStationDoorContext(state, sys),
  };
}

function buildAtoControlInput(
  cmd: ReturnType<ISimulationSystems['ato']['computeControl']>,
  input: IControlInput,
  autoSander: boolean,
): IControlInput {
  return {
    throttleUp: false,
    throttleDown: false,
    serviceBrake: false,
    manualLeverAxis: cmd.leverAxis,
    emergencyBrakePressed: input.emergencyBrakePressed,
    toggleDoorsPressed: false,
    toggleDoorsLeftPressed: Boolean(input.toggleDoorsLeftPressed) || cmd.toggleDoorsLeft,
    toggleDoorsRightPressed: Boolean(input.toggleDoorsRightPressed) || cmd.toggleDoorsRight,
    toggleHeadlightsPressed: Boolean(input.toggleHeadlightsPressed) || cmd.toggleHeadlights,
    toggleCabLightPressed: input.toggleCabLightPressed,
    toggleSunVisorPressed: input.toggleSunVisorPressed,
    toggleWipersPressed: Boolean(input.toggleWipersPressed) || cmd.toggleWipers,
    acknowledgeCzuwakPressed: Boolean(input.acknowledgeCzuwakPressed) || cmd.acknowledgeCzuwak,
    acknowledgeRadioPressed: Boolean(input.acknowledgeRadioPressed) || cmd.acknowledgeRadio,
    cycleCameraPressed: input.cycleCameraPressed,
    hornActive: input.hornActive,
    sanderActive: Boolean(input.sanderActive) || autoSander,
  };
}

function checkSupervisedAtoDisengage(
  state: ISimulationState,
  sys: ISimulationSystems,
  input: IControlInput,
): boolean {
  if (hasManualLeverTakeover(input)) {
    state.atoEnabled = false;
    state.atoStatus = 'off';
    sys.feedback.push('ATO rozłączone — przejęto ręczne sterowanie nastawnikiem', 0, 'warning', 3.4);
    return true;
  }
  if (canEnableAtoForMode(state.gameMode)) return false;
  const nextSig = buildNextSignalProgress(state, sys);
  const szActive = Boolean(nextSig?.signal.substituteAuthorized && nextSig.distanceAheadM <= 90);
  if (sys.tcms.getState().activeFault !== 'none' || state.kinematics.emergencyBrake || szActive) {
    state.atoEnabled = false;
    state.atoStatus = 'off';
    sys.feedback.push('ATO rozłączone (Usterka / Sz / Hamowanie nagłe) — przejmij nastawnik!', 0, 'danger', 4.0);
    return true;
  }
  return false;
}

function applyCruiseControlIfActive(
  state: ISimulationState,
  sys: ISimulationSystems,
  input: IControlInput,
): IControlInput {
  if (input.serviceBrake || input.emergencyBrakePressed) {
    sys.cruiseControl.reset();
    return input;
  }
  if (hasManualLeverTakeover(input)) return input;
  const sample = state.alignment.sample(state.kinematics.positionM);
  const cruise = sys.cruiseControl.step({
    trainModelId: state.trainModel.id,
    speedKmh: state.kinematics.speedKmh,
    gradeFraction: sample.gradeFraction,
    sop2CeilingKmh: computeEffectiveSpeedLimit(state, sys),
    doorState: state.doorState,
    emergencyBrakeActive: state.kinematics.emergencyBrake,
    inDeadZone: sys.deadZones.getState().activeZone !== null,
    atoEnabled: state.atoEnabled,
  });
  return cruise.active ? { ...input, manualLeverAxis: cruise.commandedAxis } : input;
}

export class AtoInputResolver implements IAtoInputResolver {
  public resolveEffectiveInput(
    state: ISimulationState,
    sys: ISimulationSystems,
    input: IControlInput,
  ): IControlInput {
    if (!state.atoEnabled || !canEnableAtoForTrainAndMode(state.gameMode, state.trainModel.id)) {
      state.atoStatus = 'off';
      return applyCruiseControlIfActive(state, sys, input);
    }
    if (checkSupervisedAtoDisengage(state, sys, input)) {
      return input;
    }
    const cmd = sys.ato.computeControl(buildAtoContext(state, sys));
    state.atoStatus = cmd.status;
    const w = sys.weather.getState();
    const autoSander = w.wheelSlipActive || w.wetRailsActive || sys.radio.getState().slipperyRailsActive;
    return buildAtoControlInput(cmd, input, autoSander);
  }
}
