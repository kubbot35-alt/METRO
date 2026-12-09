import type { DoorSide, MetroLineId } from '../../engine/types';
import {
  STATION_DUTY_TASK_CATALOG,
  type StationDutyTaskKind,
  type StationDutyTaskStage,
} from './stationDutyCatalog';

export interface IStationDutyState {
  readonly active: boolean;
  readonly lineId: MetroLineId;
  readonly stationIndex: number;
  readonly stationName: string;
  readonly stationDistanceM: number;
  readonly platformSide: DoorSide;
  readonly activeTaskKind: StationDutyTaskKind | null;
  readonly taskStage: StationDutyTaskStage;
  readonly patrolCountdownSec: number;
  readonly nonStopPassActive: boolean;
  readonly conesDeployed: boolean;
  readonly luggageVisible: boolean;
  readonly tasksCompletedCount: number;
  readonly earnedXp: number;
  readonly earnedScore: number;
  readonly targetLocalX: number;
  readonly targetLocalZ: number;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly instructionPl: string;
  readonly instructionEn: string;
  readonly actionPromptPl: string;
  readonly actionPromptEn: string;
}

export interface IStationDutyStepResult {
  readonly completedNow: boolean;
  readonly xpDelta: number;
  readonly scoreDelta: number;
  readonly feedbackPl?: string;
}

export interface IStationDutyActionResult {
  readonly accepted: boolean;
  readonly completedNow: boolean;
  readonly xpDelta: number;
  readonly scoreDelta: number;
  readonly feedbackPl?: string;
}

export interface IStationDutyController {
  reset(): void;
  start(lineId: MetroLineId, stationIndex: number, stationName: string, stationDistanceM: number, platformSide: DoorSide): void;
  step(dtSec: number): IStationDutyStepResult;
  interactWithTask(explicitKind?: StationDutyTaskKind): IStationDutyActionResult;
  reportLuggageToOcc(): IStationDutyActionResult;
  getState(): IStationDutyState;
}

export interface IStationDutyRuntimeContext {
  readonly active: boolean;
  readonly lineId: MetroLineId;
  readonly stationIndex: number;
  readonly stationName: string;
  readonly stationDistanceM: number;
  readonly platformSide: DoorSide;
  readonly activeTaskKind: StationDutyTaskKind | null;
  readonly taskStage: StationDutyTaskStage;
  readonly patrolCountdownSec: number;
  readonly tasksCompletedCount: number;
  readonly earnedXp: number;
  readonly earnedScore: number;
}

function buildLuggageInstructions(stage: StationDutyTaskStage, countdownSec: number, defaultPl: string, defaultEn: string) {
  if (stage === 'perimeter_set') {
    return {
      instrPl: 'Pachołki ustawione! Otwórz Radio [R] i zgłoś pozostawiony bagaż do Centrali Ruchu OCC.',
      instrEn: 'Cones deployed! Open Radio [R] and report unattended luggage to OCC.',
    };
  }
  if (stage === 'occ_notified') {
    const secs = Math.ceil(countdownSec);
    return {
      instrPl: `OCC wstrzymało zatrzymywanie pociągów (przejazd bez postoju). Patrol SOM zakończy akcję za ${secs} s.`,
      instrEn: `OCC ordered trains to bypass this station non-stop. SOM patrol clearing in ${secs} s.`,
    };
  }
  return { instrPl: defaultPl, instrEn: defaultEn };
}

export function mapStationDutyState(ctx: IStationDutyRuntimeContext): IStationDutyState {
  const sideSign = ctx.platformSide === 'right' ? 1 : -1;
  if (!ctx.active || !ctx.activeTaskKind) {
    return {
      active: ctx.active, lineId: ctx.lineId, stationIndex: ctx.stationIndex,
      stationName: ctx.stationName, stationDistanceM: ctx.stationDistanceM, platformSide: ctx.platformSide,
      activeTaskKind: null, taskStage: ctx.taskStage, patrolCountdownSec: 0,
      nonStopPassActive: false, conesDeployed: false, luggageVisible: false,
      tasksCompletedCount: ctx.tasksCompletedCount, earnedXp: ctx.earnedXp, earnedScore: ctx.earnedScore,
      targetLocalX: sideSign * 3.1, targetLocalZ: 0,
      titlePl: 'Patrol rutynowy peronu i antresoli', titleEn: 'Routine Platform & Mezzanine Patrol',
      instructionPl: 'Obserwuj wymianę pasażerów i ruch składów AI — nowe zgłoszenie za chwilę...',
      instructionEn: 'Monitor passenger flow and live AI trains — next dispatch incoming...',
      actionPromptPl: '', actionPromptEn: '',
    };
  }
  const spec = STATION_DUTY_TASK_CATALOG[ctx.activeTaskKind];
  const isLuggage = ctx.activeTaskKind === 'unattended_luggage';
  const copy = isLuggage
    ? buildLuggageInstructions(ctx.taskStage, ctx.patrolCountdownSec, spec.descPl, spec.descEn)
    : { instrPl: spec.descPl, instrEn: spec.descEn };
  return {
    active: ctx.active, lineId: ctx.lineId, stationIndex: ctx.stationIndex,
    stationName: ctx.stationName, stationDistanceM: ctx.stationDistanceM, platformSide: ctx.platformSide,
    activeTaskKind: ctx.activeTaskKind, taskStage: ctx.taskStage,
    patrolCountdownSec: Number(ctx.patrolCountdownSec.toFixed(1)),
    nonStopPassActive: isLuggage && ctx.taskStage === 'occ_notified',
    conesDeployed: isLuggage && (ctx.taskStage === 'perimeter_set' || ctx.taskStage === 'occ_notified'),
    luggageVisible: isLuggage && ctx.taskStage !== 'completed',
    tasksCompletedCount: ctx.tasksCompletedCount, earnedXp: ctx.earnedXp, earnedScore: ctx.earnedScore,
    targetLocalX: sideSign * spec.localXMultiplier, targetLocalZ: spec.localZOffsetM,
    titlePl: spec.titlePl, titleEn: spec.titleEn,
    instructionPl: copy.instrPl, instructionEn: copy.instrEn,
    actionPromptPl: isLuggage && ctx.taskStage !== 'active' ? '' : spec.actionPromptPl,
    actionPromptEn: isLuggage && ctx.taskStage !== 'active' ? '' : spec.actionPromptEn,
  };
}
