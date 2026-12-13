/**
 * Pure domain logic for the Zajezdnia R-3 Mokotów (ul. Woronicza) pull-out procedure
 * and tram motorman vigilance (Czuwak) system.
 * Zero UI or Three.js dependencies (strict SRP & DIP).
 */

export interface IR3DepotStartupStep {
  readonly id: 'battery' | 'pantograph' | 'brake_test' | 'bell_test' | 'exit_woronicza';
  readonly labelPl: string;
  readonly labelEn: string;
  readonly hintKey: string;
  readonly completed: boolean;
}

export interface IR3DepotStartupState {
  readonly active: boolean;
  readonly batteryConverterOn: boolean;
  readonly pantographRaised: boolean;
  readonly brakeTested: boolean;
  readonly bellTested: boolean;
  readonly exitedToWoronicza: boolean;
  readonly readyForExitSignal: boolean;
  readonly completedCount: number;
  readonly totalSteps: number;
  readonly bonusAwarded: boolean;
  readonly steps: readonly IR3DepotStartupStep[];
}

export interface IR3DepotStartupStepInput {
  readonly batteryConverterOn: boolean;
  readonly pantographUp: boolean;
  readonly brakeApplied: boolean;
  readonly bellRung: boolean;
  readonly positionM: number;
}

export interface ITramCzuwakState {
  readonly elapsedMovingSec: number;
  readonly alertActive: boolean;
  readonly emergencyTriggered: boolean;
}

export const R3_WORONICZA_EXIT_M = 74;
export const CZUWAK_WARN_SEC = 28;
export const CZUWAK_EMERGENCY_SEC = 36;

function buildStartupSteps(
  battery: boolean,
  panto: boolean,
  brake: boolean,
  bell: boolean,
  exited: boolean,
): readonly IR3DepotStartupStep[] {
  return [
    { id: 'battery', labelPl: 'Załącz baterię i przetwornicę 24V/600V', labelEn: 'Switch ON Battery & Converter', hintKey: 'U', completed: battery },
    { id: 'pantograph', labelPl: 'Podnieś pantograf do sieci 600V DC', labelEn: 'Raise Pantograph to 600V Catenary', hintKey: 'P', completed: panto },
    { id: 'brake_test', labelPl: 'Wykonaj próbę hamulca (roboczy / szynowy)', labelEn: 'Perform Brake Test (Service / Track)', hintKey: 'S / T', completed: brake },
    { id: 'bell_test', labelPl: 'Wykonaj próbę dzwonka ostrzegawczego', labelEn: 'Test Warning Bell', hintKey: 'H / B', completed: bell },
    { id: 'exit_woronicza', labelPl: 'Wyjedź z hali R-3 na ul. Woronicza', labelEn: 'Pull Out from R-3 onto Woronicza St.', hintKey: 'W', completed: exited },
  ];
}

export function createInitialR3StartupState(isColdDarkR3: boolean): IR3DepotStartupState {
  const ready = !isColdDarkR3;
  const steps = buildStartupSteps(ready, ready, ready, ready, ready);
  return {
    active: isColdDarkR3,
    batteryConverterOn: ready,
    pantographRaised: ready,
    brakeTested: ready,
    bellTested: ready,
    exitedToWoronicza: ready,
    readyForExitSignal: ready,
    completedCount: ready ? 5 : 0,
    totalSteps: 5,
    bonusAwarded: ready,
    steps,
  };
}

export function advanceR3StartupState(
  prev: IR3DepotStartupState,
  input: IR3DepotStartupStepInput,
): { readonly state: IR3DepotStartupState; readonly justCompletedExit: boolean } {
  if (!prev.active) return { state: prev, justCompletedExit: false };

  const battery = prev.batteryConverterOn || input.batteryConverterOn;
  const panto = prev.pantographRaised || (battery && input.pantographUp);
  const brake = prev.brakeTested || (panto && input.brakeApplied);
  const bell = prev.bellTested || (battery && input.bellRung);
  const readyForExitSignal = battery && panto && brake && bell;
  const exited = prev.exitedToWoronicza || (panto && input.positionM >= R3_WORONICZA_EXIT_M);
  const justCompletedExit = !prev.exitedToWoronicza && exited;

  const steps = buildStartupSteps(battery, panto, brake, bell, exited);
  const completedCount = steps.filter((s) => s.completed).length;

  return {
    state: {
      active: !exited,
      batteryConverterOn: battery,
      pantographRaised: panto,
      brakeTested: brake,
      bellTested: bell,
      exitedToWoronicza: exited,
      readyForExitSignal,
      completedCount,
      totalSteps: 5,
      bonusAwarded: prev.bonusAwarded || justCompletedExit,
      steps,
    },
    justCompletedExit,
  };
}

export function createInitialCzuwakState(): ITramCzuwakState {
  return { elapsedMovingSec: 0, alertActive: false, emergencyTriggered: false };
}

export function acknowledgeCzuwakState(): ITramCzuwakState {
  return { elapsedMovingSec: 0, alertActive: false, emergencyTriggered: false };
}

export function stepCzuwakState(
  prev: ITramCzuwakState,
  speedKmh: number,
  passengerAutopilot: boolean,
  dtSec: number,
): ITramCzuwakState {
  if (passengerAutopilot || speedKmh < 12) {
    return prev.elapsedMovingSec === 0 && !prev.alertActive ? prev : createInitialCzuwakState();
  }
  const elapsedMovingSec = prev.elapsedMovingSec + dtSec;
  return {
    elapsedMovingSec,
    alertActive: elapsedMovingSec >= CZUWAK_WARN_SEC,
    emergencyTriggered: elapsedMovingSec >= CZUWAK_EMERGENCY_SEC,
  };
}
