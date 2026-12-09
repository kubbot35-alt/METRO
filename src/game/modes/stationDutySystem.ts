import type { DoorSide, MetroLineId } from '../../engine/types';
import {
  STATION_DUTY_TASK_CATALOG,
  STATION_DUTY_TASK_SEQUENCE,
  type StationDutyTaskKind,
  type StationDutyTaskStage,
} from './stationDutyCatalog';
import {
  mapStationDutyState,
  type IStationDutyActionResult,
  type IStationDutyController,
  type IStationDutyState,
  type IStationDutyStepResult,
} from './stationDutyStateMapper';

export type {
  IStationDutyActionResult,
  IStationDutyController,
  IStationDutyState,
  IStationDutyStepResult,
};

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
      if (this.patrolCountdownSec <= 0) return this.completeLuggagePatrol();
    }
    if (this.activeTaskKind === null) {
      this.nextTaskCooldownSec -= dt;
      if (this.nextTaskCooldownSec <= 0) this.advanceToNextTask();
    }
    return { completedNow: false, xpDelta: 0, scoreDelta: 0 };
  }

  public interactWithTask(explicitKind?: StationDutyTaskKind): IStationDutyActionResult {
    if (!this.active || !this.activeTaskKind || (explicitKind && explicitKind !== this.activeTaskKind)) {
      return { accepted: false, completedNow: false, xpDelta: 0, scoreDelta: 0 };
    }
    if (this.activeTaskKind === 'unattended_luggage') return this.handleLuggageInteract();
    const spec = STATION_DUTY_TASK_CATALOG[this.activeTaskKind];
    this.completeCurrentTask(spec.rewardXp, spec.rewardPoints);
    return {
      accepted: true, completedNow: true, xpDelta: spec.rewardXp, scoreDelta: spec.rewardPoints,
      feedbackPl: `Zadanie SOM wykonane: ${spec.titlePl} (+${spec.rewardPoints} pkt, +${spec.rewardXp} XP)`,
    };
  }

  public reportLuggageToOcc(): IStationDutyActionResult {
    if (!this.active || this.activeTaskKind !== 'unattended_luggage') {
      return { accepted: false, completedNow: false, xpDelta: 0, scoreDelta: 0 };
    }
    if (this.taskStage === 'active') {
      return {
        accepted: false, completedNow: false, xpDelta: 0, scoreDelta: 0,
        feedbackPl: 'Najpierw podejdź do bagażu i rozstaw pachołki z taśmą bezpieczeństwa [E]!',
      };
    }
    if (this.taskStage !== 'perimeter_set') {
      return { accepted: false, completedNow: false, xpDelta: 0, scoreDelta: 0 };
    }
    this.taskStage = 'occ_notified';
    this.patrolCountdownSec = PATROL_CLEAR_DURATION_SEC;
    return {
      accepted: true, completedNow: false, xpDelta: 20, scoreDelta: 50,
      feedbackPl: 'OCC wprowadziło przejazd pociągów BEZ ZATRZYMANIA! Patrol SOM dociera na peron...',
    };
  }

  public getState(): IStationDutyState {
    return mapStationDutyState({
      active: this.active, lineId: this.lineId, stationIndex: this.stationIndex,
      stationName: this.stationName, stationDistanceM: this.stationDistanceM,
      platformSide: this.platformSide, activeTaskKind: this.activeTaskKind,
      taskStage: this.taskStage, patrolCountdownSec: this.patrolCountdownSec,
      tasksCompletedCount: this.tasksCompletedCount, earnedXp: this.earnedXp, earnedScore: this.earnedScore,
    });
  }

  private handleLuggageInteract(): IStationDutyActionResult {
    if (this.taskStage !== 'active') {
      return {
        accepted: false, completedNow: false, xpDelta: 0, scoreDelta: 0,
        feedbackPl: 'Strefa zabezpieczona — zgłoś teraz do OCC przez Radio [R], aby pociągi przejeżdżały bez zatrzymania.',
      };
    }
    this.taskStage = 'perimeter_set';
    return {
      accepted: true, completedNow: false, xpDelta: 15, scoreDelta: 40,
      feedbackPl: 'Pachołki i taśma BHP rozstawione! Zgłoś sytuację do OCC przez Radio [R].',
    };
  }

  private completeLuggagePatrol(): IStationDutyStepResult {
    const spec = STATION_DUTY_TASK_CATALOG.unattended_luggage;
    this.completeCurrentTask(spec.rewardXp, spec.rewardPoints);
    return {
      completedNow: true, xpDelta: spec.rewardXp, scoreDelta: spec.rewardPoints,
      feedbackPl: `Patrol SOM zabezpieczył bagaż — ruch na stacji ${this.stationName} przywrócony! (+${spec.rewardPoints} pkt, +${spec.rewardXp} XP)`,
    };
  }

  private completeCurrentTask(xp: number, points: number): void {
    this.tasksCompletedCount += 1;
    this.earnedXp += xp;
    this.earnedScore += points;
    this.taskStage = 'completed';
    this.activeTaskKind = null;
    this.nextTaskCooldownSec = NEXT_TASK_DELAY_SEC;
  }

  private advanceToNextTask(): void {
    this.sequenceIdx = (this.sequenceIdx + 1) % STATION_DUTY_TASK_SEQUENCE.length;
    this.activeTaskKind = STATION_DUTY_TASK_SEQUENCE[this.sequenceIdx];
    this.taskStage = 'active';
  }
}
