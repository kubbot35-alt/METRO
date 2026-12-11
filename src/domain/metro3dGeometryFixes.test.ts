import assert from 'node:assert/strict';
import test from 'node:test';
import { DepotLatheAndWashSystem } from '../engine/systems/depotLatheAndWashSystem';
import {
  CAB_COFFEE_MUG_ANCHOR,
  DEPOT_GATE_SLAT_LAYOUT,
  HERMETIC_ACTUATOR_LAYOUT,
  HERMETIC_HOSE_LOCAL_POINTS,
  RUNNING_RAIL_CROWN_Y_M,
  RUNNING_RAIL_INNER_GAUGE_HALF_M,
  THIRD_RAIL_INNER_EDGE_X_M,
  TURNOUT_BLADE_GEOMETRY,
  computeDepotGateSlatY,
  computeHermeticPistonPositions,
  computeTrackChordOrientation,
  computeTurnoutBladePose,
  isDepotGateSlatVisible,
} from './metro3dGeometryMath';

test('Bug 1: STP Kabaty hall exit gate starts fully open and clears overhead ceiling', () => {
  const sys = new DepotLatheAndWashSystem();
  sys.reset(96, true);
  const initial = sys.getState();
  assert.equal(initial.hallGateOpen, true);
  assert.equal(initial.hallGateProgress01, 1);
  assert.equal(initial.washGateOpen, true);
  assert.equal(initial.washGateProgress01, 1);

  for (let i = 0; i < DEPOT_GATE_SLAT_LAYOUT.slatCount; i += 1) {
    const slatY = computeDepotGateSlatY(i, 1);
    assert.ok(slatY >= DEPOT_GATE_SLAT_LAYOUT.ceilingHideY, `slat ${i} should clear ceiling lintel`);
    assert.equal(isDepotGateSlatVisible(slatY), false);
  }

  // Even if initialized closed, departing from STP hall automatically opens the exit gate ahead of train
  sys.reset(96, false);
  assert.equal(sys.getState().hallGateOpen, false);
  for (let stepIdx = 0; stepIdx < 40; stepIdx += 1) {
    sys.step({
      dtSec: 0.05,
      positionM: -118 + stepIdx * 0.3,
      speedKmh: 8,
      hornActive: false,
      wipersOn: false,
      wheelSlideActive: false,
      wheelSlideIntensity: 0,
      hasSurfaceStart: true,
      depotEnabled: true,
    });
  }
  const afterApproach = sys.getState();
  assert.equal(afterApproach.hallGateOpen, true);
  assert.equal(afterApproach.hallGateProgress01, 1);
});

test('Bug 2: Cab coffee mug sits left and toward driver, clear of Varsovia left SOP-2/ATP monitor', () => {
  // Left SOP-2 monitor front-left corner in Varsovia cab is at x = -0.636, z = -0.832
  const monitorFrontZ = -0.832;
  const monitorLeftProj = -0.636 / Math.abs(monitorFrontZ);
  const mugRightEdgeX = CAB_COFFEE_MUG_ANCHOR.x + CAB_COFFEE_MUG_ANCHOR.outerRadiusM;
  const mugRightProj = mugRightEdgeX / Math.abs(CAB_COFFEE_MUG_ANCHOR.z);

  assert.ok(CAB_COFFEE_MUG_ANCHOR.z > monitorFrontZ + 0.12, 'mug must sit closer to driver than monitor bezel');
  assert.ok(mugRightProj < monitorLeftProj - 0.05, 'mug right silhouette must stay clear of left monitor screen');
  // Clear of Varsovia master controller pod front-right corner (-0.63, -0.68)
  const distToLeverPod = Math.hypot(CAB_COFFEE_MUG_ANCHOR.x - -0.63, CAB_COFFEE_MUG_ANCHOR.z - -0.68);
  assert.ok(distToLeverPod > CAB_COFFEE_MUG_ANCHOR.outerRadiusM + 0.01, 'mug must clear Varsovia master lever pod');
  // Must stay inside 16:10 cab FOV (64 deg -> |x|/|z| <= 1.0)
  assert.ok(Math.abs(CAB_COFFEE_MUG_ANCHOR.x) / Math.abs(CAB_COFFEE_MUG_ANCHOR.z) < 0.98);
});

