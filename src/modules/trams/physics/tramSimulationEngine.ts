import {
  alightPassengerAtHub,
  appendRadioLog,
  boardPassengerVehicle,
  computePassengerAiAutopilot,
  computeRushHourProfile,
  computeShiftMultiplier,
  createAcademyRuntimeState,
  createInitialCabinEnvironment,
  createInitialCityEventState,
  createInitialEndlessShiftState,
  createPassengerModeState,
  cyclePassengerSeat,
  dispatchNrPatrolCall,
  evaluateTramAcademyStep,
  getAcademyTrialById,
  pressPassengerStopButton,
  resolveTimeOfDayFromHour,
  stepCabinEnvironment,
  stepDynamicEventDirector,
  triggerDynamicCityEvent,
  validateZtmTicket,
  type DynamicCityEventKind,
  type IAcademyTrialRuntimeState,
  type ICabinEnvironmentState,
  type IDynamicCityEventState,
  type IEndlessShiftState,
  type IPassengerModeState,
  type SurfaceEventFrequency,
  type SurfaceLicenseId,
} from '../../../core';
import { getTramRouteCatalog } from '../routes/line17Catalog';
import { isInsideSectionInsulator, sampleTramRouteSpline } from '../routes/line9SplineMath';
import {
  createInitialTurnoutStates,
  evaluateAllSbSignals,
  findNextSbSignal,
  toggleNearestTurnoutAhead,
} from '../routes/sbSignalSystem';
import type {
  ITramTurnoutState,
  TramActiveCabId,
  TramDoorSide,
  TramLineId,
  TramStartMode,
  TramVehicleId,
} from '../routes/tramRouteTypes';
import {
  createInitialAiPedestrians,
  createInitialAiVehicles,
  stepAiTrafficAndPedestrians,
} from './aiTrafficAndPedestrians';
import { computeArticulatedSectionPoses, computeFlangeSquealLevel } from './articulatedConsistMath';
import type {
  IAiPedestrianCrossingState,
  IAiRoadVehicleState,
  ITramSimulationSnapshot,
  TramCameraMode,
  TramDoorState,
  TramHeadlightMode,
  TramPhase,
  TramTimeOfDay,
  TramTurnSignal,
  TramWeatherMode,
} from './tramPhysicsTypes';
import { buildTramDriverCardReport } from './tramScoringAndCard';
import { stepTramTractionAndElectrical } from './tramTractionAndSnapshot';
import {
  acknowledgeCzuwakState,
  advanceR3StartupState,
  createInitialCzuwakState,
  createInitialR3StartupState,
  stepCzuwakState,
  type IR3DepotStartupState,
  type ITramCzuwakState,
} from './r3DepotStartupProcedure';
import { stepTramControllerDetent, type TramBrakeMode } from './tramControllerAndDriveModel';

/**
 * Evaluates Hyundai 140N Warsolino front radar collision-assist threat status.
 *
 * @param vehicleId - Active tram vehicle identifier.
 * @param positionM - Longitudinal route position in meters.
 * @param speedKmh - Current tram speed in km/h.
 * @param routeDirection - Forward (`1`) or return (`-1`) route direction.
 * @param aiVehicles - Active AI traffic vehicles.
 * @param aiPedestrians - Active AI crossing pedestrians.
 * @returns True if an obstacle ahead warrants an FCA radar warning chime.
 */
export function evaluateCollisionAssistHazard(
  vehicleId: TramVehicleId,
  positionM: number,
  speedKmh: number,
  routeDirection: 1 | -1,
  aiVehicles: readonly IAiRoadVehicleState[],
  aiPedestrians: readonly IAiPedestrianCrossingState[],
): boolean {
  if (vehicleId !== 'hyundai_140n_warsolino' || speedKmh < 14) return false;
  for (const v of aiVehicles) {
    if (!v.blockingTrack) continue;
    const aheadM = (v.sM - positionM) * routeDirection;
    if (aheadM > 1 && aheadM <= 26) return true;
  }
  for (const p of aiPedestrians) {
    if (!p.encroachingTrack) continue;
    const aheadM = (p.crossingM - positionM) * routeDirection;
    if (aheadM > 1 && aheadM <= 20) return true;
  }
  return false;
}

function getBaseHourForTimeOfDay(tod: TramTimeOfDay): number {
  return tod === 'morning' ? 7.5 : tod === 'noon' ? 12.25 : tod === 'sunset' ? 19.25 : 22.5;
}

