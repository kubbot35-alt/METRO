import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeCabSuspensionTargets,
  resolveCinematicCameraAnchor,
} from './cabSuspensionMath';
import { MetroSimulationEngine } from './metroSimulation';
import { LINE_M1_STATIONS, LINE_M2_STATIONS } from './routeData';
import { MetroScoringRules } from './scoringRules';
import { sanitizeGameSettings } from './settingsService';
import {
  computeWilsonaDomePalette,
  resolveStationSignatureSpec,
} from './stationSignatureCatalog';
import {
  TCMS_CAR_COUNT,
  TCMS_PROCEDURE_BONUS_PTS,
  TcmsSystem,
} from './tcmsSystem';
import { getNextCameraMode } from './trainCatalog';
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

describe('Signature Stations Architecture Catalog', () => {
  it('resolves Plac Wilsona, Centrum, Stadion Narodowy, and Central M2 stations', () => {
    const wilsona = resolveStationSignatureSpec('Plac Wilsona', 'M1', 0x3b82f6);
    assert.equal(wilsona.kind, 'plac_wilsona');
    assert.ok(wilsona.hallHeightBoostM > 1.0);

    const centrum = resolveStationSignatureSpec('Centrum', 'M1', 0x2563eb);
    assert.equal(centrum.kind, 'centrum');
    assert.ok(centrum.hallHeightBoostM >= 2.0);

    const stadion = resolveStationSignatureSpec('Stadion Narodowy', 'M2', 0xdc2626);
    assert.equal(stadion.kind, 'stadion_narodowy');
    assert.equal(stadion.primaryHex, 0xdc2626);

    for (const name of ['Rondo ONZ', 'Świętokrzyska', 'Nowy Świat-Uniwersytet', 'Centrum Nauki Kopernik']) {
      const m2Spec = resolveStationSignatureSpec(name, 'M2', 0x0284c7);
      assert.equal(m2Spec.kind, 'm2_central');
      assert.ok(m2Spec.supergraphicTextCss.length > 0);
    }

    const kabaty = resolveStationSignatureSpec('Kabaty', 'M1', 0x2563eb);
    assert.equal(kabaty.kind, 'standard');
    assert.equal(LINE_M2_STATIONS.some((s) => s.name === 'Stadion Narodowy'), true);
  });

  it('shifts Plac Wilsona UFO dome lighting between daytime amber and evening/night violet-blue', () => {
    const dayPal = computeWilsonaDomePalette(11 * 3600, false);
    const evePal = computeWilsonaDomePalette(21 * 3600, false);
    const nightPal = computeWilsonaDomePalette(2 * 3600, true);
    assert.notEqual(dayPal.coreHex, evePal.coreHex);
    assert.notEqual(dayPal.rimHex, nightPal.rimHex);
  });
});

