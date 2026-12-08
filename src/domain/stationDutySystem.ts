import type { DoorSide, MetroLineId } from './types';
import {
  STATION_DUTY_TASK_CATALOG,
  STATION_DUTY_TASK_SEQUENCE,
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

const PATROL_CLEAR_DURATION_SEC = 5.5;
const NEXT_TASK_DELAY_SEC = 2.6;

export class StationDutySystem implements IStationDutyController {
  private active = false;
  private lineId: MetroLineId = 'M1';
  private stationIndex = 0;
  private stationName = 'Centrum';
  private stationDistanceM = 0;
  private platformSide: DoorSide = 'left';
  private sequenceIdx = 0;
  private activeTaskKind: StationDutyTaskKind | null = null;
  private taskStage: StationDutyTaskStage = 'active';
  private patrolCountdownSec = 0;
  private nextTaskCooldownSec = 0;
  private tasksCompletedCount = 0;
  private earnedXp = 0;
  private earnedScore = 0;

  public reset(): void {
    this.active = false;
    this.sequenceIdx = 0;
    this.activeTaskKind = null;
    this.taskStage = 'active';
    this.patrolCountdownSec = 0;
    this.nextTaskCooldownSec = 0;
    this.tasksCompletedCount = 0;
    this.earnedXp = 0;
    this.earnedScore = 0;
  }

  public start(
    lineId: MetroLineId,
    stationIndex: number,
    stationName: string,
    stationDistanceM: number,
    platformSide: DoorSide,
  ): void {
    this.reset();
    this.active = true;
    this.lineId = lineId;
    this.stationIndex = stationIndex;
    this.stationName = stationName;
    this.stationDistanceM = stationDistanceM;
    this.platformSide = platformSide;
    this.activeTaskKind = STATION_DUTY_TASK_SEQUENCE[0];
    this.taskStage = 'active';
  }

  public step(dtSec: number): IStationDutyStepResult {
    if (!this.active) return { completedNow: false, xpDelta: 0, scoreDelta: 0 };
    const dt = Math.max(0, Math.min(dtSec, 0.05));
    if (this.activeTaskKind === 'unattended_luggage' && this.taskStage === 'occ_notified') {
      this.patrolCountdownSec = Math.max(0, this.patrolCountdownSec - dt);
      if (this.patrolCountdownSec <= 0) {
        const spec = STATION_DUTY_TASK_CATALOG.unattended_luggage;
        this.tasksCompletedCount += 1;
        this.earnedXp += spec.rewardXp;
        this.earnedScore += spec.rewardPoints;
        this.taskStage = 'completed';
        this.activeTaskKind = null;
        this.nextTaskCooldownSec = NEXT_TASK_DELAY_SEC;
        return {
          completedNow: true,
          xpDelta: spec.rewardXp,
          scoreDelta: spec.rewardPoints,
          feedbackPl: `Patrol SOM zabezpieczył bagaż — ruch na stacji ${this.stationName} przywrócony! (+${spec.rewardPoints} pkt, +${spec.rewardXp} XP)`,
        };
      }
    }
    if (this.activeTaskKind === null) {
      this.nextTaskCooldownSec -= dt;
      if (this.nextTaskCooldownSec <= 0) {
        this.sequenceIdx = (this.sequenceIdx + 1) % STATION_DUTY_TASK_SEQUENCE.length;
        this.activeTaskKind = STATION_DUTY_TASK_SEQUENCE[this.sequenceIdx];
        this.taskStage = 'active';
      }
    }
    return { completedNow: false, xpDelta: 0, scoreDelta: 0 };
  }

  public interactWithTask(explicitKind?: StationDutyTaskKind): IStationDutyActionResult {
    if (!this.active || !this.activeTaskKind) {
      return { accepted: false, completedNow: false, xpDelta: 0, scoreDelta: 0 };
    }
    if (explicitKind && explicitKind !== this.activeTaskKind) {
      return { accepted: false, completedNow: false, xpDelta: 0, scoreDelta: 0 };
    }
    const spec = STATION_DUTY_TASK_CATALOG[this.activeTaskKind];
    if (this.activeTaskKind === 'unattended_luggage') {
      if (this.taskStage !== 'active') {
        return {
          accepted: false,
          completedNow: false,
          xpDelta: 0,
          scoreDelta: 0,
          feedbackPl: 'Strefa zabezpieczona — zgłoś teraz do OCC przez Radio [R], aby pociągi przejeżdżały bez zatrzymania.',
        };
      }
      this.taskStage = 'perimeter_set';
      return {
        accepted: true,
        completedNow: false,
        xpDelta: 15,
        scoreDelta: 40,
        feedbackPl: 'Pachołki i taśma BHP rozstawione! Zgłoś sytuację do OCC przez Radio [R].',
      };
    }
    this.tasksCompletedCount += 1;
    this.earnedXp += spec.rewardXp;
    this.earnedScore += spec.rewardPoints;
    this.taskStage = 'completed';
    this.activeTaskKind = null;
    this.nextTaskCooldownSec = NEXT_TASK_DELAY_SEC;
    return {
      accepted: true,
      completedNow: true,
      xpDelta: spec.rewardXp,
      scoreDelta: spec.rewardPoints,
      feedbackPl: `Zadanie SOM wykonane: ${spec.titlePl} (+${spec.rewardPoints} pkt, +${spec.rewardXp} XP)`,
    };
  }

  public reportLuggageToOcc(): IStationDutyActionResult {
    if (!this.active || this.activeTaskKind !== 'unattended_luggage') {
      return { accepted: false, completedNow: false, xpDelta: 0, scoreDelta: 0 };
    }
    if (this.taskStage === 'active') {
      return {
        accepted: false,
        completedNow: false,
        xpDelta: 0,
        scoreDelta: 0,
        feedbackPl: 'Najpierw podejdź do bagażu i rozstaw pachołki z taśmą bezpieczeństwa [E]!',
      };
    }
    if (this.taskStage !== 'perimeter_set') {
      return { accepted: false, completedNow: false, xpDelta: 0, scoreDelta: 0 };
    }
    this.taskStage = 'occ_notified';
    this.patrolCountdownSec = PATROL_CLEAR_DURATION_SEC;
    return {
      accepted: true,
      completedNow: false,
      xpDelta: 20,
      scoreDelta: 50,
      feedbackPl: 'OCC wprowadziło przejazd pociągów BEZ ZATRZYMANIA! Patrol SOM dociera na peron...',
    };
  }

  public getState(): IStationDutyState {
    const sideSign = this.platformSide === 'right' ? 1 : -1;
    if (!this.active || !this.activeTaskKind) {
      return {
        active: this.active,
        lineId: this.lineId,
        stationIndex: this.stationIndex,
        stationName: this.stationName,
        stationDistanceM: this.stationDistanceM,
        platformSide: this.platformSide,
        activeTaskKind: null,
        taskStage: this.taskStage,
        patrolCountdownSec: 0,
        nonStopPassActive: false,
        conesDeployed: false,
        luggageVisible: false,
        tasksCompletedCount: this.tasksCompletedCount,
        earnedXp: this.earnedXp,
        earnedScore: this.earnedScore,
        targetLocalX: sideSign * 3.1,
        targetLocalZ: 0,
        titlePl: 'Patrol rutynowy peronu i antresoli',
        titleEn: 'Routine Platform & Mezzanine Patrol',
        instructionPl: 'Obserwuj wymianę pasażerów i ruch składów AI — nowe zgłoszenie za chwilę...',
        instructionEn: 'Monitor passenger flow and live AI trains — next dispatch incoming...',
        actionPromptPl: '',
        actionPromptEn: '',
      };
    }
    const spec = STATION_DUTY_TASK_CATALOG[this.activeTaskKind];
    const isLuggage = this.activeTaskKind === 'unattended_luggage';
    const instrPl = isLuggage && this.taskStage === 'perimeter_set'
      ? 'Pachołki ustawione! Otwórz Radio [R] i zgłoś pozostawiony bagaż do Centrali Ruchu OCC.'
      : isLuggage && this.taskStage === 'occ_notified'
        ? `OCC wstrzymało zatrzymywanie pociągów (przejazd bez postoju). Patrol SOM zakończy akcję za ${Math.ceil(this.patrolCountdownSec)} s.`
        : spec.descPl;
    const instrEn = isLuggage && this.taskStage === 'perimeter_set'
      ? 'Cones deployed! Open Radio [R] and report unattended luggage to OCC.'
      : isLuggage && this.taskStage === 'occ_notified'
        ? `OCC ordered trains to bypass this station non-stop. SOM patrol clearing in ${Math.ceil(this.patrolCountdownSec)} s.`
        : spec.descEn;
    return {
      active: this.active,
      lineId: this.lineId,
      stationIndex: this.stationIndex,
      stationName: this.stationName,
      stationDistanceM: this.stationDistanceM,
      platformSide: this.platformSide,
      activeTaskKind: this.activeTaskKind,
      taskStage: this.taskStage,
      patrolCountdownSec: Number(this.patrolCountdownSec.toFixed(1)),
      nonStopPassActive: isLuggage && this.taskStage === 'occ_notified',
      conesDeployed: isLuggage && (this.taskStage === 'perimeter_set' || this.taskStage === 'occ_notified'),
      luggageVisible: isLuggage && this.taskStage !== 'completed',
      tasksCompletedCount: this.tasksCompletedCount,
      earnedXp: this.earnedXp,
      earnedScore: this.earnedScore,
      targetLocalX: sideSign * spec.localXMultiplier,
      targetLocalZ: spec.localZOffsetM,
      titlePl: spec.titlePl,
      titleEn: spec.titleEn,
      instructionPl: instrPl,
      instructionEn: instrEn,
      actionPromptPl: isLuggage && this.taskStage !== 'active' ? '' : spec.actionPromptPl,
      actionPromptEn: isLuggage && this.taskStage !== 'active' ? '' : spec.actionPromptEn,
    };
  }
}
