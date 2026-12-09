import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LINE_M1_M2_CONNECTOR_STATIONS,
  LINE_M1_STATIONS,
  LINE_M2_M3_CONNECTOR_STATIONS,
  LINE_M2_STATIONS,
  LINE_M3_STATIONS,
  LINE_MUSEUM_NIGHT_STATIONS,
} from '../engine/stations/metroLineCatalog';
import {
  EXIT_PORTAL_SEMAPHORE_OFFSET_M,
  TUNNEL_DEPARTURE_SBL_OFFSET_M,
} from '../engine/systems/signalCatalog';
import {
  buildSemaphoreDistances,
  isDistanceInsideStationPlatformZone,
  isPortalExitSignalStation,
  TunnelSignalSystem,
} from './signalSystem';
import {
  evaluateStationWalkSurface,
  STATION_MEZZ_NORTH_BACK_Z,
  STATION_MEZZ_SOUTH_BACK_Z,
  STATION_MEZZANINE_CEILING_Y,
  STATION_MEZZANINE_FLOOR_Y,
  STATION_NORTH_ESC_BOTTOM_Z,
  STATION_NORTH_ESC_TOP_Z,
  STATION_NORTH_GATE_Z,
  STATION_PLATFORM_FLOOR_Y,
  STATION_SOUTH_ESC_BOTTOM_Z,
  STATION_SOUTH_ESC_TOP_Z,
} from './stationMezzanineGeometry';
import {
  getMezzanineTicketMachinePositions,
  isNearMezzanineTicketMachine,
  issueMetroTicket,
} from './ticketMachineCatalog';
import { buildInitialDispatcherSignals } from './trafficDispatcherHelpers';
import { WalkAroundSystem } from './walkAroundSystem';
import { computeUndergroundShellSpans } from '../engine/tracks/turnoutChamberCatalog';

test('zero semaphores sit inside any passenger platform zone across M1, M2, M3, connectors and museum lines', () => {
  const allRoutes = [
    { name: 'M1', stations: LINE_M1_STATIONS },
    { name: 'M2', stations: LINE_M2_STATIONS },
    { name: 'M3', stations: LINE_M3_STATIONS },
    { name: 'M1-M2', stations: LINE_M1_M2_CONNECTOR_STATIONS },
    { name: 'M2-M3', stations: LINE_M2_M3_CONNECTOR_STATIONS },
    { name: 'Museum', stations: LINE_MUSEUM_NIGHT_STATIONS },
  ];
  for (const route of allRoutes) {
    const distances = buildSemaphoreDistances(route.stations);
    assert.equal(distances.length, route.stations.length * 2, `${route.name} preserves 2 signals/station`);
    for (let i = 0; i < distances.length; i += 1) {
      assert.equal(
        isDistanceInsideStationPlatformZone(distances[i], route.stations),
        false,
        `${route.name} signal at ${distances[i]}m must stay off passenger platforms`,
      );
      if (i > 0) assert.ok(distances[i] > distances[i - 1], `${route.name} signals stay strictly ascending`);
    }
    const occSignals = buildInitialDispatcherSignals(route.stations);
    for (const sig of occSignals) {
      assert.equal(
        isDistanceInsideStationPlatformZone(sig.distanceM, route.stations),
        false,
        `${route.name} OCC signal ${sig.code} at ${sig.distanceM}m must stay off platforms`,
      );
    }
  }
});

test('junction/interchange/terminus stations place exit semaphores at portal (+15m) and intermediate stations place SBL inside tunnels', () => {
  const m1Dists = buildSemaphoreDistances(LINE_M1_STATIONS);
  LINE_M1_STATIONS.forEach((st, idx) => {
    const secondSignalM = m1Dists[idx * 2 + 1];
    if (isPortalExitSignalStation(st, idx, LINE_M1_STATIONS.length)) {
      assert.equal(secondSignalM, st.distanceM + EXIT_PORTAL_SEMAPHORE_OFFSET_M, `${st.name} exit portal`);
    } else {
      assert.equal(secondSignalM, st.distanceM + TUNNEL_DEPARTURE_SBL_OFFSET_M, `${st.name} tunnel SBL`);
    }
  });
});

