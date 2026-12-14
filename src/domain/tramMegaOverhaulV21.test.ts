import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeArticulatedSectionPoses,
  TramSimulationEngine,
} from '../modules/trams/physics';
import {
  LINE_9_STOPS,
  LINE_17_STOPS,
  R3_DEPOT_LATERAL_OFFSET_X_M,
  R3_DEPOT_MERGE_END_S_M,
  R3_DEPOT_MERGE_START_S_M,
  sampleTramRouteSpline,
} from '../modules/trams/routes';
import { TRAM_STEEL_RAIL_TOP_Y_M } from '../modules/trams/scene/depotR3LayoutSpec';
import {
  TRAM_CROSSING_SLAB_TOP_Y_M,
  TRAM_ZEBRA_STRIPE_Y_M,
} from '../modules/trams/scene/tramTrackbedDetailBuilder';
import {
  getTramTerminalLoopDescriptors,
  isInIsolatedTramZone,
  R3_DEPOT_GATE_PORTAL_S_M,
} from '../modules/trams/scene/tramZoneIsolationSpec';
import {
  computeTramMirrorCameraPose,
  computeTramPantographCameraPose,
} from '../modules/trams/vehicles/tramMirrorOpticsMath';

test('Mega Overhaul v2.1: consecutive stops on Line 9 and Line 17 are spaced realistically (350–650 m)', () => {
  for (const [lineLabel, stops] of [
    ['Line 9', LINE_9_STOPS],
    ['Line 17', LINE_17_STOPS],
  ] as const) {
    assert.ok(stops.length >= 8, `${lineLabel} should have at least 8 stops`);
    for (let i = 1; i < stops.length; i += 1) {
      const gapM = stops[i].distanceM - stops[i - 1].distanceM;
      assert.ok(
        gapM >= 350 && gapM <= 650,
        `${lineLabel} stop gap ${stops[i - 1].namePl} -> ${stops[i].namePl} (${gapM} m) must stay within 350..650 m`,
      );
    }
  }
});

test('Mega Overhaul v2.1: PKP Służewiec terminal loop sits at the far end of Line 17, far away from R-3 depot', () => {
  const lastStop = LINE_17_STOPS[LINE_17_STOPS.length - 1];
  assert.equal(lastStop.id, 'sluzewiec');
  assert.equal(lastStop.isTerminalLoop, true);
  assert.ok(
    lastStop.distanceM - R3_DEPOT_GATE_PORTAL_S_M >= 2500,
    `PKP Służewiec (${lastStop.distanceM} m) must be far past R-3 gate (${R3_DEPOT_GATE_PORTAL_S_M} m)`,
  );
  const loops17 = getTramTerminalLoopDescriptors('17');
  assert.equal(loops17.length, 1);
  assert.equal(loops17[0].id, 'sluzewiec');
  assert.equal(loops17[0].stopDistanceM, lastStop.distanceM);
});

test('Mega Overhaul v2.1: R-3 Mokotów depot gate is laterally offset off ul. Woronicza and merges smoothly over 100 m', () => {
  const hall = sampleTramRouteSpline(28, '17');
  const gate = sampleTramRouteSpline(R3_DEPOT_GATE_PORTAL_S_M, '17');
  const merged = sampleTramRouteSpline(R3_DEPOT_MERGE_END_S_M, '17');

  assert.equal(hall.x, R3_DEPOT_LATERAL_OFFSET_X_M);
  assert.equal(gate.x, R3_DEPOT_LATERAL_OFFSET_X_M);
  assert.ok(
    Math.abs(gate.x) >= 20,
    `R-3 gate gantry (x=${gate.x}) must sit well off ul. Woronicza street roadway (|x| <= 10.5 m)`,
  );
  assert.ok(Math.abs(merged.x) < 0.05, `After turnout merge at s=${R3_DEPOT_MERGE_END_S_M}, track must rejoin x=0`);

  let maxDYawPerM = 0;
  for (let s = R3_DEPOT_MERGE_START_S_M; s < R3_DEPOT_MERGE_END_S_M; s += 2) {
    const a = sampleTramRouteSpline(s, '17');
    const b = sampleTramRouteSpline(s + 2, '17');
    const dYaw = Math.abs(b.yawRad - a.yawRad) / 2;
    maxDYawPerM = Math.max(maxDYawPerM, dYaw);
  }
  assert.ok(maxDYawPerM < 0.02, `Depot exit turnout curve must remain gentle (max dYaw/ds=${maxDYawPerM.toFixed(4)})`);
  assert.equal(isInIsolatedTramZone('17', R3_DEPOT_GATE_PORTAL_S_M), true);
  assert.equal(isInIsolatedTramZone('17', 500), false);
});

