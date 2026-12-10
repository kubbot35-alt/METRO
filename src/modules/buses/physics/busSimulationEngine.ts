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
  evaluateBusAcademyStep,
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
import {
  createInitialNightGatheringState,
  evaluateAllRoadSignals,
  evaluateBusProjection,
  findActiveChargerZone,
  findActiveDieselStationZone,
  findNextRoadSignal,
  getBusRouteCatalog,
  R1_WORONICZA_BARRIER_GATE_M,
  sampleBusRouteSpline,
  stepNightGatheringState,
  type BusLineId,
  type BusStartMode,
  type BusVehicleId,
  type IkarusGearboxMode,
  type INightGatheringState,
} from '../routes';
import {
  buildOnDemandRequestsMap,
  createInitialBusAiPedestrians,
  createInitialBusAiVehicles,
  resolveCurrentOnDemandState,
  stepBusAiTrafficAndPedestrians,
} from './busAiTrafficAndOnDemand';
import {
  stepSolarisKinematicsAndBattery,
  type IBusKinematicState,
} from './busKinematicsAndBattery';
import type {
  BusCameraMode,
  BusGear,
  BusHeadlightMode,
  BusPhase,
  BusTimeOfDay,
  BusTurnSignal,
  BusWeatherMode,
  IBusAiPedestrianState,
  IBusAiVehicleState,
  IBusDoorsState,
  IBusSimulationSnapshot,
} from './busPhysicsTypes';
import { buildBusDriverCardReport } from './busScoringAndCard';

function resolveBaseHour(tod: BusTimeOfDay): number {
  return tod === 'morning' ? 7.6 : tod === 'noon' ? 13.0 : tod === 'sunset' ? 17.2 : 22.75;
}