test('stopping accurately at W4 never triggers false S1 SPAD and clears red exit portal semaphore after dwell', () => {
  const kabatyDist = LINE_M1_STATIONS[0].distanceM;
  const portalSignalDist = kabatyDist + EXIT_PORTAL_SEMAPHORE_OFFSET_M;
  const rolls = [0.0, 0.1];
  let idx = 0;
  const system = new TunnelSignalSystem([portalSignalDist], () => rolls[idx++ % rolls.length]);
  assert.equal(system.getNextSignal(kabatyDist)?.aspect, 'red');

  const stopAtW4 = system.step(kabatyDist - 12, kabatyDist + 4, 0, 0.05);
  assert.equal(stopAtW4.redSignalViolated, false, 'stopping within W4 tolerance must never trigger S1 SPAD');

  let cleared = false;
  for (let i = 0; i < 160; i += 1) {
    const res = system.step(kabatyDist, kabatyDist, 0, 0.05);
    if (res.clearedToGreen) { cleared = true; break; }
  }
  assert.equal(cleared, true, 'red exit portal semaphore clears cleanly while waiting at W4');
  assert.equal(system.getNextSignal(kabatyDist)?.aspect, 'green');
});

test('mezzanine ceiling maintains >= 3.5m headroom and escalators smoothly climb to walkable upper concourse', () => {
  assert.ok(STATION_MEZZANINE_CEILING_Y - STATION_MEZZANINE_FLOOR_Y >= 3.5, 'at least 3.5m mezzanine clearance');

  // Climb North escalator on island platform (centerX = -4.9)
  let x = -4.9;
  let z = STATION_NORTH_ESC_BOTTOM_Z;
  let floorY = STATION_PLATFORM_FLOOR_Y;
  for (let step = 0; step < 30; step += 1) {
    const nextZ = z - 0.5;
    const sample = evaluateStationWalkSurface(x, nextZ, x, z, floorY, 'island', -1);
    x = sample.x;
    z = sample.stationRelZ;
    floorY = sample.floorY;
  }
  assert.equal(floorY, STATION_MEZZANINE_FLOOR_Y, 'reaches upper mezzanine deck cleanly');

  // Walk laterally across full mezzanine width, guarded from falling off glass balustrade
  const balconyCheck = evaluateStationWalkSurface(-11.0, STATION_NORTH_ESC_TOP_Z + 2.0, -11.0, STATION_NORTH_ESC_TOP_Z - 1.0, STATION_MEZZANINE_FLOOR_Y, 'island', -1);
  assert.equal(balconyCheck.zone, 'mezzanine_north');
  assert.ok(balconyCheck.stationRelZ <= STATION_NORTH_ESC_TOP_Z, 'balustrade blocks falling over balcony edge');

  // Walk into ascending exit stairs
  const exitStairs = evaluateStationWalkSurface(-4.9, STATION_MEZZ_NORTH_BACK_Z - 2.6, -4.9, STATION_MEZZ_NORTH_BACK_Z, STATION_MEZZANINE_FLOOR_Y, 'island', -1);
  assert.equal(exitStairs.zone, 'exit_stairs_north');
  assert.ok(exitStairs.floorY > STATION_MEZZANINE_FLOOR_Y, 'exit stairs ascend toward street');

  // Side-platform South escalator check
  let sx = 5.15;
  let sz = STATION_SOUTH_ESC_BOTTOM_Z;
  let sy = STATION_PLATFORM_FLOOR_Y;
  for (let step = 0; step < 30; step += 1) {
    const sample = evaluateStationWalkSurface(sx, sz + 0.5, sx, sz, sy, 'side', 1);
    sx = sample.x;
    sz = sample.stationRelZ;
    sy = sample.floorY;
  }
  assert.equal(sy, STATION_MEZZANINE_FLOOR_Y, 'side-platform South escalator reaches mezzanine cleanly');
  const southStairs = evaluateStationWalkSurface(-2.2, STATION_MEZZ_SOUTH_BACK_Z + 2.0, -2.2, STATION_MEZZ_SOUTH_BACK_Z, STATION_MEZZANINE_FLOOR_Y, 'side', 1);
  assert.equal(southStairs.zone, 'exit_stairs_south');
});

