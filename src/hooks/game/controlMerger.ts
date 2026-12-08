import type { IAudioEvents, IControlInput, IMetroSimulation } from '../../domain/types';
import type { IGamepadSampleResult } from '../../domain/gamepadMapping';

function mergeButtonFlags(keyControl: IControlInput, padSample: IGamepadSampleResult) {
  return {
    hornActive: keyControl.hornActive || padSample.hornActive,
    sanderActive: Boolean(keyControl.sanderActive) || Boolean(padSample.sanderActive),
    toggleDoorsLeftPressed: Boolean(keyControl.toggleDoorsLeftPressed) || padSample.toggleDoorsLeftPressed,
    toggleDoorsRightPressed: Boolean(keyControl.toggleDoorsRightPressed) || padSample.toggleDoorsRightPressed,
    acknowledgeCzuwakPressed: Boolean(keyControl.acknowledgeCzuwakPressed) || padSample.acknowledgeCzuwakPressed,
    acknowledgeRadioPressed: Boolean(keyControl.acknowledgeRadioPressed) || padSample.acknowledgeRadioPressed,
    emergencyBrakePressed: keyControl.emergencyBrakePressed || padSample.emergencyBrakePressed,
    cycleCameraPressed: Boolean(keyControl.cycleCameraPressed) || padSample.cycleCameraPressed,
    toggleHeadlightsPressed: Boolean(keyControl.toggleHeadlightsPressed) || padSample.toggleHeadlightsPressed,
    toggleWipersPressed: Boolean(keyControl.toggleWipersPressed) || padSample.toggleWipersPressed,
  };
}

export function mergeControlInput(
  keyControl: IControlInput,
  padSample: IGamepadSampleResult | null,
): IControlInput {
  if (!padSample) {
    return keyControl;
  }
  return {
    ...keyControl,
    manualLeverAxis: padSample.analogLeverAxis !== null ? padSample.analogLeverAxis : keyControl.manualLeverAxis,
    ...mergeButtonFlags(keyControl, padSample),
  };
}

function stripOneShotControls(control: IControlInput): IControlInput {
  return {
    ...control,
    emergencyBrakePressed: false,
    toggleDoorsPressed: false,
    toggleDoorsLeftPressed: false,
    toggleDoorsRightPressed: false,
    toggleHeadlightsPressed: false,
    toggleCabLightPressed: false,
    toggleSunVisorPressed: false,
    toggleWipersPressed: false,
    toggleAtoPressed: false,
    cruiseUpPressed: false,
    cruiseDownPressed: false,
    coupleConsistPressed: false,
    toggleCabinetViewPressed: false,
    toggleCouplerCameraPressed: false,
    toggleRailfanCameraPressed: false,
    acknowledgeCzuwakPressed: false,
    acknowledgeRadioPressed: false,
    cycleCameraPressed: false,
  };
}

function mergeAudioEvents(a: IAudioEvents, b: IAudioEvents): IAudioEvents {
  const merged = { ...a } as unknown as Record<string, boolean | number | string | null | undefined>;
  for (const key of Object.keys(b) as (keyof IAudioEvents)[]) {
    if (key === 'doorToggledTo' || key === 'footstepSurface') {
      merged[key] = a[key] ?? b[key];
    } else if (key === 'brakeSquealIntensity') {
      merged[key] = Math.max(a.brakeSquealIntensity ?? 0, b.brakeSquealIntensity ?? 0);
    } else if (key === 'railJointLoudness') {
      merged[key] = Math.max(a.railJointLoudness ?? 0, b.railJointLoudness ?? 0);
    } else {
      merged[key] = Boolean(a[key]) || Boolean(b[key]);
    }
  }
  return merged as unknown as IAudioEvents;
}

export function stepSimulationWithSubsteps(
  sim: IMetroSimulation,
  control: IControlInput,
  rawDtSec: number,
): IAudioEvents {
  let remaining = rawDtSec > 0 ? rawDtSec : 0.016;
  let latestAudio = sim.step(control, Math.min(remaining, 0.05));
  remaining -= 0.05;
  const heldOnly = stripOneShotControls(control);
  while (remaining > 0.001) {
    const subDt = Math.min(remaining, 0.05);
    latestAudio = mergeAudioEvents(latestAudio, sim.step(heldOnly, subDt));
    remaining -= subDt;
  }
  return latestAudio;
}
