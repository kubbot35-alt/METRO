import { LINE_M1_STATIONS } from './routeData';
import type { INightCrewCheckpoint, INightGrindingZone, INightInspectionState, IStationSpec } from './types';
import {
  NIGHT_CREW_MAX_SPEED_KMH,
  NIGHT_CREW_SAFE_BONUS_PTS,
  NIGHT_CREW_VIOLATION_PENALTY_PTS,
  NIGHT_GRINDING_MAX_SPEED_KMH,
  NIGHT_GRINDING_ZONE_BONUS_PTS,
  NIGHT_WORK_TRAIN_MAX_SPEED_KMH,
  buildNightCrewCheckpoints,
  buildNightGrindingZones,
  type IMutableCrewCheckpoint,
  type IMutableGrindingZone,
  type INightInspectionController,
  type INightInspectionStepResult,
  type NightCrewViolationReason,
} from './nightInspectionCatalog';

export {
  NIGHT_CREW_MAX_SPEED_KMH,
  NIGHT_CREW_SAFE_BONUS_PTS,
  NIGHT_CREW_VIOLATION_PENALTY_PTS,
  NIGHT_GRINDING_MAX_SPEED_KMH,
  NIGHT_GRINDING_ZONE_BONUS_PTS,
  NIGHT_WORK_TRAIN_MAX_SPEED_KMH,
  type INightInspectionController,
  type INightInspectionStepResult,
  type NightCrewViolationReason,
};

const NIGHT_CREW_SPEED_TOLERANCE_KMH = 0.5;
const APPROACH_START_M = 135;
const HORN_WINDOW_AHEAD_M = 130;
const SPEED_CHECK_AHEAD_M = 24;
const PASS_COMPLETE_PAST_M = 10;

const IDLE_RESULT: INightInspectionStepResult = {
  clearedCheckpoint: null, violatedCheckpoint: null, violationReason: null,
  completedGrindingZone: null, pointsDelta: 0, radioConfirmText: null,
};

export class NightInspectionSystem implements INightInspectionController {
  private readonly rng: () => number;
  private stations: readonly IStationSpec[];
  private active = false;
  private checkpoints: IMutableCrewCheckpoint[] = [];
  private grindingZones: IMutableGrindingZone[] = [];
  private activeApproachIndex: number | null = null;
  private activeApproachDistanceM: number | null = null;
  private activeGrindingIndex: number | null = null;
  private speedSafeNow = true;
  private grinderEnabled = false;
  private grinderSparkingNow = false;

  public constructor(stations: readonly IStationSpec[] = LINE_M1_STATIONS, rng: () => number = Math.random) {
    this.stations = stations;
    this.rng = rng;
    this.rebuildCheckpoints();
  }

  public setStations(stations: readonly IStationSpec[]): void {
    this.stations = stations;
    this.rebuildCheckpoints();
  }

  public setActive(active: boolean): void {
    const changed = this.active !== active;
    this.active = active;
    if (changed) this.reset();
  }

  public toggleGrinder(): boolean {
    if (!this.active) { this.grinderEnabled = false; return false; }
    this.grinderEnabled = !this.grinderEnabled;
    if (!this.grinderEnabled) this.grinderSparkingNow = false;
    return this.grinderEnabled;
  }

  public setGrinderEnabled(enabled: boolean): void {
    this.grinderEnabled = this.active && enabled;
    if (!this.grinderEnabled) this.grinderSparkingNow = false;
  }

  public reset(): void {
    this.activeApproachIndex = null;
    this.activeApproachDistanceM = null;
    this.activeGrindingIndex = null;
    this.speedSafeNow = true;
    this.grinderEnabled = false;
    this.grinderSparkingNow = false;
    this.rebuildCheckpoints();
  }

  public step(positionM: number, speedKmh: number, hornActive: boolean, dtSec = 0.05): INightInspectionStepResult {
    this.activeApproachIndex = null;
    this.activeApproachDistanceM = null;
    this.activeGrindingIndex = null;
    this.grinderSparkingNow = false;
    if (!this.active) {
      this.speedSafeNow = true;
      return IDLE_RESULT;
    }
    this.speedSafeNow = speedKmh <= NIGHT_CREW_MAX_SPEED_KMH + NIGHT_CREW_SPEED_TOLERANCE_KMH;
    const completedZone = this.evaluateGrindingZones(positionM, speedKmh, Math.max(0, Math.min(dtSec, 0.1)));
    const crewRes = this.checkpoints.length > 0 ? this.evaluateCheckpoints(positionM, speedKmh, hornActive) : IDLE_RESULT;
    if (completedZone) {
      return {
        ...crewRes,
        completedGrindingZone: completedZone,
        pointsDelta: crewRes.pointsDelta + NIGHT_GRINDING_ZONE_BONUS_PTS,
        radioConfirmText: crewRes.radioConfirmText ?? `Dyspozytor: Szlifowanie szyn #${completedZone.id} (${completedZone.locationLabel}) ukończone 100% — profil główki szyny w normie.`,
      };
    }
    return crewRes;
  }