function formatClock(baseHour: number, elapsedSec: number): string {
  const total = Math.floor(baseHour * 3600 + elapsedSec);
  const hh = String(Math.floor(total / 3600) % 24).padStart(2, '0');
  const mm = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export class BusSimulationEngine {
  private phase: BusPhase = 'title';
  private selectedVehicle: BusVehicleId = 'solaris_urbino_12_electric';
  private selectedLine: BusLineId = '175';
  private startMode: BusStartMode = 'loop_quick';
  private engineRunning = true;
  private depotBarrierOpenRatio = 1;
  private cameraMode: BusCameraMode = 'cab';
  private weather: BusWeatherMode = 'clear';
  private timeOfDay: BusTimeOfDay = 'morning';
  private eventFrequency: SurfaceEventFrequency = 'realistic';
  private elapsedSec = 0;
  private kinematics: IBusKinematicState = {
    sM: 68,
    lateralOffsetM: 3.05,
    busYawRad: sampleBusRouteSpline(68, '175').yawRad,
    trailerYawRad: sampleBusRouteSpline(68, '175').yawRad,
    articulationAngleDeg: 0,
    antiJackknifeActive: false,
    speedKmh: 0,
    accelerationMs2: 0,
    absActive: false,
    absPulse: false,
    frontWheelAngleRad: 0,
    steeringWheelDeg: 0,
    wheelRotationRad: 0,
    rearAxleCutInM: 0,
    zfGear: 1,
    zfGearShiftPulse: false,
    engineRpm: 650,
    dieselFuelPct: 74.0,
    coolantTempC: 85.0,
    dieselRefuelingActive: false,
    batterySocPct: 86.0,
    powerKw: 8,
    ecoRegenKwh: 0,
    airPressureBar: 9.6,
    kneelingOffsetM: 0,
    fastChargingActive: false,
  };
  private throttleInput = 0;
  private brakeInput = 0;
  private steerInput = 0;
  private retarderStage: 0 | 1 | 2 | 3 = 1;
  private gear: BusGear = 'D';
  private ikarusGear: 1 | 2 | 3 | 4 | 5 = 1;
  private ikarusGearboxMode: IkarusGearboxMode = 'manual';
  private smoothGearShiftsCount = 0;
  private harshGearShiftsCount = 0;
  private ikarusShiftPulsePending = false;
  private ikarusShiftGrindPending = false;
  private parkingBrake = false;
  private roofPantographUp = false;
  private kneelingActive = false;
  private wheelchairRampOpen = false;
  private doors: IBusDoorsState = {
    door1Open: false,
    door2Open: false,
    door3Open: false,
    door4Open: false,
    door1Ratio: 0,
    door2Ratio: 0,
    door3Ratio: 0,
    door4Ratio: 0,
    passengerPermit: true,
    stopBrakeEngaged: false,
  };
  private turnSignal: BusTurnSignal = 'off';
  private headlightMode: BusHeadlightMode = 'day_led';
  private wipersOn = false;
  private hornActive = false;
  private hornPulsePending = false;
  private kneelingHissPending = false;
  private doorBeepPending = false;
  private stopBellPulsePending = false;
  private radioSquelchPulsePending = false;
  private currentStopIndex = 1;
  private servedStops = new Set<number>([0]);
  private announcedStops = new Set<number>();
  private stopBellNotifiedStops = new Set<number>();
  private dwellRemainingSec = 0;
  private passengersOnboard = 28;
  private totalPassengersCarried = 28;
  private totalDistanceTraveledM = 0;
  private curbSamplesM: number[] = [];
  private punctualStopsCount = 1;
  private kneelingAndRampBonuses = 0;
  private trafficLightViolations = 0;
  private violatedSignals = new Set<string>();
  private onDemandMistakes = 0;
  private penalizedNzStops = new Set<number>();
  private blinkerMergeBonuses = 0;
  private onDemandRequests = buildOnDemandRequestsMap();
  private aiVehicles: readonly IBusAiVehicleState[] = createInitialBusAiVehicles();
  private aiPedestrians: readonly IBusAiPedestrianState[] = createInitialBusAiPedestrians();
  private cabinEnv: ICabinEnvironmentState = createInitialCabinEnvironment('clear', 'morning', false);
  private cityEvents: IDynamicCityEventState = createInitialCityEventState('realistic', '07:36:00');
  private endlessShift: IEndlessShiftState = createInitialEndlessShiftState(false);
  private nightGathering: INightGatheringState = createInitialNightGatheringState(false);
  private academyTrial: IAcademyTrialRuntimeState = createAcademyRuntimeState(null, 'buses');
  private passengerMode: IPassengerModeState = createPassengerModeState(false);
  private ztmValidatorPulsePending = false;
  private passengerStopPulsePending = false;
  private onDemandServedCount = 0;
  private statusBannerPl: string | null = null;
  private statusBannerEn: string | null = null;
  private bannerTimerSec = 0;
  private paId = 0;
  private paTextPl: string | null = null;
  private paTextEn: string | null = null;
  private walkAround = { active: false, x: 0, y: 1.7, z: -68, yawRad: 0, pitchRad: 0 };

  public setVehicle(v: BusVehicleId): void {
    this.selectedVehicle = v;
  }

  public setLine(lineId: BusLineId): void {
    this.selectedLine = lineId;
  }

  public setStartMode(mode: BusStartMode): void {
    this.startMode = mode;
  }

  public setEventFrequency(freq: SurfaceEventFrequency): void {
    this.eventFrequency = freq;
    this.cityEvents = {
      ...this.cityEvents,
      frequency: freq,
      cooldownSec: freq === 'frequent' ? 12 : 28,
    };
  }

  public toggleHvac(): void {
    const nextOn = !this.cabinEnv.hvacOn;
    this.cabinEnv = { ...this.cabinEnv, hvacOn: nextOn };
    this.setBanner(
      nextOn ? 'Klimatyzacja / ogrzewanie kabiny i przedziału WŁĄCZONE.' : 'Klimatyzacja kabiny WYŁĄCZONA.',
      nextOn ? 'Cabin & passenger HVAC heating/cooling ON.' : 'Cabin HVAC OFF.',
    );
  }

  public toggleDefogger(): void {
    const nextOn = !this.cabinEnv.defoggerOn;
    this.cabinEnv = { ...this.cabinEnv, defoggerOn: nextOn };
    this.setBanner(
      nextOn ? 'Nadmuch i odparowywanie szyby przedniej WŁĄCZONE.' : 'Odparowywanie szyby WYŁĄCZONE.',
      nextOn ? 'Windshield thermal defogger blower ON.' : 'Windshield defogger OFF.',
    );
  }

  public triggerCityEvent(kind: DynamicCityEventKind): void {
    const clock = formatClock(resolveBaseHour(this.timeOfDay) + this.endlessShift.clockHourOffset, this.elapsedSec);
    const spawnS = this.endlessShift.routeDirection === 1 ? this.kinematics.sM : 0;
    this.cityEvents = triggerDynamicCityEvent(this.cityEvents, kind, spawnS, clock, 'buses', null);
    this.radioSquelchPulsePending = true;
    const last = this.cityEvents.radioLogs[this.cityEvents.radioLogs.length - 1];
    if (last) this.setBanner(last.messagePl, last.messageEn);
  }

  public callNrPatrolViaRadio(): void {
    const clock = formatClock(resolveBaseHour(this.timeOfDay) + this.endlessShift.clockHourOffset, this.elapsedSec);
    this.cityEvents = dispatchNrPatrolCall(this.cityEvents, clock, 'buses');
    this.radioSquelchPulsePending = true;
    const last = this.cityEvents.radioLogs[this.cityEvents.radioLogs.length - 1];
    if (last) this.setBanner(last.messagePl, last.messageEn);
  }

  public finishEndlessShiftViaRadio(): void {
    const clock = formatClock(resolveBaseHour(this.timeOfDay) + this.endlessShift.clockHourOffset, this.elapsedSec);
    this.radioSquelchPulsePending = true;
    this.endlessShift = { ...this.endlessShift, finishRequestedByRadio: true };
    this.cityEvents = {
      ...this.cityEvents,
      radioLogs: appendRadioLog(
        this.cityEvents,
        'ZTM',
        clock,
        'Centrala ZTM: Zjazd do zajezdni R-1 Woronicza zatwierdzony. Dziękujemy za służbę!',
        'ZTM Control: R-1 Woronicza depot pull-in cleared. Thank you for completing your shift!',
      ),
    };
    this.phase = 'gameover';
  }

  public validatePassengerTicket(): void {
    if (!this.passengerMode.enabled) return;
    if (this.passengerMode.phase !== 'onboard') {
      this.boardAsPassenger();
    }
    this.passengerMode = validateZtmTicket(this.passengerMode, this.elapsedSec);
    this.ztmValidatorPulsePending = true;
    this.setBanner(
      'Kasownik ZTM: BILET SKASOWANY ✓ (Miłej podróży Warszawskim Transportem Publicznym!)',
      'ZTM Validator: TICKET VALIDATED ✓ (Enjoy your Warsaw Public Transport ride!)',
    );
  }

  public pressPassengerStop(): void {
    if (!this.passengerMode.enabled) return;
    if (this.passengerMode.phase !== 'onboard') return;
    this.passengerMode = pressPassengerStopButton(this.passengerMode);
    this.passengerStopPulsePending = true;
    this.stopBellPulsePending = true;
    this.setBanner(
      'Przycisk STOP wciśnięty! Kierowca AI zatrzyma autobus na najbliższym przystanku NŻ.',
      'STOP button pressed! AI driver will stop at the next On-Demand stop.',
    );
  }

  public boardAsPassenger(): void {
    if (!this.passengerMode.enabled) return;
    this.passengerMode = boardPassengerVehicle(this.passengerMode);
    this.walkAround.active = false;
    this.cameraMode = 'passenger';
    this.setBanner(
      'Wszedłeś do autobusu! Skasuj bilet w żółtym kasowniku ZTM [E] lub kliknij go w 3D.',
      'Boarded the bus! Validate your ticket at the yellow ZTM validator [E] or click it in 3D.',
    );
  }

  public alightAsPassenger(): void {
    if (!this.passengerMode.enabled) return;
    const stops = getBusRouteCatalog(this.selectedLine).stops;
    const st = stops[Math.max(0, Math.min(this.currentStopIndex, stops.length - 1))];
    this.passengerMode = alightPassengerAtHub(this.passengerMode, st.namePl, st.nameEn);
    this.cameraMode = 'walk';
    this.walkAround = {
      active: true,
      x: this.kinematics.lateralOffsetM + 2.1,
      y: 1.68,
      z: -this.kinematics.sM,
      yawRad: this.kinematics.busYawRad - Math.PI * 0.5,
      pitchRad: 0,
    };
  }

  public cyclePassengerSeatView(): void {
    if (!this.passengerMode.enabled) return;
    this.passengerMode = cyclePassengerSeat(this.passengerMode);
  }

  public startCourse(opts?: {
    readonly vehicleId?: BusVehicleId;
    readonly lineId?: BusLineId;
    readonly startMode?: BusStartMode;
    readonly weather?: BusWeatherMode;
    readonly timeOfDay?: BusTimeOfDay;
    readonly eventFrequency?: SurfaceEventFrequency;
    readonly jumpInS?: number;
    readonly jumpInSpeedKmh?: number;
    readonly academyTrialId?: SurfaceLicenseId | null;
    readonly passengerMode?: boolean;
  }): void {
    const trialSpec = opts?.academyTrialId ? getAcademyTrialById(opts.academyTrialId) : undefined;
    if (trialSpec && trialSpec.moduleId === 'buses') {
      this.selectedVehicle = trialSpec.vehicleId as BusVehicleId;
      this.selectedLine = trialSpec.lineId as BusLineId;
      this.startMode = 'loop_quick';
      this.weather = trialSpec.weather === 'snow' ? 'winter_ice' : trialSpec.weather;
      this.timeOfDay = trialSpec.timeOfDay === 'night' ? 'night' : 'noon';
    } else {
      if (opts?.vehicleId) this.selectedVehicle = opts.vehicleId;
      if (opts?.lineId) this.selectedLine = opts.lineId;
      if (opts?.startMode) this.startMode = opts.startMode;
      if (opts?.weather) this.weather = opts.weather;
      if (opts?.timeOfDay) {
        this.timeOfDay = opts.timeOfDay;
      } else if (this.selectedLine === 'N37') {
        this.timeOfDay = 'night';
      }
    }
    if (opts?.eventFrequency) this.eventFrequency = opts.eventFrequency;

    const catalog = getBusRouteCatalog(this.selectedLine);
    const isColdDark = this.startMode === 'depot_r1_cold_dark' && !trialSpec && !opts?.passengerMode;
    const isContinuous = this.startMode === 'continuous_24h' && !trialSpec && !opts?.passengerMode;
    const isPassenger = Boolean(opts?.passengerMode);
    const startSM =
      typeof opts?.jumpInS === 'number'
        ? Math.max(40, Math.min(catalog.totalDistanceM - 60, opts.jumpInS))
        : trialSpec
          ? trialSpec.id === 'mza_articulated_reverse'
            ? 96
            : trialSpec.id === 'mza_night_n37_exam'
              ? 3040
              : 54
          : isColdDark
            ? 26
            : catalog.stops[0].distanceM;
    const startSample = sampleBusRouteSpline(startSM, this.selectedLine);
    const initialSpeed =
      typeof opts?.jumpInSpeedKmh === 'number' ? Math.max(0, Math.min(58, opts.jumpInSpeedKmh)) : 0;

    this.phase = 'playing';
    this.cameraMode = isPassenger ? 'walk' : 'cab';
    this.elapsedSec = 0;
    this.engineRunning = !isColdDark;
    this.depotBarrierOpenRatio = isColdDark ? 0 : 1;
    this.kinematics = {
      sM: startSM,
      lateralOffsetM: isColdDark ? 2.95 : trialSpec ? 1.85 : 3.05,
      busYawRad: startSample.yawRad,
      trailerYawRad: startSample.yawRad,
      articulationAngleDeg: 0,
      antiJackknifeActive: false,
      speedKmh: initialSpeed,
      accelerationMs2: 0,
      absActive: false,
      absPulse: false,
      frontWheelAngleRad: 0,
      steeringWheelDeg: 0,
      wheelRotationRad: 0,
      rearAxleCutInM: 0,
      zfGear: initialSpeed > 25 ? 3 : 1,
      zfGearShiftPulse: false,
      engineRpm: isColdDark ? 0 : initialSpeed > 15 ? 1280 : 650,
      dieselFuelPct: isColdDark ? 68.0 : 88.0,
      coolantTempC: isColdDark ? 38.0 : 85.0,
      dieselRefuelingActive: false,
      batterySocPct: 86.0,
      powerKw: isColdDark ? 1 : 8,
      ecoRegenKwh: 0,
      airPressureBar: isColdDark ? 8.3 : 9.6,
      kneelingOffsetM: 0,
      fastChargingActive: false,
    };
    this.throttleInput = 0;
    this.brakeInput = 0;
    this.steerInput = 0;
    this.retarderStage = 1;
    this.gear = isColdDark ? 'N' : 'D';
    this.ikarusGear = 1;
    this.smoothGearShiftsCount = 0;
    this.harshGearShiftsCount = 0;
    this.parkingBrake = isColdDark;
    this.roofPantographUp = false;
    this.kneelingActive = false;
    this.wheelchairRampOpen = false;
    this.doors = {
      door1Open: isPassenger,
      door2Open: isPassenger,
      door3Open: false,
      door4Open: false,
      door1Ratio: isPassenger ? 1 : 0,
      door2Ratio: isPassenger ? 1 : 0,
      door3Ratio: 0,
      door4Ratio: 0,
      passengerPermit: true,
      stopBrakeEngaged: isPassenger,
    };
    this.turnSignal = 'off';
    this.headlightMode = this.timeOfDay === 'night' || this.selectedLine === 'N37' ? 'low' : 'day_led';
    this.wipersOn = this.weather === 'rain' || this.weather === 'winter_ice';
    const nextIdx = catalog.stops.findIndex((st) => st.distanceM > startSM + 12);
    this.currentStopIndex = nextIdx >= 0 ? nextIdx : Math.max(0, catalog.stops.length - 1);
    this.servedStops = new Set<number>(
      catalog.stops.filter((st) => st.index < this.currentStopIndex).map((st) => st.index),
    );
    this.announcedStops.clear();
    this.stopBellNotifiedStops.clear();
    this.dwellRemainingSec = 0;
    this.onDemandServedCount = 0;
    this.passengersOnboard = isColdDark
      ? 0
      : this.selectedVehicle === 'solaris_urbino_18_diesel' || this.selectedVehicle === 'ikarus_280'
        ? 54
        : 32;
    this.totalPassengersCarried = this.passengersOnboard;
    this.totalDistanceTraveledM = 0;
    this.curbSamplesM = [];
    this.punctualStopsCount = 1;
    this.kneelingAndRampBonuses = 0;
    this.trafficLightViolations = 0;
    this.violatedSignals.clear();
    this.onDemandMistakes = 0;
    this.penalizedNzStops.clear();
    this.blinkerMergeBonuses = 0;
    this.aiVehicles = createInitialBusAiVehicles();
    this.aiPedestrians = createInitialBusAiPedestrians();
    this.cabinEnv = createInitialCabinEnvironment(this.weather, this.timeOfDay, isColdDark);
    const bootClock = formatClock(resolveBaseHour(this.timeOfDay), 0);
    this.cityEvents = createInitialCityEventState(this.eventFrequency, bootClock);
    this.endlessShift = createInitialEndlessShiftState(isContinuous);
    this.nightGathering = createInitialNightGatheringState(this.selectedLine === 'N37');
    this.academyTrial = createAcademyRuntimeState(trialSpec ? trialSpec.id : null, 'buses');
    this.passengerMode = createPassengerModeState(
      isPassenger,
      catalog.stops[0].namePl,
      catalog.stops[0].nameEn,
    );
    if (isPassenger) {
      const wx = startSample.x + Math.cos(startSample.yawRad) * (this.kinematics.lateralOffsetM + 2.35);
      const wz = startSample.z - Math.sin(startSample.yawRad) * (this.kinematics.lateralOffsetM + 2.35);
      this.walkAround = {
        active: true,
        x: wx,
        y: startSample.y + 1.66,
        z: wz,
        yawRad: startSample.yawRad + Math.PI * 0.5,
        pitchRad: 0,
      };
    } else {
      this.walkAround.active = false;
    }

    if (isPassenger) {
      this.setBanner(
        'TRYB PASAŻERA WTP: Autobus AI otworzył drzwi! Wsiądź [E] lub kliknij „Wsiądź do pojazdu”, skasuj bilet w kasowniku i użyj przycisku STOP.',
        'WTP PASSENGER MODE: AI bus opened doors! Board [E] or click "Board Vehicle", validate your ticket & press STOP before on-demand stops.',
      );
    } else if (trialSpec) {
      this.setBanner(
        `AKADEMIA MZA: ${trialSpec.titlePl} — ${trialSpec.objectivePl}`,
        `MZA ACADEMY: ${trialSpec.titleEn} — ${trialSpec.objectiveEn}`,
      );
    } else if (typeof opts?.jumpInS === 'number') {
      this.setBanner(
        `PRZEJĘCIE POJAZDU Z CENTRALI OCC (JUMP-IN): Linia ${this.selectedLine} · ${Math.round(startSM)} m · ${Math.round(initialSpeed)} km/h!`,
        `OCC CONTROL JUMP-IN ACTIVE: Line ${this.selectedLine} · ${Math.round(startSM)} m · ${Math.round(initialSpeed)} km/h!`,
      );
    } else if (isColdDark) {
      this.setBanner(
        'Zajezdnia MZA R-1 Woronicza (Cold & Dark): Uruchom silnik / zasilanie [G], zatankuj ON, zwolnij hamulec ręczny [Spacja], włącz bieg [D] i wyjedź przez szlaban!',
        'MZA R-1 Woronicza Depot (Cold & Dark): Start engine/power [G], refuel ON diesel, release parking brake [Space], shift to [D] and pull out past the barrier!',
      );
    } else if (isContinuous) {
      this.setBanner(
        'Ciągła Służba 24h aktywna! Obsługuj półkursy „Tam i z powrotem” — mnożnik PD rośnie do 2.0x. Zakończ w dowolnej chwili przez Radio [R].',
        'Endless 24h Shift active! Drive outbound & return half-trips — XP multiplier scales up to 2.0x. End anytime via Radio [R].',
      );
    } else if (this.selectedLine === 'N37') {
      this.triggerPa(
        'Linia nocna N37, kierunek: Dworzec Centralny – Pętla Zlotowa. Wszystkie przystanki pośrednie na trasie są przystankami na żądanie.',
        'Night Line N37 towards Central Station Night Gathering. All intermediate stops are On-Demand.',
      );
    } else if (this.selectedLine === '179') {
      this.triggerPa(
        'Linia 179, kierunek: Osiedle Kabaty. Następny przystanek: Bartóka – przystanek na żądanie.',
        'Line 179 towards Osiedle Kabaty. Next stop: Bartóka – on-demand stop.',
      );
    } else {
      this.triggerPa(
        'Linia 175, kierunek: Plac Piłsudskiego. Następny przystanek: Sasanki – przystanek na żądanie.',
        'Line 175 towards Piłsudski Square. Next stop: Sasanki – on-demand stop.',
      );
    }
  }

  public toggleEngineAndBattery(): void {
    this.engineRunning = !this.engineRunning;
    if (this.engineRunning) {
      this.setBanner(
        this.selectedVehicle === 'ikarus_280'
          ? 'Silnik Rába-MAN D2156 uruchomiony (620 RPM) — klasyczna skrzynia 5-biegowa gotowa!'
          : this.selectedVehicle === 'solaris_urbino_18_diesel'
            ? 'Rozrusznik załączony — silnik Euro 6 Diesel pracuje (650 RPM)!'
            : 'Zasilanie 24V i falownik trakcyjny Solaris Urbino 12 Electric gotowe!',
        this.selectedVehicle === 'ikarus_280'
          ? 'Rába-MAN D2156 engine running (620 RPM) — 5-speed manual transmission ready!'
          : this.selectedVehicle === 'solaris_urbino_18_diesel'
            ? 'Starter engaged — Euro 6 Diesel engine running (650 RPM)!'
            : '24V power & Solaris Urbino 12 Electric traction inverter ready!',
      );
    } else {
      this.setBanner('Silnik / napęd wyłączony.', 'Engine / drive switched off.');
    }
  }

  public setIkarusGearboxMode(mode: IkarusGearboxMode): void {
    this.ikarusGearboxMode = mode;
    this.setBanner(
      mode === 'manual'
        ? 'Ikarus 280: Tryb pełnego manuala 5-biegowego (zmiana biegów [Shift / Ctrl]).'
        : 'Ikarus 280: Tryb półautomatyczny (skrzynia wspomaga zmianę biegów).',
      mode === 'manual'
        ? 'Ikarus 280: Full 5-speed manual mode (shift with [Shift / Ctrl]).'
        : 'Ikarus 280: Semi-auto gearbox assist active.',
    );
  }

  public shiftIkarusGear(delta: 1 | -1): void {
    if (this.selectedVehicle !== 'ikarus_280') return;
    const next = Math.max(1, Math.min(5, this.ikarusGear + delta)) as 1 | 2 | 3 | 4 | 5;
    if (next === this.ikarusGear) return;
    const rpm = this.kinematics.engineRpm;
    const grind = (delta > 0 && rpm < 1100 && this.kinematics.speedKmh > 6) || (delta < 0 && rpm > 2000);
    this.ikarusGear = next;
    this.ikarusShiftPulsePending = true;
    if (grind) {
      this.ikarusShiftGrindPending = true;
      this.harshGearShiftsCount += 1;
      this.setBanner(
        `Zgrzyt synchronizatora przy zmianie na bieg ${next}! Dobieraj obroty (1200–1950 RPM).`,
        `Synchromesh crunch shifting to gear ${next}! Match 1200–1950 RPM.`,
      );
    } else {
      this.smoothGearShiftsCount += 1;
    }
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.throttleInput = 0;
    this.brakeInput = 0;
    this.steerInput = 0;
    this.walkAround.active = false;
  }

  public togglePause(): void {
    if (this.phase === 'playing') this.phase = 'paused';
    else if (this.phase === 'paused') this.phase = 'playing';
  }

  public setCameraMode(mode: BusCameraMode): void {
    if (mode === 'walk') {
      this.toggleWalkAround();
      return;
    }
    this.walkAround.active = false;
    this.cameraMode = mode;
  }

  public toggleWalkAround(): void {
    if (Math.abs(this.kinematics.speedKmh) > 1.2) {
      this.setBanner('Zatrzymaj autobus przed wyjściem z kabiny!', 'Stop the bus before leaving the cab!');
      return;
    }
    const nextActive = !this.walkAround.active;
    const smp = sampleBusRouteSpline(this.kinematics.sM, this.selectedLine);
    this.walkAround = {
      active: nextActive,
      x: smp.x + this.kinematics.lateralOffsetM + 2.2,
      y: smp.y + 1.72,
      z: smp.z + 1.5,
      yawRad: this.endlessShift.routeDirection === -1 ? smp.yawRad + Math.PI : smp.yawRad,
      pitchRad: 0,
    };
    this.cameraMode = nextActive ? 'walk' : 'cab';
  }

  public moveWalkAround(fwdM: number, strafeM: number, dYaw: number, dPitch: number): void {
    if (!this.walkAround.active) return;
    const yaw = this.walkAround.yawRad + dYaw;
    const pitch = Math.max(-0.85, Math.min(0.85, this.walkAround.pitchRad + dPitch));
    this.walkAround = {
      ...this.walkAround,
      x: this.walkAround.x - Math.sin(yaw) * fwdM + Math.cos(yaw) * strafeM,
      z: this.walkAround.z - Math.cos(yaw) * fwdM - Math.sin(yaw) * strafeM,
      yawRad: yaw,
      pitchRad: pitch,
    };
  }

  public setThrottleInput(val: number): void {
    this.throttleInput = Math.max(0, Math.min(1, Number(val.toFixed(2))));
    if (this.throttleInput > 0.05) {
      this.brakeInput = 0;
      const anyOpen =
        this.doors.door1Open || this.doors.door2Open || this.doors.door3Open || this.doors.door4Open;
      if (!anyOpen) {
        this.doors = { ...this.doors, stopBrakeEngaged: false };
      }
    }
  }

  public setBrakeInput(val: number): void {
    this.brakeInput = Math.max(0, Math.min(1, Number(val.toFixed(2))));
    if (this.brakeInput > 0.05) this.throttleInput = 0;
  }

  public adjustDrivePedal(delta: number): void {
    const combined = this.throttleInput - this.brakeInput + delta;
    if (combined >= 0) {
      this.setThrottleInput(combined);
      this.brakeInput = 0;
    } else {
      this.setBrakeInput(Math.abs(combined));
      this.throttleInput = 0;
    }
  }

  public setSteerInput(val: number): void {
    this.steerInput = Math.max(-1, Math.min(1, Number(val.toFixed(2))));
  }

  public cycleRetarderStage(): void {
    this.retarderStage = ((this.retarderStage + 1) % 4) as 0 | 1 | 2 | 3;
  }

  public setGear(gear: BusGear): void {
    if (Math.abs(this.kinematics.speedKmh) > 3.0 && gear !== this.gear) {
      this.setBanner('Zatrzymaj autobus przed zmianą biegu D/N/R!', 'Stop the bus before shifting D/N/R!');
      return;
    }
    this.gear = gear;
  }

  public toggleParkingBrake(): void {
    this.parkingBrake = !this.parkingBrake;
  }

  public toggleDoor(which: 1 | 2 | 3 | 4 | 'all'): void {
    if (Math.abs(this.kinematics.speedKmh) > 2.0) {
      this.setBanner('Blokada drzwi w czasie jazdy!', 'Door interlock active while moving!');
      return;
    }
    const isArticulated =
      this.selectedVehicle === 'solaris_urbino_18_diesel' || this.selectedVehicle === 'ikarus_280';
    const anyOpen =
      this.doors.door1Open ||
      this.doors.door2Open ||
      this.doors.door3Open ||
      (isArticulated && this.doors.door4Open);
    const next1 = which === 1 ? !this.doors.door1Open : which === 'all' ? !anyOpen : this.doors.door1Open;
    const next2 = which === 2 ? !this.doors.door2Open : which === 'all' ? !anyOpen : this.doors.door2Open;
    const next3 = which === 3 ? !this.doors.door3Open : which === 'all' ? !anyOpen : this.doors.door3Open;
    const next4 =
      !isArticulated ? false : which === 4 ? !this.doors.door4Open : which === 'all' ? !anyOpen : this.doors.door4Open;
    if (!next1 && !next2 && !next3 && !next4 && anyOpen) {
      this.doorBeepPending = true;
    }
    this.doors = {
      ...this.doors,
      door1Open: next1,
      door2Open: next2,
      door3Open: next3,
      door4Open: next4,
      stopBrakeEngaged: next1 || next2 || next3 || next4 || this.doors.stopBrakeEngaged,
    };
  }

  public togglePassengerPermit(): void {
    this.doors = { ...this.doors, passengerPermit: !this.doors.passengerPermit };
  }

  public toggleStopBrake(): void {
    this.doors = { ...this.doors, stopBrakeEngaged: !this.doors.stopBrakeEngaged };
  }

  public toggleKneeling(): void {
    if (this.selectedVehicle === 'ikarus_280') {
      this.setBanner(
        'Ikarus 280 to pojazd wysokopodłogowy — brak systemu przyklęku ECAS.',
        'Ikarus 280 is a high-floor bus without ECAS kneeling.',
      );
      return;
    }
    if (Math.abs(this.kinematics.speedKmh) > 1.5) {
      this.setBanner('Przyklęk ECAS dostępny tylko na postoju!', 'ECAS kneeling available only when stopped!');
      return;
    }
    this.kneelingActive = !this.kneelingActive;
    this.kneelingHissPending = true;
    this.setBanner(
      this.kneelingActive ? 'Przyklęk ECAS aktywny (-8 cm prawy bok).' : 'Zawieszenie ECAS wypoziomowane.',
      this.kneelingActive ? 'ECAS Kneeling active (-8 cm right side).' : 'ECAS Suspension leveled.',
    );
  }

  public toggleWheelchairRamp(): void {
    if (this.selectedVehicle === 'ikarus_280') {
      this.setBanner(
        'Ikarus 280 nie posiada niskiej podłogi ani rampy dla wózków.',
        'Ikarus 280 is high-floor without a wheelchair ramp.',
      );
      return;
    }
    if (!this.doors.door2Open) {
      this.setBanner('Otwórz 2. drzwi przed wysunięciem rampy dla wózka!', 'Open Door 2 before deploying the wheelchair ramp!');
      return;
    }
    this.wheelchairRampOpen = !this.wheelchairRampOpen;
  }

  public toggleRoofPantograph(): void {
    if (this.selectedVehicle === 'solaris_urbino_18_diesel' || this.selectedVehicle === 'ikarus_280') {
      const dz = findActiveDieselStationZone(this.kinematics.sM, this.kinematics.lateralOffsetM);
      if (dz) {
        this.gear = 'N';
        this.parkingBrake = true;
        this.setBanner(
          `Tankowanie oleju napędowego ON (${dz.namePl}) aktywne!`,
          `ON Diesel refueling (${dz.nameEn}) active!`,
        );
      } else {
        this.setBanner(
          'Autobus spalinowy tankuje ON na stacji paliw w Zajezdni R-1 Woronicza.',
          'Diesel bus refuels ON at the R-1 Woronicza Depot fuel station.',
        );
      }
      return;
    }
    if (Math.abs(this.kinematics.speedKmh) > 1.0) {
      this.setBanner('Pantograf ładowania można podnieść tylko na postoju!', 'Charging pantograph can only be raised when stopped!');
      return;
    }
    this.roofPantographUp = !this.roofPantographUp;
    const chg = findActiveChargerZone(this.kinematics.sM, this.kinematics.lateralOffsetM, this.selectedLine);
    if (this.roofPantographUp && chg) {
      this.gear = 'N';
      this.parkingBrake = true;
      this.setBanner(
        `Połączono z ładowarką pantografową 450 kW (${chg.namePl})!`,
        `Docked with 450 kW pantograph charger (${chg.nameEn})!`,
      );
    }
  }

  public setTurnSignal(sig: BusTurnSignal): void {
    this.turnSignal = this.turnSignal === sig ? 'off' : sig;
  }

  public toggleHeadlights(): void {
    this.headlightMode =
      this.headlightMode === 'day_led' ? 'low' : this.headlightMode === 'low' ? 'high' : 'day_led';
  }

  public toggleWipers(): void {
    this.wipersOn = !this.wipersOn;
  }

  public setHornActive(active: boolean): void {
    if (active && !this.hornActive) this.hornPulsePending = true;
    this.hornActive = active;
  }

  public setWeather(w: BusWeatherMode): void {
    this.weather = w;
    if (w === 'rain' || w === 'winter_ice') this.wipersOn = true;
  }

  public setTimeOfDay(tod: BusTimeOfDay): void {
    this.timeOfDay = tod;
  }

  public step(rawDtSec: number): IBusSimulationSnapshot {
    const dtSec = Math.max(0.001, Math.min(0.05, rawDtSec));
    this.hornPulsePending = false;
    this.kneelingHissPending = false;
    this.doorBeepPending = false;
    this.stopBellPulsePending = false;
    this.radioSquelchPulsePending = false;
    this.ikarusShiftPulsePending = false;
    this.ikarusShiftGrindPending = false;
    this.ztmValidatorPulsePending = false;
    this.passengerStopPulsePending = false;

    if (this.phase !== 'playing') return this.getSnapshot();

    this.elapsedSec += dtSec;

    // Passenger Mode AI Chauffeur autopilot: steers along lane, honors STOP button for NŻ stops, opens/closes doors
    if (this.passengerMode.enabled) {
      const cat = getBusRouteCatalog(this.selectedLine);
      const nextStop = cat.stops[Math.max(0, Math.min(this.currentStopIndex, cat.stops.length - 1))];
      const distToStop = nextStop.distanceM - this.kinematics.sM;
      const sampleNow = sampleBusRouteSpline(this.kinematics.sM, this.selectedLine);
      const sigs = evaluateAllRoadSignals(this.elapsedSec, this.selectedLine);
      const nextSig = findNextRoadSignal(this.kinematics.sM, sigs, this.endlessShift.routeDirection);
      const redAhead =
        nextSig && (nextSig.phase === 'red' || nextSig.phase === 'yellow')
          ? nextSig.spec.distanceM - this.kinematics.sM
          : null;
      const cmd = computePassengerAiAutopilot({
        phase: this.passengerMode.phase,
        speedLimitKmh: sampleNow.speedLimitKmh,
        distToNextStopM: distToStop,
        nextStopIsOnDemand: nextStop.isOnDemand,
        stopButtonPressed: this.passengerMode.stopButtonPressed,
        redSignalAheadDistM: redAhead,
        dwellRemainingSec: this.dwellRemainingSec,
      });
      this.gear = 'D';
      this.parkingBrake = false;
      this.engineRunning = true;
      const targetLat = cmd.shouldOpenDoors || distToStop < 40 ? 3.05 : 2.35;
      const latErr = targetLat - this.kinematics.lateralOffsetM;
      this.steerInput = Math.max(-0.55, Math.min(0.55, latErr * 0.25));
      if (cmd.shouldOpenDoors && Math.abs(this.kinematics.speedKmh) < 1.2) {
        this.throttleInput = 0;
        this.brakeInput = 0.85;
        this.doors = { ...this.doors, door1Open: true, door2Open: true, stopBrakeEngaged: true };
        if (this.passengerMode.stopButtonPressed && Math.abs(distToStop) <= 10) {
          this.passengerMode = { ...this.passengerMode, stopButtonPressed: false };
        }
      } else {
        if (this.doors.door1Open || this.doors.door2Open) {
          this.doors = {
            ...this.doors,
            door1Open: false,
            door2Open: false,
            door3Open: false,
            door4Open: false,
            stopBrakeEngaged: false,
          };
        }
        const err = cmd.targetSpeedKmh - this.kinematics.speedKmh;
        this.throttleInput = err > 1 ? Math.min(0.75, err * 0.08) : 0;
        this.brakeInput = err < -1 ? Math.min(0.85, -err * 0.08) : 0;
      }
    }

    if (this.bannerTimerSec > 0) {
      this.bannerTimerSec = Math.max(0, this.bannerTimerSec - dtSec);
      if (this.bannerTimerSec === 0) {
        this.statusBannerPl = null;
        this.statusBannerEn = null;
      }
    }

    if (this.endlessShift.layoverRemainingSec > 0) {
      const rem = Math.max(0, Number((this.endlessShift.layoverRemainingSec - dtSec).toFixed(2)));
      this.endlessShift = { ...this.endlessShift, layoverRemainingSec: rem };
      if (rem === 0) {
        this.setBanner(
          `Postój na pętli zakończony! Kierunek powrotny (Mnożnik PD: ${this.endlessShift.shiftMultiplier.toFixed(2)}x). Ruszaj [W]!`,
          `Loop layover complete! Return direction ready (XP Multiplier: ${this.endlessShift.shiftMultiplier.toFixed(2)}x). Depart [W]!`,
        );
      }
    }

    const currentHour = resolveBaseHour(this.timeOfDay) + this.endlessShift.clockHourOffset + this.elapsedSec / 3600;
    const rushHour = computeRushHourProfile(currentHour);
    const clockLabel = formatClock(resolveBaseHour(this.timeOfDay) + this.endlessShift.clockHourOffset, this.elapsedSec);

    const prevSM = this.kinematics.sM;
    const prevSpeedMs = this.kinematics.speedKmh / 3.6;

    this.kinematics = stepSolarisKinematicsAndBattery({
      prev: this.kinematics,
      vehicleId: this.selectedVehicle,
      lineId: this.selectedLine,
      engineRunning: this.engineRunning,
      throttle: this.throttleInput,
      brake: this.brakeInput,
      steerInput: this.steerInput,
      retarderStage: this.retarderStage,
      gear: this.gear,
      ikarusGear: this.ikarusGear,
      ikarusGearboxMode: this.ikarusGearboxMode,
      parkingBrake: this.parkingBrake,
      roofPantographUp: this.roofPantographUp,
      kneelingActive: this.kneelingActive,
      doors: this.doors,
      weather: this.weather,
      routeDirection: this.endlessShift.routeDirection,
      passengerLoadMassRatio: rushHour.passengerLoadMassRatio,
      hvacPowerDrawKw: this.cabinEnv.hvacPowerDrawKw,
      dtSec,
    });
    if (this.selectedVehicle === 'ikarus_280' && this.kinematics.ikarusGear) {
      this.ikarusGear = this.kinematics.ikarusGear;
    }
    if (this.kinematics.curbImpactPulse) {
      this.setBanner(
        'Najechanie na wysoki krawężnik (+14 cm)! Odbij delikatnie w lewo [A].',
        'Mounted raised +14 cm curb! Steer gently left [A].',
      );
    }
    this.totalDistanceTraveledM += Math.abs(this.kinematics.sM - prevSM);

    const anyDoorOpen =
      this.doors.door1Open || this.doors.door2Open || this.doors.door3Open || this.doors.door4Open;
    const jerk = Math.abs(this.kinematics.speedKmh / 3.6 - prevSpeedMs) / dtSec;
    const harshJerkActive = (jerk > 2.35 && Math.abs(this.kinematics.speedKmh) > 3) || Boolean(this.kinematics.curbImpactActive);

    this.cabinEnv = stepCabinEnvironment({
      prev: this.cabinEnv,
      weather: this.weather,
      timeOfDay: this.timeOfDay,
      doorsOpen: anyDoorOpen,
      harshJerkActive,
      kneelingBonusApplied: (this.kneelingActive || this.selectedVehicle === 'ikarus_280') && anyDoorOpen,
      powerAvailable: this.engineRunning,
      dtSec,
    });

    if (this.kinematics.antiJackknifeActive) {
      this.setBanner(
        'ALARM ANTI-JACKKNIFE! Krytyczny kąt złamania przegubu (44°) przy cofaniu — zmień bieg na [D] i wyprostuj człon B!',
        'ANTI-JACKKNIFE ALARM! Critical articulation angle (44°) while reversing — shift to [D] and straighten trailer!',
      );
    }

    // R-1 Woronicza depot exit barrier opens automatically when engine is running and bus approaches gate
    const nearBarrier = this.engineRunning && this.kinematics.sM >= R1_WORONICZA_BARRIER_GATE_M - 36;
    const targetBarrier = this.startMode !== 'depot_r1_cold_dark' || nearBarrier ? 1 : 0;
    this.depotBarrierOpenRatio = Number(
      (this.depotBarrierOpenRatio + (targetBarrier - this.depotBarrierOpenRatio) * Math.min(1, dtSec * 2.2)).toFixed(3),
    );

    const catalog = getBusRouteCatalog(this.selectedLine);
    const dirRes = stepDynamicEventDirector({
      prev: this.cityEvents,
      mode: 'buses',
      playerSM: this.endlessShift.routeDirection === 1 ? this.kinematics.sM : 0,
      playerLateralOffsetM: this.kinematics.lateralOffsetM,
      speedKmh: this.kinematics.speedKmh,
      turnSignal: this.turnSignal,
      maxRouteM: catalog.totalDistanceM,
      clockLabel,
      nearestTurnoutIdAhead: null,
      dtSec,
    });
    this.cityEvents = dirRes.state;
    if (dirRes.bannerPl && dirRes.bannerEn) {
      this.radioSquelchPulsePending = true;
      this.setBanner(dirRes.bannerPl, dirRes.bannerEn);
    }

    this.stepDoorsAndStopService(dtSec, rushHour.passengerDemandMultiplier);
    this.stepSignalsAndAiTraffic(prevSM, dtSec, rushHour.trafficDensityMultiplier);

    if (this.selectedLine === 'N37') {
      this.nightGathering = stepNightGatheringState(
        this.nightGathering,
        dtSec,
        this.kinematics.sM,
        this.kinematics.speedKmh,
      );
    }

    if (this.academyTrial.active && this.academyTrial.status === 'in_progress') {
      const proj = evaluateBusProjection(
        this.kinematics.sM,
        this.kinematics.lateralOffsetM,
        this.kinematics.busYawRad,
        this.selectedLine,
        this.endlessShift.routeDirection,
      );
      const anyDoor =
        this.doors.door1Open || this.doors.door2Open || this.doors.door3Open || this.doors.door4Open;
      const prevStatus = this.academyTrial.status;
      this.academyTrial = evaluateBusAcademyStep(
        this.academyTrial,
        {
          sM: this.kinematics.sM,
          lateralOffsetM: this.kinematics.lateralOffsetM,
          speedKmh: this.kinematics.speedKmh,
          distanceToCurbM: proj.distanceToCurbM,
          kneelingActive: this.kneelingActive,
          doorsOpen: anyDoor,
          absActive: this.kinematics.absActive,
          articulationAngleRad: (this.kinematics.articulationAngleDeg * Math.PI) / 180,
          onDemandHandledCount: this.onDemandServedCount,
          arrivedAtZlotOnTime: this.nightGathering.arrivedOnTime,
        },
        dtSec,
      );
      if (this.academyTrial.status !== prevStatus) {
        this.setBanner(this.academyTrial.stepProgressLabelPl, this.academyTrial.stepProgressLabelEn);
      }
    }

    return this.getSnapshot();
  }

  private stepDoorsAndStopService(dtSec: number, demandMultiplier: number): void {
    const stops = getBusRouteCatalog(this.selectedLine).stops;
    const dir = this.endlessShift.routeDirection;
    const r1 = this.doors.door1Open ? Math.min(1, this.doors.door1Ratio + dtSec * 1.4) : Math.max(0, this.doors.door1Ratio - dtSec * 1.4);
    const r2 = this.doors.door2Open ? Math.min(1, this.doors.door2Ratio + dtSec * 1.4) : Math.max(0, this.doors.door2Ratio - dtSec * 1.4);
    const r3 = this.doors.door3Open ? Math.min(1, this.doors.door3Ratio + dtSec * 1.4) : Math.max(0, this.doors.door3Ratio - dtSec * 1.4);
    const r4 = this.doors.door4Open ? Math.min(1, this.doors.door4Ratio + dtSec * 1.4) : Math.max(0, this.doors.door4Ratio - dtSec * 1.4);
    this.doors = { ...this.doors, door1Ratio: r1, door2Ratio: r2, door3Ratio: r3, door4Ratio: r4 };

    const targetStop = stops[Math.max(0, Math.min(this.currentStopIndex, stops.length - 1))];
    const distM = (targetStop.distanceM - this.kinematics.sM) * dir;

    if (distM <= 165 && distM > 20 && targetStop.isOnDemand && !this.stopBellNotifiedStops.has(targetStop.index)) {
      this.stopBellNotifiedStops.add(targetStop.index);
      this.stopBellPulsePending = true;
      this.setBanner(
        `STOP – NA ŻĄDANIE! Pasażer nacisnął przycisk STOP przed przystankiem: ${targetStop.namePl}!`,
        `STOP – ON DEMAND! Passenger pressed STOP bell for: ${targetStop.nameEn}!`,
      );
    }

    if (distM <= 135 && distM > 25 && !this.announcedStops.has(targetStop.index)) {
      this.announcedStops.add(targetStop.index);
      const nzSuffixPl = targetStop.isOnDemand ? ' – przystanek na żądanie.' : '.';
      const nzSuffixEn = targetStop.isOnDemand ? ' – on-demand stop.' : '.';
      this.triggerPa(
        `Następny przystanek: ${targetStop.namePl}${nzSuffixPl}`,
        `Next stop: ${targetStop.nameEn}${nzSuffixEn}`,
      );
    }

    if (distM < -16 && !this.servedStops.has(targetStop.index) && !this.penalizedNzStops.has(targetStop.index)) {
      this.penalizedNzStops.add(targetStop.index);
      this.onDemandMistakes += 1;
      const reachedEnd =
        (dir === 1 && targetStop.index === stops.length - 1) ||
        (dir === -1 && targetStop.index === 0);
      if (reachedEnd && this.endlessShift.enabled) {
        this.performEndlessTerminalTurnback(stops);
        return;
      }
      this.currentStopIndex = Math.max(0, Math.min(stops.length - 1, this.currentStopIndex + dir));
      this.setBanner(
        `POMINIĘTO PRZYSTANEK (${targetStop.namePl})! Punkty karne na Karcie Kierowcy MZA.`,
        `MISSED STOP (${targetStop.nameEn})! Penalty applied on MZA Driver Card.`,
      );
      return;
    }

    const canBoard = Math.abs(distM) <= 9.0 && Math.abs(this.kinematics.speedKmh) < 0.8;
    const anyDoorOpen =
      this.doors.door1Open || this.doors.door2Open || this.doors.door3Open || this.doors.door4Open;

    if (canBoard && anyDoorOpen && !this.servedStops.has(targetStop.index)) {
      if (this.dwellRemainingSec <= 0) {
        this.dwellRemainingSec = targetStop.dwellSec;
        if (targetStop.isOnDemand) this.onDemandServedCount += 1;
        const proj = evaluateBusProjection(
          this.kinematics.sM,
          this.kinematics.lateralOffsetM,
          this.kinematics.busYawRad,
          this.selectedLine,
          dir,
        );
        this.curbSamplesM.push(proj.distanceToCurbM);
        this.triggerPa(`Przystanek: ${targetStop.namePl}.`, `Stop: ${targetStop.nameEn}.`);
      }
      this.dwellRemainingSec = Math.max(0, this.dwellRemainingSec - dtSec);
      if (this.dwellRemainingSec === 0) {
        this.servedStops.add(targetStop.index);
        this.punctualStopsCount += 1;
        if (this.kneelingActive || this.wheelchairRampOpen) {
          this.kneelingAndRampBonuses += 1;
        }
        const maxCap = this.selectedVehicle === 'solaris_urbino_18_diesel' ? 135 : 85;
        const boardingDelta = Math.round(11 * demandMultiplier);
        this.passengersOnboard = Math.max(10, Math.min(maxCap, this.passengersOnboard + boardingDelta));
        this.totalPassengersCarried += Math.max(6, Math.round(14 * demandMultiplier));

        const reachedTerminal =
          (dir === 1 && targetStop.index === stops.length - 1) ||
          (dir === -1 && targetStop.index === 0);
        if (reachedTerminal) {
          if (this.endlessShift.enabled) {
            this.performEndlessTerminalTurnback(stops);
            return;
          }
          this.phase = 'gameover';
          return;
        }
        this.currentStopIndex = Math.max(0, Math.min(stops.length - 1, this.currentStopIndex + dir));
        this.setBanner(
          `Wymiana pasażerów zakończona. Zamknij drzwi [D], włącz lewy kierunkowskaz [Q] i ruszaj do: ${stops[this.currentStopIndex].namePl}.`,
          `Boarding complete. Close doors [D], signal left [Q] and depart to: ${stops[this.currentStopIndex].nameEn}.`,
        );
      }
    }
  }

  private performEndlessTerminalTurnback(stops: ReturnType<typeof getBusRouteCatalog>['stops']): void {
    const nextDir: 1 | -1 = this.endlessShift.routeDirection === 1 ? -1 : 1;
    const nextHalfTrips = this.endlessShift.completedHalfTrips + 1;
    const nextMult = computeShiftMultiplier(nextHalfTrips);
    const nextClockOffset = this.endlessShift.clockHourOffset + 0.42;
    const dynamicHour = resolveBaseHour(this.timeOfDay) + nextClockOffset;
    const nextTod = resolveTimeOfDayFromHour(dynamicHour);
    this.timeOfDay = nextTod;
    if (nextHalfTrips % 2 === 0 && this.weather === 'clear') {
      this.weather = 'winter_ice';
      this.wipersOn = true;
    }

    const smp = sampleBusRouteSpline(this.kinematics.sM, this.selectedLine);
    const alignedYaw = nextDir === -1 ? smp.yawRad + Math.PI : smp.yawRad;
    this.kinematics = {
      ...this.kinematics,
      speedKmh: 0,
      lateralOffsetM: nextDir === -1 ? -3.0 : 3.05,
      busYawRad: Number(alignedYaw.toFixed(4)),
      trailerYawRad: Number(alignedYaw.toFixed(4)),
      articulationAngleDeg: 0,
    };

    this.servedStops.clear();
    this.servedStops.add(nextDir === -1 ? stops.length - 1 : 0);
    this.announcedStops.clear();
    this.stopBellNotifiedStops.clear();
    this.violatedSignals.clear();
    this.penalizedNzStops.clear();
    this.currentStopIndex = nextDir === -1 ? Math.max(0, stops.length - 2) : Math.min(stops.length - 1, 1);

    this.endlessShift = {
      ...this.endlessShift,
      routeDirection: nextDir,
      completedHalfTrips: nextHalfTrips,
      shiftMultiplier: nextMult,
      layoverRemainingSec: 5.0,
      clockHourOffset: Number(nextClockOffset.toFixed(2)),
    };

    const destStop = nextDir === -1 ? stops[0] : stops[stops.length - 1];
    this.setBanner(
      `Półkurs #${nextHalfTrips} ukończony! Postój na pętli (5s) → zmiana kierunku: ${destStop.namePl} (Mnożnik ${nextMult.toFixed(2)}x).`,
      `Half-trip #${nextHalfTrips} completed! Loop layover (5s) → reversing toward: ${destStop.nameEn} (${nextMult.toFixed(2)}x XP).`,
    );
  }

  private stepSignalsAndAiTraffic(prevSM: number, dtSec: number, trafficDensityMult: number): void {
    const signals = evaluateAllRoadSignals(this.elapsedSec, this.selectedLine);
    const dir = this.endlessShift.routeDirection;
    for (const sig of signals) {
      const crossedForward = dir === 1 && prevSM < sig.spec.distanceM && this.kinematics.sM >= sig.spec.distanceM;
      const crossedReverse = dir === -1 && prevSM > sig.spec.distanceM && this.kinematics.sM <= sig.spec.distanceM;
      if (crossedForward || crossedReverse) {
        if (sig.phase === 'red' && !sig.s2ArrowActive && !this.violatedSignals.has(sig.spec.id)) {
          this.violatedSignals.add(sig.spec.id);
          this.trafficLightViolations += 1;
          this.setBanner(
            `MANDAT MZA! Przejazd na czerwonym świetle na: ${sig.spec.intersectionPl}!`,
            `TRAFFIC LIGHT VIOLATION! Passed red light at: ${sig.spec.intersectionEn}!`,
          );
        }
      }
    }

    const aiStep = stepBusAiTrafficAndPedestrians(
      this.aiVehicles,
      this.aiPedestrians,
      this.kinematics.sM,
      this.kinematics.lateralOffsetM,
      this.turnSignal,
      signals,
      dtSec,
      this.selectedLine,
      trafficDensityMult,
    );
    this.aiVehicles = aiStep.vehicles;
    this.aiPedestrians = aiStep.pedestrians;
    if (aiStep.blinkerYieldTriggered) {
      this.blinkerMergeBonuses += 1;
      this.setBanner(
        'Kierunkowskaz [Q] przy wyjeździe z zatoczki — kierowca AI ustąpił pierwszeństwa! (+XP)',
        'Left blinker [Q] out of stop bay — AI vehicle yielded right of way! (+XP)',
      );
    }
  }

  private triggerPa(pl: string, en: string): void {
    this.paId += 1;
    this.paTextPl = pl;
    this.paTextEn = en;
  }

  private setBanner(pl: string, en: string): void {
    this.statusBannerPl = pl;
    this.statusBannerEn = en;
    this.bannerTimerSec = 5.5;
  }

  public getSnapshot(): IBusSimulationSnapshot {
    const stops = getBusRouteCatalog(this.selectedLine).stops;
    const dir = this.endlessShift.routeDirection;
    const projection = evaluateBusProjection(
      this.kinematics.sM,
      this.kinematics.lateralOffsetM,
      this.kinematics.busYawRad,
      this.selectedLine,
      dir,
    );
    const isDiesel =
      this.selectedVehicle === 'solaris_urbino_18_diesel' || this.selectedVehicle === 'ikarus_280';
    const smp = projection.sample;
    const cosY = Math.cos(smp.yawRad);
    const sinY = Math.sin(smp.yawRad);
    const worldX = Number((smp.x + cosY * this.kinematics.lateralOffsetM).toFixed(2));
    const worldY = Number(
      (smp.y - this.kinematics.kneelingOffsetM * 0.5 + (this.kinematics.curbSuspensionOffsetM ?? 0)).toFixed(3),
    );
    const worldZ = Number((smp.z - sinY * this.kinematics.lateralOffsetM).toFixed(2));
    const busRollRad = Number(
      (this.kinematics.kneelingOffsetM * 0.42 - (this.kinematics.curbSuspensionOffsetM ?? 0) * 0.55).toFixed(4),
    );

    const nextStop = stops[Math.max(0, Math.min(this.currentStopIndex, stops.length - 1))];
    const distanceToNextStopM = Number(((nextStop.distanceM - this.kinematics.sM) * dir).toFixed(1));
    const canBoardAtStop = Math.abs(distanceToNextStopM) <= 9.0 && Math.abs(this.kinematics.speedKmh) < 0.8;
    const onDemandState = resolveCurrentOnDemandState(nextStop, distanceToNextStopM, this.onDemandRequests);
    const trafficSignals = evaluateAllRoadSignals(this.elapsedSec, this.selectedLine);
    const nextTrafficSignal = findNextRoadSignal(this.kinematics.sM, trafficSignals, dir);
    const activeChargerZone =
      this.selectedVehicle === 'solaris_urbino_12_electric'
        ? findActiveChargerZone(this.kinematics.sM, this.kinematics.lateralOffsetM, this.selectedLine)
        : null;
    const activeDieselStation = isDiesel
      ? findActiveDieselStationZone(this.kinematics.sM, this.kinematics.lateralOffsetM)
      : null;

    const baseHour = resolveBaseHour(this.timeOfDay) + this.endlessShift.clockHourOffset;
    const rushHour = computeRushHourProfile(baseHour + this.elapsedSec / 3600);
    const cobbleRumbleLevel =
      smp.surfaceType === 'royal_route_cobble' ? Math.min(1, Math.abs(this.kinematics.speedKmh) / 32) : 0;

    const driverCard =
      this.phase === 'gameover'
        ? buildBusDriverCardReport({
            curbDistanceSamplesM: this.curbSamplesM,
            punctualStopsCount: this.punctualStopsCount,
            stopsServedCount: this.servedStops.size,
            kneelingAndRampBonusCount: this.kneelingAndRampBonuses,
            trafficLightViolations: this.trafficLightViolations,
            onDemandMistakes: this.onDemandMistakes,
            blinkerMergeBonuses: this.blinkerMergeBonuses,
            ecoRegenKwh: this.kinematics.ecoRegenKwh,
            finalSocPct: isDiesel ? this.kinematics.dieselFuelPct : this.kinematics.batterySocPct,
            distanceKm: Math.max(0.1, this.totalDistanceTraveledM / 1000),
            passengerComfortPct: this.cabinEnv.passengerComfortPct,
            emergencyYieldBonuses: this.cityEvents.emergencyYieldBonuses,
            emergencyYieldViolations: this.cityEvents.emergencyYieldViolations,
            nrInterventionsCompleted: this.cityEvents.nrInterventionsCompleted,
            completedHalfTrips: this.endlessShift.completedHalfTrips,
            shiftMultiplier: this.endlessShift.shiftMultiplier,
            isHighFloorIkarus: this.selectedVehicle === 'ikarus_280',
            smoothGearShiftsCount: this.smoothGearShiftsCount,
            harshGearShiftsCount: this.harshGearShiftsCount,
          })
        : null;

    return {
      phase: this.phase,
      selectedVehicle: this.selectedVehicle,
      selectedLine: this.selectedLine,
      startMode: this.startMode,
      engineRunning: this.engineRunning,
      depotBarrierOpenRatio: this.depotBarrierOpenRatio,
      cameraMode: this.cameraMode,
      weather: this.weather,
      timeOfDay: this.timeOfDay,
      elapsedSec: Number(this.elapsedSec.toFixed(2)),
      clockLabel: formatClock(baseHour, this.elapsedSec),
      sM: this.kinematics.sM,
      lateralOffsetM: this.kinematics.lateralOffsetM,
      worldX,
      worldY,
      worldZ,
      busYawRad: this.kinematics.busYawRad,
      trailerYawRad: this.kinematics.trailerYawRad,
      articulationAngleDeg: this.kinematics.articulationAngleDeg,
      antiJackknifeActive: this.kinematics.antiJackknifeActive,
      busPitchRad: smp.pitchRad * dir,
      busRollRad,
      speedKmh: this.kinematics.speedKmh,
      accelerationMs2: this.kinematics.accelerationMs2,
      throttleInput: this.throttleInput,
      brakeInput: this.brakeInput,
      absActive: this.kinematics.absActive,
      retarderStage: this.retarderStage,
      steeringWheelDeg: this.kinematics.steeringWheelDeg,
      frontWheelAngleRad: this.kinematics.frontWheelAngleRad,
      wheelRotationRad: this.kinematics.wheelRotationRad,
      rearAxleCutInM: this.kinematics.rearAxleCutInM,
      gear: this.gear,
      zfGear: this.kinematics.zfGear,
      ikarusGear: this.ikarusGear,
      ikarusGearboxMode: this.ikarusGearboxMode,
      curbImpactActive: Boolean(this.kinematics.curbImpactActive),
      engineRpm: this.kinematics.engineRpm,
      dieselFuelPct: this.kinematics.dieselFuelPct,
      coolantTempC: this.kinematics.coolantTempC,
      activeDieselStation,
      dieselRefuelingActive: this.kinematics.dieselRefuelingActive,
      parkingBrake: this.parkingBrake,
      airPressureBar: this.kinematics.airPressureBar,
      batterySocPct: this.kinematics.batterySocPct,
      estimatedRangeKm: isDiesel
        ? Math.round(this.kinematics.dieselFuelPct * 4.2)
        : Math.round(this.kinematics.batterySocPct * 2.4),
      powerKw: this.kinematics.powerKw,
      ecoRegenKwh: this.kinematics.ecoRegenKwh,
      roofPantographUp: this.roofPantographUp,
      activeChargerZone,
      fastChargingActive: this.kinematics.fastChargingActive,
      kneelingActive: this.kneelingActive,
      kneelingOffsetM: this.kinematics.kneelingOffsetM,
      wheelchairRampOpen: this.wheelchairRampOpen,
      doors: this.doors,
      turnSignal: this.turnSignal,
      headlightMode: this.headlightMode,
      wipersOn: this.wipersOn,
      hornActive: this.hornActive,
      currentStopIndex: this.currentStopIndex,
      nextStop,
      distanceToNextStopM,
      dwellRemainingSec: Number(this.dwellRemainingSec.toFixed(1)),
      canBoardAtStop,
      onDemandState,
      passengersOnboard: this.passengersOnboard,
      totalPassengersCarried: this.totalPassengersCarried,
      projection,
      splineSample: smp,
      trafficSignals,
      nextTrafficSignal,
      aiVehicles: this.aiVehicles,
      aiPedestrians: this.aiPedestrians,
      statusBannerPl: this.statusBannerPl,
      statusBannerEn: this.statusBannerEn,
      walkAround: this.walkAround,
      audioEvents: {
        hornActive: this.hornActive,
        hornPulse: this.hornPulsePending,
        reverseBeeperActive: this.gear === 'R' && !this.parkingBrake,
        blinkerTickActive: this.turnSignal !== 'off',
        kneelingHissPulse: this.kneelingHissPending,
        doorWarningBeepPulse: this.doorBeepPending,
        stopRequestBellPulse: this.stopBellPulsePending,
        zfGearShiftPulse: this.kinematics.zfGearShiftPulse,
        antiJackknifeAlarmActive: this.kinematics.antiJackknifeActive,
        chargerFanActive: this.kinematics.fastChargingActive || this.kinematics.dieselRefuelingActive,
        cobbleRumbleLevel: Number(cobbleRumbleLevel.toFixed(2)),
        paAnnouncementId: this.paId,
        paAnnouncementTextPl: this.paTextPl,
        paAnnouncementTextEn: this.paTextEn,
        radioSquelchPulse: this.radioSquelchPulsePending,
        sirenAudioActive: this.cityEvents.activeKind === 'emergency_vehicle',
        sirenKind: this.cityEvents.emergencyVehicleKind,
        absPulse: this.kinematics.absPulse,
        defoggerFanActive: this.cabinEnv.defoggerOn && this.engineRunning,
        curbBumpPulse: Boolean(this.kinematics.curbImpactPulse),
        ikarusShiftPulse: this.ikarusShiftPulsePending,
        ikarusShiftGrind: this.ikarusShiftGrindPending,
        ztmValidatorPulse: this.ztmValidatorPulsePending,
        passengerStopPulse: this.passengerStopPulsePending,
        nightCentralAmbientActive: this.selectedLine === 'N37' && this.nightGathering.playerInGatheringBay,
      },
      driverCard,
      eventFrequency: this.eventFrequency,
      cabinEnv: this.cabinEnv,
      cityEvents: this.cityEvents,
      endlessShift: this.endlessShift,
      rushHour,
      nightGathering: this.nightGathering,
      academyTrial: this.academyTrial,
      passengerMode: this.passengerMode,
    };
  }
}
