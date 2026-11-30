import {
  CLOSED_STATION_BONUS_PTS,
  CLOSED_STATION_PASS_LIMIT_KMH,
  PASSENGER_BRAKE_BONUS_PTS,
  PASSENGER_BRAKE_RECHARGE_SEC,
  type IEmergencyProceduresController,
  type IEmergencyProcedureState,
  type IEmergencyResetResult,
  type IEmergencyStepContext,
  type IEmergencyStepResult,
} from './emergencyProceduresTypes';
import type { IStationSpec } from './types';

export {
  CLOSED_STATION_BONUS_PTS,
  CLOSED_STATION_PASS_LIMIT_KMH,
  PASSENGER_BRAKE_BONUS_PTS,
  PASSENGER_BRAKE_RECHARGE_SEC,
  type IEmergencyProceduresController,
  type IEmergencyProcedureState,
  type IEmergencyResetResult,
  type IEmergencyStepContext,
  type IEmergencyStepResult,
};

export class EmergencyProceduresSystem implements IEmergencyProceduresController {
  private closedStationIndex: number | null = null;
  private closedStationName: string | null = null;
  private closedStationMaxSpeedKmh = 0;
  private closedStationAttempted = false;
  private closedStationPassedCount = 0;
  private evaluatedStationIndices = new Set<number>();

  private passengerBrakeActive = false;
  private passengerBrakePaChecked = false;
  private passengerBrakeResetStarted = false;
  private passengerBrakeRechargeSec = 0;
  private passengerBrakeAttempted = false;
  private passengerBrakeCooldownSec = 38;
  private passengerBrakeResolvedCount = 0;

  public constructor(private readonly rng: () => number = Math.random) {}

  public reset(): void {
    this.closedStationIndex = null;
    this.closedStationName = null;
    this.closedStationMaxSpeedKmh = 0;
    this.closedStationAttempted = false;
    this.closedStationPassedCount = 0;
    this.evaluatedStationIndices.clear();
    this.passengerBrakeActive = false;
    this.passengerBrakePaChecked = false;
    this.passengerBrakeResetStarted = false;
    this.passengerBrakeRechargeSec = 0;
    this.passengerBrakeAttempted = false;
    this.passengerBrakeCooldownSec = 48;
    this.passengerBrakeResolvedCount = 0;
  }

  public forceTriggerClosedStation(stations: readonly IStationSpec[], targetStationIndex?: number): string | null {
    const idx = targetStationIndex ?? stations.findIndex((_, i) => i >= 1 && i < stations.length - 1);
    if (idx <= 0 || idx >= stations.length - 1) return null;
    this.closedStationIndex = idx;
    this.closedStationName = stations[idx].name;
    this.closedStationMaxSpeedKmh = 0;
    this.closedStationAttempted = true;
    return this.closedStationName;
  }

  public forceTriggerPassengerBrake(): boolean {
    if (this.passengerBrakeActive) return false;
    this.passengerBrakeActive = true;
    this.passengerBrakePaChecked = false;
    this.passengerBrakeResetStarted = false;
    this.passengerBrakeRechargeSec = 0;
    this.passengerBrakeAttempted = true;
    return true;
  }

  public acknowledgePassengerBrakeViaPa(): boolean {
    if (!this.passengerBrakeActive) return false;
    this.passengerBrakePaChecked = true;
    return true;
  }

  public startPassengerBrakeTcmsReset(): IEmergencyResetResult {
    if (!this.passengerBrakeActive) {
      return { started: false, needsPaCheck: false, messagePl: '', messageEn: '' };
    }
    if (!this.passengerBrakePaChecked) {
      return {
        started: false, needsPaCheck: true,
        messagePl: 'Najpierw użyj Interkomu PA [I], aby sprawdzić przyczynę w wagonie!',
        messageEn: 'Check Passenger Intercom PA [I] first before resetting the brake loop!',
      };
    }
    if (!this.passengerBrakeResetStarted) {
      this.passengerBrakeResetStarted = true;
      this.passengerBrakeRechargeSec = 0;
    }
    return {
      started: true, needsPaCheck: false,
      messagePl: 'TCMS: Odbudowa ciśnienia w przewodzie głównym (3 s → 5.0 bar)...',
      messageEn: 'TCMS: Recharging main brake pipe (3 s → 5.0 bar)...',
    };
  }

  public step(ctx: IEmergencyStepContext): IEmergencyStepResult {
    const empty: IEmergencyStepResult = {
      closedStationTriggeredNow: false, closedStationPassedOk: false,
      closedStationSpeedViolation: false, closedStationLabel: this.closedStationName,
      passengerBrakeTriggeredNow: false, passengerBrakeResolvedNow: false, bonusPoints: 0,
    };
    const isCareer = ctx.gameMode === 'duty' || ctx.gameMode === 'full_shift';
    if (!isCareer || ctx.skipStations) return this.stepRechargeOnly(ctx.dtSec, empty);
    const dt = Math.max(0, Math.min(ctx.dtSec, 0.25));
    const closedRes = this.evaluateClosedStation(ctx, empty);
    const paxTriggered = this.evaluatePassengerBrakeTrigger(ctx, dt);
    return this.stepRechargeOnly(dt, { ...closedRes, passengerBrakeTriggeredNow: paxTriggered });
  }

