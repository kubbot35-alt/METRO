import type { DoorState, TrainModelId } from './types';

export const TCMS_PROCEDURE_BONUS_PTS = 150;
export const TCMS_CAR_COUNT = 6;
export const TCMS_BRAKE_ISOLATED_LIMIT_KMH = 45;

export type TcmsCarDoorStatus = 'closed' | 'open' | 'fault' | 'isolated';
export type TcmsCarIsolationKind = 'traction' | 'doors' | 'brake';
export type TcmsFaultKind =
  | 'none'
  | 'inverter_overheat'
  | 'car3_door_lock'
  | 'pressure_drop'
  | 'aux_converter'
  | 'ca_shp_lockout'
  | 'persistent_traction_short'
  | 'mechanical_door_jam'
  | 'brake_disc_overheat';
export type TcmsResolutionAction = 'reset' | 'isolate';

export interface ITcmsCarDiagnostic {
  readonly carNumber: number;
  readonly isMotorCar: boolean;
  readonly doorStatus: TcmsCarDoorStatus;
  readonly inverterTempC: number;
  readonly brakeCylinderBar: number;
  readonly brakeDiscTempC: number;
  readonly faultActive: boolean;
  readonly isolated: boolean;
  readonly tractionIsolated: boolean;
  readonly doorsIsolated: boolean;
  readonly brakeIsolated: boolean;
  readonly persistentTractionShort: boolean;
  readonly mechanicalDoorJam: boolean;
  readonly brakeOverheated: boolean;
}

export interface ITcmsState {
  readonly cars: readonly ITcmsCarDiagnostic[];
  readonly lineVoltageV: number;
  readonly mainPipePressureBar: number;
  readonly meanInverterTempC: number;
  readonly activeFault: TcmsFaultKind;
  readonly faultCarNumber: number | null;
  readonly faultTitlePl: string;
  readonly faultTitleEn: string;
  readonly faultHintPl: string;
  readonly faultHintEn: string;
  readonly recommendedAction: TcmsResolutionAction;
  readonly resolvedFaultsCount: number;
  readonly tractionLimitMultiplier: number;
  readonly activeTractionCarsCount: number;
  readonly isolatedDoorCars: readonly number[];
  readonly isolatedBrakeCars: readonly number[];
  readonly brakeIsolationSpeedLimitKmh: number | null;
  readonly motorCurrentA?: number;
  readonly motorRpmSpikePct?: number;
  readonly axleSlipActive?: boolean;
  readonly wspActive?: boolean;
  readonly wsBreakerTripped?: boolean;
  readonly photocellBlocked?: boolean;
}

export interface ITcmsStepContext {
  readonly enabled: boolean;
  readonly trainModelId: TrainModelId;
  readonly speedKmh: number;
  readonly throttle: number;
  readonly serviceBrake: number;
  readonly emergencyBrake: boolean;
  readonly doorState: DoorState;
  readonly doorFaultActive: boolean;
  readonly doorFaultCarNumber?: number | null;
  readonly photocellBlocked?: boolean;
  readonly powerOutageActive: boolean;
  readonly deadZoneVoltageV?: number;
  readonly wsBreakerTripped?: boolean;
  readonly dtSec: number;
  readonly faultChanceMultiplier?: number;
  readonly wheelSlipKind?: 'none' | 'slip' | 'slide';
  readonly wheelSlipIntensity?: number;
}

export interface ITcmsStepOutcome {
  readonly state: ITcmsState;
  readonly faultTriggeredNow: boolean;
}

export interface ITcmsResolveOutcome {
  readonly resolved: boolean;
  readonly bonusPoints: number;
  readonly clearedDoorFault: boolean;
  readonly clearedCaShpLockout?: boolean;
  readonly messagePl: string;
  readonly messageEn: string;
}

export interface ITcmsCarIsolationOutcome {
  readonly changed: boolean;
  readonly carNumber: number;
  readonly kind: TcmsCarIsolationKind;
  readonly nowIsolated: boolean;
  readonly faultCleared: boolean;
  readonly bonusPoints: number;
  readonly messagePl: string;
  readonly messageEn: string;
}

export interface ITcmsSystem {
  getState(): ITcmsState;
  reset(): void;
  step(ctx: ITcmsStepContext): ITcmsStepOutcome;
  resolveActiveFault(action: TcmsResolutionAction): ITcmsResolveOutcome;
  toggleCarIsolation(carNumber: number, kind: TcmsCarIsolationKind): ITcmsCarIsolationOutcome;
  forceTriggerFault(kind?: TcmsFaultKind, carNumber?: number): boolean;
  clearDoorLockFault?(): boolean;
}

