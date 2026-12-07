import { M1_M2_CONNECTOR_LINE_ID, resolveConnectorZoneSpan } from '../connectorRouteSpec';
import { buildSpeedZonesForStations, getMetroLineSpec } from '../routeData';
import { getStoryScenarioSpec } from '../storyScenarioCatalog';
import type { IStoryScenarioTelemetryInput } from '../storyScenarioSystem';
import { getTimeOfDaySpec } from '../timeOfDayCatalog';
import { getTrainModelSpec } from '../trainCatalog';
import { applyLiveryToTrainSpec } from '../trainLiveryCatalog';
import type { IMetroLineSpec, IStationSpec, StoryScenarioId } from '../types';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';

export function buildStoryScenarioLineSpec(scenarioId: StoryScenarioId): IMetroLineSpec {
  const spec = getStoryScenarioSpec(scenarioId);
  const base = getMetroLineSpec(spec.lineId);
  const sliced = base.stations.slice(spec.startStationSlice, spec.startStationSlice + spec.stationCount);
  const offsetM = spec.startStationSlice > 0 ? (sliced[0]?.distanceM ?? 580) - 580 : 0;
  const stations: readonly IStationSpec[] = sliced.map((st, idx) => ({
    ...st,
    id: idx + 1,
    distanceM: st.distanceM - offsetM,
  }));
  const isConnector = spec.lineId === M1_M2_CONNECTOR_LINE_ID;
  return {
    ...base,
    hasSurfaceStart: spec.depotHallStart,
    tunnelPortalDistanceM: spec.depotHallStart ? 300 : null,
    alignmentIntensity: isConnector ? 'curvy' : base.alignmentIntensity,
    stations,
    speedZones: buildSpeedZonesForStations(stations, spec.lineId),
  };
}

export function applyStoryScenarioPresetToState(
  state: ISimulationState,
  sys: ISimulationSystems,
  scenarioId: StoryScenarioId,
  applyLineFn: (nextLine: IMetroLineSpec) => void,
): void {
  const spec = getStoryScenarioSpec(scenarioId);
  state.activeStoryScenarioId = scenarioId;
  state.storyScenarioSzTriggered = false;
  state.gameMode = 'duty';
  state.depotHallStart = spec.depotHallStart;
  state.coldDarkStart = spec.coldDarkStart;
  state.timeOfDay = getTimeOfDaySpec(spec.timeOfDayId);
  state.timeOfDayConfigured = true;
  state.trainModel = applyLiveryToTrainSpec(getTrainModelSpec(spec.trainModelId), state.selectedLiveryId);
  sys.physics.setConfig?.(state.trainModel.physics);
  sys.weather.setMode(spec.weatherMode);
  applyLineFn(buildStoryScenarioLineSpec(scenarioId));
  sys.storyScenario.activate(scenarioId);
  sys.feedback.push(spec.introRadioPl, 0, 'warning');
}

export function buildStoryScenarioTelemetry(
  state: ISimulationState,
  sys: ISimulationSystems,
): IStoryScenarioTelemetryInput {
  const posM = state.kinematics.positionM;
  const conn = resolveConnectorZoneSpan(state.line.id, state.stations);
  const dz = sys.deadZones.getState();
  const disp = sys.liveDispatcher.getState();
  const ta = sys.turnaround.getState(posM);
  const sched = sys.schedule.getSnapshot(state.stationIndex, posM, state.legElapsedTimeSec);
  return {
    positionM: posM,
    speedKmh: state.kinematics.speedKmh,
    coldDarkReady: !sys.coldDark.isEnabled() || sys.coldDark.getState().tractionUnlocked,
    sanderUsed: sys.weather.getState().sanderActive,
    stationsServed: state.stationsServed,
    totalStations: state.stations.length,
    szConfirmed: disp.completedCount > 0 || (disp.kind === 'substitute_sz' && disp.confirmed),
    deadZoneCleanPasses: dz.cleanPassesCount,
    deadZoneTrips: dz.tripsCount,
    passedConnectorZone: conn !== null && posM > conn.endM,
    turnaroundStartedOrDone: ta.phase !== 'inactive' || ta.legsCompleted > 0,
    violationsTotal: state.redSignalViolations + state.overspeedViolations + state.czuwakViolations,
    averageDelaySec: Math.abs(sched.averageDeviationSec),
    runFinished: state.phase === 'gameover',
  };
}

export function stepStoryScenarioSubstep(state: ISimulationState, sys: ISimulationSystems): void {
  if (!state.activeStoryScenarioId) return;
  if (state.activeStoryScenarioId === 'power_fault_node' && !state.storyScenarioSzTriggered && state.kinematics.positionM >= 140) {
    state.storyScenarioSzTriggered = true;
    const stName = state.stations[state.stationIndex]?.name ?? 'Świętokrzyska';
    sys.liveDispatcher.forceTriggerOrder('substitute_sz', state.stationIndex, stName, null);
  }
  const res = sys.storyScenario.step(buildStoryScenarioTelemetry(state, sys));
  if (res.stageAdvancedNow && res.briefingPl) {
    sys.feedback.push(res.briefingPl, 60, 'success');
  }
}
