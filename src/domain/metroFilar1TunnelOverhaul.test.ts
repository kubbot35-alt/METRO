import assert from 'node:assert/strict';
import test from 'node:test';
import { LINE_M1_STATIONS, LINE_M2_STATIONS, LINE_M1_SPEED_ZONES, LINE_M2_SPEED_ZONES } from './routeData';
import {
  DILATATION_JOINT_SPACING_M,
  THIRD_RAIL_ARC_COLOR_HEX,
  buildTunnelWIndicatorSpecs,
  computeTangentHeadlightPose,
  evaluateThirdRailArcFlash,
  isAtRailDilatationJoint,
} from './tunnelNextGenOptics';
import { resolveTurnoutChambers } from './turnoutChamberCatalog';

test('computeTangentHeadlightPose aims strictly along train nose yaw on curves and boosts dark tunnel contrast', () => {
  const yawRad = Math.PI / 6; // 30 deg curve
  const tunnelHigh = computeTangentHeadlightPose({
    noseWorldX: 12,
    noseWorldY: 2.0,
    noseWorldZ: -500,
    yawRad,
    pitchRad: 0,
    highBeam: true,
    outdoorBlend: 0,
    baseIntensity: 100,
  });
  const dx = tunnelHigh.targetX - tunnelHigh.posX;
  const dz = tunnelHigh.targetZ - tunnelHigh.posZ;
  const actualYaw = Math.atan2(-dx, -dz);
  assert.ok(Math.abs(actualYaw - yawRad) < 1e-4, 'Headlight target must follow nose yaw tangentially');

  const outdoorHigh = computeTangentHeadlightPose({
    noseWorldX: 12,
    noseWorldY: 2.0,
    noseWorldZ: -500,
    yawRad,
    pitchRad: 0,
    highBeam: true,
    outdoorBlend: 1,
    baseIntensity: 100,
  });
  const tunnelLow = computeTangentHeadlightPose({
    noseWorldX: 12,
    noseWorldY: 2.0,
    noseWorldZ: -500,
    yawRad,
    pitchRad: 0,
    highBeam: false,
    outdoorBlend: 0,
    baseIntensity: 100,
  });
  assert.ok(tunnelHigh.intensity > outdoorHigh.intensity, 'Dark tunnel must boost headlight contrast');
  assert.ok(tunnelHigh.intensity > tunnelLow.intensity, 'High beam must exceed low beam intensity');
  assert.ok(tunnelHigh.distanceM > tunnelLow.distanceM, 'High beam must reach farther down the tunnel');
});

test('evaluateThirdRailArcFlash emits blue-white dynamic PointLight on turnouts, dilatation joints, and dead zones', () => {
  assert.equal(isAtRailDilatationJoint(DILATATION_JOINT_SPACING_M * 4, 48, 0), true);
  assert.equal(isAtRailDilatationJoint(DILATATION_JOINT_SPACING_M * 4, 8, 0), false);
  assert.equal(isAtRailDilatationJoint(DILATATION_JOINT_SPACING_M * 4 + 25, 48, 0), false);

  const idle = evaluateThirdRailArcFlash({
    positionM: 510,
    speedKmh: 0,
    outdoorBlend: 0,
    turnoutSwayFactor: 0,
    isInsideTurnout: false,
    sparkIntensity: 0,
    sparkSide: 'left',
    deadZoneArcSec: 0,
    flashClockSec: 0,
    timeSec: 1.0,
  });
  assert.equal(idle.active, false);
  assert.equal(idle.pointLightIntensity, 0);

  const deadZoneArc = evaluateThirdRailArcFlash({
    positionM: 640,
    speedKmh: 45,
    outdoorBlend: 0,
    turnoutSwayFactor: 0,
    isInsideTurnout: false,
    sparkIntensity: 0,
    sparkSide: 'right',
    deadZoneArcSec: 0.35,
    flashClockSec: 0,
    timeSec: 1.0,
  });
  assert.equal(deadZoneArc.active, true);
  assert.equal(deadZoneArc.colorHex, THIRD_RAIL_ARC_COLOR_HEX);
  assert.ok(deadZoneArc.pointLightIntensity > 10);
  assert.ok(deadZoneArc.pointLightDistanceM >= 30);

  let jointTriggered = false;
  for (let k = 2; k <= 25; k += 1) {
    const st = evaluateThirdRailArcFlash({
      positionM: k * DILATATION_JOINT_SPACING_M,
      speedKmh: 52,
      outdoorBlend: 0,
      turnoutSwayFactor: 0,
      isInsideTurnout: false,
      sparkIntensity: 0,
      sparkSide: 'left',
      deadZoneArcSec: 0,
      flashClockSec: 0,
      timeSec: 0.5,
    });
    if (st.active && st.dilatationJointHit && st.pointLightIntensity > 5) {
      jointTriggered = true;
      break;
    }
  }
  assert.equal(jointTriggered, true, 'At least one underground rail dilatation joint must trigger a 750V arc flash');
});

