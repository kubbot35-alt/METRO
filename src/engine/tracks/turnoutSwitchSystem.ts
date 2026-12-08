import { resolveTurnoutChambers, type ITurnoutChamberSpec } from './turnoutChamberCatalog';
import type { IMetroLineSpec, IStationSpec, TurnaroundPhase } from '../types/stationTypes';

export type SwitchAspectDirection = 'straight' | 'diverging';

export interface ITurnoutSwitchState {
  readonly id: string;
  readonly startM: number;
  readonly endM: number;
  readonly frogM: number;
  readonly branchSide: 'left' | 'right';
  readonly targetDirection: SwitchAspectDirection;
  readonly bladeProgress: number; // 0 = straight, 1 = diverging
  readonly lanternLabel: string;
}

export interface ITurnoutSwitchStepInput {
  readonly line: IMetroLineSpec;
  readonly stations: readonly IStationSpec[];
  readonly playerPositionM: number;
  readonly depotHallStart: boolean;
  readonly turnaroundPhase: TurnaroundPhase;
  readonly dtSec: number;
}

export interface ITurnoutSwitchStepResult {
  readonly switchMotorTriggered: boolean;
  readonly switches: readonly ITurnoutSwitchState[];
}

export interface ITurnoutSwitchController {
  reset(): void;
  step(input: ITurnoutSwitchStepInput): ITurnoutSwitchStepResult;
  getSwitches(): readonly ITurnoutSwitchState[];
}

const BLADE_THROW_SPEED_PER_SEC = 0.85;

function resolveTargetDirection(
  spec: ITurnoutChamberSpec,
  line: IMetroLineSpec,
  playerPosM: number,
  depotHallStart: boolean,
  turnaroundPhase: TurnaroundPhase,
): SwitchAspectDirection {
  const isConnectorLine = line.id === 'M1_M2_CONNECTOR';
  const isNear = Math.abs(playerPosM - spec.startM) < 260 || Math.abs(playerPosM - spec.endM) < 260;
  if (spec.kind === 'connector_junction') {
    return isConnectorLine && isNear ? 'diverging' : 'straight';
  }
  if (spec.kind === 'siding_throat') {
    return turnaroundPhase !== 'inactive' ? 'diverging' : 'straight';
  }
  if (spec.id === 'first_approach_throat') {
    return depotHallStart && playerPosM < spec.endM + 40 ? 'diverging' : 'straight';
  }
  return 'straight';
}

export class TurnoutSwitchSystem implements ITurnoutSwitchController {
  private switches: ITurnoutSwitchState[] = [];
  private lastRouteKey = '';

  public reset(): void {
    this.switches = [];
    this.lastRouteKey = '';
  }

  public getSwitches(): readonly ITurnoutSwitchState[] {
    return this.switches;
  }

  public step(input: ITurnoutSwitchStepInput): ITurnoutSwitchStepResult {
    const dt = Math.max(0, Math.min(input.dtSec, 0.05));
    const specs = resolveTurnoutChambers(
      input.line.id,
      input.stations,
      input.line.hasSurfaceStart,
      input.line.tunnelPortalDistanceM ?? null,
    );
    const routeKey = `${input.line.id}:${input.stations.length}:${input.line.hasSurfaceStart ? 1 : 0}`;
    if (routeKey !== this.lastRouteKey) {
      this.rebuildForSpecs(specs, input.line, input.playerPositionM, input.depotHallStart, input.turnaroundPhase);
      this.lastRouteKey = routeKey;
    }
    let motorTriggered = false;
    this.switches = this.switches.map((sw, idx) => {
      const spec = specs[idx];
      if (!spec) return sw;
      const nextTarget = resolveTargetDirection(
        spec,
        input.line,
        input.playerPositionM,
        input.depotHallStart,
        input.turnaroundPhase,
      );
      if (nextTarget !== sw.targetDirection && Math.abs(input.playerPositionM - sw.frogM) < 280) {
        motorTriggered = true;
      }
      const goal = nextTarget === 'diverging' ? 1 : 0;
      const diff = goal - sw.bladeProgress;
      const maxStep = BLADE_THROW_SPEED_PER_SEC * dt;
      const nextProgress = Math.abs(diff) <= maxStep ? goal : sw.bladeProgress + Math.sign(diff) * maxStep;
      return { ...sw, targetDirection: nextTarget, bladeProgress: Number(nextProgress.toFixed(4)) };
    });
    return { switchMotorTriggered: motorTriggered, switches: this.switches };
  }

  private rebuildForSpecs(
    specs: readonly ITurnoutChamberSpec[],
    line: IMetroLineSpec,
    playerPosM: number,
    depotHallStart: boolean,
    turnaroundPhase: TurnaroundPhase,
  ): void {
    this.switches = specs.map((spec) => {
      const dir = resolveTargetDirection(spec, line, playerPosM, depotHallStart, turnaroundPhase);
      return {
        id: spec.id,
        startM: spec.startM,
        endM: spec.endM,
        frogM: spec.frogM,
        branchSide: spec.branchSide,
        targetDirection: dir,
        bladeProgress: dir === 'diverging' ? 1 : 0,
        lanternLabel: spec.lanternLabel,
      };
    });
  }
}