  public getState(): IEmergencyProcedureState {
    const progress = this.passengerBrakeResetStarted ? Math.min(1, this.passengerBrakeRechargeSec / PASSENGER_BRAKE_RECHARGE_SEC) : 0;
    const brakePipeBar = this.passengerBrakeActive ? Number((0.6 + progress * 4.4).toFixed(1)) : 5.0;
    return {
      closedStationIndex: this.closedStationIndex, closedStationName: this.closedStationName,
      closedStationLimitKmh: CLOSED_STATION_PASS_LIMIT_KMH, closedStationPassedCount: this.closedStationPassedCount,
      passengerBrakeActive: this.passengerBrakeActive, passengerBrakePaChecked: this.passengerBrakePaChecked,
      passengerBrakeResetStarted: this.passengerBrakeResetStarted, passengerBrakeRechargeProgress: Number(progress.toFixed(2)),
      brakePipeBar, passengerBrakeResolvedCount: this.passengerBrakeResolvedCount,
    };
  }

  private evaluateClosedStation(ctx: IEmergencyStepContext, res: IEmergencyStepResult): IEmergencyStepResult {
    const st = ctx.stations[ctx.stationIndex];
    if (!st) return res;
    if (this.closedStationIndex === null && !this.closedStationAttempted) return this.maybeScheduleClosedStation(ctx, st, res);
    if (this.closedStationIndex !== ctx.stationIndex) return res;
    if (ctx.positionM >= st.distanceM - 90 && ctx.positionM <= st.distanceM + 24) {
      this.closedStationMaxSpeedKmh = Math.max(this.closedStationMaxSpeedKmh, ctx.speedKmh);
    }
    if (ctx.positionM < st.distanceM + 20 || ctx.doorOpen) return res;
    const label = st.name;
    const passedOk = this.closedStationMaxSpeedKmh <= CLOSED_STATION_PASS_LIMIT_KMH + 2;
    this.closedStationIndex = null;
    this.closedStationName = null;
    if (passedOk) this.closedStationPassedCount += 1;
    return {
      ...res, closedStationPassedOk: passedOk, closedStationSpeedViolation: !passedOk,
      closedStationLabel: label, bonusPoints: res.bonusPoints + (passedOk ? CLOSED_STATION_BONUS_PTS : 0),
    };
  }

  private maybeScheduleClosedStation(
    ctx: IEmergencyStepContext, st: IStationSpec, res: IEmergencyStepResult,
  ): IEmergencyStepResult {
    const isMiddle = ctx.stationIndex >= 2 && ctx.stationIndex < ctx.stations.length - 1;
    const dist = st.distanceM - ctx.positionM;
    if (!isMiddle || dist < 240 || dist > 480 || this.evaluatedStationIndices.has(ctx.stationIndex)) return res;
    this.evaluatedStationIndices.add(ctx.stationIndex);
    if (this.rng() >= 0.28) return res;
    this.closedStationAttempted = true;
    this.closedStationIndex = ctx.stationIndex;
    this.closedStationName = st.name;
    this.closedStationMaxSpeedKmh = 0;
    return { ...res, closedStationTriggeredNow: true, closedStationLabel: st.name };
  }

  private evaluatePassengerBrakeTrigger(ctx: IEmergencyStepContext, dt: number): boolean {
    if (this.passengerBrakeActive || this.passengerBrakeAttempted || ctx.hasOtherFault || this.closedStationIndex === ctx.stationIndex) {
      return false;
    }
    this.passengerBrakeCooldownSec = Math.max(0, this.passengerBrakeCooldownSec - dt);
    if (this.passengerBrakeCooldownSec <= 0 && ctx.stationIndex >= 2 && ctx.speedKmh > 26 && this.rng() < dt * 0.025) {
      this.forceTriggerPassengerBrake();
      return true;
    }
    return false;
  }

  private stepRechargeOnly(dt: number, res: IEmergencyStepResult): IEmergencyStepResult {
    if (!this.passengerBrakeActive || !this.passengerBrakeResetStarted) return res;
    this.passengerBrakeRechargeSec = Math.min(PASSENGER_BRAKE_RECHARGE_SEC, this.passengerBrakeRechargeSec + dt);
    if (this.passengerBrakeRechargeSec < PASSENGER_BRAKE_RECHARGE_SEC) return res;
    this.passengerBrakeActive = false;
    this.passengerBrakePaChecked = false;
    this.passengerBrakeResetStarted = false;
    this.passengerBrakeResolvedCount += 1;
    return { ...res, passengerBrakeResolvedNow: true, bonusPoints: res.bonusPoints + PASSENGER_BRAKE_BONUS_PTS };
  }
}
