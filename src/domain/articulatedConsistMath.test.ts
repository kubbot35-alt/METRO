import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeArticulatedConsistPose,
  createStraightArticulatedPose,
  type ISplineSampler,
} from './articulatedConsistMath';
import { getMetroLineSpec } from './routeData';
import { TrackAlignment } from './trackAlignment';
import type { ITrackSample } from './types';

function createCircularArcSampler(radiusM: number): ISplineSampler {
  const sampleAt = (distanceM: number): ITrackSample => {
    const theta = distanceM / radiusM;
    return {
      distanceM,
      x: radiusM * (1 - Math.cos(theta)),
      y: 0,
      z: -radiusM * Math.sin(theta),
      yaw: -theta,
      pitch: 0,
      gradeFraction: 0,
      gradePercent: 0,
      curvatureRadPerM: -1 / radiusM,
      cantRollRad: 0,
      turnoutSwayFactor: 0,
      outdoorBlend: 0,
    };
  };
  return {
    sample: sampleAt,
    toWorldPoint: (distanceM, rightX, upY) => {
      const s = sampleAt(distanceM);
      return {
        x: s.x + Math.cos(s.yaw) * rightX,
        y: s.y + upY,
        z: s.z - Math.sin(s.yaw) * rightX,
      };
    },
  };
}

describe('Articulated consist bogie-to-spline math', () => {
  it('places 6 straight cars at 19.6m pitch with 5 centered gangways', () => {
    const straight = createStraightArticulatedPose(6, 19.6, 10.0);
    assert.equal(straight.cars.length, 6);
    assert.equal(straight.gangways.length, 5);
    assert.ok(Math.abs(straight.cars[0].relZ - 10.0) < 1e-6);
    assert.ok(Math.abs(straight.cars[5].relZ - 108.0) < 1e-6);
    assert.ok(Math.abs(straight.gangways[0].relZ - 19.8) < 1e-6);
    assert.equal(straight.cars[3].relYawRad, 0);
  });

  it('bends cars and gangways progressively along a tight curved spline', () => {
    const sampler = createCircularArcSampler(180);
    const pose = computeArticulatedConsistPose(sampler, 160, 1, 0, 6, 19.6, 6.3, 10.0);
    assert.equal(pose.cars.length, 6);
    assert.equal(pose.gangways.length, 5);
    assert.ok(Math.abs(pose.cars[0].relYawRad) < Math.abs(pose.cars[5].relYawRad));
    assert.ok(Math.abs(pose.cars[5].relX) > 25, 'rear car must sweep laterally along tight curve');
    assert.ok(Math.abs(pose.gangways[2].relYawRad) > 0.1, 'middle gangway must articulate between curved cars');
  });

  it('tracks real M1_M2 Świętokrzyska connector curves cleanly for both forward and opposite directions', () => {
    const connector = getMetroLineSpec('M1_M2');
    const alignment = new TrackAlignment(connector.id, connector.stations, {
      hasSurfaceStart: connector.hasSurfaceStart,
      tunnelPortalDistanceM: connector.tunnelPortalDistanceM,
      alignmentIntensity: 'curvy',
    });
    const curve = alignment.curveZones[0];
    assert.ok(curve, 'M1_M2 connector must expose curve zones');
    const midCurveS = (curve.startM + curve.endM) * 0.5 + 45;
    const fwdPose = computeArticulatedConsistPose(alignment, midCurveS, 1, 0);
    const revPose = computeArticulatedConsistPose(alignment, midCurveS, -1, 4.3);
    assert.ok(fwdPose.cars.some((c) => Math.abs(c.relYawRad) > 0.02));
    assert.ok(revPose.cars.some((c) => Math.abs(c.relYawRad) > 0.02));
  });
});
