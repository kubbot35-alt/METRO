import { getMetroLineSpec } from '../routeData';
import { getTrainModelSpec } from '../trainCatalog';
import { resolveTrainSpecWithLiveryAndWear } from './fleetAndTurnoutStepHelper';
import type { IModeRulesCoordinator } from './modeRulesCoordinator';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';

/**
 * Transfers the player directly from the OCC 2.0 Traffic Control Console
 * into the live 3D cab of any active train at its exact position, speed, and model.
 */
function resetAuxiliaryModesForOccTransition(state: ISimulationState, sys: ISimulationSystems): void {
  sys.walkAround.exit();
  sys.equipmentCabinet.setCabinetView(false);
  sys.rescueTowing.setCouplerCamera?.(false);
  sys.turnaround.reset();
  sys.psd.reset();
  sys.railfanCamera.deactivate();
  state.cameraMode = 'cab';
  state.atoEnabled = false;
  state.atoStatus = 'off';
}

export function executeOccJumpIn(
  state: ISimulationState,
  sys: ISimulationSystems,
  modeRules: IModeRulesCoordinator,
  trainId: string,
): boolean {
  const desc = sys.trafficDispatcher.beginJumpIn(trainId);
  if (!desc) return false;

  resetAuxiliaryModesForOccTransition(state, sys);
  state.occJumpInTrainId = desc.trainId;
  state.occJumpInTrainCode = desc.code;
  state.occJumpInReturnLine = state.line;
  state.gameMode = 'duty';
  state.phase = 'playing';
  state.coldDarkStart = false;
  sys.coldDark.reset(false);

  const targetLine = getMetroLineSpec(desc.lineId);
  if (targetLine.id !== state.line.id) {
    modeRules.applyLineSpec(state, sys, targetLine);
  }
  if (state.stations.length === 0) return false;

  const resolvedModel = resolveTrainSpecWithLiveryAndWear(desc.modelId, state, sys);
  state.trainModel = resolvedModel;
  sys.physics.setConfig?.(resolvedModel.physics);

  const lastStationDist = state.stations[state.stations.length - 1]?.distanceM ?? 5000;
  const maxDist = Math.max(400, lastStationDist - 180);
  const clampedPosM = Math.max(40, Math.min(maxDist, desc.positionM));
  const safeSpeedKmh = Number.isFinite(desc.speedKmh) ? Math.max(0, desc.speedKmh) : 0;
  const speedMs = safeSpeedKmh / 3.6;

  state.kinematics = {
    ...state.kinematics,
    positionM: clampedPosM,
    speedMs,
    speedKmh: safeSpeedKmh,
    throttle: safeSpeedKmh > 5 ? 0.35 : 0,
    serviceBrake: 0,
    emergencyBrake: false,
    netAccelerationMs2: 0,
  };
  state.leverTarget = safeSpeedKmh > 5 ? 0.35 : 0;
  state.doorState = 'closed';
  state.openDoorSide = null;
  state.passengersCarried = Math.max(0, desc.passengersOnBoard);

  let nextIdx = state.stations.findIndex((st) => st.distanceM > clampedPosM + 20);
  if (nextIdx < 0) nextIdx = Math.max(0, state.stations.length - 1);
  state.stationIndex = nextIdx;
  state.boardingCompleted = false;
  state.stopAwarded = false;

  const modelSpec = getTrainModelSpec(desc.modelId);
  sys.feedback.push(
    `OCC JUMP-IN: Przejąłeś stery składu ${desc.code} (${modelSpec.name}) przy ${Math.round(safeSpeedKmh)} km/h!`,
    50,
    'success',
  );
  return true;
}

/**
 * Returns from live 3D cab driving back to the OCC 2.0 Traffic Control Console,
 * syncing the player's current position and speed so AI seamlessly resumes driving.
 */
export function executeReturnToOcc(
  state: ISimulationState,
  sys: ISimulationSystems,
  modeRules: IModeRulesCoordinator,
): boolean {
  if (!state.occJumpInTrainId) return false;
  resetAuxiliaryModesForOccTransition(state, sys);
  sys.trafficDispatcher.returnFromJumpIn(state.kinematics.positionM, state.kinematics.speedKmh);
  const trainCode = state.occJumpInTrainCode ?? 'OCC';
  state.occJumpInTrainId = null;
  state.occJumpInTrainCode = null;
  if (state.occJumpInReturnLine && state.occJumpInReturnLine.id !== state.line.id) {
    modeRules.applyLineSpec(state, sys, state.occJumpInReturnLine);
  }
  state.occJumpInReturnLine = null;
  state.gameMode = 'dispatcher';
  state.phase = 'playing';
  sys.feedback.push(`Powrót do Centrali OCC 2.0 — AI przejęło prowadzenie składu ${trainCode}.`, 0, 'neutral');
  return true;
}