function formatClock(baseHour: number, elapsedSec: number, clockHourOffset = 0): string {
  const t = Math.floor((baseHour + clockHourOffset) * 3600 + elapsedSec);
  return `${String(Math.floor(t / 3600) % 24).padStart(2, '0')}:${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

export class TramSimulationEngine {
  private phase: TramPhase = 'title';
  private selectedVehicle: TramVehicleId = 'pesa_120na_swing';
  private selectedLine: TramLineId = '9';
  private startMode: TramStartMode = 'loop_quick';
  private cameraMode: TramCameraMode = 'cab';
  private weather: TramWeatherMode = 'clear';
  private timeOfDay: TramTimeOfDay = 'morning';
  private initialTimeOfDay: TramTimeOfDay = 'morning';
  private eventFrequency: SurfaceEventFrequency = 'realistic';
  private elapsedSec = 0;
  private positionM = 80;
  private totalDistanceTravelledM = 0;
  private speedKmh = 0;
  private accelerationMs2 = 0;
  private controllerNotch = 0;
  private appliedControllerNotch = 0;
  private brakeMode: TramBrakeMode = 'none';
  private lastControllerNotch = 0;
  private contactorNotchStep = 0;
  private depotGateOpenRatio = 1;
  private trackBrakeActive = false;
  private sandingActive = false;
  private wheelSlipActive = false;
  private pantographUp = true;
  private pantographHeightM = 5.35;
  private batteryConverterOn = true;
  private bellTestedInDepot = false;
  private czuwak: ITramCzuwakState = createInitialCzuwakState();
  private r3Startup: IR3DepotStartupState = createInitialR3StartupState(false);
  private wsBreakerTripped = false;
  private arcFlashIntensity = 0;
  private doorState: TramDoorState = 'closed';
  private doorOpenRatio = 0;
  private leftDoorsOpen = false;
  private rightDoorsOpen = false;
  private leftDoorRatio = 0;
  private rightDoorRatio = 0;
  private activeCab: TramActiveCabId = 'A';
  private collisionAssistWarning = false;
  private collisionAssistCooldownSec = 0;
  private collisionAssistPulsePending = false;
  private warsolinoDoorChimePending = false;
  private passengerDoorPermit = true;
  private turnSignal: TramTurnSignal = 'off';
  private headlightMode: TramHeadlightMode = 'low';
  private wipersOn = false;
  private bellActive = false;
  private bellPulsePending = false;
  private frogClatterPending = false;
  private arcSparkPending = false;
  private contactorClackPending = false;
  private doorBuzzerPending = false;
  private radioSquelchPending = false;
  private ironScrapePending = false;
  private ztmValidatorPulsePending = false;
  private passengerStopPulsePending = false;
  private currentStopIndex = 0;
  private servedStopIndices = new Set<number>([0]);
  private announcedNextStopIndices = new Set<number>();
  private dwellRemainingSec = 0;
  private passengersOnboard = 38;
  private totalPassengersCarried = 38;
  private ecoEnergyUsedKwh = 0;
  private ecoRegenKwh = 0;
  private stopPrecisionSamplesM: number[] = [];
  private punctualStopsCount = 1;
  private sbSignalViolations = 0;
  private violatedSignalIds = new Set<string>();
  private trackBrakeUses = 0;
  private bellWarningsIssued = 0;
  private turnouts: readonly ITramTurnoutState[] = createInitialTurnoutStates('9');
  private aiVehicles: readonly IAiRoadVehicleState[] = createInitialAiVehicles();
  private aiPedestrians: readonly IAiPedestrianCrossingState[] = createInitialAiPedestrians();
  private cabinEnv: ICabinEnvironmentState = createInitialCabinEnvironment('clear', 'morning', false);
  private cityEvents: IDynamicCityEventState = createInitialCityEventState('realistic', '07:30:00');
  private endlessShift: IEndlessShiftState = createInitialEndlessShiftState(false);
  private academyTrial: IAcademyTrialRuntimeState = createAcademyRuntimeState(null, 'trams');
  private passengerMode: IPassengerModeState = createPassengerModeState(false);
  private statusBannerPl: string | null = null;
  private statusBannerEn: string | null = null;
  private bannerTimerSec = 0;
  private paAnnouncementId = 0;
  private paTextPl: string | null = null;
  private paTextEn: string | null = null;
  private walkAround = { active: false, x: 0, y: 1.7, z: -80, yawRad: 0, pitchRad: 0 };

  public setSelectedVehicle(vehicleId: TramVehicleId): void { this.selectedVehicle = vehicleId; }
  public setVehicle(vehicleId: TramVehicleId): void { this.setSelectedVehicle(vehicleId); }
  public setSelectedLine(lineId: TramLineId): void {
    this.selectedLine = lineId;
    this.positionM = getTramRouteCatalog(lineId).stops[0].distanceM;
    this.turnouts = createInitialTurnoutStates(lineId);
    this.aiVehicles = createInitialAiVehicles(lineId);
  }
  public setLine(lineId: TramLineId): void { this.setSelectedLine(lineId); }
  public setStartMode(mode: TramStartMode): void { this.startMode = mode; }
  public setEventFrequency(frequency: SurfaceEventFrequency): void {
    this.eventFrequency = frequency;
    this.cityEvents = createInitialCityEventState(frequency, this.getClockLabel());
  }

  public startCourse(options?: {
    readonly weather?: TramWeatherMode;
    readonly timeOfDay?: TramTimeOfDay;
    readonly vehicleId?: TramVehicleId;
    readonly lineId?: TramLineId;
    readonly startMode?: TramStartMode;
    readonly eventFrequency?: SurfaceEventFrequency;
    readonly jumpInS?: number;
    readonly jumpInSpeedKmh?: number;
    readonly academyTrialId?: SurfaceLicenseId;
    readonly passengerMode?: boolean;
  }): void {
    if (options?.weather) this.weather = options.weather;
    if (options?.timeOfDay) this.timeOfDay = options.timeOfDay;
    if (options?.vehicleId) this.selectedVehicle = options.vehicleId;
    if (options?.lineId) this.selectedLine = options.lineId;
    if (options?.startMode) this.startMode = options.startMode;
    if (options?.eventFrequency) this.eventFrequency = options.eventFrequency;

    const trialSpec = options?.academyTrialId ? getAcademyTrialById(options.academyTrialId) : undefined;
    if (trialSpec && trialSpec.moduleId === 'trams') {
      if (
        trialSpec.vehicleId === 'pesa_120na_swing' ||
        trialSpec.vehicleId === 'konstal_105na' ||
        trialSpec.vehicleId === 'hyundai_140n_warsolino'
      ) {
        this.selectedVehicle = trialSpec.vehicleId;
      }
      if (trialSpec.lineId === '9' || trialSpec.lineId === '17') {
        this.selectedLine = trialSpec.lineId;
      }
      this.weather = trialSpec.weather === 'rain' ? 'rain' : trialSpec.weather === 'snow' ? 'winter_ice' : 'clear';
      this.timeOfDay = trialSpec.timeOfDay === 'night' ? 'night' : 'morning';
      this.startMode = 'loop_quick';
    }

    const cat = getTramRouteCatalog(this.selectedLine);
    const isPassenger = Boolean(options?.passengerMode);
    const coldDark = !trialSpec && !isPassenger && this.startMode === 'depot_r3_cold_dark';
    const endless = !trialSpec && !isPassenger && this.startMode === 'continuous_24h';
    const startSM =
      typeof options?.jumpInS === 'number'
        ? Math.max(cat.stops[0].distanceM, Math.min(cat.totalDistanceM - 120, options.jumpInS))
        : trialSpec
          ? Math.max(cat.stops[0].distanceM, trialSpec.targetStopS - 190)
          : coldDark
            ? 28
            : cat.stops[0].distanceM;

    this.initialTimeOfDay = this.timeOfDay;
    this.phase = 'playing';
    this.cameraMode = isPassenger ? 'walk' : 'cab';
    this.elapsedSec = 0;
    this.positionM = startSM;
    this.totalDistanceTravelledM = 0;
    this.speedKmh =
      typeof options?.jumpInSpeedKmh === 'number' && !isPassenger && !trialSpec
        ? Math.max(0, Math.min(52, options.jumpInSpeedKmh))
        : 0;
    this.accelerationMs2 = 0;
    this.controllerNotch = this.speedKmh > 5 ? 0.25 : 0;
    this.appliedControllerNotch = this.controllerNotch;
    this.brakeMode = 'none';
    this.lastControllerNotch = this.controllerNotch;
    this.contactorNotchStep = 0;
    this.depotGateOpenRatio = coldDark ? 0 : 1;
    this.trackBrakeActive = false;
    this.sandingActive = false;
    this.pantographUp = !coldDark;
    this.pantographHeightM = coldDark ? 3.68 : 5.35;
    this.batteryConverterOn = !coldDark;
    this.bellTestedInDepot = false;
    this.czuwak = createInitialCzuwakState();
    this.r3Startup = createInitialR3StartupState(coldDark);
    this.wsBreakerTripped = false;
    this.doorState = isPassenger ? 'open' : 'closed';
    this.doorOpenRatio = isPassenger ? 1 : 0;
    this.leftDoorsOpen = false;
    this.rightDoorsOpen = isPassenger;
    this.leftDoorRatio = 0;
    this.rightDoorRatio = isPassenger ? 1 : 0;
    this.activeCab = 'A';
    this.collisionAssistWarning = false;
    this.collisionAssistCooldownSec = 0;
    this.collisionAssistPulsePending = false;
    this.warsolinoDoorChimePending = false;
    this.ztmValidatorPulsePending = false;
    this.passengerStopPulsePending = false;
    this.wipersOn = this.weather === 'rain' || this.weather === 'winter_ice';

    let initNextStopIdx = coldDark ? 0 : 1;
    for (let i = 0; i < cat.stops.length; i += 1) {
      if (cat.stops[i].distanceM > startSM + 25) {
        initNextStopIdx = i;
        break;
      }
    }
    this.currentStopIndex = initNextStopIdx;
    this.servedStopIndices = new Set<number>();
    for (let i = 0; i < initNextStopIdx; i += 1) this.servedStopIndices.add(i);
    this.announcedNextStopIndices.clear();
    this.dwellRemainingSec = 0;
    const rush = computeRushHourProfile(getBaseHourForTimeOfDay(this.timeOfDay));
    const initialPax = coldDark ? 0 : Math.round(42 * rush.passengerDemandMultiplier);
    this.passengersOnboard = initialPax;
    this.totalPassengersCarried = initialPax;
    this.ecoEnergyUsedKwh = 0;
    this.ecoRegenKwh = 0;
    this.stopPrecisionSamplesM = [];
    this.punctualStopsCount = 1;
    this.sbSignalViolations = 0;
    this.violatedSignalIds.clear();
    this.trackBrakeUses = 0;
    this.bellWarningsIssued = 0;
    this.turnouts = createInitialTurnoutStates(this.selectedLine);
    this.aiVehicles = createInitialAiVehicles(this.selectedLine);
    this.aiPedestrians = createInitialAiPedestrians();
    this.endlessShift = createInitialEndlessShiftState(endless);
    this.cabinEnv = createInitialCabinEnvironment(this.weather, this.timeOfDay, coldDark);
    this.cityEvents = createInitialCityEventState(trialSpec || isPassenger ? 'off' : this.eventFrequency, this.getClockLabel());
    this.academyTrial = createAcademyRuntimeState(trialSpec?.id ?? null, 'trams');
    this.passengerMode = createPassengerModeState(isPassenger, cat.stops[0].namePl, cat.stops[0].nameEn);

    if (isPassenger) {
      const smp = sampleTramRouteSpline(this.positionM, this.selectedLine);
      this.walkAround = {
        active: true,
        x: smp.x + 2.8,
        y: smp.y + 1.68,
        z: smp.z + 1.5,
        yawRad: smp.yawRad + 0.55,
        pitchRad: 0,
      };
    } else {
      this.walkAround.active = false;
    }

    this.radioSquelchPending = false;
    this.ironScrapePending = false;

    if (trialSpec) {
      this.setBanner(
        `AKADEMIA TW · ${trialSpec.titlePl} — ${trialSpec.objectivePl}`,
        `TW ACADEMY · ${trialSpec.titleEn} — ${trialSpec.objectiveEn}`,
      );
    } else if (isPassenger) {
      this.setBanner(
        `TRYB PASAŻERA WTP: Czekasz na przystanku ${cat.stops[0].namePl}. Kliknij [Wsiądź] lub [E] i skasuj bilet w żółtym kasowniku ZTM!`,
        `WTP PASSENGER MODE: Waiting at ${cat.stops[0].nameEn}. Press [Board] or [E] and validate your ticket!`,
      );
    } else if (typeof options?.jumpInS === 'number') {
      this.setBanner(
        `PRZEJĘTO SKŁAD Z CENTRALI OCC 2.0 (Linia ${this.selectedLine} · ${Math.round(this.speedKmh)} km/h)!`,
        `JUMP-IN COMPLETE FROM OCC 2.0 (Line ${this.selectedLine} · ${Math.round(this.speedKmh)} km/h)!`,
      );
    } else if (coldDark) {
      this.setBanner(
        'ZAJEZDNIA R-3 MOKOTÓW: [U] Bateria · [P] Pantograf · [G] WS 600V · [S/T] Hamulec · [B] Dzwonek · [W] Wyjazd!',
        'R-3 MOKOTÓW DEPOT: [U] Battery · [P] Pantograph · [G] WS 600V · [S/T] Brake · [B] Bell · [W] Pull out!',
      );
    } else if (endless) {
      this.setBanner(
        'CIĄGŁA SŁUŻBA 24H AKTYWNA: Zawrotki na pętlach dają +0.25x PD WTP. Zjazd do zajezdni przez Radio [R].',
        'ENDLESS 24H SHIFT ACTIVE: Loop turnbacks grant +0.25x XP. End shift anytime via Radio [R].',
      );
      const dest = cat.stops[cat.stops.length - 1];
      this.triggerPa(
        `Linia ${this.selectedLine}, kurs ciągły, kierunek: ${dest.namePl}.`,
        `Line ${this.selectedLine}, continuous duty towards ${dest.nameEn}.`,
      );
    } else {
      const dest = cat.stops[cat.stops.length - 1];
      this.triggerPa(
        `Linia ${this.selectedLine}, kierunek: ${dest.namePl}. Następny przystanek: ${cat.stops[1].namePl}.`,
        `Line ${this.selectedLine} towards ${dest.nameEn}. Next stop: ${cat.stops[1].nameEn}.`,
      );
    }
  }

  public boardAsPassenger(): void {
    if (!this.passengerMode.enabled) return;
    this.passengerMode = boardPassengerVehicle(this.passengerMode);
    this.walkAround.active = false;
    this.cameraMode = 'passenger';
    this.doorState = 'closing';
    this.rightDoorsOpen = false;
    this.setBanner(
      'Wsiadłeś do tramwaju! Kliknij żółty kasownik ZTM (lub [E]), aby skasować bilet.',
      'Boarded the tram! Click the yellow ZTM validator (or press [E]) to validate your ticket.',
    );
  }

  public validatePassengerTicket(): void {
    const wasValidated = this.passengerMode.ticketValidated;
    this.passengerMode = validateZtmTicket(this.passengerMode, this.elapsedSec);
    if (!wasValidated && this.passengerMode.ticketValidated) {
      this.ztmValidatorPulsePending = true;
      this.setBanner(
        'BILET SKASOWANY ✓ (Kasownik ZTM · pik-bzzzt). Motorniczy AI prowadzi skład!',
        'TICKET VALIDATED ✓ (ZTM Validator · beep-buzz). AI motorman operating the tram!',
      );
    }
  }

  public pressPassengerStop(): void {
    const wasPressed = this.passengerMode.stopButtonPressed;
    this.passengerMode = pressPassengerStopButton(this.passengerMode);
    if (!wasPressed && this.passengerMode.stopButtonPressed) {
      this.passengerStopPulsePending = true;
      this.setBanner(
        'PRZYCISK STOP ZGŁOSZONY! Motorniczy AI otworzy drzwi na najbliższym przystanku.',
        'STOP REQUESTED! AI motorman will open doors at the next stop.',
      );
    }
  }

  public cyclePassengerSeatView(): void {
    if (!this.passengerMode.enabled) return;
    this.passengerMode = cyclePassengerSeat(this.passengerMode);
  }

  public alightAsPassenger(): void {
    if (!this.passengerMode.enabled) return;
    const cat = getTramRouteCatalog(this.selectedLine);
    const stop = cat.stops[Math.max(0, Math.min(this.currentStopIndex, cat.stops.length - 1))];
    this.passengerMode = alightPassengerAtHub(this.passengerMode, stop.namePl, stop.nameEn);
    const smp = sampleTramRouteSpline(this.positionM, this.selectedLine);
    this.walkAround = {
      active: true,
      x: smp.x + 2.8,
      y: smp.y + 1.68,
      z: smp.z + 1.5,
      yawRad: smp.yawRad + 0.55,
      pitchRad: 0,
    };
    this.cameraMode = 'walk';
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.speedKmh = 0;
    this.controllerNotch = 0;
    this.bellActive = false;
    this.trackBrakeActive = false;
    this.walkAround.active = false;
    this.academyTrial = createAcademyRuntimeState(null, 'trams');
    this.passengerMode = createPassengerModeState(false);
  }

  public togglePause(): void {
    if (this.phase === 'playing') this.phase = 'paused';
    else if (this.phase === 'paused') this.phase = 'playing';
  }

  public setCameraMode(mode: TramCameraMode): void {
    if (mode === 'walk') { this.toggleWalkAround(); return; }
    this.walkAround.active = false;
    this.cameraMode = mode;
  }

  public toggleWalkAround(): void {
    if (this.speedKmh > 1.5) {
      this.setBanner('Zatrzymaj tramwaj przed wyjściem na torowisko!', 'Stop the tram before stepping outside!');
      return;
    }
    const nextActive = !this.walkAround.active;
    const smp = sampleTramRouteSpline(this.positionM, this.selectedLine);
    const dir = this.endlessShift.routeDirection;
    const yaw = dir === -1 ? smp.yawRad + Math.PI : smp.yawRad;
    this.walkAround = { active: nextActive, x: smp.x + 2.5, y: smp.y + 1.72, z: smp.z + 2.0 * dir, yawRad: yaw, pitchRad: 0 };
    this.cameraMode = nextActive ? 'walk' : 'cab';
  }

  public moveWalkAround(forwardM: number, strafeM: number, yawDeltaRad: number, pitchDeltaRad: number): void {
    if (!this.walkAround.active) return;
    const yaw = this.walkAround.yawRad + yawDeltaRad;
    const pitch = Math.max(-0.9, Math.min(0.9, this.walkAround.pitchRad + pitchDeltaRad));
    this.walkAround = {
      ...this.walkAround,
      x: this.walkAround.x - Math.sin(yaw) * forwardM + Math.cos(yaw) * strafeM,
      z: this.walkAround.z - Math.cos(yaw) * forwardM - Math.sin(yaw) * strafeM,
      yawRad: yaw,
      pitchRad: pitch,
    };
  }

  public setControllerNotch(notch: number): void {
    const clamped = Math.max(-1, Math.min(1, Number(notch.toFixed(2))));
    if (clamped > 0 && (this.doorState !== 'closed' || this.doorOpenRatio > 0.02)) {
      this.setBanner('Blokada rozruchu: zamknij drzwi pasażerskie [D]!', 'Traction interlock: close passenger doors [D]!');
      this.controllerNotch = Math.min(0, clamped);
      return;
    }
    if (clamped > 0 && this.endlessShift.layoverRemainingSec > 0) {
      this.setBanner(
        `Postój na pętli (${this.endlessShift.layoverRemainingSec.toFixed(0)} s) — poczekaj na odjazd!`,
        `Terminal layover (${this.endlessShift.layoverRemainingSec.toFixed(0)}s) — stand by for departure!`,
      );
      this.controllerNotch = 0;
      return;
    }
    this.controllerNotch = clamped;
    this.czuwak = acknowledgeCzuwakState();
    if (clamped >= 0) this.trackBrakeActive = false;
  }

  public adjustControllerNotch(delta: number): void { this.setControllerNotch(this.controllerNotch + delta); }

  public stepControllerDetent(direction: 1 | -1): void {
    const next = stepTramControllerDetent(this.controllerNotch, direction);
    this.setControllerNotch(next);
  }

  public releaseEmergencyTrackBrake(): void {
    if (!this.trackBrakeActive) return;
    this.trackBrakeActive = false;
    this.sandingActive = false;
    this.controllerNotch = 0;
  }

  public triggerEmergencyTrackBrake(): void {
    if (!this.trackBrakeActive) this.trackBrakeUses += 1;
    this.trackBrakeActive = true;
    this.controllerNotch = -1;
    this.sandingActive = true;
    this.setBanner('HAMULEC SZYNOWY (NAGŁY) AKTYWNY!', 'MAGNETIC TRACK BRAKE ENGAGED!');
  }

  public setBellActive(active: boolean): void {
    if (active && !this.bellActive) this.bellPulsePending = true;
    if (active) {
      this.bellTestedInDepot = true;
      this.czuwak = acknowledgeCzuwakState();
    }
    this.bellActive = active;
  }
  public setSandingActive(active: boolean): void { this.sandingActive = active; }

  public toggleBatteryConverter(): void {
    this.batteryConverterOn = !this.batteryConverterOn;
    if (!this.batteryConverterOn) {
      this.pantographUp = false;
      this.controllerNotch = Math.min(0, this.controllerNotch);
      this.setBanner('Bateria 24V i przetwornica WYŁĄCZONE [U].', '24V Battery & Converter switched OFF [U].');
    } else {
      this.setBanner(
        'Bateria 24V i przetwornica ZAŁĄCZONE [U] — podnieś pantograf [P]!',
        '24V Battery & Converter ON [U] — raise pantograph [P]!',
      );
    }
  }

  public acknowledgeCzuwak(): void {
    const wasAlert = this.czuwak.alertActive || this.czuwak.emergencyTriggered;
    this.czuwak = acknowledgeCzuwakState();
    if (wasAlert) {
      this.setBanner('Czuwak aktywny potwierdzony [Y].', 'Motorman vigilance (Czuwak) acknowledged [Y].');
    }
  }

  public togglePantograph(): void {
    this.pantographUp = !this.pantographUp;
    if (this.pantographUp) {
      if (!this.batteryConverterOn) this.batteryConverterOn = true;
      this.wsBreakerTripped = false;
    }
  }

  public resetWsBreaker(): void {
    if (this.controllerNotch > 0.05) {
      this.controllerNotch = 0;
      this.appliedControllerNotch = 0;
    }
    if (!this.batteryConverterOn) this.batteryConverterOn = true;
    this.wsBreakerTripped = false;
    this.setBanner(
      this.pantographUp
        ? 'Wyłącznik szybki WS 600V załączony ✓'
        : 'Wyłącznik szybki WS gotowy — podnieś pantograf [P]!',
      this.pantographUp
        ? '600V Fast Circuit Breaker (WS) closed ✓'
        : 'WS Breaker armed — raise pantograph [P]!',
    );
  }

  public toggleDoors(side?: TramDoorSide): void {
    if (this.speedKmh > 2.0) {
      this.setBanner('Nie można otworzyć drzwi w czasie jazdy!', 'Cannot open doors while moving!');
      return;
    }
    if (this.selectedVehicle === 'hyundai_140n_warsolino') {
      if (side === 'left') {
        this.leftDoorsOpen = !this.leftDoorsOpen;
      } else if (side === 'right') {
        this.rightDoorsOpen = !this.rightDoorsOpen;
      } else if (side === 'both') {
        const nextOpen = !(this.leftDoorsOpen || this.rightDoorsOpen);
        this.leftDoorsOpen = nextOpen;
        this.rightDoorsOpen = nextOpen;
      } else {
        const anyOpen = this.leftDoorsOpen || this.rightDoorsOpen;
        if (anyOpen) {
          this.leftDoorsOpen = false;
          this.rightDoorsOpen = false;
        } else {
          this.rightDoorsOpen = true;
        }
      }
      this.warsolinoDoorChimePending = true;
      const targetOpen = this.leftDoorsOpen || this.rightDoorsOpen;
      this.doorState = targetOpen ? 'opening' : 'closing';
      return;
    }
    if (this.doorState === 'closed' || this.doorState === 'closing') {
      this.doorState = 'opening';
      this.rightDoorsOpen = true;
    } else {
      this.doorState = 'closing';
      this.rightDoorsOpen = false;
      if (this.selectedVehicle === 'konstal_105na') this.doorBuzzerPending = true;
    }
  }

  public toggleLeftDoors(): void {
    this.toggleDoors('left');
  }

  public toggleRightDoors(): void {
    this.toggleDoors('right');
  }

  public switchActiveCab(): boolean {
    if (this.selectedVehicle !== 'hyundai_140n_warsolino') return false;
    if (this.speedKmh > 1.2 || Math.abs(this.controllerNotch) > 0.05) {
      this.setBanner(
        'Zatrzymaj tramwaj i ustaw zadajnik na 0 przed zmianą kabiny [A↔B]!',
        'Stop tram and set controller to 0 before switching cabs [A↔B]!',
      );
      return false;
    }
    this.activeCab = this.activeCab === 'A' ? 'B' : 'A';
    const cat = getTramRouteCatalog(this.selectedLine);
    const nextDir: 1 | -1 = this.activeCab === 'B' ? -1 : 1;
    const nearEndTerminus = this.positionM >= cat.totalDistanceM - 240;
    const nearStartTerminus = this.positionM <= cat.stops[0].distanceM + 160;
    this.endlessShift = {
      ...this.endlessShift,
      routeDirection: nextDir,
      layoverRemainingSec: 0,
    };
    if (nearEndTerminus && nextDir === -1) {
      const lastIdx = cat.stops.length - 1;
      this.servedStopIndices = new Set<number>([lastIdx]);
      this.announcedNextStopIndices.clear();
      this.currentStopIndex = Math.max(0, lastIdx - 1);
    } else if (nearStartTerminus && nextDir === 1) {
      this.servedStopIndices = new Set<number>([0]);
      this.announcedNextStopIndices.clear();
      this.currentStopIndex = 1;
    }
    this.radioSquelchPending = true;
    this.setBanner(
      `Kabina ${this.activeCab} aktywna (Hyundai 140N Warsolino) — kierunek jazdy i zwrotnica krzyżowa przestawione!`,
      `Cab ${this.activeCab} active (Hyundai 140N Warsolino) — driving direction & stub crossover switched!`,
    );
    return true;
  }

  public togglePassengerDoorPermit(): void { this.passengerDoorPermit = !this.passengerDoorPermit; }
  public setTurnSignal(sig: TramTurnSignal): void { this.turnSignal = this.turnSignal === sig ? 'off' : sig; }
  public toggleHeadlights(): void {
    this.headlightMode = this.headlightMode === 'off' ? 'low' : this.headlightMode === 'low' ? 'high' : 'off';
  }
  public toggleWipers(): void { this.wipersOn = !this.wipersOn; }

  public toggleHvac(): void {
    this.cabinEnv = { ...this.cabinEnv, hvacOn: !this.cabinEnv.hvacOn };
    this.setBanner(
      this.cabinEnv.hvacOn ? 'Klimatyzacja / Ogrzewanie kabiny WŁĄCZONE [O]' : 'Klimatyzacja / Ogrzewanie WYŁĄCZONE [O]',
      this.cabinEnv.hvacOn ? 'Cabin HVAC / Heating ON [O]' : 'Cabin HVAC / Heating OFF [O]',
    );
  }

  public toggleDefogger(): void {
    this.cabinEnv = { ...this.cabinEnv, defoggerOn: !this.cabinEnv.defoggerOn };
    this.setBanner(
      this.cabinEnv.defoggerOn ? 'Nadmuch odparowywania szyb WŁĄCZONY [F]' : 'Odparowywanie szyb WYŁĄCZONE [F]',
      this.cabinEnv.defoggerOn ? 'Windshield Defogger Blower ON [F]' : 'Windshield Defogger OFF [F]',
    );
  }

  public switchNearestTurnout(): void {
    if (this.cityEvents.activeKind === 'jammed_turnout') {
      this.setBanner(
        'ZWROTNICA ZABLOKOWANA MECHANICZNIE! Zatrzymaj tramwaj, wyjdź [C] i przestaw drągiem [E]!',
        'TURNOUT MECHANICALLY JAMMED! Stop tram, step out [C] and throw manually with [E]!',
      );
      return;
    }
    const res = toggleNearestTurnoutAhead(this.positionM, this.turnouts, 180, this.endlessShift.routeDirection);
    this.turnouts = res.updated;
    if (res.toggledId) {
      const sw = this.turnouts.find((t) => t.spec.id === res.toggledId);
      this.setBanner(
        `Przestawiono zwrotnicę: ${sw?.currentDirection === 'loop' ? 'W BOK (PĘTLA)' : 'NA WPROST'}`,
        `Turnout switched: ${sw?.currentDirection === 'loop' ? 'DIVERGING (LOOP)' : 'STRAIGHT'}`,
      );
    }
  }

  public performManualTurnoutThrow(): boolean {
    if (this.cityEvents.activeKind !== 'jammed_turnout') return false;
    if (this.speedKmh > 1.5) {
      this.setBanner('Zatrzymaj tramwaj przed ręcznym przestawieniem zwrotnicy!', 'Stop the tram before manually throwing the turnout!');
      return false;
    }
    const res = toggleNearestTurnoutAhead(this.positionM, this.turnouts, 300, this.endlessShift.routeDirection);
    this.turnouts = res.updated;
    this.ironScrapePending = true;
    this.radioSquelchPending = true;
    const clock = this.getClockLabel();
    const msgPl = 'Zwrotnica przestawiona ręcznie drągiem zwrotnicowym! Wróć do kabiny [C]. (+90 PD)';
    const msgEn = 'Turnout thrown manually with iron switch bar! Return to cab [C]. (+90 XP)';
    this.cityEvents = {
      ...this.cityEvents,
      activeKind: null,
      jammedTurnoutId: null,
      ironBarThrowProgress: 1,
      cooldownSec: this.cityEvents.frequency === 'frequent' ? 24 : 48,
      manualTurnoutThrows: this.cityEvents.manualTurnoutThrows + 1,
      radioLogs: appendRadioLog(this.cityEvents, 'DRIVER', clock, msgPl, msgEn),
    };
    this.setBanner(msgPl, msgEn);
    return true;
  }

  public callNrPatrolViaRadio(): void {
    this.cityEvents = dispatchNrPatrolCall(this.cityEvents, this.getClockLabel(), 'trams');
    this.radioSquelchPending = true;
  }

  public finishEndlessShiftViaRadio(): void {
    const clock = this.getClockLabel();
    this.radioSquelchPending = true;
    this.endlessShift = { ...this.endlessShift, finishRequestedByRadio: true };
    this.cityEvents = {
      ...this.cityEvents,
      radioLogs: appendRadioLog(
        this.cityEvents,
        'ZTM',
        clock,
        'Centrala TW: Przyjęto zjazd do zajezdni. Karta Motorniczego wystawiona!',
        'ZTM Control: Depot pull-in cleared. Driver Scorecard issued!',
      ),
    };
    this.phase = 'gameover';
  }

  public triggerCityEvent(kind: DynamicCityEventKind): void {
    const ahead = toggleNearestTurnoutAhead(this.positionM, this.turnouts, 320, this.endlessShift.routeDirection);
    this.cityEvents = triggerDynamicCityEvent(
      this.cityEvents,
      kind,
      this.positionM,
      this.getClockLabel(),
      'trams',
      ahead.toggledId,
    );
    this.radioSquelchPending = true;
    const last = this.cityEvents.radioLogs[this.cityEvents.radioLogs.length - 1];
    if (last) this.setBanner(last.messagePl, last.messageEn);
  }

  public setWeather(w: TramWeatherMode): void {
    this.weather = w;
    if (w === 'rain' || w === 'winter_ice') this.wipersOn = true;
  }
  public setTimeOfDay(tod: TramTimeOfDay): void {
    this.timeOfDay = tod;
    this.initialTimeOfDay = tod;
  }

  private getClockLabel(): string {
    return formatClock(getBaseHourForTimeOfDay(this.initialTimeOfDay), this.elapsedSec, this.endlessShift.clockHourOffset);
  }

  public step(rawDtSec: number): ITramSimulationSnapshot {
    const dtSec = Math.max(0.001, Math.min(0.05, rawDtSec));
    this.bellPulsePending = false;
    this.frogClatterPending = false;
    this.arcSparkPending = false;
    this.contactorClackPending = false;
    this.doorBuzzerPending = false;
    this.radioSquelchPending = false;
    this.ironScrapePending = false;
    this.collisionAssistPulsePending = false;
    this.warsolinoDoorChimePending = false;
    this.ztmValidatorPulsePending = false;
    this.passengerStopPulsePending = false;
    if (this.collisionAssistCooldownSec > 0) {
      this.collisionAssistCooldownSec = Math.max(0, this.collisionAssistCooldownSec - dtSec);
    }
    if (this.phase !== 'playing') return this.getSnapshot();

    this.elapsedSec += dtSec;
    if (this.bannerTimerSec > 0) {
      this.bannerTimerSec = Math.max(0, this.bannerTimerSec - dtSec);
      if (this.bannerTimerSec === 0) { this.statusBannerPl = null; this.statusBannerEn = null; }
    }
    if (this.endlessShift.layoverRemainingSec > 0) {
      const nextLayover = Math.max(0, Number((this.endlessShift.layoverRemainingSec - dtSec).toFixed(2)));
      this.endlessShift = { ...this.endlessShift, layoverRemainingSec: nextLayover };
      if (nextLayover === 0) {
        this.setBanner('Odjazd z pętli w kurs powrotny! Powodzenia.', 'Cleared for return trip departure from loop!');
      }
    }

    // Passenger Mode AI Motorman autopilot
    if (this.passengerMode.enabled) {
      const stops = getTramRouteCatalog(this.selectedLine).stops;
      const targetStop = stops[Math.max(0, Math.min(this.currentStopIndex, stops.length - 1))];
      const distToStop = Math.abs(targetStop.distanceM - this.positionM);
      const nextSb = findNextSbSignal(this.positionM, evaluateAllSbSignals(this.elapsedSec, this.selectedLine), this.endlessShift.routeDirection);
      const sbRedDist = nextSb && nextSb.aspect === 'stop' ? Math.abs(nextSb.spec.distanceM - this.positionM) : null;
      if (this.passengerMode.phase === 'onboard') {
        const auto = computePassengerAiAutopilot({
          phase: this.passengerMode.phase,
          speedLimitKmh: sampleTramRouteSpline(this.positionM, this.selectedLine).speedLimitKmh,
          distToNextStopM: distToStop,
          nextStopIsOnDemand: false,
          stopButtonPressed: this.passengerMode.stopButtonPressed,
          redSignalAheadDistM: sbRedDist,
          dwellRemainingSec: this.dwellRemainingSec,
        });
        if (auto.shouldOpenDoors && this.speedKmh < 0.8) {
          this.doorState = 'opening';
          this.rightDoorsOpen = true;
          this.controllerNotch = 0;
          if (this.passengerMode.stopButtonPressed) {
            this.passengerMode = { ...this.passengerMode, stopButtonPressed: false };
          }
        } else if (!auto.shouldOpenDoors && this.doorState !== 'closed' && this.dwellRemainingSec <= 0) {
          this.doorState = 'closing';
          this.rightDoorsOpen = false;
          this.controllerNotch = 0;
        } else if (this.doorState === 'closed' && this.doorOpenRatio <= 0.02) {
          const speedErr = auto.targetSpeedKmh - this.speedKmh;
          if (speedErr > 2.0) {
            this.controllerNotch = Math.min(0.75, speedErr * 0.05);
          } else if (speedErr < -1.5) {
            this.controllerNotch = Math.max(-0.75, speedErr * 0.06);
          } else {
            this.controllerNotch = 0;
          }
        } else {
          this.controllerNotch = 0;
        }
      } else {
        this.controllerNotch = -0.6;
        this.speedKmh = 0;
      }
    }

    const baseHour = getBaseHourForTimeOfDay(this.initialTimeOfDay);
    const currentClockHour = baseHour + this.endlessShift.clockHourOffset + this.elapsedSec / 3600;
    const rushHour = computeRushHourProfile(currentClockHour);

    const prevPosM = this.positionM;
    const elec = stepTramTractionAndElectrical({
      vehicleId: this.selectedVehicle,
      lineId: this.selectedLine,
      startMode: this.startMode,
      positionM: this.positionM,
      speedKmh: this.speedKmh,
      controllerNotch: this.controllerNotch,
      appliedControllerNotch: this.appliedControllerNotch,
      prevContactorStep: this.contactorNotchStep,
      depotGateOpenRatio: this.depotGateOpenRatio,
      trackBrakeActive: this.trackBrakeActive,
      sandingActive: this.sandingActive,
      pantographUp: this.pantographUp,
      pantographHeightM: this.pantographHeightM,
      wsBreakerTripped: this.wsBreakerTripped,
      arcFlashIntensity: this.arcFlashIntensity,
      ecoEnergyUsedKwh: this.ecoEnergyUsedKwh,
      ecoRegenKwh: this.ecoRegenKwh,
      weather: this.weather,
      routeDirection: this.endlessShift.routeDirection,
      passengerLoadMassRatio: this.passengersOnboard === 0 ? 0 : rushHour.passengerLoadMassRatio,
      dtSec,
    });
    this.positionM = elec.positionM;
    this.totalDistanceTravelledM += Math.abs(this.positionM - prevPosM);
    this.speedKmh = elec.speedKmh;
    this.accelerationMs2 = elec.accelerationMs2;
    this.appliedControllerNotch = elec.appliedControllerNotch;
    this.brakeMode = elec.brakeMode;
    this.contactorNotchStep = elec.contactorNotchStep;
    this.depotGateOpenRatio = elec.depotGateOpenRatio;
    this.trackBrakeActive = elec.trackBrakeActive;
    this.wheelSlipActive = elec.wheelSlipActive;
    this.pantographHeightM = elec.pantographHeightM;
    this.wsBreakerTripped = elec.wsBreakerTripped;
    this.arcFlashIntensity = elec.arcFlashIntensity;
    this.arcSparkPending = elec.arcSparkPulse;
    this.contactorClackPending = elec.contactorClackPulse;
    this.ecoEnergyUsedKwh = elec.ecoEnergyUsedKwh;
    this.ecoRegenKwh = elec.ecoRegenKwh;

    if (elec.breakerTripBanner) {
      this.setBanner(
        'WYBIŁ WYŁĄCZNIK SZYBKI 600V! Przejazd pod obciążeniem przez izolator sekcyjny — ustaw 0 i kliknij [WS].',
        '600V BREAKER TRIPPED! Powered pass through section insulator — set 0 and press [WS].',
      );
    } else if (elec.depotGateBlockedBanner) {
      this.setBanner(
        'Brama Zajezdni R-3 zamknięta! Podnieś pantograf [P] i zaczekaj na podniesienie bramy.',
        'R-3 Depot gate closed! Raise pantograph [P] and wait for the gate to lift.',
      );
    }

    if (this.r3Startup.active) {
      const r3Step = advanceR3StartupState(this.r3Startup, {
        batteryConverterOn: this.batteryConverterOn,
        pantographUp: this.pantographUp,
        brakeApplied: this.controllerNotch < -0.1 || this.trackBrakeActive,
        bellRung: this.bellActive || this.bellTestedInDepot,
        positionM: this.positionM,
      });
      this.r3Startup = r3Step.state;
      if (r3Step.justCompletedExit) {
        this.radioSquelchPending = true;
        this.setBanner(
          'WYJAZD Z ZAJEZDNI R-3 MOKOTÓW ZAKOŃCZONY ✓ Witamy na ul. Woronicza!',
          'R-3 MOKOTÓW DEPOT PULL-OUT COMPLETE ✓ Welcome to Woronicza St.!',
        );
      }
    }

    const prevCzuwakEmergency = this.czuwak.emergencyTriggered;
    this.czuwak = stepCzuwakState(this.czuwak, this.speedKmh, this.passengerMode.enabled, dtSec);
    if (!prevCzuwakEmergency && this.czuwak.emergencyTriggered) {
      this.triggerEmergencyTrackBrake();
      this.setBanner(
        'CZUWAK! Brak reakcji motorniczego — hamowanie nagłe! Naciśnij [Y].',
        'VIGILANCE (CZUWAK) TRIP! No motorman input — emergency brake! Press [Y].',
      );
    }

    const inInsulator = isInsideSectionInsulator(this.positionM, this.selectedLine);
    const has600v = this.pantographUp && !this.wsBreakerTripped && !inInsulator;
    const harshJerk =
      this.trackBrakeActive ||
      (Math.abs(this.controllerNotch - this.lastControllerNotch) > 0.45 && this.speedKmh > 12);
    this.lastControllerNotch = this.controllerNotch;

    this.cabinEnv = stepCabinEnvironment({
      prev: this.cabinEnv,
      weather: this.weather,
      timeOfDay: this.timeOfDay,
      doorsOpen: this.doorState !== 'closed',
      harshJerkActive: harshJerk,
      kneelingBonusApplied: false,
      powerAvailable: has600v,
      dtSec,
    });

    const cat = getTramRouteCatalog(this.selectedLine);
    const evStep = stepDynamicEventDirector({
      prev: this.cityEvents,
      mode: 'trams',
      playerSM: this.endlessShift.routeDirection === 1 ? this.positionM : 0,
      playerLateralOffsetM: 0,
      speedKmh: this.speedKmh,
      turnSignal: this.turnSignal,
      maxRouteM: cat.totalDistanceM,
      clockLabel: this.getClockLabel(),
      nearestTurnoutIdAhead: this.turnouts.find((t) => t.spec.distanceM > this.positionM)?.spec.id ?? null,
      dtSec,
    });
    if (evStep.state.activeKind !== this.cityEvents.activeKind || evStep.bannerPl) {
      this.radioSquelchPending = true;
    }
    this.cityEvents = evStep.state;
    if (evStep.bannerPl && evStep.bannerEn) {
      this.setBanner(evStep.bannerPl, evStep.bannerEn);
    }

    if (this.academyTrial.active) {
      const prevStatus = this.academyTrial.status;
      this.academyTrial = evaluateTramAcademyStep(
        this.academyTrial,
        {
          sM: this.positionM,
          speedKmh: this.speedKmh,
          trackBrakeActive: this.trackBrakeActive,
          doorsOpen: this.doorState !== 'closed' || this.doorOpenRatio > 0.2,
          inDeadZone600V: inInsulator,
          tractionNotch: this.controllerNotch,
          manualPointSwitched: this.cityEvents.manualTurnoutThrows > 0 || this.turnouts.some((t) => t.currentDirection === 'loop'),
          activeCabEnd: this.activeCab,
        },
        dtSec,
      );
      if (prevStatus !== 'passed' && this.academyTrial.status === 'passed') {
        this.radioSquelchPending = true;
        this.setBanner(
          'EGZAMIN TW R-3 MOKOTÓW ZDANY! Przyznano Oficjalną Licencję Motorniczego TW!',
          'TW R-3 MOKOTÓW EXAM PASSED! Official Warsaw Tramways License Granted!',
        );
      }
    }

    this.stepDoorsStopsAndSignals(prevPosM, rushHour.trafficDensityMultiplier, rushHour.passengerDemandMultiplier, dtSec);
    return this.getSnapshot();
  }

  private stepDoorsStopsAndSignals(
    prevPosM: number,
    rushTrafficMultiplier: number,
    rushDemandMultiplier: number,
    dtSec: number,
  ): void {
    const doorRate = this.selectedVehicle === 'konstal_105na' ? 1.55 : 1.2;
    if (this.selectedVehicle === 'hyundai_140n_warsolino') {
      this.leftDoorRatio = this.leftDoorsOpen
        ? Math.min(1, this.leftDoorRatio + dtSec * doorRate)
        : Math.max(0, this.leftDoorRatio - dtSec * doorRate);
      this.rightDoorRatio = this.rightDoorsOpen
        ? Math.min(1, this.rightDoorRatio + dtSec * doorRate)
        : Math.max(0, this.rightDoorRatio - dtSec * doorRate);
      this.doorOpenRatio = Math.max(this.leftDoorRatio, this.rightDoorRatio);
      const anyTargetOpen = this.leftDoorsOpen || this.rightDoorsOpen;
      if (anyTargetOpen) {
        this.doorState = this.doorOpenRatio >= 0.99 ? 'open' : 'opening';
      } else {
        this.doorState = this.doorOpenRatio <= 0.01 ? 'closed' : 'closing';
      }
    } else if (this.doorState === 'opening') {
      this.doorOpenRatio = Math.min(1, this.doorOpenRatio + dtSec * doorRate);
      this.rightDoorRatio = this.doorOpenRatio;
      if (this.doorOpenRatio >= 1) this.doorState = 'open';
    } else if (this.doorState === 'closing') {
      this.doorOpenRatio = Math.max(0, this.doorOpenRatio - dtSec * doorRate);
      this.rightDoorRatio = this.doorOpenRatio;
      if (this.doorOpenRatio <= 0) this.doorState = 'closed';
    }

    const stops = getTramRouteCatalog(this.selectedLine).stops;
    const dir = this.endlessShift.routeDirection;
    const targetStop = stops[Math.max(0, Math.min(this.currentStopIndex, stops.length - 1))];
    const distM = Math.abs(targetStop.distanceM - this.positionM);

    if (distM <= 120 && distM > 25 && !this.announcedNextStopIndices.has(targetStop.index)) {
      this.announcedNextStopIndices.add(targetStop.index);
      this.triggerPa(`Następny przystanek: ${targetStop.namePl}.`, `Next stop: ${targetStop.nameEn}.`);
    }

    if (distM <= 7.5 && this.speedKmh < 0.8 && this.doorState === 'open' && !this.servedStopIndices.has(targetStop.index)) {
      if (this.dwellRemainingSec <= 0) {
        this.dwellRemainingSec = targetStop.dwellSec;
        this.stopPrecisionSamplesM.push(distM);
        this.triggerPa(`Przystanek: ${targetStop.namePl}.`, `Stop: ${targetStop.nameEn}.`);
      }
      this.dwellRemainingSec = Math.max(0, this.dwellRemainingSec - dtSec);
      if (this.dwellRemainingSec === 0) {
        this.servedStopIndices.add(targetStop.index);
        const paxGain = Math.round(14 * rushDemandMultiplier);
        this.passengersOnboard = Math.max(15, Math.min(175, this.passengersOnboard + paxGain));
        this.totalPassengersCarried += Math.round(18 * rushDemandMultiplier);

        const atEndOfHalfTrip =
          (dir === 1 && targetStop.index === stops.length - 1) ||
          (dir === -1 && targetStop.index === 0);

        if (atEndOfHalfTrip) {
          if (!this.endlessShift.enabled) {
            this.phase = 'gameover';
            return;
          }
          // Endless 24h Shift terminal turnback!
          const nextDir: 1 | -1 = dir === 1 ? -1 : 1;
          const nextTrips = this.endlessShift.completedHalfTrips + 1;
          const nextMult = computeShiftMultiplier(nextTrips);
          const nextClockOffset = Number((this.endlessShift.clockHourOffset + 25 / 60).toFixed(3));
          const nextHour = getBaseHourForTimeOfDay(this.initialTimeOfDay) + nextClockOffset + this.elapsedSec / 3600;
          this.timeOfDay = resolveTimeOfDayFromHour(nextHour);
          if (this.weather === 'clear' && nextTrips % 2 === 1) this.weather = 'rain';
          else if (this.weather === 'rain' && nextTrips % 3 === 0) this.weather = 'winter_ice';

          this.endlessShift = {
            ...this.endlessShift,
            routeDirection: nextDir,
            completedHalfTrips: nextTrips,
            shiftMultiplier: nextMult,
            layoverRemainingSec: 5.0,
            clockHourOffset: nextClockOffset,
          };
          this.servedStopIndices = new Set<number>([targetStop.index]);
          this.announcedNextStopIndices.clear();
          this.currentStopIndex = Math.max(0, Math.min(stops.length - 1, targetStop.index + nextDir));
          const destStop = nextDir === 1 ? stops[stops.length - 1] : stops[0];
          this.radioSquelchPending = true;
          this.setBanner(
            `Półkurs #${nextTrips} ukończony! Mnożnik ${nextMult.toFixed(2)}x · Kierunek: ${destStop.namePl} (Postój 5 s)`,
            `Half-trip #${nextTrips} done! Multiplier ${nextMult.toFixed(2)}x · Bound for ${destStop.nameEn} (5s layover)`,
          );
          return;
        }

        this.currentStopIndex = Math.max(0, Math.min(stops.length - 1, this.currentStopIndex + dir));
        this.setBanner(
          `Wymiana pasażerów zakończona. Zamknij drzwi [D] i ruszaj do: ${stops[this.currentStopIndex].namePl}.`,
          `Boarding complete. Close doors [D] and depart to: ${stops[this.currentStopIndex].nameEn}.`,
        );
      }
    }

    const signals = evaluateAllSbSignals(this.elapsedSec, this.selectedLine);
    for (const sig of signals) {
      const crossed =
        dir === 1
          ? prevPosM < sig.spec.distanceM && this.positionM >= sig.spec.distanceM
          : prevPosM > sig.spec.distanceM && this.positionM <= sig.spec.distanceM;
      if (crossed) {
        this.frogClatterPending = true;
        if (sig.aspect === 'stop' && !this.violatedSignalIds.has(sig.spec.id)) {
          this.violatedSignalIds.add(sig.spec.id);
          this.sbSignalViolations += 1;
          this.setBanner(`MANDAT SB! Przejazd na sygnał STÓJ na: ${sig.spec.junctionNamePl}!`, `SB SIGNAL VIOLATION at: ${sig.spec.junctionNameEn}!`);
        }
      }
    }

    const trafficStep = stepAiTrafficAndPedestrians(
      this.aiVehicles,
      this.aiPedestrians,
      this.positionM,
      this.bellActive,
      signals,
      dtSec,
      rushTrafficMultiplier,
      this.selectedLine,
    );
    this.aiVehicles = trafficStep.vehicles;
    this.aiPedestrians = trafficStep.pedestrians;
    if (trafficStep.bellClearedHazard) {
      this.bellWarningsIssued += 1;
      this.setBanner('Dzwonek ostrzegawczy [B/Spacja] zadziałał — tor wolny! (+XP)', 'Tram bell warning [B/Space] cleared the track! (+XP)');
    }

    const assistThreat = evaluateCollisionAssistHazard(
      this.selectedVehicle,
      this.positionM,
      this.speedKmh,
      dir,
      this.aiVehicles,
      this.aiPedestrians,
    );
    this.collisionAssistWarning = assistThreat;
    if (assistThreat && this.collisionAssistCooldownSec <= 0) {
      this.collisionAssistCooldownSec = 1.8;
      this.collisionAssistPulsePending = true;
    }
  }

  private triggerPa(textPl: string, textEn: string): void {
    this.paAnnouncementId += 1;
    this.paTextPl = textPl;
    this.paTextEn = textEn;
  }
  private setBanner(pl: string, en: string): void {
    this.statusBannerPl = pl;
    this.statusBannerEn = en;
    this.bannerTimerSec = 5.5;
  }

  public getSnapshot(): ITramSimulationSnapshot {
    const stops = getTramRouteCatalog(this.selectedLine).stops;
    const dir = this.endlessShift.routeDirection;
    const splineSample = sampleTramRouteSpline(this.positionM, this.selectedLine);
    const articulatedSections = computeArticulatedSectionPoses(this.positionM, this.selectedVehicle, this.selectedLine, dir);
    const flangeSquealLevel = computeFlangeSquealLevel(this.speedKmh, splineSample.curvature, articulatedSections, this.selectedVehicle);
    const sbSignals = evaluateAllSbSignals(this.elapsedSec, this.selectedLine);
    const nextSbSignal = findNextSbSignal(this.positionM, sbSignals, dir);
    const nextStop = stops[Math.max(0, Math.min(this.currentStopIndex, stops.length - 1))];
    const distanceToNextStopM = Number(Math.abs(nextStop.distanceM - this.positionM).toFixed(1));
    const inSectionInsulator = isInsideSectionInsulator(this.positionM, this.selectedLine);
    const has600v = this.pantographUp && !this.wsBreakerTripped && !inSectionInsulator;
    const baseHour = getBaseHourForTimeOfDay(this.initialTimeOfDay);
    const rushHour = computeRushHourProfile(baseHour + this.endlessShift.clockHourOffset + this.elapsedSec / 3600);
    const distanceKm = Math.max(0.1, (this.totalDistanceTravelledM || Math.abs(this.positionM - stops[0].distanceM)) / 1000);

    const driverCard = this.phase === 'gameover'
      ? buildTramDriverCardReport({
          stopPrecisionSamplesM: this.stopPrecisionSamplesM,
          punctualStopsCount: this.punctualStopsCount,
          stopsServedCount: this.servedStopIndices.size + this.endlessShift.completedHalfTrips * (stops.length - 1),
          sbSignalViolations: this.sbSignalViolations,
          trackBrakeUses: this.trackBrakeUses,
          bellWarningsIssued: this.bellWarningsIssued,
          ecoRegenKwh: this.ecoRegenKwh,
          distanceKm,
          passengerComfortPct: this.cabinEnv.passengerComfortPct,
          emergencyYieldBonuses: this.cityEvents.emergencyYieldBonuses,
          emergencyYieldViolations: this.cityEvents.emergencyYieldViolations,
          nrInterventionsCompleted: this.cityEvents.nrInterventionsCompleted,
          manualTurnoutThrows: this.cityEvents.manualTurnoutThrows,
          completedHalfTrips: this.endlessShift.completedHalfTrips,
          shiftMultiplier: this.endlessShift.shiftMultiplier,
        })
      : null;

    return {
      phase: this.phase,
      selectedVehicle: this.selectedVehicle,
      selectedLine: this.selectedLine,
      startMode: this.startMode,
      cameraMode: this.cameraMode,
      weather: this.weather,
      timeOfDay: this.timeOfDay,
      elapsedSec: Number(this.elapsedSec.toFixed(2)),
      clockLabel: this.getClockLabel(),
      positionM: Number(this.positionM.toFixed(2)),
      speedKmh: this.speedKmh,
      accelerationMs2: this.accelerationMs2,
      controllerNotch: this.controllerNotch,
      appliedControllerNotch: this.appliedControllerNotch,
      brakeMode: this.brakeMode,
      contactorNotchStep: this.contactorNotchStep,
      depotGateOpenRatio: this.depotGateOpenRatio,
      trackBrakeActive: this.trackBrakeActive,
      sandingActive: this.sandingActive,
      wheelSlipActive: this.wheelSlipActive,
      pantographUp: this.pantographUp,
      pantographHeightM: Number(this.pantographHeightM.toFixed(2)),
      batteryConverterOn: this.batteryConverterOn,
      czuwakAlertActive: this.czuwak.alertActive,
      r3Startup: this.r3Startup,
      lineVoltageV: has600v ? Math.round(595 - Math.max(0, this.controllerNotch) * 28) : 0,
      tractionCurrentA: has600v ? Math.round(this.controllerNotch * (this.selectedVehicle === 'konstal_105na' ? 540 : 480)) : 0,
      wsBreakerTripped: this.wsBreakerTripped,
      inSectionInsulator,
      arcFlashIntensity: Number(this.arcFlashIntensity.toFixed(2)),
      doorState: this.doorState,
      doorOpenRatio: Number(this.doorOpenRatio.toFixed(2)),
      leftDoorsOpen: this.leftDoorsOpen,
      rightDoorsOpen: this.rightDoorsOpen,
      leftDoorRatio: Number(this.leftDoorRatio.toFixed(2)),
      rightDoorRatio: Number(this.rightDoorRatio.toFixed(2)),
      activeCab: this.activeCab,
      collisionAssistWarning: this.collisionAssistWarning,
      stubCrossoverAvailable:
        this.selectedVehicle === 'hyundai_140n_warsolino' &&
        this.speedKmh <= 1.5 &&
        (this.positionM >= getTramRouteCatalog(this.selectedLine).totalDistanceM - 260 ||
          this.positionM <= stops[0].distanceM + 180),
      passengerDoorPermit: this.passengerDoorPermit,
      turnSignal: this.turnSignal,
      headlightMode: this.headlightMode,
      wipersOn: this.wipersOn,
      bellActive: this.bellActive,
      currentStopIndex: this.currentStopIndex,
      nextStop,
      distanceToNextStopM,
      dwellRemainingSec: Number(this.dwellRemainingSec.toFixed(1)),
      canBoardAtStop: distanceToNextStopM <= 7.5 && this.speedKmh < 0.8,
      passengersOnboard: this.passengersOnboard,
      totalPassengersCarried: this.totalPassengersCarried,
      ecoEnergyUsedKwh: Number(this.ecoEnergyUsedKwh.toFixed(2)),
      ecoRegenKwh: Number(this.ecoRegenKwh.toFixed(2)),
      splineSample,
      articulatedSections,
      sbSignals,
      nextSbSignal,
      turnouts: this.turnouts,
      aiVehicles: this.aiVehicles,
      aiPedestrians: this.aiPedestrians,
      hazardAheadAlertPl: this.collisionAssistWarning
        ? 'RADAR FCA WARSOLINO: Przeszkoda na torze — zmniejsz prędkość!'
        : null,
      hazardAheadAlertEn: this.collisionAssistWarning
        ? 'WARSOLINO FCA RADAR: Obstacle ahead on track — reduce speed!'
        : null,
      statusBannerPl: this.statusBannerPl,
      statusBannerEn: this.statusBannerEn,
      walkAround: this.walkAround,
      eventFrequency: this.eventFrequency,
      cabinEnv: this.cabinEnv,
      cityEvents: this.cityEvents,
      endlessShift: this.endlessShift,
      rushHour,
      academyTrial: this.academyTrial,
      passengerMode: this.passengerMode,
      audioEvents: {
        bellPulse: this.bellPulsePending,
        bellContinuous: this.bellActive,
        sandingActive: this.sandingActive,
        trackBrakeActive: this.trackBrakeActive,
        frogClatterPulse: this.frogClatterPending,
        arcSparkPulse: this.arcSparkPending,
        contactorClackPulse: this.contactorClackPending,
        doorBuzzerPulse: this.doorBuzzerPending,
        converterHumActive: this.batteryConverterOn && (has600v || this.selectedVehicle === 'konstal_105na'),
        flangeSquealLevel,
        radioSquelchPulse: this.radioSquelchPending,
        ironScrapePulse: this.ironScrapePending,
        sirenAudioActive: this.cityEvents.activeKind === 'emergency_vehicle',
        sirenKind: this.cityEvents.emergencyVehicleKind,
        defoggerFanActive: this.cabinEnv.defoggerOn && has600v,
        collisionAssistPulse: this.collisionAssistPulsePending,
        warsolinoDoorChimePulse: this.warsolinoDoorChimePending,
        ztmValidatorPulse: this.ztmValidatorPulsePending,
        passengerStopPulse: this.passengerStopPulsePending,
        sanderHissActive: this.sandingActive,
        trackBrakeGrindActive: this.trackBrakeActive && this.speedKmh > 0.4,
        wheelSlipChatterActive: this.wheelSlipActive && this.speedKmh > 0.5,
        gearboxWhineLevel: this.selectedVehicle === 'konstal_105na' ? Number(Math.min(1, this.speedKmh / 55).toFixed(2)) : 0,
        paAnnouncementId: this.paAnnouncementId,
        paAnnouncementTextPl: this.paTextPl,
        paAnnouncementTextEn: this.paTextEn,
      },
      driverCard,
    };
  }
}
