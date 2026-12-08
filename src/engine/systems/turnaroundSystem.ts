import { buildSpeedZonesForStations } from '../tracks/speedZoneBuilder';
import { compileRouteVariant } from '../stations/routeVariantCompiler';
import {
  RADIO_TURNAROUND_READY_BONUS_PTS,
  TurnaroundProcedureSystem,
  WALK_AROUND_CAB_SWITCH_BONUS_PTS,
} from './turnaroundProcedure';
import type {
  IMetroLineSpec,
  IStationSpec,
  RouteDirection,
  TurnaroundPhase,
} from '../types/stationTypes';
import type {
  ITurnaroundState,
  TurnaroundProcedureActionId,
} from '../types/systemTypes';

export const TURNAROUND_SIDING_LENGTH_M = 250;
export const TURNAROUND_SPEED_LIMIT_KMH = 20;
export const TURNAROUND_BUFFER_OFFSET_M = 240;
export const TURNAROUND_STOP_MIN_OFFSET_M = 155;
export const TURNAROUND_STOP_MAX_OFFSET_M = 236;
export const TURNAROUND_BUFFER_CLEARANCE_M = 3.5;
export const CAB_SWITCH_DURATION_SEC = 0.85;
export const RETURN_LEG_FIRST_STATION_M = 190;

export interface ITurnaroundStepResult {
  readonly bufferCollision: boolean;
  readonly clampedPositionM: number | null;
  readonly cabSwitchMidpointReached: boolean;
  readonly cabSwitchFinished: boolean;
}

export interface ITurnaroundProcedureActionResult {
  readonly applied: boolean;
  readonly startedCabSwitch: boolean;
  readonly bonusPoints: number;
  readonly feedbackPl?: string;
  readonly feedbackEn?: string;
}

export interface ITurnaroundController {
  reset(): void;
  setStations(stations: readonly IStationSpec[]): void;
  setCanEnterSiding(canEnter: boolean): void;
  enterSiding(): boolean;
  enterDirectTerminusTurnaround?(): boolean;
  enterShortTurnSiding?(stationDistanceM: number): boolean;
  enterTechnicalSidingFinish?(): boolean;
  syncProcedureKinematics?(leverTarget: number, speedKmh: number): void;
  performProcedureAction?(action: TurnaroundProcedureActionId): ITurnaroundProcedureActionResult;
  advanceProcedureStep?(): ITurnaroundProcedureActionResult;
  markWalkAroundCabTransfer?(): boolean;
  markRadioDepartureReported?(): boolean;
  beginCabSwitch(): boolean;
  finishLegSwap(completedLegDistanceM: number): void;
  step(positionM: number, speedKmh: number, dtSec: number): ITurnaroundStepResult;
  getState(positionM: number): ITurnaroundState;
}

export function buildReturnLegLineSpec(
  baseLine: IMetroLineSpec,
  currentDirection: RouteDirection,
): { readonly spec: IMetroLineSpec; readonly nextDirection: RouteDirection } {
  const nextDirection: RouteDirection = currentDirection === 'normal' ? 'reverse' : 'normal';
  const compiled = compileRouteVariant(baseLine, nextDirection, 0);
  const firstDist = compiled.stations[0]?.distanceM ?? 600;
  const shiftM = Math.max(0, firstDist - RETURN_LEG_FIRST_STATION_M);
  const adjustedStations = compiled.stations.map((station) => ({
    ...station,
    distanceM: Math.max(RETURN_LEG_FIRST_STATION_M, station.distanceM - shiftM),
  }));
  const speedZones = buildSpeedZonesForStations(adjustedStations);
  return {
    nextDirection,
    spec: {
      ...compiled,
      hasSurfaceStart: false,
      tunnelPortalDistanceM: null,
      stations: adjustedStations,
      speedZones,
    },
  };
}

export class TerminusTurnaroundSystem implements ITurnaroundController {
  private readonly procedure = new TurnaroundProcedureSystem();
  private phase: TurnaroundPhase = 'inactive';
  private canEnterSidingFlag = false;
  private directTerminusMode = false;
  private sidingStartM = 3000;
  private bufferStopM = 3240;
  private switchTimerSec = 0;
  private midpointTriggered = false;
  private legsCompleted = 0;
  private cumulativeDistanceM = 0;
  private technicalFinishMode = false;
  private technicalDiversionCompleted = false;