test('WalkAroundSystem climbs escalator to mezzanine and returns safely in station and passenger roam modes', () => {
  const walk = new WalkAroundSystem();
  const ctx = {
    phase: 'playing' as const,
    gameMode: 'duty' as const,
    trainModelId: 'varsovia' as const,
    speedKmh: 0,
    positionM: 600,
    hasSurfaceStart: false,
    inDepotArea: false,
    distanceToStationM: 0,
    nearestStationDistanceM: 600,
    platformLayout: 'island' as const,
    platformSide: 'left' as const,
    doorState: 'open' as const,
    turnaroundPhase: 'inactive' as const,
    coldDarkEnabled: false,
  };
  assert.equal(walk.enter(ctx), true);
  walk.setLookAngles(0, 0);
  let snap = walk.getState(ctx);
  assert.equal(snap.active, true);
  assert.equal(snap.location, 'station');
  assert.equal(snap.floorY, STATION_PLATFORM_FLOOR_Y);

  // Walk slightly back along platform to approach bottom of North escalator cleanly, then climb forward onto mezzanine
  for (let i = 0; i < 45; i += 1) {
    walk.step(
      { forward: false, backward: true, left: snap.localX > -4.85, right: snap.localX < -4.95, sprint: true },
      ctx,
      0.05,
    );
    snap = walk.getState(ctx);
  }
  for (let i = 0; i < 120; i += 1) {
    walk.step(
      { forward: true, backward: false, left: snap.localX > -4.85, right: snap.localX < -4.95, sprint: true },
      ctx,
      0.05,
    );
    snap = walk.getState(ctx);
  }
  assert.ok((snap.floorY ?? 0) >= STATION_MEZZANINE_FLOOR_Y - 0.05, `expected to climb onto mezzanine, got y=${snap.floorY}`);
  assert.ok(snap.walkZone === 'mezzanine_north' || snap.walkZone === 'exit_stairs_north');

  // Verify Passenger Mode platform roam also enters station walk and climbs to mezzanine
  walk.exit();
  const paxCtx = { ...ctx, gameMode: 'passenger' as const, passengerPlatformRoamActive: true };
  assert.equal(walk.enter(paxCtx), true);
  let paxSnap = walk.getState(paxCtx);
  assert.equal(paxSnap.location, 'station');
  assert.equal(paxSnap.anchorStationDistanceM, 600);
  for (let i = 0; i < 120; i += 1) {
    walk.step(
      { forward: true, backward: false, left: paxSnap.localX > -4.85, right: paxSnap.localX < -4.95, sprint: true },
      paxCtx,
      0.05,
    );
    paxSnap = walk.getState(paxCtx);
  }
  assert.ok((paxSnap.floorY ?? 0) >= STATION_MEZZANINE_FLOOR_Y - 0.05, `passenger roam climbs mezzanine, got y=${paxSnap.floorY}`);
});

test('underground tunnel shell cutouts keep full station halls including South escalators and mezzanines clear across M1, M2, and M3', () => {
  const routes = [
    { name: 'M1', stations: LINE_M1_STATIONS },
    { name: 'M2', stations: LINE_M2_STATIONS },
    { name: 'M3', stations: LINE_M3_STATIONS },
  ];
  for (const route of routes) {
    const lastDist = route.stations[route.stations.length - 1].distanceM + 500;
    const spans = computeUndergroundShellSpans(0, lastDist, route.stations, []);
    for (const st of route.stations) {
      const southHallEndM = st.distanceM - 132.5;
      const northHallEndM = st.distanceM + 15.5;
      for (const span of spans) {
        const overlapsStationHall = span.startM < northHallEndM && span.endM > southHallEndM;
        assert.equal(
          overlapsStationHall,
          false,
          `${route.name} ${st.name}: tunnel span [${span.startM}, ${span.endM}] intrudes into station hall [${southHallEndM}, ${northHallEndM}]`,
        );
      }
    }
  }
});