  public getState(): INightInspectionState {
    const snapshots: INightCrewCheckpoint[] = this.checkpoints.map((c) => ({ ...c }));
    const zoneSnaps: INightGrindingZone[] = this.grindingZones.map((z) => ({ ...z, progress01: Number(z.progress01.toFixed(3)) }));
    const totalProgress = zoneSnaps.reduce((acc, z) => acc + z.progress01, 0);
    const overallGrindingPercent = zoneSnaps.length > 0 ? Math.round((totalProgress / zoneSnaps.length) * 100) : 0;
    return {
      active: this.active,
      checkpoints: snapshots,
      activeApproachCrew: this.activeApproachIndex !== null ? snapshots[this.activeApproachIndex] ?? null : null,
      activeApproachDistanceM: this.activeApproachDistanceM,
      speedSafeNow: this.speedSafeNow,
      totalCount: snapshots.length,
      passedCount: snapshots.filter((c) => c.status === 'passed_ok').length,
      violatedCount: snapshots.filter((c) => c.status === 'violated').length,
      maxWorkSpeedKmh: NIGHT_WORK_TRAIN_MAX_SPEED_KMH,
      adjacentThirdRailDeenergized: this.active,
      grinderEnabled: this.grinderEnabled,
      grinderSparkingNow: this.grinderSparkingNow,
      grindingZones: zoneSnaps,
      activeGrindingZone: this.activeGrindingIndex !== null ? zoneSnaps[this.activeGrindingIndex] ?? null : null,
      overallGrindingPercent,
      grindingZonesCompletedCount: zoneSnaps.filter((z) => z.completed).length,
    };
  }

  private evaluateGrindingZones(positionM: number, speedKmh: number, dt: number): INightGrindingZone | null {
    for (let i = 0; i < this.grindingZones.length; i += 1) {
      const z = this.grindingZones[i];
      if (positionM < z.startM - 15 || positionM > z.endM + 15) continue;
      this.activeGrindingIndex = i;
      const inside = positionM >= z.startM && positionM <= z.endM;
      const inSpeedBand = speedKmh >= 4 && speedKmh <= NIGHT_GRINDING_MAX_SPEED_KMH + 2;
      if (this.grinderEnabled && inside && inSpeedBand) {
        this.grinderSparkingNow = true;
        if (!z.completed) {
          const spanM = Math.max(60, z.endM - z.startM);
          const distDeltaM = (speedKmh / 3.6) * dt;
          z.progress01 = Math.min(1, z.progress01 + distDeltaM / (spanM * 0.72));
          if (z.progress01 >= 0.995) {
            z.progress01 = 1;
            z.completed = true;
            return { ...z };
          }
        }
      }
      break;
    }
    return null;
  }

  private evaluateCheckpoints(positionM: number, speedKmh: number, hornActive: boolean): INightInspectionStepResult {
    for (let i = 0; i < this.checkpoints.length; i += 1) {
      const crew = this.checkpoints[i];
      if (crew.status === 'passed_ok' || crew.status === 'violated') continue;
      this.trackApproach(crew, i, positionM, speedKmh, hornActive);
      if (positionM >= crew.distanceM + PASS_COMPLETE_PAST_M) return this.finalizeCheckpoint(crew);
    }
    return IDLE_RESULT;
  }

  private trackApproach(
    crew: IMutableCrewCheckpoint, idx: number, positionM: number, speedKmh: number, hornActive: boolean,
  ): void {
    const distAhead = crew.distanceM - positionM;
    if (distAhead > APPROACH_START_M || distAhead < -PASS_COMPLETE_PAST_M) return;
    crew.status = 'approaching';
    if (this.activeApproachIndex === null) {
      this.activeApproachIndex = idx;
      this.activeApproachDistanceM = distAhead;
    }
    if (hornActive && distAhead <= HORN_WINDOW_AHEAD_M && distAhead >= -8) crew.hornSounded = true;
    if (distAhead <= SPEED_CHECK_AHEAD_M && distAhead >= -PASS_COMPLETE_PAST_M) {
      crew.maxPassSpeedKmh = Math.max(crew.maxPassSpeedKmh, speedKmh);
    }
  }

  private finalizeCheckpoint(crew: IMutableCrewCheckpoint): INightInspectionStepResult {
    const speedOk = crew.maxPassSpeedKmh <= NIGHT_CREW_MAX_SPEED_KMH + NIGHT_CREW_SPEED_TOLERANCE_KMH;
    if (speedOk && crew.hornSounded) {
      crew.status = 'passed_ok';
      return {
        clearedCheckpoint: { ...crew }, violatedCheckpoint: null, violationReason: null,
        completedGrindingZone: null, pointsDelta: NIGHT_CREW_SAFE_BONUS_PTS,
        radioConfirmText: `Dyspozytor: Punkt kontrolny #${crew.id} (${crew.locationLabel}) zaliczony — ekipa torowa bezpieczna.`,
      };
    }
    crew.status = 'violated';
    const violationReason: NightCrewViolationReason = !speedOk && !crew.hornSounded ? 'both' : !speedOk ? 'speed' : 'horn';
    return {
      clearedCheckpoint: null, violatedCheckpoint: { ...crew }, violationReason,
      completedGrindingZone: null, pointsDelta: NIGHT_CREW_VIOLATION_PENALTY_PTS, radioConfirmText: null,
    };
  }

  private rebuildCheckpoints(): void {
    this.checkpoints = buildNightCrewCheckpoints(this.stations, this.rng);
    this.grindingZones = buildNightGrindingZones(this.stations);
  }
}