interface IFaultSpec {
  readonly carNumber: number;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly hintPl: string;
  readonly hintEn: string;
  readonly recommended: TcmsResolutionAction;
}

const FAULT_SPECS: Readonly<Record<Exclude<TcmsFaultKind, 'none'>, IFaultSpec>> = {
  inverter_overheat: {
    carNumber: 2,
    titlePl: 'USTERKA TCMS: Przegrzanie falownika trakcyjnego (Wagon #2 · 98°C)',
    titleEn: 'TCMS FAULT: Traction inverter overheat (Car #2 · 98°C)',
    hintPl: 'Otwórz TCMS [T], kliknij Wagon #2 i odizoluj napęd lub wykonaj RESET SYSTEMU',
    hintEn: 'Open TCMS [T], click Car #2 to isolate traction or click SYSTEM RESET',
    recommended: 'reset',
  },
  car3_door_lock: {
    carNumber: 3,
    titlePl: 'USTERKA TCMS: Blokada rygla drzwi (Wagon #3)',
    titleEn: 'TCMS FAULT: Door lock sensor fault (Car #3)',
    hintPl: 'Otwórz TCMS [T] i zablokuj drzwi Wagonu #3 (naklejka NIECZYNNE) lub użyj RESET',
    hintEn: 'Open TCMS [T] and lock out Car #3 doors (OUT OF ORDER decal) or RESET',
    recommended: 'isolate',
  },
  pressure_drop: {
    carNumber: 5,
    titlePl: 'USTERKA TCMS: Spadek ciśnienia w przewodzie głównym (Wagon #5 · 3.4 bar)',
    titleEn: 'TCMS FAULT: Main brake pipe pressure drop (Car #5 · 3.4 bar)',
    hintPl: 'Otwórz TCMS [T] i kliknij RESET SYSTEMU sprężarki',
    hintEn: 'Open TCMS [T] and click compressor SYSTEM RESET',
    recommended: 'reset',
  },
  aux_converter: {
    carNumber: 4,
    titlePl: 'USTERKA TCMS: Przeciążenie przetwornicy pomocniczej (Wagon #4)',
    titleEn: 'TCMS FAULT: Auxiliary converter overload (Car #4)',
    hintPl: 'Otwórz TCMS [T] i kliknij IZOLUJ USTERKĘ lub RESET SYSTEMU',
    hintEn: 'Open TCMS [T] and click ISOLATE FAULT or SYSTEM RESET',
    recommended: 'isolate',
  },
  ca_shp_lockout: {
    carNumber: 1,
    titlePl: 'BLOKADA CA/SHP: Hamowanie awaryjne — wymagany RESET TCMS [T] po zatrzymaniu!',
    titleEn: 'CA/SHP LOCKOUT: Emergency stop — TCMS SYSTEM RESET [T] required to unlock traction!',
    hintPl: 'Zatrzymaj skład, otwórz TCMS [T] i kliknij RESET SYSTEMU, aby odblokować jazdę',
    hintEn: 'Come to a full stop, open TCMS [T], and click SYSTEM RESET to unlock traction',
    recommended: 'reset',
  },
  persistent_traction_short: {
    carNumber: 2,
    titlePl: 'TRWAŁE ZWARCIE TRAKCJI (Wagon #2) — bezpiecznik MCB-1 nie pomaga!',
    titleEn: 'PERSISTENT TRACTION SHORT (Car #2) — MCB-1 reset will not clear!',
    hintPl: 'Otwórz TCMS [T] → wybierz Wagon #2 → kliknij IZOLUJ NAPĘD (jazda na 5/6 mocy)',
    hintEn: 'Open TCMS [T] → select Car #2 → click ISOLATE TRACTION (continue on 5/6 power)',
    recommended: 'isolate',
  },
  mechanical_door_jam: {
    carNumber: 3,
    titlePl: 'ZACIĘCIE MECHANICZNE DRZWI (Wagon #3) — wymagana blokada serwisowa!',
    titleEn: 'MECHANICAL DOOR JAM (Car #3) — service door lockout required!',
    hintPl: 'Otwórz TCMS [T] → wybierz Wagon #3 → kliknij BLOKADA DRZWI (naklejka NIECZYNNE)',
    hintEn: 'Open TCMS [T] → select Car #3 → click LOCK OUT DOORS (OUT OF ORDER sticker)',
    recommended: 'isolate',
  },
  brake_disc_overheat: {
    carNumber: 4,
    titlePl: 'ZAKLESZCZENIE I PRZEGRZANIE TARCZ HAMULCA (Wagon #4 · 365°C)!',
    titleEn: 'LOCKED & OVERHEATED BRAKE DISCS (Car #4 · 365°C)!',
    hintPl: 'Otwórz TCMS [T] → wybierz Wagon #4 → kliknij IZOLUJ HAMULEC WÓZKA (zjazd ≤ 45 km/h)',
    hintEn: 'Open TCMS [T] → select Car #4 → click ISOLATE BOGIE BRAKE (limp ≤ 45 km/h)',
    recommended: 'isolate',
  },
};