test('mezzanine side security walls block fare evasion while central gate allows exit and ticket-validated re-entry', () => {
  // Island platform midX = -4.9, North gate line at STATION_NORTH_GATE_Z (-4.1)
  // Attempt to walk around the left side of the fare gates (x = -10.5) from paid side toward exit -> BLOCKED!
  const sideBypass = evaluateStationWalkSurface(
    -10.5,
    STATION_NORTH_GATE_Z - 1.5,
    -10.5,
    STATION_NORTH_GATE_Z + 1.5,
    STATION_MEZZANINE_FLOOR_Y,
    'island',
    -1,
    true,
  );
  assert.equal(sideBypass.fareGateBlocked, true, 'side glass security wall must block walking around the gates');
  assert.ok(sideBypass.stationRelZ > STATION_NORTH_GATE_Z, 'player stays on escalator side of barrier wall');

  // Exiting through central gate (x = -4.9) works even without ticket
  const exitPass = evaluateStationWalkSurface(
    -4.9,
    STATION_NORTH_GATE_Z - 0.2,
    -4.9,
    STATION_NORTH_GATE_Z + 1.2,
    STATION_MEZZANINE_FLOOR_Y,
    'island',
    -1,
    false,
  );
  assert.equal(exitPass.fareGateBlocked, false, 'central gate allows exiting toward ticket machines');

  // Re-entering from unpaid vestibule WITHOUT ticket -> BLOCKED!
  const reentryBlocked = evaluateStationWalkSurface(
    -4.9,
    STATION_NORTH_GATE_Z + 0.2,
    -4.9,
    STATION_NORTH_GATE_Z - 1.4,
    STATION_MEZZANINE_FLOOR_Y,
    'island',
    -1,
    false,
  );
  assert.equal(reentryBlocked.fareGateBlocked, true, 're-entry without valid ticket must be blocked');
  assert.ok(reentryBlocked.stationRelZ < STATION_NORTH_GATE_Z, 'player held on unpaid side until ticket is purchased');

  // Re-entering WITH a valid ticket -> ALLOWED!
  const reentryAllowed = evaluateStationWalkSurface(
    -4.9,
    STATION_NORTH_GATE_Z + 0.2,
    -4.9,
    STATION_NORTH_GATE_Z - 1.4,
    STATION_MEZZANINE_FLOOR_Y,
    'island',
    -1,
    true,
  );
  assert.equal(reentryAllowed.fareGateBlocked, false, 'valid WTP ticket unlocks re-entry through central gate');
});

test('mezzanine ZTM ticket machines detect proximity and issue valid Warsaw WTP tickets', () => {
  const machines = getMezzanineTicketMachinePositions('island');
  assert.equal(machines.length, 4);
  assert.equal(isNearMezzanineTicketMachine(machines[0].x + 0.6, machines[0].stationRelZ + 0.4, 'island'), true);
  assert.equal(isNearMezzanineTicketMachine(-4.9, STATION_NORTH_ESC_TOP_Z, 'island'), false);

  const ticket = issueMetroTicket('single_75m', 'blik', 'Centrum', 8 * 60 + 30, 4219);
  assert.equal(ticket.stationName, 'Centrum');
  assert.equal(ticket.issuedClock, '08:30');
  assert.equal(ticket.validUntilClock, '09:45');
  assert.equal(ticket.pricePln, 4.4);
  assert.match(ticket.code, /^WTP-\d{4}-Z1$/);
});
