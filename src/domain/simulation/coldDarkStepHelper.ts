import { resolveInitialTrainPositionM } from './simulationState';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';
import type { ColdDarkStepId } from '../types';

export interface IColdDarkAudioDelta {
  readonly batteryClick: boolean;
  readonly breakerThump: boolean;
  readonly brakeTestHiss: boolean;
  readonly readyChime: boolean;
}

export function isColdDarkAllowedForMode(mode: ISimulationState['gameMode']): boolean {
  return mode === 'duty' || mode === 'full_shift' || mode === 'exam';
}

export function applyColdDarkStartConfig(
  state: ISimulationState,
  sys: ISimulationSystems,
  enabled: boolean,
): void {
  state.coldDarkStart = enabled;
  const active = enabled && isColdDarkAllowedForMode(state.gameMode);
  sys.coldDark.setEnabled(active);
  if (active && state.line.hasSurfaceStart) {
    state.depotHallStart = true;
    if (state.phase === 'title') {
      state.kinematics = { ...state.kinematics, positionM: resolveInitialTrainPositionM(state) };
    }
  }
}

export function applyColdDarkOnSessionStart(state: ISimulationState, sys: ISimulationSystems): void {
  const active = state.coldDarkStart && isColdDarkAllowedForMode(state.gameMode);
  sys.coldDark.reset(active);
  if (active) {
    if (state.line.hasSurfaceStart) state.depotHallStart = true;
    sys.lighting.setHeadlightMode('off');
    sys.feedback.push('Rozruch Cold & Dark: załącz baterię [1], 750V [2], próbę hamulca [3], nawrotnik/SIP [4] i światła [L].', 0, 'neutral');
  }
}

export function executeColdDarkStepTrigger(
  state: ISimulationState,
  sys: ISimulationSystems,
  step: ColdDarkStepId,
): boolean {
  const headlightsOn = sys.lighting.getState().headlightMode !== 'off';
  const res = sys.coldDark.triggerStep(step, headlightsOn);
  if (res.feedbackPl) sys.feedback.push(res.feedbackPl, 0, res.feedbackTone);
  if (!res.accepted) return false;
  if (res.batteryClick) state.pendingColdDarkBatteryClick = true;
  if (res.breakerThump) state.pendingColdDarkBreakerThump = true;
  if (res.brakeTestHiss) state.pendingColdDarkBrakeTestHiss = true;
  if (res.readyChime) state.pendingColdDarkReadyChime = true;
  return true;
}

export function stepColdDarkSubsystem(
  state: ISimulationState,
  sys: ISimulationSystems,
  dtSec: number,
): IColdDarkAudioDelta {
  const headlightsOn = sys.lighting.getState().headlightMode !== 'off';
  const outage = sys.technicalEvents.getPowerOutageState().active;
  const res = sys.coldDark.step(dtSec, headlightsOn, outage);
  if (res.readyChime) {
    sys.feedback.push('Skład gotowy do jazdy (Cold & Dark +30% XP) — zadajnik ODBLOKOWANY!', 0, 'success');
  }
  const delta: IColdDarkAudioDelta = {
    batteryClick: state.pendingColdDarkBatteryClick,
    breakerThump: state.pendingColdDarkBreakerThump,
    brakeTestHiss: state.pendingColdDarkBrakeTestHiss,
    readyChime: state.pendingColdDarkReadyChime || res.readyChime,
  };
  state.pendingColdDarkBatteryClick = false;
  state.pendingColdDarkBreakerThump = false;
  state.pendingColdDarkBrakeTestHiss = false;
  state.pendingColdDarkReadyChime = false;
  return delta;
}