test('Mega Overhaul v2.1: steel rails stay strictly proud above crossing slabs and zebra stripes', () => {
  assert.ok(
    TRAM_STEEL_RAIL_TOP_Y_M > TRAM_ZEBRA_STRIPE_Y_M,
    `Steel rail top (${TRAM_STEEL_RAIL_TOP_Y_M}) must sit strictly above zebra bars (${TRAM_ZEBRA_STRIPE_Y_M})`,
  );
  assert.ok(
    TRAM_ZEBRA_STRIPE_Y_M > TRAM_CROSSING_SLAB_TOP_Y_M,
    `Zebra bars (${TRAM_ZEBRA_STRIPE_Y_M}) must sit strictly above crossing slabs (${TRAM_CROSSING_SLAB_TOP_Y_M})`,
  );
});

test('Mega Overhaul v2.1: Cold & Dark startup [U]/[P]/[G] never gets stuck on tripped WS 600V and targets Woronicza first', () => {
  const engine = new TramSimulationEngine();
  engine.startCourse({ lineId: '17', vehicleId: 'pesa_120na_swing', startMode: 'depot_r3_cold_dark' });
  const initial = engine.getSnapshot();
  assert.equal(initial.nextStop.id, 'r3_mokotow_woronicza');
  assert.ok(initial.distanceToNextStopM >= 250, 'First stop must be on ul. Woronicza well past the depot gate');
  assert.equal(initial.batteryConverterOn, false);
  assert.equal(initial.pantographUp, false);

  engine.toggleBatteryConverter();
  engine.togglePantograph();
  engine.setControllerNotch(0.5);
  // Even if notch > 0, pressing [G] resets WS cleanly without getting stuck
  engine.resetWsBreaker();
  engine.step(0.05);
  const afterG = engine.getSnapshot();
  assert.equal(afterG.batteryConverterOn, true);
  assert.equal(afterG.pantographUp, true);
  assert.equal(afterG.wsBreakerTripped, false);
  assert.equal(afterG.controllerNotch, 0);
  assert.ok(afterG.lineVoltageV >= 580, `Expected energized 600V line, got ${afterG.lineVoltageV}V`);
});

test('Mega Overhaul v2.1: articulated consist computes smooth bounded curve cant rollRad and yaw-aligned cameras', () => {
  const poses = computeArticulatedSectionPoses(158, 'pesa_120na_swing', '17', 1);
  assert.equal(poses.length, 5);
  for (const p of poses) {
    assert.ok(typeof p.rollRad === 'number' && Number.isFinite(p.rollRad));
    assert.ok(Math.abs(p.rollRad) <= 0.032);
  }
  const hasCurveCant = poses.some((p) => Math.abs(p.rollRad ?? 0) > 0.001);
  assert.equal(hasCurveCant, true, 'Curved depot exit turnout should impart subtle curve cant');

  const curvedLead = { x: -12, y: 0, z: -158, yawRad: -0.35 };
  const rightMirror = computeTramMirrorCameraPose(curvedLead, 1);
  const pantoCam = computeTramPantographCameraPose(curvedLead, 5.35);
  assert.ok(rightMirror.posY > rightMirror.targetY, 'Mirror camera should look slightly downward along flank/platform');
  assert.ok(Math.abs(pantoCam.targetY - 5.2) < 0.05, 'Pantograph camera must aim right at the 5.35m collector/wire contact');
  assert.ok(Math.hypot(pantoCam.posX - curvedLead.x, pantoCam.posZ - curvedLead.z) > 4.5);
});
