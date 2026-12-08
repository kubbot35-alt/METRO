import { resolveConnectorZoneSpan } from './connectorRouteSpec';
import { resolveTurnoutChambers } from './turnoutChamberCatalog';
import type { IStationSpec, MetroLineId } from '../types/stationTypes';

export const DEAD_ZONE_COAST_BONUS_PTS = 25;
export const DEAD_ZONE_WARN_AHEAD_M = 220;
const ARC_FLASH_DURATION_SEC = 0.72;
const THROTTLE_TRIP_THRESHOLD = 0.35;
const REGEN_BRAKE_TRIP_THRESHOLD = 0.42;

export type DeadZoneLocationKind = 'depot' | 'turnout' | 'connector';

export interface IThirdRailDeadZoneSpec {
  readonly id: number;
  readonly startM: number;
  readonly endM: number;
  readonly lengthM: number;
  readonly locationKind: DeadZoneLocationKind;
  readonly labelPl: string;
  readonly labelEn: string;
}

export interface IThirdRailDeadZoneState {
  readonly zones: readonly IThirdRailDeadZoneSpec[];
  readonly activeZone: IThirdRailDeadZoneSpec | null;
  readonly upcomingZone: IThirdRailDeadZoneSpec | null;
  readonly upcomingDistanceM: number | null;
  readonly breakerTripped: boolean;
  readonly arcFlashRemainingSec: number;
  readonly cleanPassesCount: number;
  readonly tripsCount: number;
  readonly canCloseBreaker: boolean;
  readonly effectiveVoltageV: number;
  readonly emergencyLightingActive: boolean;
}

export interface IThirdRailDeadZoneStepContext {
  readonly enabled: boolean;
  readonly positionM: number;
  readonly speedKmh: number;
  readonly throttle: number;
  readonly serviceBrake: number;
  readonly leverTarget: number;
  readonly regeneratingActive: boolean;
  readonly dtSec: number;
}

export interface IThirdRailDeadZoneStepResult {
  readonly enteredZoneNow: boolean;
  readonly cleanPassAwarded: boolean;
  readonly cleanPassPoints: number;
  readonly wsTrippedNow: boolean;
  readonly arcFlashTriggeredNow: boolean;
}

export interface IWsBreakerCloseResult {
  readonly closed: boolean;
  readonly reason: 'ok' | 'not_tripped' | 'lever_not_zero' | 'in_dead_zone';
}

export interface IThirdRailDeadZoneController {
  configureRoute(lineId: MetroLineId, stations: readonly IStationSpec[], hasSurfaceStart: boolean): void;
  reset(): void;
  step(ctx: IThirdRailDeadZoneStepContext): IThirdRailDeadZoneStepResult;
  closeBreaker(leverTarget: number, throttle: number): IWsBreakerCloseResult;
  forceTripBreaker(): boolean;
  getState(): IThirdRailDeadZoneState;
}

const IDLE_STEP: IThirdRailDeadZoneStepResult = {
  enteredZoneNow: false,
  cleanPassAwarded: false,
  cleanPassPoints: 0,
  wsTrippedNow: false,
  arcFlashTriggeredNow: false,
};

export function buildThirdRailDeadZones(
  lineId: MetroLineId,
  stations: readonly IStationSpec[],
  hasSurfaceStart: boolean,
): readonly IThirdRailDeadZoneSpec[] {
  const zones: IThirdRailDeadZoneSpec[] = [];
  let nextId = 1;
  if (hasSurfaceStart) {
    zones.push({
      id: nextId++,
      startM: 128,
      endM: 148,
      lengthM: 20,
      locationKind: 'depot',
      labelPl: 'Izolator sekcyjny STP Kabaty (750V DC)',
      labelEn: 'STP Kabaty Section Insulator (750V DC)',
    });
  }
  const chambers = resolveTurnoutChambers(lineId, stations, hasSurfaceStart, hasSurfaceStart ? 300 : null);
  for (let i = 0; i < chambers.length; i += 1) {
    const ch = chambers[i];
    const startM = Math.round(ch.startM - 34);
    const endM = startM + 18;
    if (startM < 180) continue;
    const overlapsStation = stations.some((st) => endM >= st.distanceM - 115 && startM <= st.distanceM + 45);
    if (overlapsStation) continue;
    zones.push({
      id: nextId++,
      startM,
      endM,
      lengthM: 18,
      locationKind: 'turnout',
      labelPl: `Strefa martwa przed rozjazdem (${ch.lanternLabel})`,
      labelEn: `Turnout Dead Zone (${ch.lanternLabel})`,
    });
  }
  const connectorSpan = resolveConnectorZoneSpan(lineId, stations);
  if (connectorSpan) {
    const connStart = Math.round((connectorSpan.startM + connectorSpan.endM) * 0.5 - 11);
    zones.push({
      id: nextId++,
      startM: connStart,
      endM: connStart + 22,
      lengthM: 22,
      locationKind: 'connector',
      labelPl: 'Izolator sekcyjny Łącznicy M1/M2',
      labelEn: 'M1/M2 Connector Section Insulator',
    });
  }
  return zones.sort((a, b) => a.startM - b.startM);
}

export class ThirdRailDeadZoneSystem implements IThirdRailDeadZoneController {
  private zones: readonly IThirdRailDeadZoneSpec[] = [];
  private activeZone: IThirdRailDeadZoneSpec | null = null;
  private upcomingZone: IThirdRailDeadZoneSpec | null = null;
  private upcomingDistanceM: number | null = null;
  private breakerTripped = false;
  private arcFlashRemainingSec = 0;
  private cleanPassesCount = 0;
  private tripsCount = 0;
  private lastLeverZero = true;
  private currentInsideZoneId: number | null = null;
  private currentZoneTripped = false;
  private readonly completedZoneIds = new Set<number>();

