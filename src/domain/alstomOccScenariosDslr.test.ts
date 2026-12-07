import assert from 'node:assert/strict';
import test from 'node:test';
import { computeIgbtHarmonicProfile } from './audioSynthesisMath';
import { getLicenseExamSpec, LICENSE_EXAM_CATALOG } from './examCatalog';
import { MetroSimulationEngine } from './metroSimulation';
import {
  buildPhotoCssFilter,
  focalLengthToFovDeg,
  getPhotoFilterSpec,
  PHOTO_FILTERS,
  PhotoCameraController,
} from './photoMode';
import { MetroScoringRules } from './scoringRules';
import { STORY_SCENARIO_CATALOG } from './storyScenarioCatalog';
import { evaluateScenarioMedal, pickBetterScenarioMedal } from './storyScenarioSystem';
import { getTrainModelSpec, TRAIN_CATALOG } from './trainCatalog';
import { getLiveriesForTrain } from './trainLiveryCatalog';
import { MetroTrainPhysics } from './trainPhysics';
import { getTrainTechnicalSpecs } from './trainSpecsCatalog';

test('Alstom Metropolis 98B catalog, specs, liveries, ONIX audio, and Exam 4', () => {
  assert.equal(TRAIN_CATALOG.length, 4);
  const alstom = getTrainModelSpec('alstom');
  assert.equal(alstom.id, 'alstom');
  assert.equal(alstom.visual.theme, 'alstom');
  assert.equal(alstom.audio.onixMultistage, true);

  const specs = getTrainTechnicalSpecs('alstom');
  assert.equal(specs.lengthMeters, 116.7);
  assert.equal(specs.massTons, 178);

  const liveries = getLiveriesForTrain('alstom');
  assert.ok(liveries.some((l) => l.id === 'depot_alstom_onix'));

  assert.equal(LICENSE_EXAM_CATALOG.length, 4);
  const exam4 = getLicenseExamSpec('exam_alstom');
  assert.equal(exam4.trainModelId, 'alstom');
  assert.equal(exam4.rewardLiveryId, 'depot_alstom_onix');

  // Verify iconic ONIX 10–35 km/h stepping harmonics
  const lowStep = computeIgbtHarmonicProfile('alstom', 12, 0.7, 0);
  const midStep = computeIgbtHarmonicProfile('alstom', 23, 0.7, 0);
  const highStep = computeIgbtHarmonicProfile('alstom', 33, 0.7, 0);
  assert.ok(lowStep.fundamentalGain > 0);
  assert.ok(midStep.fundamentalHz > lowStep.fundamentalHz);
  assert.ok(highStep.fundamentalHz > midStep.fundamentalHz);
});

test('OCC 2.0 switches, Sz authorization, STP reserve dispatch, and Live Jump-In 3D', () => {
  const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  sim.setGameMode('dispatcher');
  sim.start();

  const snap0 = sim.getSnapshot();
  assert.equal(snap0.gameMode, 'dispatcher');
  assert.ok(snap0.trafficDispatcher.switches.length >= 3);
  assert.ok(snap0.trafficDispatcher.trains.length >= 3);

  const firstSwitch = snap0.trafficDispatcher.switches[0];
  sim.toggleDispatcherSwitch(firstSwitch.id);
  const afterSwitch = sim.getSnapshot().trafficDispatcher.switches.find((s) => s.id === firstSwitch.id);
  assert.notEqual(afterSwitch?.diverted, firstSwitch.diverted);

  const firstSig = snap0.trafficDispatcher.signals[0];
  sim.toggleDispatcherSignal(firstSig.id);
  sim.authorizeDispatcherSignalSz(firstSig.id);
  const afterSz = sim.getSnapshot().trafficDispatcher.signals.find((s) => s.id === firstSig.id);
  assert.equal(afterSz?.szAuthorized, true);

  const initialCount = snap0.trafficDispatcher.trains.length;
  sim.dispatchReserveFromStp('alstom');
  const afterReserve = sim.getSnapshot();
  assert.equal(afterReserve.trafficDispatcher.trains.length, initialCount + 1);
  assert.equal(afterReserve.trafficDispatcher.reserveStpCount, 2);

  const targetTrain = afterReserve.trafficDispatcher.trains.find((t) => t.modelId === 'alstom') ?? afterReserve.trafficDispatcher.trains[0];
  sim.divertDispatcherTrainToSiding(targetTrain.id);
  assert.equal(sim.getSnapshot().trafficDispatcher.trains.find((t) => t.id === targetTrain.id)?.branch, 'siding');

  sim.routeDispatcherTrainViaConnector(targetTrain.id);
  assert.equal(sim.getSnapshot().trafficDispatcher.trains.find((t) => t.id === targetTrain.id)?.branch, 'connector');

  sim.jumpInDispatcherTrain(targetTrain.id);
  const jumped = sim.getSnapshot();
  assert.equal(jumped.gameMode, 'duty');
  assert.equal(jumped.occJumpInActive, true);
  assert.equal(jumped.occJumpInTrainCode, targetTrain.code);
  assert.equal(jumped.trainModel.id, targetTrain.modelId);

  sim.returnToOccDispatcher();
  const returned = sim.getSnapshot();
  assert.equal(returned.gameMode, 'dispatcher');
  assert.equal(returned.occJumpInActive, false);
});

test('Story Scenarios catalog, start preset, and Bronze/Silver/Gold medal grading', () => {
  assert.equal(STORY_SCENARIO_CATALOG.length, 3);
  const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  sim.startStoryScenario('winter_morning_m1');
  const snap = sim.getSnapshot();
  assert.equal(snap.phase, 'playing');
  assert.equal(snap.trainModel.id, 'alstom');
  assert.equal(snap.weather.mode, 'snow');
  assert.equal(snap.storyScenario?.active, true);
  assert.equal(snap.storyScenario?.scenarioId, 'winter_morning_m1');
  assert.equal(snap.storyScenario?.stages.length, 4);

  assert.equal(evaluateScenarioMedal(4, 4, 0, 12), 'gold');
  assert.equal(evaluateScenarioMedal(4, 4, 1, 35), 'silver');
  assert.equal(evaluateScenarioMedal(3, 4, 2, 45), 'bronze');
  assert.equal(pickBetterScenarioMedal('bronze', 'gold'), 'gold');
  assert.equal(pickBetterScenarioMedal('gold', 'silver'), 'gold');
});

test('Photo Mode DSLR 2.0 focal length 24-120mm, tilt, exposure EV, 5 filters, and watermark', () => {
  assert.equal(PHOTO_FILTERS.length, 5);
  assert.equal(getPhotoFilterSpec('cinematic').id, 'night_cinema');
  assert.equal(getPhotoFilterSpec('vhs').id, 'analog_81');
  assert.equal(getPhotoFilterSpec('noir').id, 'mono');

  const ctrl = new PhotoCameraController();
  const wide = ctrl.setFocalLength(24);
  const tele = ctrl.setFocalLength(120);
  assert.equal(wide.focalLengthMm, 24);
  assert.equal(tele.focalLengthMm, 120);
  assert.ok(wide.fovDeg > tele.fovDeg);
  assert.equal(wide.fovDeg, focalLengthToFovDeg(24));

  const tilted = ctrl.setTilt(25);
  assert.equal(tilted.rollDeg, 20);
  const exposed = ctrl.setExposureEv(0.6);
  assert.equal(exposed.exposureEv, 0.6);
  assert.ok(buildPhotoCssFilter('golden_hour', 0.6).includes('brightness('));

  const noMark = ctrl.setShowWatermark(false);
  assert.equal(noMark.showWatermark, false);
});
