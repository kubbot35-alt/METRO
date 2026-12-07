import assert from 'node:assert/strict';
import test from 'node:test';
import { MetroIncidentSystem } from './incidentSystem';
import { MetroSimulationEngine } from './metroSimulation';
import {
  CCTV_MAX_ACTIVE_SPEED_KMH,
  CCTV_MIN_FRAME_INTERVAL_SEC,
  shouldRenderLiveCctvNow,
} from './mirrorCctvSystem';
import { getMetroLineSpec, METRO_LINE_M1 } from './routeData';
import { MetroScoringRules } from './scoringRules';
import {
  computeEnvironmentReverbMix,
  computePassingAiDopplerParams,
  computeProceduralImpulseResponse,
  computeWindowLowpassCutoffHz,
} from './spatialAcousticsMath';
import { buildThirdRailDeadZones, ThirdRailDeadZoneSystem } from './thirdRailDeadZoneSystem';
import { MetroTrainPhysics } from './trainPhysics';
import type { IControlInput } from './types';

const IDLE_INPUT: IControlInput = {
  throttleUp: false,
  throttleDown: false,
  serviceBrake: false,
  emergencyBrakePressed: false,
  toggleDoorsPressed: false,
  hornActive: false,
};

test('shouldRenderLiveCctvNow enforces <25 km/h gate and 12 FPS frame pacing', () => {
  assert.equal(shouldRenderLiveCctvNow(0, 1, 'high', false, true), false);
  assert.equal(shouldRenderLiveCctvNow(0, 1, 'low', true, true), false);
  assert.equal(shouldRenderLiveCctvNow(CCTV_MAX_ACTIVE_SPEED_KMH, 1, 'high', true, false), false);
  assert.equal(shouldRenderLiveCctvNow(35, 1, 'high', true, true), false);
  assert.equal(shouldRenderLiveCctvNow(12, CCTV_MIN_FRAME_INTERVAL_SEC * 0.5, 'high', true, false), false);
  assert.equal(shouldRenderLiveCctvNow(12, CCTV_MIN_FRAME_INTERVAL_SEC, 'high', true, false), true);
  assert.equal(shouldRenderLiveCctvNow(8, 0.01, 'high', true, true), true);
});

test('MetroIncidentSystem tracks photocell blocked car #2..#5 and clears immediately via PA', () => {
  const incidents = new MetroIncidentSystem();
  incidents.reset();
  const blockedCar = incidents.forceTriggerPhotocellBlockage(4);
  assert.equal(blockedCar, 4);
  assert.equal(incidents.getDoorFaultState().phase, 'awaiting-retry');
  assert.equal(incidents.getDoorFaultState().photocellBlocked, true);
  assert.equal(incidents.getDoorFaultState().blockedCarNumber, 4);

  const cleared = incidents.clearPhotocellViaPa();
  assert.equal(cleared.cleared, true);
  assert.equal(cleared.carNumber, 4);
  assert.equal(incidents.getDoorFaultState().phase, 'none');
  assert.equal(incidents.getDoorFaultState().photocellBlocked, false);
});

test('Spatial Acoustics 3.5 math computes deterministic IRs, reverb crossfade, window cutoff, and Doppler params', () => {
  const tunnelIr = computeProceduralImpulseResponse(22050, 'tunnel');
  const stationIr = computeProceduralImpulseResponse(22050, 'station');
  assert.ok(tunnelIr.length > 1000 && stationIr.length > tunnelIr.length);
  for (let i = 0; i < tunnelIr.length; i += 64) {
    assert.ok(Number.isFinite(tunnelIr[i]));
  }

  const depotMix = computeEnvironmentReverbMix(1.0, 200, false);
  assert.equal(depotMix.tunnelWet, 0);
  assert.equal(depotMix.stationWet, 0);

  const stationMix = computeEnvironmentReverbMix(0.0, 10, false);
  assert.ok(stationMix.stationWet > stationMix.tunnelWet && stationMix.stationWet > 0.25);

  const tunnelMix = computeEnvironmentReverbMix(0.0, 300, true);
  assert.ok(tunnelMix.tunnelWet > 0.4);

  assert.ok(computeWindowLowpassCutoffHz('mirror', false) > computeWindowLowpassCutoffHz('cab', false) * 4);
  assert.ok(computeWindowLowpassCutoffHz('cab', true) > computeWindowLowpassCutoffHz('cab', false) * 4);

  const doppler = computePassingAiDopplerParams(55, 16, 0.0, true);
  assert.equal(doppler.pressureThumpEligible, true);
  assert.ok(doppler.dopplerStartHz > doppler.dopplerEndHz && doppler.passDurationSec >= 1.35);
  const slowDoppler = computePassingAiDopplerParams(20, 8, 0.0, true);
  assert.equal(slowDoppler.pressureThumpEligible, false);
});

