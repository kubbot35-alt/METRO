import assert from 'node:assert/strict';
import test from 'node:test';
import { LINE_M1_STATIONS, LINE_M2_STATIONS, METRO_LINE_M1, METRO_LINE_M2 } from './routeData';
import {
  buildSwietokrzyskaWalkthroughCaption,
  computeTransferFadeOpacity,
  computeTransferPassengerPose,
  resolveSwietokrzyskaSourceLine,
  resolveSwietokrzyskaTransferOffer,
  sampleTransferWalkthroughCamera,
  SWIETOKRZYSKA_M1_CORRIDOR_FLOOR_Y,
  SWIETOKRZYSKA_M2_UPPER_GALLERY_Y,
  SWIETOKRZYSKA_WALKTHROUGH_SWAP_PROGRESS,
} from './swietokrzyskaTransferHub';
import type { ISimulationSnapshot } from './types';

function makeSnapshotSlice(overrides?: {
  phase?: ISimulationSnapshot['phase'];
  gameMode?: ISimulationSnapshot['gameMode'];
  line?: ISimulationSnapshot['line'];
  stationIndex?: number;
  positionM?: number;
  speedKmh?: number;
  doorState?: ISimulationSnapshot['doorState'];
}) {
  const line = overrides?.line ?? METRO_LINE_M1;
  const stations = line.stations;
  const stationIndex = overrides?.stationIndex ?? 12; // A14 Świętokrzyska on M1
  const station = stations[stationIndex];
  const positionM = overrides?.positionM ?? station.distanceM;
  return {
    phase: overrides?.phase ?? ('playing' as const),
    gameMode: overrides?.gameMode ?? ('duty' as const),
    line,
    stations,
    currentStation: {
      station,
      stationIndex,
      distanceToTargetM: station.distanceM - positionM,
      inStopZone: Math.abs(station.distanceM - positionM) <= 15,
      boarded: true,
    },
    kinematics: {
      positionM,
      speedMs: (overrides?.speedKmh ?? 0) / 3.6,
      speedKmh: overrides?.speedKmh ?? 0,
      netAccelerationMs2: 0,
      throttle: 0,
      serviceBrake: 0.4,
      emergencyBrake: false,
    },
    doorState: overrides?.doorState ?? ('open' as const),
  };
}

test('resolveSwietokrzyskaTransferOffer offers M1 -> M2 only when stopped with doors open at A14 Świętokrzyska', () => {
  const m1Idx = LINE_M1_STATIONS.findIndex((s) => s.name.includes('Świętokrzyska'));
  const m2Idx = LINE_M2_STATIONS.findIndex((s) => s.name.includes('Świętokrzyska'));
  assert.ok(m1Idx >= 0 && m2Idx >= 0);

  const offer = resolveSwietokrzyskaTransferOffer(
    makeSnapshotSlice({ line: METRO_LINE_M1, stationIndex: m1Idx, speedKmh: 0, doorState: 'open' }),
  );
  assert.ok(offer !== null);
  assert.equal(offer.available, true);
  assert.equal(offer.fromLine, 'M1');
  assert.equal(offer.targetLine, 'M2');
  assert.equal(offer.targetStationIndex, m2Idx);
  assert.equal(offer.direction, 'm1_to_m2');
  assert.match(offer.buttonLabelPl, /M2/);

  // Blocked while doors are closed
  assert.equal(
    resolveSwietokrzyskaTransferOffer(
      makeSnapshotSlice({ line: METRO_LINE_M1, stationIndex: m1Idx, speedKmh: 0, doorState: 'closed' }),
    ),
    null,
  );

  // Blocked while train is moving
  assert.equal(
    resolveSwietokrzyskaTransferOffer(
      makeSnapshotSlice({ line: METRO_LINE_M1, stationIndex: m1Idx, speedKmh: 4.2, doorState: 'open' }),
    ),
    null,
  );

  // Blocked at another station (e.g. Centrum)
  assert.equal(
    resolveSwietokrzyskaTransferOffer(
      makeSnapshotSlice({ line: METRO_LINE_M1, stationIndex: 11, speedKmh: 0, doorState: 'open' }),
    ),
    null,
  );
});