  public setStations(stations: readonly IStationSpec[]): void {
    const lastDist = stations[stations.length - 1]?.distanceM ?? 3000;
    this.sidingStartM = lastDist;
    this.bufferStopM = lastDist + TURNAROUND_BUFFER_OFFSET_M;
  }

  public reset(): void {
    this.phase = 'inactive';
    this.canEnterSidingFlag = false;
    this.directTerminusMode = false;
    this.switchTimerSec = 0;
    this.midpointTriggered = false;
    this.legsCompleted = 0;
    this.cumulativeDistanceM = 0;
    this.technicalFinishMode = false;
    this.technicalDiversionCompleted = false;
    this.procedure.reset();
  }

  public setCanEnterSiding(canEnter: boolean): void {
    this.canEnterSidingFlag = canEnter;
  }

  public enterSiding(): boolean {
    if (!this.canEnterSidingFlag) return false;
    this.phase = 'entering_siding';
    this.canEnterSidingFlag = false;
    this.directTerminusMode = false;
    this.technicalFinishMode = false;
    this.switchTimerSec = 0;
    this.midpointTriggered = false;
    this.procedure.reset();
    return true;
  }

  public enterDirectTerminusTurnaround(): boolean {
    if (!this.canEnterSidingFlag) return false;
    this.phase = 'ready_to_switch';
    this.canEnterSidingFlag = false;
    this.directTerminusMode = true;
    this.technicalFinishMode = false;
    this.switchTimerSec = 0;
    this.midpointTriggered = false;
    this.procedure.reset();
    return true;
  }

  public enterShortTurnSiding(stationDistanceM: number): boolean {
    this.sidingStartM = stationDistanceM;
    this.bufferStopM = stationDistanceM + TURNAROUND_BUFFER_OFFSET_M;
    this.canEnterSidingFlag = true;
    return this.enterSiding();
  }

  public enterTechnicalSidingFinish(): boolean {
    if (!this.canEnterSidingFlag) return false;
    this.phase = 'entering_siding';
    this.canEnterSidingFlag = false;
    this.directTerminusMode = false;
    this.technicalFinishMode = true;
    this.technicalDiversionCompleted = false;
    this.switchTimerSec = 0;
    this.midpointTriggered = false;
    this.procedure.reset();
    return true;
  }

  public syncProcedureKinematics(leverTarget: number, speedKmh: number): void {
    if (this.phase === 'ready_to_switch') {
      this.procedure.syncKinematicsContext(leverTarget, speedKmh);
    }
  }

  public markWalkAroundCabTransfer(): boolean {
    if (this.phase !== 'ready_to_switch') return false;
    return this.procedure.moveToOppositeCab(true);
  }

  public markRadioDepartureReported(): boolean {
    if (this.phase !== 'ready_to_switch') return false;
    return this.procedure.markRadioDepartureReported();
  }

