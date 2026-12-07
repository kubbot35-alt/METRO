import {
  getStoryScenarioSpec,
  type IScenarioStageStatus,
  type IStoryScenarioSpec,
  type IStoryScenarioState,
} from './storyScenarioCatalog';
import type { ScenarioMedal, StoryScenarioId } from './types';

export interface IStoryScenarioTelemetryInput {
  readonly positionM: number;
  readonly speedKmh: number;
  readonly coldDarkReady: boolean;
  readonly sanderUsed: boolean;
  readonly stationsServed: number;
  readonly totalStations: number;
  readonly szConfirmed: boolean;
  readonly deadZoneCleanPasses: number;
  readonly deadZoneTrips: number;
  readonly passedConnectorZone: boolean;
  readonly turnaroundStartedOrDone: boolean;
  readonly violationsTotal: number;
  readonly averageDelaySec: number;
  readonly runFinished: boolean;
}

export interface IStoryScenarioController {
  activate(scenarioId: StoryScenarioId): void;
  deactivate(): void;
  reset(): void;
  step(input: IStoryScenarioTelemetryInput): { readonly stageAdvancedNow: boolean; readonly briefingPl: string | null };
  getState(): IStoryScenarioState;
}

const MEDAL_ORDER: Record<ScenarioMedal, number> = { none: 0, bronze: 1, silver: 2, gold: 3 };

export function pickBetterScenarioMedal(a: ScenarioMedal | undefined, b: ScenarioMedal): ScenarioMedal {
  const prev = a ?? 'none';
  return MEDAL_ORDER[b] > MEDAL_ORDER[prev] ? b : prev;
}

export function evaluateScenarioMedal(
  completedStages: number,
  totalStages: number,
  violationsTotal: number,
  averageDelaySec: number,
): ScenarioMedal {
  if (completedStages < Math.max(2, totalStages - 1)) return 'none';
  if (completedStages >= totalStages && violationsTotal === 0 && Math.abs(averageDelaySec) <= 25) return 'gold';
  if (completedStages >= totalStages && violationsTotal <= 1) return 'silver';
  return 'bronze';
}

export class StoryScenarioSystem implements IStoryScenarioController {
  private active = false;
  private scenarioId: StoryScenarioId | null = null;
  private completedFlags: boolean[] = [];
  private earnedMedal: ScenarioMedal = 'none';
  private completed = false;
  private sanderUsedEver = false;
  private szConfirmedEver = false;
  private turnaroundTouchedEver = false;

  public activate(scenarioId: StoryScenarioId): void {
    this.active = true;
    this.scenarioId = scenarioId;
    const spec = getStoryScenarioSpec(scenarioId);
    this.completedFlags = spec.stages.map(() => false);
    this.earnedMedal = 'none';
    this.completed = false;
    this.sanderUsedEver = false;
    this.szConfirmedEver = false;
    this.turnaroundTouchedEver = false;
  }

  public deactivate(): void {
    this.active = false;
    this.scenarioId = null;
    this.completedFlags = [];
    this.earnedMedal = 'none';
    this.completed = false;
  }

  public reset(): void {
    if (this.active && this.scenarioId) this.activate(this.scenarioId);
  }

  public step(input: IStoryScenarioTelemetryInput): { readonly stageAdvancedNow: boolean; readonly briefingPl: string | null } {
    if (!this.active || !this.scenarioId) return { stageAdvancedNow: false, briefingPl: null };
    const spec = getStoryScenarioSpec(this.scenarioId);
    if (input.sanderUsed) this.sanderUsedEver = true;
    if (input.szConfirmed) this.szConfirmedEver = true;
    if (input.turnaroundStartedOrDone) this.turnaroundTouchedEver = true;

    const prevCount = this.completedFlags.filter(Boolean).length;
    this.evaluateStages(spec, input);
    const nextCount = this.completedFlags.filter(Boolean).length;

    if (input.runFinished || nextCount >= spec.stages.length) {
      this.completed = true;
      this.earnedMedal = evaluateScenarioMedal(nextCount, spec.stages.length, input.violationsTotal, input.averageDelaySec);
    }
    if (nextCount > prevCount) {
      const nextStage = spec.stages[Math.min(nextCount, spec.stages.length - 1)];
      return { stageAdvancedNow: true, briefingPl: nextStage ? `ETAP ${nextCount}/${spec.stages.length} UKOŃCZONY — ${nextStage.briefingPl}` : null };
    }
    return { stageAdvancedNow: false, briefingPl: null };
  }

  public getState(): IStoryScenarioState {
    if (!this.active || !this.scenarioId) {
      return {
        active: false, scenarioId: null, spec: null, currentStageIndex: 0,
        completedStagesCount: 0, totalStagesCount: 0, stages: [],
        activeBriefingPl: '', activeBriefingEn: '', earnedMedal: 'none', completed: false,
      };
    }
    const spec = getStoryScenarioSpec(this.scenarioId);
    const firstPending = this.completedFlags.findIndex((done) => !done);
    const currentStageIndex = firstPending < 0 ? spec.stages.length - 1 : firstPending;
    const stages: IScenarioStageStatus[] = spec.stages.map((st, idx) => ({
      id: st.id, titlePl: st.titlePl, titleEn: st.titleEn,
      completed: Boolean(this.completedFlags[idx]),
      active: idx === currentStageIndex && !this.completedFlags[idx],
    }));
    const activeSpec = spec.stages[currentStageIndex];
    return {
      active: true, scenarioId: this.scenarioId, spec, currentStageIndex,
      completedStagesCount: this.completedFlags.filter(Boolean).length,
      totalStagesCount: spec.stages.length, stages,
      activeBriefingPl: activeSpec?.briefingPl ?? '', activeBriefingEn: activeSpec?.briefingEn ?? '',
      earnedMedal: this.earnedMedal, completed: this.completed,
    };
  }

  private evaluateStages(spec: IStoryScenarioSpec, i: IStoryScenarioTelemetryInput): void {
    if (spec.id === 'winter_morning_m1') {
      if (i.coldDarkReady) this.completedFlags[0] = true;
      if (this.completedFlags[0] && (i.positionM >= 260 || (this.sanderUsedEver && i.positionM >= 40))) this.completedFlags[1] = true;
      if (i.stationsServed >= 2) this.completedFlags[2] = true;
      if (i.runFinished || i.stationsServed >= i.totalStations) this.completedFlags[3] = true;
      return;
    }
    if (spec.id === 'power_fault_node') {
      if (this.szConfirmedEver || i.positionM >= 420) this.completedFlags[0] = true;
      if (i.deadZoneCleanPasses > 0 || (i.positionM >= 750 && i.deadZoneTrips === 0)) this.completedFlags[1] = true;
      if (i.passedConnectorZone || i.stationsServed >= 2) this.completedFlags[2] = true;
      if (i.runFinished || i.stationsServed >= i.totalStations) this.completedFlags[3] = true;
      return;
    }
    // last_night_run
    if (i.stationsServed >= 1) this.completedFlags[0] = true;
    if (i.stationsServed >= Math.max(2, i.totalStations - 1)) this.completedFlags[1] = true;
    if (this.turnaroundTouchedEver || i.stationsServed >= i.totalStations) this.completedFlags[2] = true;
    if (i.runFinished) this.completedFlags[3] = true;
  }
}
