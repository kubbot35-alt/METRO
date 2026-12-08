import { buildCustomScenarioLineSpec, type ICustomScenarioSpec, type IScenarioPinnedEvent } from '../scenarioStudioTypes';
import { getTimeOfDaySpec } from '../timeOfDayCatalog';
import { getTrainModelSpec } from '../trainCatalog';
import { applyLiveryToTrainSpec } from '../trainLiveryCatalog';
import type { IMetroLineSpec } from '../types';
import { executeTriggerClosedStation, executeTriggerPassengerBrake } from './emergencyStepHelper';
import { executeTriggerHermeticGateTest } from './handoverAndGatesHelper';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';
import { buildNextSignalProgress } from './simulationHelpers';

export function applyCustomScenarioPresetToState(
  state: ISimulationState,
  sys: ISimulationSystems,
  spec: ICustomScenarioSpec,
  applyLineFn: (nextLine: IMetroLineSpec) => void,
): void {
  state.activeStoryScenarioId = null;
  sys.storyScenario.deactivate();
  state.gameMode = 'duty';
  state.coldDarkStart = spec.startupMode === 'cold_dark';
  const compiledLine = buildCustomScenarioLineSpec(spec);
  state.depotHallStart = spec.startupMode === 'cold_dark' && compiledLine.hasSurfaceStart;
  state.timeOfDay = getTimeOfDaySpec(spec.timeOfDayId);
  state.timeOfDayConfigured = true;
  state.trainModel = applyLiveryToTrainSpec(getTrainModelSpec(spec.trainModelId), state.selectedLiveryId);
  sys.physics.setConfig?.(state.trainModel.physics);
  sys.weather.setMode(spec.weatherMode);
  applyLineFn(compiledLine);
  sys.customScenario.activate(spec, compiledLine.stations);
  sys.feedback.push(`Scenariusz własny: ${spec.name}`, 0, 'success');
}

export function stepCustomScenarioSubstep(state: ISimulationState, sys: ISimulationSystems): void {
  const fired = sys.customScenario.step(state.kinematics.positionM);
  for (const event of fired) {
    dispatchPinnedScenarioEvent(state, sys, event);
  }
}

function dispatchPinnedScenarioEvent(
  state: ISimulationState,
  sys: ISimulationSystems,
  event: IScenarioPinnedEvent,
): void {
  const st = state.stations[Math.max(0, Math.min(state.stations.length - 1, event.stationIndex))];
  const stName = st?.name ?? 'Stacja';
  switch (event.kind) {
    case 'emergency_brake_fault':
      executeTriggerPassengerBrake(state, sys);
      return;
    case 'skip_station_alarm':
      executeTriggerClosedStation(state, sys, event.stationIndex);
      return;
    case 'substitute_sz':
      sys.liveDispatcher.forceTriggerOrder(
        'substitute_sz',
        event.stationIndex,
        stName,
        buildNextSignalProgress(state, sys),
      );
      return;
    case 'tcms_fault':
      sys.tcms.forceTriggerFault('inverter_overheat');
      sys.feedback.push(`Scenariusz: Awaria falownika w TCMS [T] przy ${stName}`, 0, 'warning');
      return;
    case 'siding_diversion':
      sys.liveDispatcher.forceTriggerOrder(
        'short_turn',
        event.stationIndex,
        stName,
        buildNextSignalProgress(state, sys),
      );
      return;
    case 'hermetic_gate_test':
      executeTriggerHermeticGateTest(state, sys);
      return;
    case 'tunnel_field_repair':
      sys.tunnelIntervention.forceTrigger('brake_valve_car3');
      sys.feedback.push(`Scenariusz: Interwencja na kładce w tunelu przy ${stName} — zatrzymaj skład (0 km/h), Radio [R], wyjdź [C] z latarką [F]!`, 0, 'warning');
      return;
    case 'passenger_intercom_call':
      sys.intercomEvac.triggerIntercomCall('passenger_fainting', 4);
      sys.feedback.push(`Scenariusz: Wezwanie Interkomu Pasażerskiego (Wagon #4) przy ${stName} — odbierz na pulpicie lub w Radiu [R]!`, 0, 'warning');
      return;
    case 'tunnel_evacuation_crisis':
      sys.intercomEvac.startTunnelEvacuationCrisis();
      sys.feedback.push(`Scenariusz: PROTOKÓŁ EWAKUACJI W TUNELU przy ${stName} — zatrzymaj skład (0 km/h), włącz światła i PA, zażądaj odcięcia 750V (0V) od OCC [R]!`, 0, 'danger');
      return;
    case 'tsr_30':
      return;
  }
}
