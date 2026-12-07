import { M1_M2_CONNECTOR_LINE_ID, resolveConnectorZoneSpan } from '../connectorRouteSpec';
import { getLicenseExamSpec } from '../examCatalog';
import type { IExamTelemetryInput } from '../examSystem';
import { buildSpeedZonesForStations, getMetroLineSpec } from '../routeData';
import { getTimeOfDaySpec } from '../timeOfDayCatalog';
import { getTrainModelSpec } from '../trainCatalog';
import { applyLiveryToTrainSpec } from '../trainLiveryCatalog';
import type { ExamId, IMetroLineSpec, IStationSpec } from '../types';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';

export function buildExamLineSpec(examId: ExamId): IMetroLineSpec {
  const spec = getLicenseExamSpec(examId);
  const base = getMetroLineSpec(spec.lineId);
  const sliced = base.stations.slice(spec.startStationSlice, spec.startStationSlice + spec.stationCount);
  const offsetM = spec.startStationSlice > 0 ? (sliced[0]?.distanceM ?? 600) - 600 : 0;
  const stations: readonly IStationSpec[] = sliced.map((st, idx) => ({
    ...st,
    id: idx + 1,
    distanceM: st.distanceM - offsetM,
  }));
  const isConnectorExam = spec.lineId === M1_M2_CONNECTOR_LINE_ID;
  const speedZones = buildSpeedZonesForStations(stations, spec.lineId);
  return {
    ...base,
    hasSurfaceStart: spec.depotHallStart,
    tunnelPortalDistanceM: spec.depotHallStart ? 300 : null,
    alignmentIntensity: isConnectorExam ? 'curvy' : base.alignmentIntensity,
    stations,
    speedZones,
  };
}

export function applyExamPresetToState(
  state: ISimulationState,
  sys: ISimulationSystems,
  examId: ExamId,
  applyLineFn: (nextLine: IMetroLineSpec) => void,
): void {
  const spec = getLicenseExamSpec(examId);
  state.examId = examId;
  state.depotHallStart = spec.depotHallStart;
  state.coldDarkStart = spec.coldDarkRequired;
  state.timeOfDay = getTimeOfDaySpec(spec.timeOfDayId);
  state.timeOfDayConfigured = true;
  state.trainModel = applyLiveryToTrainSpec(getTrainModelSpec(spec.trainModelId), state.selectedLiveryId);
  sys.physics.setConfig?.(state.trainModel.physics);
  applyLineFn(buildExamLineSpec(examId));
  sys.exam.configure(true, examId);
}

export function buildExamTelemetry(state: ISimulationState, sys: ISimulationSystems): IExamTelemetryInput {
  const posM = state.kinematics.positionM;
  const conn = resolveConnectorZoneSpan(state.line.id, state.stations);
  const dz = sys.deadZones.getState();
  return {
    positionM: posM,
    speedKmh: state.kinematics.speedKmh,
    coldDarkReady: !sys.coldDark.isEnabled() || sys.coldDark.getState().tractionUnlocked,
    tcmsResolvedCount: sys.tcms.getState().resolvedFaultsCount,
    bestStopErrorM: state.bestStopErrorM,
    stationsServed: state.stationsServed,
    totalStations: state.stations.length,
    czuwakAcksCount: state.czuwakAcksCount,
    czuwakViolations: state.czuwakViolations,
    overspeedViolations: state.overspeedViolations,
    sop2Interventions: sys.sop2.getState().interventionsCount,
    redSignalViolations: state.redSignalViolations,
    ecoScorePercent: sys.ecoDriving.getState().ecoScorePercent,
    comfortAveragePercent: sys.comfort.getState().averagePercent,
    inConnectorZone: conn !== null && posM >= conn.startM && posM <= conn.endM,
    passedConnectorZone: conn !== null && posM > conn.endM,
    deadZoneCleanPasses: dz.cleanPassesCount,
    wsBreakerTripCount: dz.tripsCount,
    wsBreakerTrippedNow: dz.breakerTripped,
  };
}

export function stepExamSubstep(
  state: ISimulationState,
  sys: ISimulationSystems,
): { readonly scriptedFaultNow: boolean; readonly scriptedCzuwakNow: boolean } {
  if (state.gameMode !== 'exam') return { scriptedFaultNow: false, scriptedCzuwakNow: false };
  const spec = getLicenseExamSpec(state.examId);
  const posM = state.kinematics.positionM;
  let scriptedFaultNow = false;
  let scriptedCzuwakNow = false;
  if (spec.scriptedTcmsFaultAtM !== null && !state.examScriptedFaultTriggered && posM >= spec.scriptedTcmsFaultAtM) {
    state.examScriptedFaultTriggered = true;
    scriptedFaultNow = sys.tcms.forceTriggerFault('inverter_overheat');
    if (scriptedFaultNow) {
      sys.feedback.push('EGZAMIN: Usterka TCMS! Otwórz [T] i wykonaj RESET SYSTEMU', 0, 'warning');
    }
  }
  if (spec.scriptedCzuwakAtM !== null && !state.examScriptedCzuwakTriggered && posM >= spec.scriptedCzuwakAtM && state.kinematics.speedKmh > 15) {
    state.examScriptedCzuwakTriggered = true;
    scriptedCzuwakNow = Boolean(sys.incidents.forceTriggerCzuwak?.(7.0));
  }
  sys.exam.step(buildExamTelemetry(state, sys));
  return { scriptedFaultNow, scriptedCzuwakNow };
}