describe('TCMS On-Board Computer (6-Car Diagnostics & Interactive Fault Resolution)', () => {
  it('tracks 6 cars, drops voltage to 0V on 750V outage, and resolves faults with +150 pts bonus', () => {
    const tcms = new TcmsSystem(() => 0.1);
    const initial = tcms.getState();
    assert.equal(initial.cars.length, TCMS_CAR_COUNT);
    assert.equal(initial.lineVoltageV, 750);
    assert.equal(initial.activeFault, 'none');

    tcms.step({
      enabled: true,
      trainModelId: 'inspiro',
      doorState: 'open',
      doorFaultActive: false,
      powerOutageActive: true,
      throttle: 0,
      serviceBrake: 0.4,
      emergencyBrake: false,
      speedKmh: 0,
      dtSec: 0.5,
    });
    const outageState = tcms.getState();
    assert.equal(outageState.lineVoltageV, 0);
    assert.equal(outageState.cars.every((c) => c.doorStatus === 'open'), true);

    assert.equal(tcms.forceTriggerFault('inverter_overheat'), true);
    assert.equal(tcms.getState().activeFault, 'inverter_overheat');
    assert.equal(tcms.getState().faultCarNumber, 2);
    assert.ok(tcms.getState().tractionLimitMultiplier < 1.0);

    const res = tcms.resolveActiveFault('reset');
    assert.equal(res.resolved, true);
    assert.equal(res.bonusPoints, TCMS_PROCEDURE_BONUS_PTS);
    assert.equal(tcms.getState().activeFault, 'none');
    assert.equal(tcms.getState().tractionLimitMultiplier, 1.0);
    assert.equal(tcms.getState().resolvedFaultsCount, 1);
  });

  it('integrates TCMS fault trigger and resolution bonus into MetroSimulationEngine', () => {
    const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
    sim.start();
    const baseScore = sim.getSnapshot().score;
    assert.equal(sim.forceTriggerTcmsFault('car3_door_lock'), true);
    assert.equal(sim.getSnapshot().tcms.activeFault, 'car3_door_lock');
    assert.equal(sim.getSnapshot().tcms.cars[2].doorStatus, 'fault');

    assert.equal(sim.resolveTcmsFault('isolate'), true);
    const after = sim.getSnapshot();
    assert.equal(after.tcms.activeFault, 'none');
    assert.equal(after.score, baseScore + TCMS_PROCEDURE_BONUS_PTS);
  });
});

describe('Cab Suspension Physics & Cinematic Camera', () => {
  it('computes curve tilt, >60 km/h sway, turnout jolt, braking nose-dive, and respects cabShakeEnabled toggle', () => {
    const disabled = computeCabSuspensionTargets({
      speedKmh: 75,
      netAccelerationMs2: -1.4,
      cantRollRad: 0.04,
      curvatureRadPerM: 0.002,
      turnoutSwayFactor: 0.8,
      bobPhaseRad: 1.2,
      vibPhaseRad: 2.4,
      cabShakeEnabled: false,
    });
    assert.equal(disabled.targetOffsetX, 0);
    assert.equal(disabled.targetOffsetY, 0);
    assert.equal(disabled.targetPitchOffsetRad, 0);
    assert.equal(disabled.targetRollRad, 0);

    const brakingOnCurve = computeCabSuspensionTargets({
      speedKmh: 76,
      netAccelerationMs2: -1.3,
      cantRollRad: 0.035,
      curvatureRadPerM: 0.002,
      turnoutSwayFactor: 0.5,
      bobPhaseRad: 0.7,
      vibPhaseRad: 1.1,
      cabShakeEnabled: true,
    });
    assert.ok(brakingOnCurve.targetPitchOffsetRad < -0.02);
    assert.ok(brakingOnCurve.targetOffsetZ < -0.02);
    assert.notEqual(brakingOnCurve.targetRollRad, 0);
  });

  it('cycles through cinematic camera mode and sanitizes cabShakeEnabled setting', () => {
    assert.equal(getNextCameraMode('station'), 'cinematic');
    assert.equal(getNextCameraMode('cinematic'), 'cab');
    const anchor = resolveCinematicCameraAnchor(LINE_M1_STATIONS[1].distanceM - 20, LINE_M1_STATIONS, 'left');
    assert.ok(anchor.cameraDistM > LINE_M1_STATIONS[1].distanceM);
    assert.equal(sanitizeGameSettings({ cabShakeEnabled: false }).cabShakeEnabled, false);
    assert.equal(sanitizeGameSettings({}).cabShakeEnabled, true);
  });

  it('cycles camera to cinematic in MetroSimulationEngine', () => {
    const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
    sim.start();
    const modes: string[] = [];
    for (let i = 0; i < 7; i += 1) {
      sim.step({ ...IDLE_INPUT, cycleCameraPressed: true }, 0.016);
      modes.push(sim.getSnapshot().cameraMode);
    }
    assert.equal(modes.includes('cinematic'), true);
  });
});