interface IMutableCarIsolation {
  tractionIsolated: boolean;
  doorsIsolated: boolean;
  brakeIsolated: boolean;
}

export class TcmsSystem implements ITcmsSystem {
  private activeFault: TcmsFaultKind = 'none';
  private customFaultCarNumber: number | null = null;
  private isolatedCarNumber: number | null = null;
  private carIsolations: IMutableCarIsolation[] = this.createEmptyIsolations();
  private resolvedFaultsCount = 0;
  private thermalLoadC = 48;
  private faultCooldownSec = 42;
  private faultCycleIdx = 0;
  private lastCtx: ITcmsStepContext = {
    enabled: true,
    trainModelId: 'inspiro',
    speedKmh: 0,
    throttle: 0,
    serviceBrake: 0,
    emergencyBrake: false,
    doorState: 'closed',
    doorFaultActive: false,
    powerOutageActive: false,
    dtSec: 0,
  };

  public constructor(private readonly rng: () => number = Math.random) {}

  private createEmptyIsolations(): IMutableCarIsolation[] {
    return Array.from({ length: TCMS_CAR_COUNT }, () => ({
      tractionIsolated: false,
      doorsIsolated: false,
      brakeIsolated: false,
    }));
  }

  public reset(): void {
    this.activeFault = 'none';
    this.customFaultCarNumber = null;
    this.isolatedCarNumber = null;
    this.carIsolations = this.createEmptyIsolations();
    this.resolvedFaultsCount = 0;
    this.thermalLoadC = 48;
    this.faultCooldownSec = 42;
  }

  public forceTriggerFault(kind?: TcmsFaultKind, carNumber?: number): boolean {
    const seq: readonly Exclude<TcmsFaultKind, 'none'>[] = [
      'persistent_traction_short',
      'mechanical_door_jam',
      'brake_disc_overheat',
      'inverter_overheat',
      'car3_door_lock',
      'pressure_drop',
      'aux_converter',
    ];
    this.activeFault = kind && kind !== 'none' ? kind : seq[this.faultCycleIdx % seq.length];
    this.customFaultCarNumber =
      carNumber && carNumber >= 1 && carNumber <= TCMS_CAR_COUNT ? carNumber : null;
    this.faultCycleIdx += 1;
    this.isolatedCarNumber = null;
    return true;
  }

  public step(ctx: ITcmsStepContext): ITcmsStepOutcome {
    this.lastCtx = ctx;
    const dt = Math.max(0, Math.min(ctx.dtSec, 0.25));
    const heatTarget = 46 + ctx.throttle * 22 + (ctx.speedKmh / 90) * 8;
    this.thermalLoadC += (heatTarget - this.thermalLoadC) * Math.min(1, dt * 0.45);
    const faultTriggeredNow = this.evaluateFaultTriggers(ctx, dt);
    return { state: this.getState(), faultTriggeredNow };
  }

