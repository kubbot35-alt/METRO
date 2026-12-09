import { getTramRouteCatalog } from '../routes/line17Catalog';
import { isInsideSectionInsulator, sampleTramRouteSpline } from '../routes/line9SplineMath';
import {
  createInitialTurnoutStates,
  evaluateAllSbSignals,
  findNextSbSignal,
  toggleNearestTurnoutAhead,
} from '../routes/sbSignalSystem';
import type { ITramTurnoutState, TramLineId, TramStartMode, TramVehicleId } from '../routes/tramRouteTypes';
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

function formatClock(baseHour: number, elapsedSec: number): string {
  const t = Math.floor(baseHour * 3600 + elapsedSec);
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
  private elapsedSec = 0;
  private positionM = 80;
  private speedKmh = 0;
  private accelerationMs2 = 0;
  private controllerNotch = 0;
  private contactorNotchStep = 0;
  private depotGateOpenRatio = 1;
  private trackBrakeActive = false;
  private sandingActive = false;
  private wheelSlipActive = false;
  private pantographUp = true;
  private pantographHeightM = 5.35;
  private wsBreakerTripped = false;
  private arcFlashIntensity = 0;
  private doorState: TramDoorState = 'closed';
  private doorOpenRatio = 0;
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
  }
  public setLine(lineId: TramLineId): void { this.setSelectedLine(lineId); }
  public setStartMode(mode: TramStartMode): void { this.startMode = mode; }

  public startCourse(options?: {
    readonly weather?: TramWeatherMode;
    readonly timeOfDay?: TramTimeOfDay;
    readonly vehicleId?: TramVehicleId;
    readonly lineId?: TramLineId;
    readonly startMode?: TramStartMode;
  }): void {
    if (options?.weather) this.weather = options.weather;
    if (options?.timeOfDay) this.timeOfDay = options.timeOfDay;
    if (options?.vehicleId) this.selectedVehicle = options.vehicleId;
    if (options?.lineId) this.selectedLine = options.lineId;
    if (options?.startMode) this.startMode = options.startMode;
    const cat = getTramRouteCatalog(this.selectedLine);
    const coldDark = this.startMode === 'depot_r3_cold_dark';
    this.phase = 'playing';
    this.cameraMode = 'cab';
    this.elapsedSec = 0;
    this.positionM = coldDark ? 28 : cat.stops[0].distanceM;
    this.speedKmh = 0;
    this.accelerationMs2 = 0;
    this.controllerNotch = 0;
    this.contactorNotchStep = 0;
    this.depotGateOpenRatio = coldDark ? 0 : 1;
    this.trackBrakeActive = false;
    this.sandingActive = false;
    this.pantographUp = !coldDark;
    this.pantographHeightM = coldDark ? 3.68 : 5.35;
    this.wsBreakerTripped = false;
    this.doorState = 'closed';
    this.doorOpenRatio = 0;
    this.wipersOn = this.weather === 'rain';
    this.currentStopIndex = coldDark ? 0 : 1;
    this.servedStopIndices = coldDark ? new Set<number>() : new Set<number>([0]);
    this.announcedNextStopIndices.clear();
    this.dwellRemainingSec = 0;
    this.passengersOnboard = coldDark ? 0 : 42;
    this.totalPassengersCarried = coldDark ? 0 : 42;
    this.ecoEnergyUsedKwh = 0;
    this.ecoRegenKwh = 0;
    this.stopPrecisionSamplesM = [];
    this.punctualStopsCount = 1;
    this.sbSignalViolations = 0;
    this.violatedSignalIds.clear();
    this.trackBrakeUses = 0;
    this.bellWarningsIssued = 0;
    this.turnouts = createInitialTurnoutStates(this.selectedLine);
    this.aiVehicles = createInitialAiVehicles();
    this.aiPedestrians = createInitialAiPedestrians();
    this.walkAround.active = false;
    if (coldDark) {
      this.setBanner(
        'ZAJEZDNIA R-3 MOKOTÓW (COLD & DARK): Podnieś pantograf [P], zaczekaj na otwarcie bramy hali i wyjedź na trasę!',
        'R-3 MOKOTÓW DEPOT (COLD & DARK): Raise pantograph [P], wait for the depot gate to open and depart onto the route!',
      );
    } else {
      const dest = cat.stops[cat.stops.length - 1];
      this.triggerPa(
        `Linia ${this.selectedLine}, kierunek: ${dest.namePl}. Następny przystanek: ${cat.stops[1].namePl}.`,
        `Line ${this.selectedLine} towards ${dest.nameEn}. Next stop: ${cat.stops[1].nameEn}.`,
      );
    }
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.speedKmh = 0;
    this.controllerNotch = 0;
    this.bellActive = false;
    this.trackBrakeActive = false;
    this.walkAround.active = false;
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
      this.setBanner('Zatrzymaj tramwaj przed wyjściem na przystanek!', 'Stop the tram before stepping onto the platform!');
      return;
    }
    const nextActive = !this.walkAround.active;
    const smp = sampleTramRouteSpline(this.positionM, this.selectedLine);
    this.walkAround = { active: nextActive, x: smp.x + 2.5, y: smp.y + 1.72, z: smp.z + 2.0, yawRad: smp.yawRad, pitchRad: 0 };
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
    this.controllerNotch = clamped;
    if (clamped >= 0) this.trackBrakeActive = false;
  }
  public adjustControllerNotch(delta: number): void { this.setControllerNotch(this.controllerNotch + delta); }
  public triggerEmergencyTrackBrake(): void {
    if (!this.trackBrakeActive) this.trackBrakeUses += 1;
    this.trackBrakeActive = true;
    this.controllerNotch = -1;
    this.sandingActive = true;
    this.setBanner('HAMULEC SZYNOWY (NAGŁY) AKTYWNY!', 'MAGNETIC TRACK BRAKE ENGAGED!');
  }
  public setBellActive(active: boolean): void {
    if (active && !this.bellActive) this.bellPulsePending = true;
    this.bellActive = active;
  }
  public setSandingActive(active: boolean): void { this.sandingActive = active; }
  public togglePantograph(): void {
    this.pantographUp = !this.pantographUp;
    if (this.pantographUp) this.wsBreakerTripped = false;
  }
  public resetWsBreaker(): void {
    if (this.controllerNotch > 0.05) {
      this.setBanner('Ustaw zadajnik na 0 przed załączeniem wyłącznika szybkiego!', 'Set controller to 0 before resetting the fast breaker!');
      return;
    }
    this.wsBreakerTripped = false;
    this.setBanner('Wyłącznik szybki 600V załączony.', '600V Fast Circuit Breaker closed.');
  }
  public toggleDoors(): void {
    if (this.speedKmh > 2.0) {
      this.setBanner('Nie można otworzyć drzwi w czasie jazdy!', 'Cannot open doors while moving!');
      return;
    }
    if (this.doorState === 'closed' || this.doorState === 'closing') {
      this.doorState = 'opening';
    } else {
      this.doorState = 'closing';
      if (this.selectedVehicle === 'konstal_105na') this.doorBuzzerPending = true;
    }
  }
  public togglePassengerDoorPermit(): void { this.passengerDoorPermit = !this.passengerDoorPermit; }
  public setTurnSignal(sig: TramTurnSignal): void { this.turnSignal = this.turnSignal === sig ? 'off' : sig; }
  public toggleHeadlights(): void {
    this.headlightMode = this.headlightMode === 'off' ? 'low' : this.headlightMode === 'low' ? 'high' : 'off';
  }
  public toggleWipers(): void { this.wipersOn = !this.wipersOn; }
  public switchNearestTurnout(): void {
    const res = toggleNearestTurnoutAhead(this.positionM, this.turnouts);
    this.turnouts = res.updated;
    if (res.toggledId) {
      const sw = this.turnouts.find((t) => t.spec.id === res.toggledId);
      this.setBanner(
        `Przestawiono zwrotnicę: ${sw?.currentDirection === 'loop' ? 'W BOK (PĘTLA)' : 'NA WPROST'}`,
        `Turnout switched: ${sw?.currentDirection === 'loop' ? 'DIVERGING (LOOP)' : 'STRAIGHT'}`,
      );
    }
  }
  public setWeather(w: TramWeatherMode): void { this.weather = w; if (w === 'rain') this.wipersOn = true; }
  public setTimeOfDay(tod: TramTimeOfDay): void { this.timeOfDay = tod; }

  public step(rawDtSec: number): ITramSimulationSnapshot {
    const dtSec = Math.max(0.001, Math.min(0.05, rawDtSec));
    this.bellPulsePending = false;
    this.frogClatterPending = false;
    this.arcSparkPending = false;
    this.contactorClackPending = false;
    this.doorBuzzerPending = false;
    if (this.phase !== 'playing') return this.getSnapshot();

    this.elapsedSec += dtSec;
    if (this.bannerTimerSec > 0) {
      this.bannerTimerSec = Math.max(0, this.bannerTimerSec - dtSec);
      if (this.bannerTimerSec === 0) { this.statusBannerPl = null; this.statusBannerEn = null; }
    }

    const prevPosM = this.positionM;
    const elec = stepTramTractionAndElectrical({
      vehicleId: this.selectedVehicle,
      lineId: this.selectedLine,
      startMode: this.startMode,
      positionM: this.positionM,
      speedKmh: this.speedKmh,
      controllerNotch: this.controllerNotch,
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
      dtSec,
    });
    this.positionM = elec.positionM;
    this.speedKmh = elec.speedKmh;
    this.accelerationMs2 = elec.accelerationMs2;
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

    this.stepDoorsStopsAndSignals(prevPosM, dtSec);
    return this.getSnapshot();
  }

  private stepDoorsStopsAndSignals(prevPosM: number, dtSec: number): void {
    const doorRate = this.selectedVehicle === 'konstal_105na' ? 1.55 : 1.2;
    if (this.doorState === 'opening') {
      this.doorOpenRatio = Math.min(1, this.doorOpenRatio + dtSec * doorRate);
      if (this.doorOpenRatio >= 1) this.doorState = 'open';
    } else if (this.doorState === 'closing') {
      this.doorOpenRatio = Math.max(0, this.doorOpenRatio - dtSec * doorRate);
      if (this.doorOpenRatio <= 0) this.doorState = 'closed';
    }

    const stops = getTramRouteCatalog(this.selectedLine).stops;
    const targetStop = stops[Math.min(this.currentStopIndex, stops.length - 1)];
    const distM = targetStop.distanceM - this.positionM;

    if (distM <= 120 && distM > 25 && !this.announcedNextStopIndices.has(targetStop.index)) {
      this.announcedNextStopIndices.add(targetStop.index);
      this.triggerPa(`Następny przystanek: ${targetStop.namePl}.`, `Next stop: ${targetStop.nameEn}.`);
    }

    if (Math.abs(distM) <= 7.5 && this.speedKmh < 0.8 && this.doorState === 'open' && !this.servedStopIndices.has(targetStop.index)) {
      if (this.dwellRemainingSec <= 0) {
        this.dwellRemainingSec = targetStop.dwellSec;
        this.stopPrecisionSamplesM.push(Math.abs(distM));
        this.triggerPa(`Przystanek: ${targetStop.namePl}.`, `Stop: ${targetStop.nameEn}.`);
      }
      this.dwellRemainingSec = Math.max(0, this.dwellRemainingSec - dtSec);
      if (this.dwellRemainingSec === 0) {
        this.servedStopIndices.add(targetStop.index);
        this.passengersOnboard = Math.max(15, Math.min(165, this.passengersOnboard + 14));
        this.totalPassengersCarried += 18;
        if (targetStop.index === stops.length - 1) { this.phase = 'gameover'; return; }
        this.currentStopIndex = Math.min(stops.length - 1, this.currentStopIndex + 1);
        this.setBanner(
          `Wymiana pasażerów zakończona. Zamknij drzwi [D] i ruszaj do: ${stops[this.currentStopIndex].namePl}.`,
          `Boarding complete. Close doors [D] and depart to: ${stops[this.currentStopIndex].nameEn}.`,
        );
      }
    }

    const signals = evaluateAllSbSignals(this.elapsedSec, this.selectedLine);
    for (const sig of signals) {
      if (prevPosM < sig.spec.distanceM && this.positionM >= sig.spec.distanceM) {
        this.frogClatterPending = true;
        if (sig.aspect === 'stop' && !this.violatedSignalIds.has(sig.spec.id)) {
          this.violatedSignalIds.add(sig.spec.id);
          this.sbSignalViolations += 1;
          this.setBanner(`MANDAT SB! Przejazd na sygnał STÓJ na: ${sig.spec.junctionNamePl}!`, `SB SIGNAL VIOLATION at: ${sig.spec.junctionNameEn}!`);
        }
      }
    }

    const trafficStep = stepAiTrafficAndPedestrians(this.aiVehicles, this.aiPedestrians, this.positionM, this.bellActive, signals, dtSec);
    this.aiVehicles = trafficStep.vehicles;
    this.aiPedestrians = trafficStep.pedestrians;
    if (trafficStep.bellClearedHazard) {
      this.bellWarningsIssued += 1;
      this.setBanner('Dzwonek ostrzegawczy [B/Spacja] zadziałał — tor wolny! (+XP)', 'Tram bell warning [B/Space] cleared the track! (+XP)');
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
    const splineSample = sampleTramRouteSpline(this.positionM, this.selectedLine);
    const articulatedSections = computeArticulatedSectionPoses(this.positionM, this.selectedVehicle, this.selectedLine);
    const flangeSquealLevel = computeFlangeSquealLevel(this.speedKmh, splineSample.curvature, articulatedSections, this.selectedVehicle);
    const sbSignals = evaluateAllSbSignals(this.elapsedSec, this.selectedLine);
    const nextSbSignal = findNextSbSignal(this.positionM, sbSignals);
    const nextStop = stops[Math.min(this.currentStopIndex, stops.length - 1)];
    const distanceToNextStopM = Number((nextStop.distanceM - this.positionM).toFixed(1));
    const inSectionInsulator = isInsideSectionInsulator(this.positionM, this.selectedLine);
    const has600v = this.pantographUp && !this.wsBreakerTripped && !inSectionInsulator;
    const baseHour = this.timeOfDay === 'morning' ? 7.5 : this.timeOfDay === 'noon' ? 12.25 : this.timeOfDay === 'sunset' ? 19.25 : 22.5;
    const driverCard = this.phase === 'gameover'
      ? buildTramDriverCardReport({
          stopPrecisionSamplesM: this.stopPrecisionSamplesM,
          punctualStopsCount: this.punctualStopsCount,
          stopsServedCount: this.servedStopIndices.size,
          sbSignalViolations: this.sbSignalViolations,
          trackBrakeUses: this.trackBrakeUses,
          bellWarningsIssued: this.bellWarningsIssued,
          ecoRegenKwh: this.ecoRegenKwh,
          distanceKm: Math.max(0.1, (this.positionM - stops[0].distanceM) / 1000),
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
      clockLabel: formatClock(baseHour, this.elapsedSec),
      positionM: Number(this.positionM.toFixed(2)),
      speedKmh: this.speedKmh,
      accelerationMs2: this.accelerationMs2,
      controllerNotch: this.controllerNotch,
      contactorNotchStep: this.contactorNotchStep,
      depotGateOpenRatio: this.depotGateOpenRatio,
      trackBrakeActive: this.trackBrakeActive,
      sandingActive: this.sandingActive,
      wheelSlipActive: this.wheelSlipActive,
      pantographUp: this.pantographUp,
      pantographHeightM: Number(this.pantographHeightM.toFixed(2)),
      lineVoltageV: has600v ? Math.round(595 - Math.max(0, this.controllerNotch) * 28) : 0,
      tractionCurrentA: has600v ? Math.round(this.controllerNotch * (this.selectedVehicle === 'konstal_105na' ? 540 : 480)) : 0,
      wsBreakerTripped: this.wsBreakerTripped,
      inSectionInsulator,
      arcFlashIntensity: Number(this.arcFlashIntensity.toFixed(2)),
      doorState: this.doorState,
      doorOpenRatio: Number(this.doorOpenRatio.toFixed(2)),
      passengerDoorPermit: this.passengerDoorPermit,
      turnSignal: this.turnSignal,
      headlightMode: this.headlightMode,
      wipersOn: this.wipersOn,
      bellActive: this.bellActive,
      currentStopIndex: this.currentStopIndex,
      nextStop,
      distanceToNextStopM,
      dwellRemainingSec: Number(this.dwellRemainingSec.toFixed(1)),
      canBoardAtStop: Math.abs(distanceToNextStopM) <= 7.5 && this.speedKmh < 0.8,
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
      hazardAheadAlertPl: null,
      hazardAheadAlertEn: null,
      statusBannerPl: this.statusBannerPl,
      statusBannerEn: this.statusBannerEn,
      walkAround: this.walkAround,
      audioEvents: {
        bellPulse: this.bellPulsePending,
        bellContinuous: this.bellActive,
        sandingActive: this.sandingActive,
        trackBrakeActive: this.trackBrakeActive,
        frogClatterPulse: this.frogClatterPending,
        arcSparkPulse: this.arcSparkPending,
        contactorClackPulse: this.contactorClackPending,
        doorBuzzerPulse: this.doorBuzzerPending,
        converterHumActive: this.selectedVehicle === 'konstal_105na' && has600v,
        flangeSquealLevel,
        paAnnouncementId: this.paAnnouncementId,
        paAnnouncementTextPl: this.paTextPl,
        paAnnouncementTextEn: this.paTextEn,
      },
      driverCard,
    };
  }
}