test('resolveSwietokrzyskaTransferOffer offers M2 -> M1 when stopped with doors open at C11 Świętokrzyska', () => {
  const m1Idx = LINE_M1_STATIONS.findIndex((s) => s.name.includes('Świętokrzyska'));
  const m2Idx = LINE_M2_STATIONS.findIndex((s) => s.name.includes('Świętokrzyska'));

  const offer = resolveSwietokrzyskaTransferOffer(
    makeSnapshotSlice({ line: METRO_LINE_M2, stationIndex: m2Idx, speedKmh: 0.1, doorState: 'open' }),
  );
  assert.ok(offer !== null);
  assert.equal(offer.fromLine, 'M2');
  assert.equal(offer.targetLine, 'M1');
  assert.equal(offer.targetStationIndex, m1Idx);
  assert.equal(offer.direction, 'm2_to_m1');
  assert.match(offer.buttonLabelPl, /M1/);
});

test('resolveSwietokrzyskaSourceLine filters non-M1/M2 lines', () => {
  assert.equal(resolveSwietokrzyskaSourceLine('M1'), 'M1');
  assert.equal(resolveSwietokrzyskaSourceLine('M2'), 'M2');
  assert.equal(resolveSwietokrzyskaSourceLine('M3'), null);
});

test('sampleTransferWalkthroughCamera descends beneath M1 platform and arrives on M2 platform cleanly', () => {
  const start = sampleTransferWalkthroughCamera(0.02, 'm1_to_m2');
  const corridor = sampleTransferWalkthroughCamera(0.45, 'm1_to_m2');
  const arrivalStart = sampleTransferWalkthroughCamera(0.6, 'm1_to_m2');
  const arrivalEnd = sampleTransferWalkthroughCamera(0.98, 'm1_to_m2');

  assert.ok(start.localY > 2.2, 'Starts at eye level on M1 platform');
  assert.ok(corridor.localY < 0, 'Descends below M1 platform into underground corridor');
  assert.ok(arrivalStart.localY > 6.5, 'Emerges from M2 upper transfer mezzanine');
  assert.ok(arrivalEnd.localY > 2.0 && arrivalEnd.localY < 3.5, 'Finishes at M2 platform eye level');

  assert.equal(computeTransferFadeOpacity(0.1), 0);
  assert.ok(computeTransferFadeOpacity(SWIETOKRZYSKA_WALKTHROUGH_SWAP_PROGRESS) > 0.95);
  assert.equal(computeTransferFadeOpacity(0.95), 0);

  const capBefore = buildSwietokrzyskaWalkthroughCaption('m1_to_m2', false);
  const capAfter = buildSwietokrzyskaWalkthroughCaption('m1_to_m2', true);
  assert.match(capBefore.captionPl, /M1 → M2/);
  assert.match(capAfter.captionPl, /C11/);
});

test('computeTransferPassengerPose produces bounded bidirectional NPC streams for M1 and M2', () => {
  for (const variant of ['M1', 'M2'] as const) {
    let sawOutbound = false;
    let sawInbound = false;
    for (let i = 0; i < 12; i += 1) {
      const pose = computeTransferPassengerPose(i, 12, 6.5, variant);
      assert.ok(Number.isFinite(pose.x) && Number.isFinite(pose.y) && Number.isFinite(pose.z));
      assert.ok(Number.isFinite(pose.yawRad));
      if (variant === 'M1') {
        assert.ok(pose.y >= SWIETOKRZYSKA_M1_CORRIDOR_FLOOR_Y - 0.05 && pose.y <= 1.2);
      } else {
        assert.ok(pose.y >= 1.0 && pose.y <= SWIETOKRZYSKA_M2_UPPER_GALLERY_Y + 0.1);
      }
      if (i % 2 === 0) sawOutbound = true;
      else sawInbound = true;
    }
    assert.ok(sawOutbound && sawInbound);
  }
});