test('Bug 3: Turnout switch blades sit flush at running rail crown and stay inside gauge away from third rail', () => {
  const bladeTopY = TURNOUT_BLADE_GEOMETRY.centerY + TURNOUT_BLADE_GEOMETRY.heightM * 0.5;
  assert.ok(Math.abs(bladeTopY - RUNNING_RAIL_CROWN_Y_M) < 1e-6);

  const crossoverTopY = TURNOUT_BLADE_GEOMETRY.crossoverRailCenterY + 0.07;
  assert.ok(Math.abs(crossoverTopY - RUNNING_RAIL_CROWN_Y_M) < 1e-6);

  for (const branchSign of [-1, 1]) {
    for (const p of [0, 0.25, 0.5, 0.75, 1]) {
      const pose = computeTurnoutBladePose(p, branchSign);
      const maxDeg = (Math.abs(pose.yawRad) * 180) / Math.PI;
      assert.ok(maxDeg <= 1.5, `blade yaw ${maxDeg} deg must be subtle`);

      const leftOuterEdge = pose.leftTipX - TURNOUT_BLADE_GEOMETRY.widthM * 0.5;
      const rightOuterEdge = pose.rightTipX + TURNOUT_BLADE_GEOMETRY.widthM * 0.5;
      assert.ok(leftOuterEdge >= -RUNNING_RAIL_INNER_GAUGE_HALF_M, 'left blade must not cross stock rail');
      assert.ok(rightOuterEdge <= RUNNING_RAIL_INNER_GAUGE_HALF_M, 'right blade must not cross stock rail');
      assert.ok(leftOuterEdge > THIRD_RAIL_INNER_EDGE_X_M + 0.5, 'left blade must stay far from 750V third rail');
    }
  }

  const chord = computeTrackChordOrientation({ x: 0, y: 0, z: 0 }, { x: 0, y: 0.27, z: -5.4 });
  assert.ok(Math.abs(chord.yawRad) < 1e-6);
  assert.ok(Math.abs(chord.pitchRad - Math.atan2(0.27, 5.4)) < 1e-6);
  assert.ok(Math.abs(chord.lengthM - Math.hypot(0.27, 5.4)) < 1e-6);
});

test('Bug 4: Hermetic gate actuator cylinder, piston rod, and black hose stay anchored on concrete pillar', () => {
  const L = HERMETIC_ACTUATOR_LAYOUT;
  const housingInnerX = L.housingCenterX - L.housingLengthM * 0.5;
  const housingOuterX = L.housingCenterX + L.housingLengthM * 0.5;
  assert.ok(housingInnerX > L.pillarInnerX + 0.1, 'cylinder must not protrude into tunnel opening');
  assert.ok(housingOuterX < L.pillarOuterX - 0.1, 'cylinder must not protrude outside arch silhouette');
  assert.ok(L.mountY < 3.35, 'actuator must mount on flat concrete pillar below arch springline');

  const housingBackZ = L.housingZ - L.housingRadiusM;
  assert.ok(Math.abs(housingBackZ - L.pillarFrontFaceZ) <= 0.01, 'cylinder back must sit flush on concrete wall');

  const openPose = computeHermeticPistonPositions(0);
  const openRodInnerX = Math.abs(openPose.rightPistonX) - L.pistonLengthM * 0.5;
  assert.ok(openRodInnerX >= housingInnerX, 'retracted piston rod must not float outside cylinder into air');

  const closedPose = computeHermeticPistonPositions(1);
  const closedRodOuterX = Math.abs(closedPose.rightPistonX) + L.pistonLengthM * 0.5;
  assert.ok(closedRodOuterX > housingInnerX + 0.05, 'extended piston rod must remain anchored inside cylinder');

  for (const pt of HERMETIC_HOSE_LOCAL_POINTS) {
    const worldX = -L.housingCenterX + pt.x;
    const worldY = L.mountY + pt.y;
    const worldZ = L.housingZ + pt.z;
    assert.ok(Math.abs(worldX) >= L.pillarInnerX && Math.abs(worldX) <= L.pillarOuterX, 'hose X within pillar');
    assert.ok(worldY <= 3.35 && worldY >= 2.5, 'hose Y stays on vertical pillar face');
    assert.ok(worldZ >= L.pillarFrontFaceZ - 0.02 && worldZ <= L.housingZ + 0.02, 'hose hugs wall without protruding');
  }
});