test('resolveTurnoutChambers includes all 9 Warsaw Metro junction hubs without overlapping station halls or STP surface', () => {
  const m1Chambers = resolveTurnoutChambers('M1', LINE_M1_STATIONS, true, 300);
  const m2Chambers = resolveTurnoutChambers('M2', LINE_M2_STATIONS, true, 300);

  assert.ok(m1Chambers.every((c) => c.startM > 300), 'M1 chambers must stay underground past STP Kabaty portal');
  assert.ok(m2Chambers.every((c) => c.startM > 300), 'M2 chambers must stay underground past surface portal');

  const m1Hubs = ['Kabaty', 'Wilanowska', 'Politechnika', 'Świętokrzyska', 'Plac Wilsona', 'Młociny'];
  for (const hub of m1Hubs) {
    const found = m1Chambers.find((c) => c.stationHubName?.includes(hub));
    assert.ok(found, `Expected M1 turnout chamber for hub: ${hub}`);
    assert.equal(found.hasLitSidingTunnel, true);
    assert.equal(found.hasCrossoverLink, true);
  }

  const m2Hubs = ['Rondo Daszyńskiego', 'Stadion Narodowy', 'Bródno'];
  for (const hub of m2Hubs) {
    const found = m2Chambers.find((c) => c.stationHubName?.includes(hub));
    assert.ok(found, `Expected M2 turnout chamber for hub: ${hub}`);
    assert.equal(found.hasLitSidingTunnel, true);
    assert.equal(found.hasCrossoverLink, true);
  }

  const verifyNoStationOverlap = (
    stations: typeof LINE_M1_STATIONS,
    chambers: readonly ReturnType<typeof resolveTurnoutChambers>[number][],
  ) => {
    for (const ch of chambers) {
      for (const st of stations) {
        const overlapsHall = ch.startM < st.distanceM + 20 && ch.endM > st.distanceM - 137;
        assert.equal(overlapsHall, false, `Chamber ${ch.id} overlaps station hall ${st.name}`);
      }
    }
  };
  verifyNoStationOverlap(LINE_M1_STATIONS, m1Chambers);
  verifyNoStationOverlap(LINE_M2_STATIONS, m2Chambers);
});

test('buildTunnelWIndicatorSpecs generates W5, W11a, and W11b signs strictly inside underground tunnel bounds without W4 posts', () => {
  const m1Chambers = resolveTurnoutChambers('M1', LINE_M1_STATIONS, true, 300);
  const m1Len = LINE_M1_STATIONS[LINE_M1_STATIONS.length - 1].distanceM + 120;
  const m1Signs = buildTunnelWIndicatorSpecs(LINE_M1_STATIONS, m1Chambers, LINE_M1_SPEED_ZONES, 300, m1Len);

  const kinds = new Set(m1Signs.map((s) => s.kind));
  assert.equal(kinds.has('W4' as never), false);
  assert.equal(kinds.has('W5'), true);
  assert.equal(kinds.has('W11a'), true);
  assert.equal(kinds.has('W11b'), true);
  assert.ok(m1Signs.every((s) => s.distanceM > 310 && s.distanceM < m1Len - 15));

  const m2Chambers = resolveTurnoutChambers('M2', LINE_M2_STATIONS, true, 300);
  const m2Len = LINE_M2_STATIONS[LINE_M2_STATIONS.length - 1].distanceM + 120;
  const m2Signs = buildTunnelWIndicatorSpecs(LINE_M2_STATIONS, m2Chambers, LINE_M2_SPEED_ZONES, 300, m2Len);
  assert.ok(m2Signs.length >= 12);
});
