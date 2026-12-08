import type { IStationSpec } from './types';
import type { ICustomScenarioSpec, IScenarioPinnedEvent } from './scenarioStudioTypes';

export interface IScenarioEventTriggerPlan {
  readonly event: IScenarioPinnedEvent;
  readonly triggerDistanceM: number;
}

export interface IScenarioEventRunner {
  activate(spec: ICustomScenarioSpec, stations: readonly IStationSpec[]): void;
  deactivate(): void;
  reset(): void;
  getActiveSpec(): ICustomScenarioSpec | null;
  getTriggeredIds(): readonly string[];
  step(positionM: number): readonly IScenarioPinnedEvent[];
}

export class ScenarioEventRuntime implements IScenarioEventRunner {
  private activeSpec: ICustomScenarioSpec | null = null;
  private plans: IScenarioEventTriggerPlan[] = [];
  private triggered = new Set<string>();

  public activate(spec: ICustomScenarioSpec, stations: readonly IStationSpec[]): void {
    this.activeSpec = spec;
    this.triggered.clear();
    this.plans = buildTriggerPlans(spec.pinnedEvents, stations);
  }

  public deactivate(): void {
    this.activeSpec = null;
    this.plans = [];
    this.triggered.clear();
  }

  public reset(): void {
    this.triggered.clear();
  }

  public getActiveSpec(): ICustomScenarioSpec | null {
    return this.activeSpec;
  }

  public getTriggeredIds(): readonly string[] {
    return [...this.triggered];
  }

  public step(positionM: number): readonly IScenarioPinnedEvent[] {
    if (!this.activeSpec || this.plans.length === 0) return [];
    const fired: IScenarioPinnedEvent[] = [];
    for (const plan of this.plans) {
      if (this.triggered.has(plan.event.id)) continue;
      if (positionM >= plan.triggerDistanceM) {
        this.triggered.add(plan.event.id);
        fired.push(plan.event);
      }
    }
    return fired;
  }
}

function buildTriggerPlans(
  events: readonly IScenarioPinnedEvent[],
  stations: readonly IStationSpec[],
): IScenarioEventTriggerPlan[] {
  const plans: IScenarioEventTriggerPlan[] = [];
  for (const event of events) {
    if (event.kind === 'tsr_30') continue; // TSR zones are baked directly into route speedZones
    const clampedIdx = Math.max(0, Math.min(Math.max(0, stations.length - 1), event.stationIndex));
    const st = stations[clampedIdx];
    if (!st) continue;
    const triggerDistanceM = resolveTriggerDistanceM(event, st.distanceM);
    plans.push({ event, triggerDistanceM });
  }
  return plans;
}

function resolveTriggerDistanceM(event: IScenarioPinnedEvent, stationDistM: number): number {
  if (event.locationType === 'tunnel_after') {
    return stationDistM + 145;
  }
  if (event.kind === 'skip_station_alarm' || event.kind === 'substitute_sz') {
    return Math.max(40, stationDistM - 310);
  }
  return Math.max(40, stationDistM - 150);
}
