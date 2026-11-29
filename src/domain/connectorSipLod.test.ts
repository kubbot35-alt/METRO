import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ACHIEVEMENT_CATALOG, evaluateUnlockedAchievementIds } from './achievementCatalog';
import { StationAnnouncementTracker } from './announcementTracker';
import { computeCabSuspensionTargets, computePassingTrainPressureImpulse } from './cabSuspensionMath';
import {
  CONNECTOR_CLEAR_XP_BONUS,
  CONNECTOR_SPEED_LIMIT_KMH,
  M1_M2_CONNECTOR_LINE_ID,
  evaluateConnectorTurnoutSway,
  isInsideConnectorTunnel,
  resolveConnectorZoneSpan,
} from './connectorRouteSpec';
import { calculateCourseXp } from './driverRankCatalog';
import { localizeAnnouncement, localizeRadioDispatch } from './i18nDynamic';
import { METRO_LINE_CATALOG, METRO_LINE_M1_M2_CONNECTOR, getMetroLineSpec } from './routeData';
import { compileRouteVariant, getRouteStartOptions } from './routeVariant';
import { DEFAULT_GAME_SETTINGS, sanitizeGameSettings } from './settingsService';
import { MetroSimulationEngine } from './metroSimulation';
import { MetroScoringRules } from './scoringRules';
import { getLineTrackAlignment } from './trackAlignment';
import { MetroTrainPhysics } from './trainPhysics';

describe('M1 <-> M2 Technical Connector Route & Alignment', () => {
  it('registers M1_M2 connector route in catalog with Świętokrzyska -> Rondo ONZ transition and 20 km/h SOP-2 zone', () => {
    assert.ok(METRO_LINE_CATALOG.some((l) => l.id === M1_M2_CONNECTOR_LINE_ID));
    const spec = getMetroLineSpec(M1_M2_CONNECTOR_LINE_ID);
    assert.equal(spec.id, 'M1_M2');
    const swIdx = spec.stations.findIndex((s) => s.name === 'Świętokrzyska');
    const onzIdx = spec.stations.findIndex((s) => s.name === 'Rondo ONZ');
    assert.ok(swIdx >= 0);
    assert.equal(onzIdx, swIdx + 1);

    const span = resolveConnectorZoneSpan(spec.id, spec.stations);
    assert.ok(span !== null);
    const midConnectorM = (span.startM + span.endM) * 0.5;
    assert.equal(isInsideConnectorTunnel(spec.id, spec.stations, midConnectorM), true);
    assert.equal(isInsideConnectorTunnel(spec.id, spec.stations, 100), false);

    const zone20 = spec.speedZones.find((z) => z.limitKmh === CONNECTOR_SPEED_LIMIT_KMH);
    assert.ok(zone20, 'Expected 20 km/h speed zone across technical connector');
  });

  it('preserves connector 20 km/h speed zone, tight curve, and +3.6% grade when starting from Centrum (index 11)', () => {
    const options = getRouteStartOptions(METRO_LINE_M1_M2_CONNECTOR, 'normal');
    const centrumOpt = options.find((o) => o.labelPl.includes('Centrum'));
    assert.ok(centrumOpt);
    assert.ok(centrumOpt.labelPl.includes('przed Łącznicą M1→M2'));
    assert.ok(centrumOpt.labelEn.includes('before M1→M2 Connector'));

    const compiled = compileRouteVariant(METRO_LINE_M1_M2_CONNECTOR, 'normal', centrumOpt.startIndex);
    const span = resolveConnectorZoneSpan(compiled.id, compiled.stations);
    assert.ok(span !== null);
    assert.ok(compiled.speedZones.some((z) => z.limitKmh === 20));

    const alignment = getLineTrackAlignment(compiled.id, compiled.stations, {
      hasSurfaceStart: compiled.hasSurfaceStart,
      tunnelPortalDistanceM: compiled.tunnelPortalDistanceM,
    });
    const midM = (span.startM + span.endM) * 0.5;
    const sample = alignment.sample(midM);
    assert.equal(alignment.getCurveSpeedLimitAt(midM), 20);
    assert.ok(Math.abs(sample.curvatureRadPerM) > 0.003, 'Expected tight connector curvature');
    assert.ok(sample.gradePercent > 1.8, 'Expected steep uphill connector grade');
    assert.notEqual(evaluateConnectorTurnoutSway(compiled.id, compiled.stations, span.startM), 0);
  });

  it('unlocks m1_m2_connector achievement and awards +180 XP bonus after traversing connector', () => {
    assert.ok(ACHIEVEMENT_CATALOG.some((a) => a.id === 'm1_m2_connector'));
    const compiled = compileRouteVariant(METRO_LINE_M1_M2_CONNECTOR, 'normal', 11);
    const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
    sim.setMetroLineSpec(compiled);
    sim.start();

    const snapBefore = sim.getSnapshot();
    const span = resolveConnectorZoneSpan(compiled.id, compiled.stations)!;
    assert.equal(evaluateUnlockedAchievementIds(snapBefore, new Set()).includes('m1_m2_connector'), false);

    const afterConnectorSnap = {
      ...snapBefore,
      kinematics: { ...snapBefore.kinematics, positionM: span.endM + 15 },
    };
    const unlocked = evaluateUnlockedAchievementIds(afterConnectorSnap, new Set());
    assert.equal(unlocked.includes('m1_m2_connector'), true);

    const xpReward = calculateCourseXp(afterConnectorSnap, 0);
    assert.ok(xpReward.gainedXp >= CONNECTOR_CLEAR_XP_BONUS);
  });
});