  public toggleCarIsolation(carNumber: number, kind: TcmsCarIsolationKind): ITcmsCarIsolationOutcome {
    const idx = carNumber - 1;
    const slot = this.carIsolations[idx];
    if (!slot) {
      return {
        changed: false,
        carNumber,
        kind,
        nowIsolated: false,
        faultCleared: false,
        bonusPoints: 0,
        messagePl: '',
        messageEn: '',
      };
    }

    let nowIsolated = false;
    if (kind === 'traction') {
      slot.tractionIsolated = !slot.tractionIsolated;
      nowIsolated = slot.tractionIsolated;
    } else if (kind === 'doors') {
      slot.doorsIsolated = !slot.doorsIsolated;
      nowIsolated = slot.doorsIsolated;
    } else {
      slot.brakeIsolated = !slot.brakeIsolated;
      nowIsolated = slot.brakeIsolated;
    }

    const activeCar = this.resolveActiveFaultCarNumber(this.lastCtx);
    let faultCleared = false;
    let bonusPoints = 0;

    if (nowIsolated && activeCar === carNumber) {
      const clearsTraction =
        kind === 'traction' &&
        (this.activeFault === 'persistent_traction_short' ||
          this.activeFault === 'inverter_overheat' ||
          this.activeFault === 'aux_converter');
      const clearsDoor =
        kind === 'doors' &&
        (this.activeFault === 'mechanical_door_jam' || this.activeFault === 'car3_door_lock');
      const clearsBrake =
        kind === 'brake' &&
        (this.activeFault === 'brake_disc_overheat' || this.activeFault === 'pressure_drop');

      if (clearsTraction || clearsDoor || clearsBrake) {
        this.activeFault = 'none';
        this.customFaultCarNumber = null;
        this.resolvedFaultsCount += 1;
        this.faultCooldownSec = 60;
        faultCleared = true;
        bonusPoints = TCMS_PROCEDURE_BONUS_PTS;
      }
    }

    const isolatedTractionCount = this.carIsolations.filter((c) => c.tractionIsolated).length;
    const activeTractionCars = Math.max(1, TCMS_CAR_COUNT - isolatedTractionCount);

    let messagePl = '';
    let messageEn = '';
    if (kind === 'traction') {
      messagePl = nowIsolated
        ? `TCMS 2.0: Odizolowano napęd Wagonu #${carNumber} — skład jedzie na ${activeTractionCars}/6 mocy!`
        : `TCMS 2.0: Przywrócono napęd Wagonu #${carNumber} (${activeTractionCars}/6 mocy).`;
      messageEn = nowIsolated
        ? `TCMS 2.0: Car #${carNumber} traction isolated — running on ${activeTractionCars}/6 power!`
        : `TCMS 2.0: Car #${carNumber} traction restored (${activeTractionCars}/6 power).`;
    } else if (kind === 'doors') {
      messagePl = nowIsolated
        ? `TCMS 2.0: Drzwi Wagonu #${carNumber} zablokowane (naklejka 3D „DRZWI NIECZYNNE”).`
        : `TCMS 2.0: Zdjęto blokadę serwisową drzwi Wagonu #${carNumber}.`;
      messageEn = nowIsolated
        ? `TCMS 2.0: Car #${carNumber} doors locked out (3D "OUT OF ORDER" decal applied).`
        : `TCMS 2.0: Car #${carNumber} service door lockout removed.`;
    } else {
      messagePl = nowIsolated
        ? `TCMS 2.0: Odizolowano hamulec pneumatyczny Wagonu #${carNumber} — zwolniono tarcze (limit ≤ ${TCMS_BRAKE_ISOLATED_LIMIT_KMH} km/h).`
        : `TCMS 2.0: Przywrócono hamulec pneumatyczny Wagonu #${carNumber}.`;
      messageEn = nowIsolated
        ? `TCMS 2.0: Car #${carNumber} pneumatic bogie brake isolated — discs released (limit ≤ ${TCMS_BRAKE_ISOLATED_LIMIT_KMH} km/h).`
        : `TCMS 2.0: Car #${carNumber} pneumatic bogie brake restored.`;
    }

    return {
      changed: true,
      carNumber,
      kind,
      nowIsolated,
      faultCleared,
      bonusPoints,
      messagePl,
      messageEn,
    };
  }