  public configureRoute(lineId: MetroLineId, stations: readonly IStationSpec[], hasSurfaceStart: boolean): void {
    this.zones = buildThirdRailDeadZones(lineId, stations, hasSurfaceStart);
    this.reset();
  }

  public reset(): void {
    this.activeZone = null;
    this.upcomingZone = null;
    this.upcomingDistanceM = null;
    this.breakerTripped = false;
    this.arcFlashRemainingSec = 0;
    this.cleanPassesCount = 0;
    this.tripsCount = 0;
    this.lastLeverZero = true;
    this.currentInsideZoneId = null;
    this.currentZoneTripped = false;
    this.completedZoneIds.clear();
  }

  public forceTripBreaker(): boolean {
    if (this.breakerTripped) return false;
    this.breakerTripped = true;
    this.arcFlashRemainingSec = ARC_FLASH_DURATION_SEC;
    this.tripsCount += 1;
    return true;
  }

  public closeBreaker(leverTarget: number, throttle: number): IWsBreakerCloseResult {
    if (!this.breakerTripped) return { closed: false, reason: 'not_tripped' };
    if (this.activeZone !== null) return { closed: false, reason: 'in_dead_zone' };
    if (Math.abs(leverTarget) > 0.08 || throttle > 0.04) return { closed: false, reason: 'lever_not_zero' };
    this.breakerTripped = false;
    return { closed: true, reason: 'ok' };
  }

  public step(ctx: IThirdRailDeadZoneStepContext): IThirdRailDeadZoneStepResult {
    const dt = Math.max(0, Math.min(ctx.dtSec, 0.25));
    this.arcFlashRemainingSec = Math.max(0, this.arcFlashRemainingSec - dt);
    this.lastLeverZero = Math.abs(ctx.leverTarget) <= 0.08 && ctx.throttle <= 0.04;
    this.updateZonePointers(ctx.positionM);
    if (!ctx.enabled) return IDLE_STEP;
    return this.evaluateZoneTransition(ctx);
  }

  public getState(): IThirdRailDeadZoneState {
    const powerless = this.breakerTripped || this.activeZone !== null;
    return {
      zones: this.zones,
      activeZone: this.activeZone,
      upcomingZone: this.upcomingZone,
      upcomingDistanceM: this.upcomingDistanceM,
      breakerTripped: this.breakerTripped,
      arcFlashRemainingSec: Number(this.arcFlashRemainingSec.toFixed(2)),
      cleanPassesCount: this.cleanPassesCount,
      tripsCount: this.tripsCount,
      canCloseBreaker: this.breakerTripped && this.lastLeverZero && this.activeZone === null,
      effectiveVoltageV: powerless ? 0 : 750,
      emergencyLightingActive: powerless,
    };
  }

  private updateZonePointers(positionM: number): void {
    let inside: IThirdRailDeadZoneSpec | null = null;
    let upcoming: IThirdRailDeadZoneSpec | null = null;
    let upDist: number | null = null;
    for (let i = 0; i < this.zones.length; i += 1) {
      const z = this.zones[i];
      if (positionM >= z.startM && positionM <= z.endM) {
        inside = z;
        break;
      }
      const d = z.startM - positionM;
      if (d > 0 && d <= DEAD_ZONE_WARN_AHEAD_M && (upDist === null || d < upDist)) {
        upcoming = z;
        upDist = Math.round(d);
      }
    }
    this.activeZone = inside;
    this.upcomingZone = upcoming;
    this.upcomingDistanceM = upDist;
  }

  private evaluateZoneTransition(ctx: IThirdRailDeadZoneStepContext): IThirdRailDeadZoneStepResult {
    let enteredZoneNow = false;
    let cleanPassAwarded = false;
    let wsTrippedNow = false;
    let arcFlashTriggeredNow = false;
    const inside = this.activeZone;
    if (inside) {
      if (this.currentInsideZoneId !== inside.id) {
        this.currentInsideZoneId = inside.id;
        this.currentZoneTripped = false;
        enteredZoneNow = true;
      }
      const drawingPower =
        ctx.throttle > THROTTLE_TRIP_THRESHOLD ||
        (ctx.regeneratingActive && ctx.serviceBrake > REGEN_BRAKE_TRIP_THRESHOLD);
      if (drawingPower && ctx.speedKmh > 6 && !this.breakerTripped && !this.currentZoneTripped) {
        this.breakerTripped = true;
        this.currentZoneTripped = true;
        this.arcFlashRemainingSec = ARC_FLASH_DURATION_SEC;
        this.tripsCount += 1;
        wsTrippedNow = true;
        arcFlashTriggeredNow = true;
      }
    } else if (this.currentInsideZoneId !== null) {
      const exitedId = this.currentInsideZoneId;
      const exitedZone = this.zones.find((z) => z.id === exitedId);
      if (
        exitedZone &&
        ctx.positionM > exitedZone.endM &&
        !this.currentZoneTripped &&
        !this.completedZoneIds.has(exitedId)
      ) {
        this.completedZoneIds.add(exitedId);
        this.cleanPassesCount += 1;
        cleanPassAwarded = true;
      }
      this.currentInsideZoneId = null;
      this.currentZoneTripped = false;
    }
    return {
      enteredZoneNow,
      cleanPassAwarded,
      cleanPassPoints: cleanPassAwarded ? DEAD_ZONE_COAST_BONUS_PTS : 0,
      wsTrippedNow,
      arcFlashTriggeredNow,
    };
  }
}