test('ThirdRailDeadZoneSystem awards +25 pkt on clean coast, trips WS under power, and recovers at neutral 0', () => {
  const zones = buildThirdRailDeadZones('M1', METRO_LINE_M1.stations, true);
  assert.ok(zones.length >= 2);
  const connectorSpec = getMetroLineSpec('M1_M2');
  const connectorZones = buildThirdRailDeadZones('M1_M2', connectorSpec.stations, false);
  assert.ok(connectorZones.length >= 2);

  const dz = new ThirdRailDeadZoneSystem();
  dz.configureRoute('M1', METRO_LINE_M1.stations, true);
  const first = dz.getState().zones[0]!;

  // Clean coasting pass through first zone
  dz.step({ enabled: true, positionM: first.startM + 4, speedKmh: 28, throttle: 0, serviceBrake: 0, leverTarget: 0, regeneratingActive: false, dtSec: 0.2 });
  assert.equal(dz.getState().activeZone?.id, first.id);
  assert.equal(dz.getState().effectiveVoltageV, 0);
  assert.equal(dz.getState().emergencyLightingActive, true);
  const exitClean = dz.step({ enabled: true, positionM: first.endM + 3, speedKmh: 27, throttle: 0, serviceBrake: 0, leverTarget: 0, regeneratingActive: false, dtSec: 0.2 });
  assert.equal(exitClean.cleanPassPoints, 25);
  assert.equal(dz.getState().breakerTripped, false);

  // Powered pass through second zone trips WS breaker
  const second = dz.getState().zones[1]!;
  const tripEvt = dz.step({ enabled: true, positionM: second.startM + 5, speedKmh: 42, throttle: 0.65, serviceBrake: 0, leverTarget: 0.65, regeneratingActive: false, dtSec: 0.2 });
  assert.equal(tripEvt.wsTrippedNow, true);
  assert.equal(dz.getState().breakerTripped, true);
  assert.ok(dz.getState().arcFlashRemainingSec > 0.4);

  // Cannot close while still inside dead zone
  assert.equal(dz.closeBreaker(0, 0).reason, 'in_dead_zone');

  // Move past zone: cannot close while lever != 0
  dz.step({ enabled: true, positionM: second.endM + 10, speedKmh: 38, throttle: 0.3, serviceBrake: 0, leverTarget: 0.3, regeneratingActive: false, dtSec: 0.2 });
  assert.equal(dz.closeBreaker(0.3, 0.3).reason, 'lever_not_zero');

  // Set lever to 0 and close WS breaker
  dz.step({ enabled: true, positionM: second.endM + 12, speedKmh: 36, throttle: 0, serviceBrake: 0, leverTarget: 0, regeneratingActive: false, dtSec: 0.2 });
  assert.equal(dz.getState().canCloseBreaker, true);
  const closed = dz.closeBreaker(0, 0);
  assert.equal(closed.closed, true);
  assert.equal(dz.getState().breakerTripped, false);
  assert.equal(dz.getState().effectiveVoltageV, 750);
});

test('MetroSimulationEngine clears photocell via Radio CH4 PA and toggles lean-out mirror view', () => {
  const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  sim.start();

  // Trigger photocell blockage and verify CH4 PA clears it immediately
  const blockedCar = sim.forceTriggerPhotocellBlockage?.(3) ?? 0;
  assert.equal(blockedCar, 3);
  sim.step(IDLE_INPUT, 0.1);
  assert.equal(sim.getSnapshot().doorFault.photocellBlocked, true);
  assert.equal(sim.getSnapshot().tcms.photocellBlocked, true);

  sim.transmitCabRadio?.('ch4_pa_stand_clear');
  sim.step(IDLE_INPUT, 0.1);
  assert.equal(sim.getSnapshot().doorFault.photocellBlocked, false);
  assert.equal(sim.getSnapshot().tcms.photocellBlocked, false);

  // Lean-out mirror view toggle [4]
  assert.equal(sim.getSnapshot().cameraMode, 'cab');
  sim.toggleLeanOutMirrorView?.();
  assert.equal(sim.getSnapshot().cameraMode, 'mirror');
  sim.toggleLeanOutMirrorView?.();
  assert.equal(sim.getSnapshot().cameraMode, 'cab');
});