  public resolveActiveFault(action: TcmsResolutionAction): ITcmsResolveOutcome {
    if (this.activeFault === 'none') {
      return { resolved: false, bonusPoints: 0, clearedDoorFault: false, messagePl: '', messageEn: '' };
    }
    const prevFault = this.activeFault;
    const spec = FAULT_SPECS[prevFault];
    const carNum = this.customFaultCarNumber ?? spec.carNumber;

    // Persistent faults require isolation (either via car-level toggle or Isolate button)
    if (
      action === 'reset' &&
      (prevFault === 'persistent_traction_short' ||
        prevFault === 'mechanical_door_jam' ||
        prevFault === 'brake_disc_overheat')
    ) {
      return {
        resolved: false,
        bonusPoints: 0,
        clearedDoorFault: false,
        messagePl: `RESET nieskuteczny dla Wagonu #${carNum} — użyj IZOLACJI podzespołu w przekroju TCMS 2.0!`,
        messageEn: `RESET ineffective on Car #${carNum} — isolate the faulty car subsystem in TCMS 2.0!`,
      };
    }

    if (action === 'isolate') {
      const slot = this.carIsolations[carNum - 1];
      if (slot) {
        if (prevFault === 'persistent_traction_short' || prevFault === 'inverter_overheat') {
          slot.tractionIsolated = true;
        } else if (prevFault === 'mechanical_door_jam' || prevFault === 'car3_door_lock') {
          slot.doorsIsolated = true;
        } else if (prevFault === 'brake_disc_overheat') {
          slot.brakeIsolated = true;
        }
      }
    }

    this.activeFault = 'none';
    this.customFaultCarNumber = null;
    this.isolatedCarNumber = action === 'isolate' ? carNum : null;
    this.resolvedFaultsCount += 1;
    this.faultCooldownSec = 55;
    const actionPl = action === 'isolate' ? 'Izolacja obwodu' : 'Reset systemu TCMS';
    const actionEn = action === 'isolate' ? 'Circuit isolation' : 'TCMS system reset';
    return {
      resolved: true,
      bonusPoints: prevFault === 'ca_shp_lockout' ? 0 : TCMS_PROCEDURE_BONUS_PTS,
      clearedDoorFault: prevFault === 'car3_door_lock' || prevFault === 'mechanical_door_jam',
      clearedCaShpLockout: prevFault === 'ca_shp_lockout',
      messagePl:
        prevFault === 'ca_shp_lockout'
          ? 'TCMS: Blokada CA/SHP zresetowana — obwód trakcji odblokowany!'
          : `Procedura TCMS (${actionPl}): usterka wagonu #${carNum} usunięta!`,
      messageEn:
        prevFault === 'ca_shp_lockout'
          ? 'TCMS: CA/SHP lockout reset — traction circuit restored!'
          : `TCMS Procedure (${actionEn}): Car #${carNum} fault cleared!`,
    };
  }

  public clearDoorLockFault(): boolean {
    if (this.activeFault !== 'car3_door_lock') return false;
    this.activeFault = 'none';
    return true;
  }

