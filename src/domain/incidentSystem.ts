import { CaShpVigilanceController } from './caShpVigilance';
import { LINE_M1_STATIONS } from './routeData';
import type { ICzuwakState, IDoorFaultState, IStationSpec, ITrackworkZone } from './types';
import {
  INCIDENT_LIMITS as L,
  generateTrackworkZones,
  type IDoorCloseAttemptResult,
  type IIncidentController,
  type IIncidentOverrides,
  type IIncidentStepResult,
} from './incidentCatalog';

export type { IDoorCloseAttemptResult, IIncidentController, IIncidentOverrides, IIncidentStepResult };

const IDLE_INCIDENT_STEP: IIncidentStepResult = {
  czuwakAlertTriggered: false, czuwakBuzzerPulse: false, czuwakAckChime: false,
  czuwakTimedOut: false, doorFaultResolvedClose: false, enteredTrackworkWarning: null,
};

export class MetroIncidentSystem implements IIncidentController {
  private stations: readonly IStationSpec[];
  private readonly rng: () => number;
  private readonly caShp: CaShpVigilanceController;
  private enabled = true;
  private trackworkZones: ITrackworkZone[] = [];
  private warnedZoneIds = new Set<number>();
  private faultedStationIndices = new Set<number>();
  private doorFaultPhase: IDoorFaultState['phase'] = 'none';
  private doorFaultRemainingSec = 0;
  private blockedCarNumber: number | null = null;
  private photocellBlocked = false;
  private doorFaultProb: number = L.DOOR_FAULT_PROBABILITY;
  private disableTrackwork = false;
  private trackworkCountScale = 1.0;

  public constructor(stations: readonly IStationSpec[] = LINE_M1_STATIONS, rng: () => number = Math.random) {
    this.stations = stations;
    this.rng = rng;
    this.caShp = new CaShpVigilanceController(rng, {
      enabled: true,
      minIntervalSec: L.CZUWAK_MIN_INTERVAL_SEC,
      maxIntervalSec: L.CZUWAK_MAX_INTERVAL_SEC,
      activeSpeedKmh: L.CZUWAK_ACTIVE_SPEED_KMH,
      lampDurationSec: 2.2,
      buzzerDurationSec: 1.8,
    });
    this.reset();
  }

  public setStations(stations: readonly IStationSpec[]): void {
    this.stations = stations;
    this.reset();
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.reset();
  }

  public setCaShpEnabled(enabled: boolean): void {
    this.caShp.configure({ enabled });
  }

  public clearCzuwakLockout(): void {
    this.caShp.clearLockout();
  }

  public configureOverrides(overrides: IIncidentOverrides): void {
    this.doorFaultProb = overrides.doorFaultProbability ?? L.DOOR_FAULT_PROBABILITY;
    this.disableTrackwork = Boolean(overrides.disableTrackwork);
    const nextScale = overrides.trackworkCountScale ?? 1.0;
    const scaleChanged = Math.abs(nextScale - this.trackworkCountScale) > 0.01;
    this.trackworkCountScale = nextScale;
    if (this.disableTrackwork || nextScale <= 0) {
      this.trackworkZones = [];
    } else if (scaleChanged && this.enabled && this.trackworkZones.length === 0) {
      this.trackworkZones = generateTrackworkZones(this.stations, this.rng, this.trackworkCountScale);
    }
    this.caShp.configure({
      enabled: overrides.caShpEnabled ?? undefined,
      minIntervalSec: overrides.czuwakMinSec ?? L.CZUWAK_MIN_INTERVAL_SEC,
      maxIntervalSec: overrides.czuwakMaxSec ?? L.CZUWAK_MAX_INTERVAL_SEC,
      activeSpeedKmh: overrides.czuwakActiveSpeedKmh ?? L.CZUWAK_ACTIVE_SPEED_KMH,
      lampDurationSec: overrides.czuwakLampSec ?? 2.2,
      buzzerDurationSec: overrides.czuwakBuzzerSec ?? 1.8,
    });
  }

  public forceTriggerCzuwak(windowSec = 12): boolean {
    return this.caShp.forceTrigger(windowSec);
  }

  public forceTriggerPhotocellBlockage(carNumber?: number): number {
    const car = carNumber !== undefined ? Math.max(2, Math.min(5, Math.round(carNumber))) : 2 + Math.floor(this.rng() * 4);
    this.doorFaultPhase = 'awaiting-retry';
    this.doorFaultRemainingSec = L.DOOR_FAULT_RESET_SEC;
    this.blockedCarNumber = car;
    this.photocellBlocked = true;
    return car;
  }

  public clearPhotocellViaPa(): { readonly cleared: boolean; readonly carNumber: number | null } {
    if (this.doorFaultPhase === 'none') return { cleared: false, carNumber: null };
    const carNumber = this.blockedCarNumber;
    this.doorFaultPhase = 'none';
    this.doorFaultRemainingSec = 0;
    this.blockedCarNumber = null;
    this.photocellBlocked = false;
    return { cleared: true, carNumber };
  }

