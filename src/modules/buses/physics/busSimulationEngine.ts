import {
  evaluateAllRoadSignals,
  evaluateBusProjection,
  findActiveChargerZone,
  findActiveDieselStationZone,
  findNextRoadSignal,
  getBusRouteCatalog,
  R1_WORONICZA_BARRIER_GATE_M,
  sampleBusRouteSpline,
  type BusLineId,
  type BusStartMode,
  type BusVehicleId,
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
  private currentStopIndex = 1;
  private servedStops = new Set<number>([0]);
  private announcedStops = new Set<number>();
  private stopBellNotifiedStops = new Set<number>();
  private dwellRemainingSec = 0;
  private passengersOnboard = 28;
  private totalPassengersCarried = 28;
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

  public startCourse(opts?: {
    readonly vehicleId?: BusVehicleId;
    readonly lineId?: BusLineId;
    readonly startMode?: BusStartMode;
    readonly weather?: BusWeatherMode;
    readonly timeOfDay?: BusTimeOfDay;
  }): void {
    if (opts?.vehicleId) this.selectedVehicle = opts.vehicleId;
    if (opts?.lineId) this.selectedLine = opts.lineId;
    if (opts?.startMode) this.startMode = opts.startMode;
    if (opts?.weather) this.weather = opts.weather;
    if (opts?.timeOfDay) this.timeOfDay = opts.timeOfDay;

    const catalog = getBusRouteCatalog(this.selectedLine);
    const isColdDark = this.startMode === 'depot_r1_cold_dark';
    const startSM = isColdDark ? 26 : catalog.stops[0].distanceM;
    const startSample = sampleBusRouteSpline(startSM, this.selectedLine);

    this.phase = 'playing';
    this.cameraMode = 'cab';
    this.elapsedSec = 0;
    this.engineRunning = !isColdDark;
    this.depotBarrierOpenRatio = isColdDark ? 0 : 1;
    this.kinematics = {
      sM: startSM,
      lateralOffsetM: isColdDark ? 2.95 : 3.05,
      busYawRad: startSample.yawRad,
      trailerYawRad: startSample.yawRad,
      articulationAngleDeg: 0,
      antiJackknifeActive: false,
      speedKmh: 0,
      accelerationMs2: 0,
      frontWheelAngleRad: 0,
      steeringWheelDeg: 0,
      wheelRotationRad: 0,
      rearAxleCutInM: 0,
      zfGear: 1,
      zfGearShiftPulse: false,
      engineRpm: isColdDark ? 0 : 650,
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
    this.parkingBrake = isColdDark;
    this.roofPantographUp = false;
    this.kneelingActive = false;
    this.wheelchairRampOpen = false;
    this.doors = {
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
    this.turnSignal = 'off';
    this.wipersOn = this.weather === 'rain';
    this.currentStopIndex = isColdDark ? 0 : 1;
    this.servedStops = new Set<number>(isColdDark ? [] : [0]);
    this.announcedStops.clear();
    this.stopBellNotifiedStops.clear();
    this.dwellRemainingSec = 0;
    this.passengersOnboard = isColdDark ? 0 : this.selectedVehicle === 'solaris_urbino_18_diesel' ? 54 : 32;
    this.totalPassengersCarried = this.passengersOnboard;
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
    this.walkAround.active = false;

    if (isColdDark) {
      this.setBanner(
        'Zajezdnia MZA R-1 Woronicza (Cold & Dark): Uruchom silnik / zasilanie [G], zatankuj ON, zwolnij hamulec ręczny [Spacja], włącz bieg [D] i wyjedź przez szlaban!',
        'MZA R-1 Woronicza Depot (Cold & Dark): Start engine/power [G], refuel ON diesel, release parking brake [Space], shift to [D] and pull out past the barrier!',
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
        this.selectedVehicle === 'solaris_urbino_18_diesel'
          ? 'Rozrusznik załączony — silnik Euro 6 Diesel pracuje (650 RPM)!'
          : 'Zasilanie 24V i falownik trakcyjny Solaris Urbino 12 Electric gotowe!',
        this.selectedVehicle === 'solaris_urbino_18_diesel'
          ? 'Starter engaged — Euro 6 Diesel engine running (650 RPM)!'
          : '24V power & Solaris Urbino 12 Electric traction inverter ready!',
      );
    } else {
      this.setBanner('Silnik / napęd wyłączony.', 'Engine / drive switched off.');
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
      yawRad: smp.yawRad,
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
    const isUrbino18 = this.selectedVehicle === 'solaris_urbino_18_diesel';
    const anyOpen =
      this.doors.door1Open ||
      this.doors.door2Open ||
      this.doors.door3Open ||
      (isUrbino18 && this.doors.door4Open);
    const next1 = which === 1 ? !this.doors.door1Open : which === 'all' ? !anyOpen : this.doors.door1Open;
    const next2 = which === 2 ? !this.doors.door2Open : which === 'all' ? !anyOpen : this.doors.door2Open;
    const next3 = which === 3 ? !this.doors.door3Open : which === 'all' ? !anyOpen : this.doors.door3Open;
    const next4 =
      !isUrbino18 ? false : which === 4 ? !this.doors.door4Open : which === 'all' ? !anyOpen : this.doors.door4Open;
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
    if (!this.doors.door2Open) {
      this.setBanner('Otwórz 2. drzwi przed wysunięciem rampy dla wózka!', 'Open Door 2 before deploying the wheelchair ramp!');
      return;
    }
    this.wheelchairRampOpen = !this.wheelchairRampOpen;
  }

  public toggleRoofPantograph(): void {
    if (this.selectedVehicle === 'solaris_urbino_18_diesel') {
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
          'Solaris Urbino 18 Diesel tankuje ON na stacji paliw w Zajezdni R-1 Woronicza.',
          'Solaris Urbino 18 Diesel refuels ON at the R-1 Woronicza Depot fuel station.',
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
    if (w === 'rain') this.wipersOn = true;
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

    if (this.phase !== 'playing') return this.getSnapshot();

    this.elapsedSec += dtSec;
    if (this.bannerTimerSec > 0) {
      this.bannerTimerSec = Math.max(0, this.bannerTimerSec - dtSec);
      if (this.bannerTimerSec === 0) {
        this.statusBannerPl = null;
        this.statusBannerEn = null;
      }
    }

    const prevSM = this.kinematics.sM;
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
      parkingBrake: this.parkingBrake,
      roofPantographUp: this.roofPantographUp,
      kneelingActive: this.kneelingActive,
      doors: this.doors,
      weather: this.weather,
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
    const targetBarrier = this.startMode === 'loop_quick' || nearBarrier ? 1 : 0;
    this.depotBarrierOpenRatio = Number(
      (this.depotBarrierOpenRatio + (targetBarrier - this.depotBarrierOpenRatio) * Math.min(1, dtSec * 2.2)).toFixed(3),
    );

    this.stepDoorsAndStopService(dtSec);
    this.stepSignalsAndAiTraffic(prevSM, dtSec);
    return this.getSnapshot();
  }

  private stepDoorsAndStopService(dtSec: number): void {
    const stops = getBusRouteCatalog(this.selectedLine).stops;
    const r1 = this.doors.door1Open ? Math.min(1, this.doors.door1Ratio + dtSec * 1.4) : Math.max(0, this.doors.door1Ratio - dtSec * 1.4);
    const r2 = this.doors.door2Open ? Math.min(1, this.doors.door2Ratio + dtSec * 1.4) : Math.max(0, this.doors.door2Ratio - dtSec * 1.4);
    const r3 = this.doors.door3Open ? Math.min(1, this.doors.door3Ratio + dtSec * 1.4) : Math.max(0, this.doors.door3Ratio - dtSec * 1.4);
    const r4 = this.doors.door4Open ? Math.min(1, this.doors.door4Ratio + dtSec * 1.4) : Math.max(0, this.doors.door4Ratio - dtSec * 1.4);
    this.doors = { ...this.doors, door1Ratio: r1, door2Ratio: r2, door3Ratio: r3, door4Ratio: r4 };

    const targetStop = stops[Math.min(this.currentStopIndex, stops.length - 1)];
    const distM = targetStop.distanceM - this.kinematics.sM;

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
      this.currentStopIndex = Math.min(stops.length - 1, this.currentStopIndex + 1);
      this.setBanner(
        `POMINIĘTO PRZYSTANEK (${targetStop.namePl})! Punkty karne na Karcie Kierowcy MZA.`,
        `MISSED STOP (${targetStop.nameEn})! Penalty applied on MZA Driver Card.`,
      );
      return;
    }

    const canBoard = Math.abs(distM) <= 8.5 && Math.abs(this.kinematics.speedKmh) < 0.8;
    const anyDoorOpen =
      this.doors.door1Open || this.doors.door2Open || this.doors.door3Open || this.doors.door4Open;

    if (canBoard && anyDoorOpen && !this.servedStops.has(targetStop.index)) {
      if (this.dwellRemainingSec <= 0) {
        this.dwellRemainingSec = targetStop.dwellSec;
        const proj = evaluateBusProjection(
          this.kinematics.sM,
          this.kinematics.lateralOffsetM,
          this.kinematics.busYawRad,
          this.selectedLine,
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
        this.passengersOnboard = Math.max(12, Math.min(maxCap, this.passengersOnboard + 11));
        this.totalPassengersCarried += 14;
        if (targetStop.index === stops.length - 1) {
          this.phase = 'gameover';
          return;
        }
        this.currentStopIndex = Math.min(stops.length - 1, this.currentStopIndex + 1);
        this.setBanner(
          `Wymiana pasażerów zakończona. Zamknij drzwi [D], włącz lewy kierunkowskaz [Q] i ruszaj do: ${stops[this.currentStopIndex].namePl}.`,
          `Boarding complete. Close doors [D], signal left [Q] and depart to: ${stops[this.currentStopIndex].nameEn}.`,
        );
      }
    }
  }

  private stepSignalsAndAiTraffic(prevSM: number, dtSec: number): void {
    const signals = evaluateAllRoadSignals(this.elapsedSec, this.selectedLine);
    for (const sig of signals) {
      if (prevSM < sig.spec.distanceM && this.kinematics.sM >= sig.spec.distanceM) {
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
    const projection = evaluateBusProjection(
      this.kinematics.sM,
      this.kinematics.lateralOffsetM,
      this.kinematics.busYawRad,
      this.selectedLine,
    );
    const smp = projection.sample;
    const cosY = Math.cos(smp.yawRad);
    const sinY = Math.sin(smp.yawRad);
    const worldX = Number((smp.x + cosY * this.kinematics.lateralOffsetM).toFixed(2));
    const worldY = Number((smp.y - this.kinematics.kneelingOffsetM * 0.5).toFixed(3));
    const worldZ = Number((smp.z - sinY * this.kinematics.lateralOffsetM).toFixed(2));
    const busRollRad = Number((this.kinematics.kneelingOffsetM * 0.42).toFixed(4));

    const nextStop = stops[Math.min(this.currentStopIndex, stops.length - 1)];
    const distanceToNextStopM = Number((nextStop.distanceM - this.kinematics.sM).toFixed(1));
    const canBoardAtStop = Math.abs(distanceToNextStopM) <= 8.5 && Math.abs(this.kinematics.speedKmh) < 0.8;
    const onDemandState = resolveCurrentOnDemandState(nextStop, distanceToNextStopM, this.onDemandRequests);
    const trafficSignals = evaluateAllRoadSignals(this.elapsedSec, this.selectedLine);
    const nextTrafficSignal = findNextRoadSignal(this.kinematics.sM, trafficSignals);
    const activeChargerZone =
      this.selectedVehicle === 'solaris_urbino_12_electric'
        ? findActiveChargerZone(this.kinematics.sM, this.kinematics.lateralOffsetM, this.selectedLine)
        : null;
    const activeDieselStation =
      this.selectedVehicle === 'solaris_urbino_18_diesel'
        ? findActiveDieselStationZone(this.kinematics.sM, this.kinematics.lateralOffsetM)
        : null;

    const baseHour =
      this.timeOfDay === 'morning' ? 8.0 : this.timeOfDay === 'noon' ? 13.0 : this.timeOfDay === 'sunset' ? 19.5 : 22.75;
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
            finalSocPct:
              this.selectedVehicle === 'solaris_urbino_18_diesel'
                ? this.kinematics.dieselFuelPct
                : this.kinematics.batterySocPct,
            distanceKm: Math.max(0.1, (this.kinematics.sM - stops[0].distanceM) / 1000),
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
      busPitchRad: smp.pitchRad,
      busRollRad,
      speedKmh: this.kinematics.speedKmh,
      accelerationMs2: this.kinematics.accelerationMs2,
      throttleInput: this.throttleInput,
      brakeInput: this.brakeInput,
      retarderStage: this.retarderStage,
      steeringWheelDeg: this.kinematics.steeringWheelDeg,
      frontWheelAngleRad: this.kinematics.frontWheelAngleRad,
      wheelRotationRad: this.kinematics.wheelRotationRad,
      rearAxleCutInM: this.kinematics.rearAxleCutInM,
      gear: this.gear,
      zfGear: this.kinematics.zfGear,
      engineRpm: this.kinematics.engineRpm,
      dieselFuelPct: this.kinematics.dieselFuelPct,
      coolantTempC: this.kinematics.coolantTempC,
      activeDieselStation,
      dieselRefuelingActive: this.kinematics.dieselRefuelingActive,
      parkingBrake: this.parkingBrake,
      airPressureBar: this.kinematics.airPressureBar,
      batterySocPct: this.kinematics.batterySocPct,
      estimatedRangeKm:
        this.selectedVehicle === 'solaris_urbino_18_diesel'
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
      },
      driverCard,
    };
  }
}