  public getState(): ITcmsState {
    const ctx = this.lastCtx;
    const spec = this.activeFault !== 'none' ? FAULT_SPECS[this.activeFault] : null;
    const dynamicFaultCar = this.resolveActiveFaultCarNumber(ctx);
    const cars = this.buildCarsDiagnostic(ctx, dynamicFaultCar);
    const noPower = ctx.powerOutageActive || Boolean(ctx.wsBreakerTripped) || ctx.deadZoneVoltageV === 0;
    const lineVoltageV = noPower
      ? 0
      : Math.round(
          750 -
            ctx.throttle * 24 -
            (this.activeFault === 'aux_converter' ? 32 : 0) +
            (ctx.serviceBrake > 0.1 && ctx.trainModelId !== 'seria81' ? 14 : 0),
        );
    const basePipeBar =
      this.activeFault === 'pressure_drop'
        ? 3.4
        : 5.0 - (ctx.emergencyBrake ? 1.4 : ctx.serviceBrake * 0.65);
    const meanInverterTempC = Math.round(
      cars.reduce((acc, c) => acc + c.inverterTempC, 0) / cars.length,
    );

    const isolatedTractionCount = this.carIsolations.filter((c) => c.tractionIsolated).length;
    const activeTractionCarsCount = Math.max(0, TCMS_CAR_COUNT - isolatedTractionCount);
    const perCarPowerRatio = activeTractionCarsCount / TCMS_CAR_COUNT;

    const faultPowerCap =
      this.activeFault === 'ca_shp_lockout' ||
      this.activeFault === 'persistent_traction_short' ||
      this.activeFault === 'brake_disc_overheat' ||
      Boolean(ctx.wsBreakerTripped)
        ? this.activeFault === 'brake_disc_overheat'
          ? 0.42
          : 0
        : this.activeFault === 'inverter_overheat' || this.activeFault === 'pressure_drop'
          ? 0.68
          : this.activeFault === 'aux_converter'
            ? 0.85
            : 1.0;

    const tractionLimitMultiplier = Number((faultPowerCap * perCarPowerRatio).toFixed(3));
    const isolatedDoorCars = cars.filter((c) => c.doorsIsolated).map((c) => c.carNumber);
    const isolatedBrakeCars = cars.filter((c) => c.brakeIsolated).map((c) => c.carNumber);
    const brakeIsolationSpeedLimitKmh =
      isolatedBrakeCars.length > 0 ? TCMS_BRAKE_ISOLATED_LIMIT_KMH : null;

    const axleSlipActive = ctx.wheelSlipKind === 'slip';
    const wspActive = ctx.wheelSlipKind === 'slide';
    const slipInt = ctx.wheelSlipIntensity ?? 0;
    const baseMotorCurrentA = noPower
      ? 0
      : Math.round((ctx.throttle * 680 + (ctx.speedKmh > 2 ? 35 : 10)) * perCarPowerRatio);
    const motorCurrentA = axleSlipActive
      ? Math.round(baseMotorCurrentA + 260 + slipInt * 240)
      : baseMotorCurrentA;
    const motorRpmSpikePct = axleSlipActive ? Math.round(28 + slipInt * 34) : 0;
    const isPhotocell = this.activeFault === 'car3_door_lock' && Boolean(ctx.photocellBlocked);

    const nominalPl =
      isolatedTractionCount > 0 || isolatedDoorCars.length > 0 || isolatedBrakeCars.length > 0
        ? `TCMS 2.0: Jazda awaryjna (${activeTractionCarsCount}/6 napędu · izolacje aktywne)`
        : 'Systemy pokładowe TCMS 2.0 w normie (6/6 wagonów OK)';
    const nominalEn =
      isolatedTractionCount > 0 || isolatedDoorCars.length > 0 || isolatedBrakeCars.length > 0
        ? `TCMS 2.0: Degraded ops (${activeTractionCarsCount}/6 traction · isolations active)`
        : 'TCMS 2.0 On-Board Systems Nominal (6/6 cars OK)';

    const faultTitlePl = isPhotocell
      ? `FOTOKOMÓRKA DRZWI: Przeszkoda w świetle drzwi (Wagon #${dynamicFaultCar ?? 3})`
      : spec?.titlePl ?? nominalPl;
    const faultTitleEn = isPhotocell
      ? `DOOR PHOTOCELL: Passenger blocking doorway (Car #${dynamicFaultCar ?? 3})`
      : spec?.titleEn ?? nominalEn;
    const faultHintPl = isPhotocell
      ? 'Nadaj komunikat PA [R · CH4] „Proszę odsunąć się od drzwi” lub użyj TCMS'
      : spec?.hintPl ?? 'Kliknij dowolny wagon W1–W6, aby zarządzać indywidualną izolacją podzespołów';
    const faultHintEn = isPhotocell
      ? 'Broadcast Radio PA [R · CH4] "Please stand clear of the doors" or use TCMS'
      : spec?.hintEn ?? 'Click any car W1–W6 to toggle individual subsystem isolation';

    return {
      cars,
      lineVoltageV,
      mainPipePressureBar: Number(Math.max(2.8, basePipeBar).toFixed(1)),
      meanInverterTempC,
      activeFault: this.activeFault,
      faultCarNumber: dynamicFaultCar,
      faultTitlePl,
      faultTitleEn,
      faultHintPl,
      faultHintEn,
      recommendedAction: spec?.recommended ?? 'reset',
      resolvedFaultsCount: this.resolvedFaultsCount,
      tractionLimitMultiplier,
      activeTractionCarsCount,
      isolatedDoorCars,
      isolatedBrakeCars,
      brakeIsolationSpeedLimitKmh,
      motorCurrentA,
      motorRpmSpikePct,
      axleSlipActive,
      wspActive,
      wsBreakerTripped: Boolean(ctx.wsBreakerTripped),
      photocellBlocked: isPhotocell,
    };
  }

  private resolveActiveFaultCarNumber(ctx: ITcmsStepContext): number | null {
    if (this.activeFault === 'none') {
      return null;
    }
    if (this.customFaultCarNumber !== null) {
      return this.customFaultCarNumber;
    }
    if (this.activeFault === 'car3_door_lock') {
      return ctx.doorFaultCarNumber ?? FAULT_SPECS.car3_door_lock.carNumber;
    }
    return FAULT_SPECS[this.activeFault].carNumber;
  }