  public performProcedureAction(action: TurnaroundProcedureActionId): ITurnaroundProcedureActionResult {
    if (this.phase !== 'ready_to_switch') return { applied: false, startedCabSwitch: false, bonusPoints: 0 };
    if (action === 'apply_parking_brake') {
      const ok = this.procedure.applyParkingBrake();
      return { applied: ok, startedCabSwitch: false, bonusPoints: 0, feedbackPl: ok ? 'Hamulec postojowy zaciągnięty' : undefined, feedbackEn: ok ? 'Parking brake applied' : undefined };
    }
    if (action === 'deactivate_desk') {
      const ok = this.procedure.deactivateActiveDesk();
      return {
        applied: ok, startedCabSwitch: false, bonusPoints: 0,
        feedbackPl: ok ? 'Krok 1/3 zakończony — aktywna kabina zabezpieczona' : 'Ustaw nastawnik (0) i zaciągnij hamulec postojowy przed wyłączeniem pulpitu',
        feedbackEn: ok ? 'Step 1/3 complete — active cab secured' : 'Set lever to neutral (0) and apply parking brake first',
      };
    }
    if (action === 'move_walk_transfer') {
      const ok = this.procedure.moveToOppositeCab(false);
      return { applied: ok, startedCabSwitch: false, bonusPoints: 0, feedbackPl: ok ? 'Przejście do przeciwległej kabiny — odblokuj nowy pulpit' : undefined, feedbackEn: ok ? 'Transferred to opposite cab — unlock new desk' : undefined };
    }
    if (action === 'activate_opposite_desk') {
      const ok = this.procedure.activateOppositeDesk();
      return { applied: ok, startedCabSwitch: false, bonusPoints: 0, feedbackPl: ok ? 'Nowy pulpit odblokowany i aktywowany' : undefined, feedbackEn: ok ? 'Opposite desk unlocked and active' : undefined };
    }
    if (action === 'configure_lights') {
      const ok = this.procedure.configureMarkerLights();
      return { applied: ok, startedCabSwitch: false, bonusPoints: 0, feedbackPl: ok ? 'Światła czołowe białe / końcówki czerwone ustawione' : undefined, feedbackEn: ok ? 'White headlights / red tail markers set' : undefined };
    }
    if (action === 'reverse_sip') {
      const ok = this.procedure.reverseSipDirection();
      return { applied: ok, startedCabSwitch: false, bonusPoints: 0, feedbackPl: ok ? 'Kierunek na tablicach SIP odwrócony — gotowy do zmiany czoła [T]' : undefined, feedbackEn: ok ? 'SIP destination reversed — ready to switch cab [T]' : undefined };
    }
    if (action === 'report_radio_ready') {
      const ok = this.procedure.markRadioDepartureReported();
      return {
        applied: ok, startedCabSwitch: false, bonusPoints: ok ? RADIO_TURNAROUND_READY_BONUS_PTS : 0,
        feedbackPl: ok ? `Zgłoszono gotowość do odjazdu przez radiotelefon (+${RADIO_TURNAROUND_READY_BONUS_PTS} pkt)` : undefined,
        feedbackEn: ok ? `Departure readiness reported via cab radio (+${RADIO_TURNAROUND_READY_BONUS_PTS} pts)` : undefined,
      };
    }
    if (action === 'start_cab_switch') {
      if (!this.procedure.isStep3Complete()) {
        return { applied: false, startedCabSwitch: false, bonusPoints: 0, feedbackPl: 'Dokończ wszystkie 3 etapy procedury zmiany kabiny', feedbackEn: 'Complete all 3 cab-change steps first' };
      }
      const started = this.beginCabSwitch();
      return { applied: started, startedCabSwitch: started, bonusPoints: 0 };
    }
    return { applied: false, startedCabSwitch: false, bonusPoints: 0 };
  }

  public advanceProcedureStep(): ITurnaroundProcedureActionResult {
    if (this.phase !== 'ready_to_switch') return { applied: false, startedCabSwitch: false, bonusPoints: 0 };
    const st = this.procedure.getState();
    if (st.activeStep === 'secure_active_cab') {
      if (!st.leverNeutral) {
        return { applied: false, startedCabSwitch: false, bonusPoints: 0, feedbackPl: 'Ustaw nastawnik w pozycję neutralną (0) przy 0 km/h', feedbackEn: 'Set master controller to neutral (0) at 0 km/h' };
      }
      return this.performProcedureAction(st.parkingBrakeApplied ? 'deactivate_desk' : 'apply_parking_brake');
    }
    if (st.activeStep === 'move_to_opposite_cab') {
      return this.performProcedureAction('move_walk_transfer');
    }
    if (st.activeStep === 'activate_opposite_cab') {
      if (!st.oppositeDeskActivated) return this.performProcedureAction('activate_opposite_desk');
      if (!st.markerLightsConfigured) return this.performProcedureAction('configure_lights');
      return this.performProcedureAction('reverse_sip');
    }
    return this.performProcedureAction('start_cab_switch');
  }

  public beginCabSwitch(): boolean {
    if (this.phase !== 'ready_to_switch') return false;
    if (!this.procedure.isStep3Complete()) {
      this.procedure.forceCompleteAllSteps();
    }
    this.phase = 'switching_cab';
    this.switchTimerSec = 0;
    this.midpointTriggered = false;
    return true;
  }