describe('SIP Voice Announcer (Lektor SIP), Door Closing Warning & Passing Train Pressure Wave', () => {
  it('includes Świętokrzyska transfer notice and door closing warning in PL and EN', () => {
    const tracker = new StationAnnouncementTracker();
    tracker.update(1, 'Świętokrzyska', 480, 32, 0.2, 'right');
    const nextAnn = tracker.getCurrent();
    assert.ok(nextAnn !== null);
    assert.equal(nextAnn.kind, 'next');
    assert.ok(nextAnn.spokenText?.includes('Stacja przesiadkowa do drugiej linii metra'));

    const locNextEn = localizeAnnouncement('en', nextAnn);
    assert.ok(locNextEn?.spokenText.includes('Transfer station to the second metro line'));

    tracker.triggerDoorClosingWarning('Świętokrzyska');
    const doorAnn = tracker.getCurrent();
    assert.ok(doorAnn !== null);
    assert.equal(doorAnn.kind, 'door_closing');
    assert.ok(doorAnn.text.includes('Uwaga, drzwi się zamykają'));

    const locDoorEn = localizeAnnouncement('en', doorAnn);
    assert.ok(locDoorEn?.displayText.includes('Stand clear, doors closing'));
    assert.ok(locDoorEn?.spokenText.includes('Attention please, doors are closing'));
  });

  it('localizes M1 -> M2 connector radio clearance message and persists voiceAnnouncerEnabled setting', () => {
    assert.equal(DEFAULT_GAME_SETTINGS.voiceAnnouncerEnabled, true);
    const sanitizedOff = sanitizeGameSettings({ ...DEFAULT_GAME_SETTINGS, voiceAnnouncerEnabled: false });
    assert.equal(sanitizedOff.voiceAnnouncerEnabled, false);

    const locRadio = localizeRadioDispatch('en', {
      active: true,
      messageId: 7,
      category: 'inspection',
      stationName: 'Świętokrzyska',
      text: 'Dyspozytor: Zgoda na wjazd na łącznicę techniczną M1 → M2 za stacją Świętokrzyska. Zwrotnica przełożona, tarcza manewrowa Ms2 (biała) — limit SOP-2 20 km/h, potwierdź [R].',
      spokenText: 'Zgoda na wjazd na łącznicę techniczną M1 M2.',
      remainingSec: 15,
      maxWindowSec: 18,
      acknowledgedCount: 0,
      slipperyRailsActive: false,
    });
    assert.ok(locRadio.displayText.includes('Cleared to enter M1 → M2 technical connector'));
  });

  it('computes bipolar aerodynamic pressure-wave cab jolt when oncoming train passes within 28m', () => {
    const farImpulse = computePassingTrainPressureImpulse(500, 620, 18);
    assert.equal(farImpulse, 0);

    const bowImpulse = computePassingTrainPressureImpulse(500, 514, 18);
    const wakeImpulse = computePassingTrainPressureImpulse(500, 486, 18);
    assert.ok(bowImpulse > 0.1, 'Approaching nose should push cab with positive pressure impulse');
    assert.ok(wakeImpulse < -0.1, 'Passing tail wake should pull cab with negative suction impulse');

    const calmTargets = computeCabSuspensionTargets({
      speedKmh: 50,
      netAccelerationMs2: 0,
      cantRollRad: 0,
      curvatureRadPerM: 0,
      turnoutSwayFactor: 0,
      bobPhaseRad: 0,
      vibPhaseRad: 0,
      cabShakeEnabled: true,
      passingTrainImpulse: 0,
    });
    const joltTargets = computeCabSuspensionTargets({
      speedKmh: 50,
      netAccelerationMs2: 0,
      cantRollRad: 0,
      curvatureRadPerM: 0,
      turnoutSwayFactor: 0,
      bobPhaseRad: 0,
      vibPhaseRad: 0,
      cabShakeEnabled: true,
      passingTrainImpulse: bowImpulse,
    });
    assert.notEqual(joltTargets.targetOffsetX, calmTargets.targetOffsetX);
    assert.notEqual(joltTargets.targetRollRad, calmTargets.targetRollRad);
  });
});