  public reset(): void {
    this.warnedZoneIds.clear();
    this.faultedStationIndices.clear();
    this.doorFaultPhase = 'none';
    this.doorFaultRemainingSec = 0;
    this.blockedCarNumber = null;
    this.photocellBlocked = false;
    this.caShp.reset();
    this.trackworkZones =
      this.enabled && !this.disableTrackwork
        ? generateTrackworkZones(this.stations, this.rng, this.trackworkCountScale)
        : [];
  }

  public step(
    positionM: number,
    speedKmh: number,
    doorsOpen: boolean,
    ackCzuwakPressed: boolean,
    dtSec: number,
    leverChanged = false,
  ): IIncidentStepResult {
    if (!this.enabled) return IDLE_INCIDENT_STEP;
    const doorFaultResolvedClose = this.stepDoorFault(doorsOpen, dtSec);
    const cz = this.caShp.step(speedKmh, doorsOpen, ackCzuwakPressed, leverChanged, dtSec);
    return {
      czuwakAlertTriggered: cz.alertedNow,
      czuwakBuzzerPulse: cz.buzzerPulseNow,
      czuwakAckChime: cz.acknowledgedNow,
      czuwakTimedOut: cz.timedOutNow,
      doorFaultResolvedClose,
      enteredTrackworkWarning: this.checkTrackworkApproach(positionM),
    };
  }

  public attemptDoorClose(
    stationIndex: number,
    faultProbabilityScale = 1.0,
    crowdingMultiplier = 1.0,
  ): IDoorCloseAttemptResult {
    if (!this.enabled) return { allowedToCloseNow: true, faultTriggered: false, retryStarted: false, blockedCarNumber: null };
    if (this.doorFaultPhase === 'awaiting-retry') {
      this.doorFaultPhase = 'resetting';
      this.doorFaultRemainingSec = L.DOOR_FAULT_RESET_SEC;
      return { allowedToCloseNow: false, faultTriggered: false, retryStarted: true, blockedCarNumber: this.blockedCarNumber };
    }
    if (this.doorFaultPhase === 'resetting') {
      return { allowedToCloseNow: false, faultTriggered: false, retryStarted: false, blockedCarNumber: this.blockedCarNumber };
    }
    const crowdScale = Math.max(0.7, Math.min(1.85, crowdingMultiplier));
    const effectiveProb = Math.min(0.65, this.doorFaultProb * Math.max(0, Math.min(1, faultProbabilityScale)) * crowdScale);
    if (!this.faultedStationIndices.has(stationIndex) && this.rng() < effectiveProb) {
      this.faultedStationIndices.add(stationIndex);
      const car = this.forceTriggerPhotocellBlockage();
      return { allowedToCloseNow: false, faultTriggered: true, retryStarted: false, blockedCarNumber: car };
    }
    return { allowedToCloseNow: true, faultTriggered: false, retryStarted: false, blockedCarNumber: null };
  }

  public getTrackworkZones(): readonly ITrackworkZone[] { return this.trackworkZones; }
  public getActiveTrackworkZone(positionM: number): ITrackworkZone | null {
    return this.trackworkZones.find((z) => positionM >= z.startM && positionM <= z.endM) ?? null;
  }
  public getUpcomingTrackworkZone(positionM: number): { readonly zone: ITrackworkZone; readonly distanceM: number } | null {
    for (const z of this.trackworkZones) {
      const dist = z.startM - positionM;
      if (dist > 0 && dist <= L.TRACKWORK_WARN_AHEAD_M) return { zone: z, distanceM: dist };
    }
    return null;
  }
  public getUpcomingTrackworkDistance(positionM: number): number | null {
    return this.getUpcomingTrackworkZone(positionM)?.distanceM ?? null;
  }
  public getDoorFaultState(): IDoorFaultState {
    return {
      phase: this.doorFaultPhase,
      remainingSec: this.doorFaultRemainingSec,
      blockedCarNumber: this.blockedCarNumber,
      photocellBlocked: this.photocellBlocked,
    };
  }
  public getCzuwakState(): ICzuwakState { return this.caShp.getState(); }

  public clearDoorFault(): boolean {
    return this.clearPhotocellViaPa().cleared;
  }

  private stepDoorFault(doorsOpen: boolean, dtSec: number): boolean {
    if (!doorsOpen || this.doorFaultPhase !== 'resetting') return false;
    this.doorFaultRemainingSec = Math.max(0, this.doorFaultRemainingSec - dtSec);
    if (this.doorFaultRemainingSec <= 0) {
      this.doorFaultPhase = 'none';
      this.blockedCarNumber = null;
      this.photocellBlocked = false;
      return true;
    }
    return false;
  }

  private checkTrackworkApproach(positionM: number): ITrackworkZone | null {
    for (const zone of this.trackworkZones) {
      const dist = zone.startM - positionM;
      if (!this.warnedZoneIds.has(zone.id) && dist <= L.TRACKWORK_WARN_AHEAD_M && dist > -20) {
        this.warnedZoneIds.add(zone.id);
        return zone;
      }
    }
    return null;
  }
}