  public finishLegSwap(completedLegDistanceM: number): void {
    this.legsCompleted += 1;
    this.cumulativeDistanceM += Math.max(0, completedLegDistanceM);
    this.canEnterSidingFlag = false;
    this.directTerminusMode = false;
    this.procedure.reset();
  }

  public step(positionM: number, speedKmh: number, dtSec: number): ITurnaroundStepResult {
    if (this.phase === 'inactive') {
      return { bufferCollision: false, clampedPositionM: null, cabSwitchMidpointReached: false, cabSwitchFinished: false };
    }
    if (this.phase === 'switching_cab') {
      return this.stepCabSwitch(dtSec);
    }
    if (this.phase === 'ready_to_switch' && this.directTerminusMode) {
      return { bufferCollision: false, clampedPositionM: null, cabSwitchMidpointReached: false, cabSwitchFinished: false };
    }
    return this.stepSidingEntry(positionM, speedKmh);
  }

  public getState(positionM: number): ITurnaroundState {
    const distanceToBufferM = Math.max(0, this.bufferStopM - positionM);
    const switchProgress = this.phase === 'switching_cab' ? Math.min(1, this.switchTimerSec / CAB_SWITCH_DURATION_SEC) : 0;
    return {
      phase: this.phase,
      canEnterSiding: this.canEnterSidingFlag,
      directTerminusMode: this.directTerminusMode,
      sidingStartM: this.sidingStartM,
      bufferStopM: this.bufferStopM,
      distanceToBufferM,
      inStopZone: this.directTerminusMode || this.isInTurnaroundStopZone(positionM),
      maxSidingSpeedKmh: TURNAROUND_SPEED_LIMIT_KMH,
      switchProgress,
      legsCompleted: this.legsCompleted,
      cumulativeDistanceM: this.cumulativeDistanceM,
      technicalDiversionCompleted: this.technicalDiversionCompleted,
      procedure: this.procedure.getState(),
    };
  }

  public static getWalkAroundBonusPoints(): number {
    return WALK_AROUND_CAB_SWITCH_BONUS_PTS;
  }

  private stepCabSwitch(dtSec: number): ITurnaroundStepResult {
    this.switchTimerSec += Math.max(0, dtSec);
    let midpointNow = false;
    if (!this.midpointTriggered && this.switchTimerSec >= CAB_SWITCH_DURATION_SEC * 0.5) {
      this.midpointTriggered = true;
      midpointNow = true;
    }
    const finished = this.switchTimerSec >= CAB_SWITCH_DURATION_SEC;
    if (finished) {
      this.phase = 'inactive';
      this.switchTimerSec = 0;
      this.midpointTriggered = false;
      this.directTerminusMode = false;
    }
    return { bufferCollision: false, clampedPositionM: null, cabSwitchMidpointReached: midpointNow, cabSwitchFinished: finished };
  }

  private stepSidingEntry(positionM: number, speedKmh: number): ITurnaroundStepResult {
    const maxAllowedPos = this.bufferStopM - TURNAROUND_BUFFER_CLEARANCE_M;
    const hitBuffer = positionM >= maxAllowedPos;
    const clampedPos = hitBuffer ? maxAllowedPos : null;
    const effectivePos = clampedPos ?? positionM;
    const stoppedInZone = this.isInTurnaroundStopZone(effectivePos) && speedKmh <= 0.35;
    if (this.technicalFinishMode && stoppedInZone) {
      this.technicalFinishMode = false;
      this.technicalDiversionCompleted = true;
      this.phase = 'inactive';
      return { bufferCollision: false, clampedPositionM: clampedPos, cabSwitchMidpointReached: false, cabSwitchFinished: true };
    }
    if (stoppedInZone && this.phase !== 'ready_to_switch') {
      this.procedure.reset();
    }
    this.phase = stoppedInZone ? 'ready_to_switch' : 'entering_siding';
    return { bufferCollision: hitBuffer && speedKmh > 1.2, clampedPositionM: clampedPos, cabSwitchMidpointReached: false, cabSwitchFinished: false };
  }

  private isInTurnaroundStopZone(positionM: number): boolean {
    const offset = positionM - this.sidingStartM;
    return offset >= TURNAROUND_STOP_MIN_OFFSET_M && offset <= TURNAROUND_STOP_MAX_OFFSET_M;
  }
}