  private evaluateFaultTriggers(ctx: ITcmsStepContext, dt: number): boolean {
    if (ctx.doorFaultActive && this.activeFault === 'none') {
      this.activeFault = 'car3_door_lock';
      return true;
    }
    if (!ctx.doorFaultActive && this.activeFault === 'car3_door_lock' && ctx.photocellBlocked === false) {
      this.activeFault = 'none';
    }
    if (!ctx.enabled || this.activeFault !== 'none') return false;
    const chanceScale = ctx.faultChanceMultiplier ?? 1;
    if (chanceScale <= 0) return false;
    this.faultCooldownSec = Math.max(0, this.faultCooldownSec - dt);
    if (this.faultCooldownSec <= 0 && ctx.speedKmh > 24 && this.rng() < dt * 0.032 * chanceScale) {
      const roll = this.rng();
      if (roll < 0.24) this.activeFault = 'persistent_traction_short';
      else if (roll < 0.44) this.activeFault = 'brake_disc_overheat';
      else if (roll < 0.64) this.activeFault = 'inverter_overheat';
      else if (roll < 0.84) this.activeFault = 'pressure_drop';
      else this.activeFault = 'aux_converter';
      this.faultCooldownSec = 70;
      return true;
    }
    return false;
  }

  private buildCarsDiagnostic(ctx: ITcmsStepContext, faultCar: number | null): readonly ITcmsCarDiagnostic[] {
    const cylinderBar = ctx.emergencyBrake ? 3.8 : Number((ctx.serviceBrake * 3.2).toFixed(1));
    const doorFaultCar = ctx.doorFaultCarNumber ?? 3;
    return [1, 2, 3, 4, 5, 6].map((carNumber) => {
      const iso = this.carIsolations[carNumber - 1];
      const isMotorCar = carNumber >= 2 && carNumber <= 5;
      const isDoorFaultCar =
        (this.activeFault === 'car3_door_lock' ||
          this.activeFault === 'mechanical_door_jam' ||
          ctx.doorFaultActive) &&
        carNumber === (this.activeFault === 'mechanical_door_jam' ? faultCar ?? 3 : doorFaultCar) &&
        !iso.doorsIsolated;
      const doorStatus: TcmsCarDoorStatus = iso.doorsIsolated
        ? 'isolated'
        : isDoorFaultCar
          ? 'fault'
          : ctx.doorState === 'open'
            ? 'open'
            : 'closed';
      const persistentTractionShort =
        this.activeFault === 'persistent_traction_short' && faultCar === carNumber && !iso.tractionIsolated;
      const mechanicalDoorJam =
        this.activeFault === 'mechanical_door_jam' && faultCar === carNumber && !iso.doorsIsolated;
      const brakeOverheated =
        this.activeFault === 'brake_disc_overheat' && faultCar === carNumber && !iso.brakeIsolated;

      const tempC = iso.tractionIsolated
        ? 31
        : Math.round(
            this.thermalLoadC +
              (isMotorCar ? (carNumber % 2 === 0 ? 4 : 2) : -9) +
              (this.activeFault === 'inverter_overheat' && carNumber === (faultCar ?? 2) ? 36 : 0) +
              (persistentTractionShort ? 44 : 0),
          );
      const brakeDiscTempC = iso.brakeIsolated
        ? 58
        : brakeOverheated
          ? 365
          : Math.round(68 + ctx.serviceBrake * 95 + (ctx.emergencyBrake ? 65 : 0));
      const carBrakeCylinder = iso.brakeIsolated
        ? 0.0
        : brakeOverheated
          ? 3.9
          : this.activeFault === 'pressure_drop' && carNumber === 5
            ? 1.8
            : cylinderBar;

      return {
        carNumber,
        isMotorCar,
        doorStatus,
        inverterTempC: tempC,
        brakeCylinderBar: carBrakeCylinder,
        brakeDiscTempC,
        faultActive: (faultCar === carNumber || isDoorFaultCar) && !(iso.tractionIsolated && persistentTractionShort),
        isolated:
          this.isolatedCarNumber === carNumber ||
          iso.tractionIsolated ||
          iso.doorsIsolated ||
          iso.brakeIsolated,
        tractionIsolated: iso.tractionIsolated,
        doorsIsolated: iso.doorsIsolated,
        brakeIsolated: iso.brakeIsolated,
        persistentTractionShort,
        mechanicalDoorJam,
        brakeOverheated,
      };
    });
  }
}
