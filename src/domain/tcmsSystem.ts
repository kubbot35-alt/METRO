import type { DoorState, TrainModelId } from './types';

export const TCMS_PROCEDURE_BONUS_PTS = 150;
export const TCMS_CAR_COUNT = 6;

export type TcmsCarDoorStatus = 'closed' | 'open' | 'fault';
export type TcmsFaultKind =
  | 'none'
  | 'inverter_overheat'
  | 'car3_door_lock'
  | 'pressure_drop'
  | 'aux_converter'
  | 'ca_shp_lockout';
export type TcmsResolutionAction = 'reset' | 'isolate';

export interface ITcmsCarDiagnostic {
  readonly carNumber: number; readonly isMotorCar: boolean; readonly doorStatus: TcmsCarDoorStatus;
  readonly inverterTempC: number; readonly brakeCylinderBar: number;
  readonly faultActive: boolean; readonly isolated: boolean;
}

export interface ITcmsState {
  readonly cars: readonly ITcmsCarDiagnostic[];
  readonly lineVoltageV: number; readonly mainPipePressureBar: number; readonly meanInverterTempC: number;
  readonly activeFault: TcmsFaultKind; readonly faultCarNumber: number | null;
  readonly faultTitlePl: string; readonly faultTitleEn: string;
  readonly faultHintPl: string; readonly faultHintEn: string;
  readonly recommendedAction: TcmsResolutionAction;
  readonly resolvedFaultsCount: number; readonly tractionLimitMultiplier: number;
  readonly motorCurrentA?: number;
  readonly motorRpmSpikePct?: number;
  readonly axleSlipActive?: boolean;
  readonly wspActive?: boolean;
  readonly wsBreakerTripped?: boolean;
  readonly photocellBlocked?: boolean;
}

export interface ITcmsStepContext {
  readonly enabled: boolean; readonly trainModelId: TrainModelId;
  readonly speedKmh: number; readonly throttle: number;
  readonly serviceBrake: number; readonly emergencyBrake: boolean;
  readonly doorState: DoorState; readonly doorFaultActive: boolean;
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

export interface ITcmsStepOutcome { readonly state: ITcmsState; readonly faultTriggeredNow: boolean; }

export interface ITcmsResolveOutcome {
  readonly resolved: boolean; readonly bonusPoints: number; readonly clearedDoorFault: boolean;
  readonly clearedCaShpLockout?: boolean;
  readonly messagePl: string; readonly messageEn: string;
}

export interface ITcmsSystem {
  getState(): ITcmsState;
  reset(): void;
  step(ctx: ITcmsStepContext): ITcmsStepOutcome;
  resolveActiveFault(action: TcmsResolutionAction): ITcmsResolveOutcome;
  forceTriggerFault(kind?: TcmsFaultKind): boolean;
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
    hintPl: 'Otwórz TCMS [T] i kliknij RESET SYSTEMU lub IZOLUJ USTERKĘ',
    hintEn: 'Open TCMS [T] and click SYSTEM RESET or ISOLATE FAULT',
    recommended: 'reset',
  },
  car3_door_lock: {
    carNumber: 3,
    titlePl: 'USTERKA TCMS: Blokada rygla drzwi (Wagon #3)',
    titleEn: 'TCMS FAULT: Door lock sensor fault (Car #3)',
    hintPl: 'Otwórz TCMS [T] i wykonaj IZOLUJ USTERKĘ lub RESET SYSTEMU',
    hintEn: 'Open TCMS [T] and execute ISOLATE FAULT or SYSTEM RESET',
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
};

export class TcmsSystem implements ITcmsSystem {
  private activeFault: TcmsFaultKind = 'none';
  private isolatedCarNumber: number | null = null;
  private resolvedFaultsCount = 0;
  private thermalLoadC = 48;
  private faultCooldownSec = 42;
  private faultCycleIdx = 0;
  private lastCtx: ITcmsStepContext = {
    enabled: true, trainModelId: 'inspiro', speedKmh: 0, throttle: 0,
    serviceBrake: 0, emergencyBrake: false, doorState: 'closed',
    doorFaultActive: false, powerOutageActive: false, dtSec: 0,
  };

  public constructor(private readonly rng: () => number = Math.random) {}

  public reset(): void {
    this.activeFault = 'none';
    this.isolatedCarNumber = null;
    this.resolvedFaultsCount = 0;
    this.thermalLoadC = 48;
    this.faultCooldownSec = 42;
  }

  public forceTriggerFault(kind?: TcmsFaultKind): boolean {
    const seq: readonly Exclude<TcmsFaultKind, 'none'>[] = ['inverter_overheat', 'car3_door_lock', 'pressure_drop', 'aux_converter'];
    this.activeFault = kind && kind !== 'none' ? kind : seq[this.faultCycleIdx % seq.length];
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

  public resolveActiveFault(action: TcmsResolutionAction): ITcmsResolveOutcome {
    if (this.activeFault === 'none') {
      return { resolved: false, bonusPoints: 0, clearedDoorFault: false, messagePl: '', messageEn: '' };
    }
    const prevFault = this.activeFault;
    const spec = FAULT_SPECS[prevFault];
    this.activeFault = 'none';
    this.isolatedCarNumber = action === 'isolate' ? spec.carNumber : null;
    this.resolvedFaultsCount += 1;
    this.faultCooldownSec = 55;
    const actionPl = action === 'isolate' ? 'Izolacja obwodu' : 'Reset systemu TCMS';
    const actionEn = action === 'isolate' ? 'Circuit isolation' : 'TCMS system reset';
    return {
      resolved: true, bonusPoints: prevFault === 'ca_shp_lockout' ? 0 : TCMS_PROCEDURE_BONUS_PTS,
      clearedDoorFault: prevFault === 'car3_door_lock',
      clearedCaShpLockout: prevFault === 'ca_shp_lockout',
      messagePl: prevFault === 'ca_shp_lockout'
        ? 'TCMS: Blokada CA/SHP zresetowana — obwód trakcji odblokowany!'
        : `Procedura TCMS (${actionPl}): usterka wagonu #${spec.carNumber} usunięta!`,
      messageEn: prevFault === 'ca_shp_lockout'
        ? 'TCMS: CA/SHP lockout reset — traction circuit restored!'
        : `TCMS Procedure (${actionEn}): Car #${spec.carNumber} fault cleared!`,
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
    const dynamicDoorCar = this.activeFault === 'car3_door_lock' ? (ctx.doorFaultCarNumber ?? spec?.carNumber ?? 3) : (spec?.carNumber ?? null);
    const cars = this.buildCarsDiagnostic(ctx, dynamicDoorCar);
    const noPower = ctx.powerOutageActive || Boolean(ctx.wsBreakerTripped) || ctx.deadZoneVoltageV === 0;
    const lineVoltageV = noPower
      ? 0
      : Math.round(750 - ctx.throttle * 24 - (this.activeFault === 'aux_converter' ? 32 : 0) + (ctx.serviceBrake > 0.1 && ctx.trainModelId !== 'seria81' ? 14 : 0));
    const basePipeBar = this.activeFault === 'pressure_drop' ? 3.4 : 5.0 - (ctx.emergencyBrake ? 1.4 : ctx.serviceBrake * 0.65);
    const meanInverterTempC = Math.round(cars.reduce((acc, c) => acc + c.inverterTempC, 0) / cars.length);
    const tractionLimitMultiplier = this.activeFault === 'ca_shp_lockout' || Boolean(ctx.wsBreakerTripped)
      ? 0
      : this.activeFault === 'inverter_overheat' || this.activeFault === 'pressure_drop'
        ? 0.68
        : this.activeFault === 'aux_converter' ? 0.85 : 1.0;
    const axleSlipActive = ctx.wheelSlipKind === 'slip';
    const wspActive = ctx.wheelSlipKind === 'slide';
    const slipInt = ctx.wheelSlipIntensity ?? 0;
    const baseMotorCurrentA = noPower ? 0 : Math.round(ctx.throttle * 680 + (ctx.speedKmh > 2 ? 35 : 10));
    const motorCurrentA = axleSlipActive ? Math.round(baseMotorCurrentA + 260 + slipInt * 240) : baseMotorCurrentA;
    const motorRpmSpikePct = axleSlipActive ? Math.round(28 + slipInt * 34) : 0;
    const isPhotocell = this.activeFault === 'car3_door_lock' && Boolean(ctx.photocellBlocked);
    const faultTitlePl = isPhotocell
      ? `FOTOKOMÓRKA DRZWI: Przeszkoda w świetle drzwi (Wagon #${dynamicDoorCar ?? 3})`
      : spec?.titlePl ?? 'Systemy pokładowe TCMS w normie (6/6 wagonów OK)';
    const faultTitleEn = isPhotocell
      ? `DOOR PHOTOCELL: Passenger blocking doorway (Car #${dynamicDoorCar ?? 3})`
      : spec?.titleEn ?? 'TCMS On-Board Systems Nominal (6/6 cars OK)';
    const faultHintPl = isPhotocell
      ? 'Nadaj komunikat PA [R · CH4] „Proszę odsunąć się od drzwi” lub użyj TCMS'
      : spec?.hintPl ?? 'Wszystkie obwody trakcyjne, hamulcowe i drzwiowe sprawne';
    const faultHintEn = isPhotocell
      ? 'Broadcast Radio PA [R · CH4] "Please stand clear of the doors" or use TCMS'
      : spec?.hintEn ?? 'All traction, braking and door circuits operational';
    return {
      cars, lineVoltageV, mainPipePressureBar: Number(Math.max(2.8, basePipeBar).toFixed(1)), meanInverterTempC,
      activeFault: this.activeFault, faultCarNumber: dynamicDoorCar,
      faultTitlePl, faultTitleEn, faultHintPl, faultHintEn,
      recommendedAction: spec?.recommended ?? 'reset', resolvedFaultsCount: this.resolvedFaultsCount,
      tractionLimitMultiplier, motorCurrentA, motorRpmSpikePct, axleSlipActive, wspActive,
      wsBreakerTripped: Boolean(ctx.wsBreakerTripped), photocellBlocked: isPhotocell,
    };
  }

  private evaluateFaultTriggers(ctx: ITcmsStepContext, dt: number): boolean {
    if (ctx.doorFaultActive && this.activeFault === 'none') { this.activeFault = 'car3_door_lock'; return true; }
    if (!ctx.doorFaultActive && this.activeFault === 'car3_door_lock' && ctx.photocellBlocked === false) {
      this.activeFault = 'none';
    }
    if (!ctx.enabled || this.activeFault !== 'none') return false;
    const chanceScale = ctx.faultChanceMultiplier ?? 1;
    if (chanceScale <= 0) return false;
    this.faultCooldownSec = Math.max(0, this.faultCooldownSec - dt);
    if (this.faultCooldownSec <= 0 && ctx.speedKmh > 24 && this.rng() < dt * 0.035 * chanceScale) {
      const roll = this.rng();
      this.activeFault = roll < 0.38 ? 'inverter_overheat' : roll < 0.72 ? 'pressure_drop' : 'aux_converter';
      this.faultCooldownSec = 65;
      return true;
    }
    return false;
  }

  private buildCarsDiagnostic(ctx: ITcmsStepContext, faultCar: number | null): readonly ITcmsCarDiagnostic[] {
    const cylinderBar = ctx.emergencyBrake ? 3.8 : Number((ctx.serviceBrake * 3.2).toFixed(1));
    const doorFaultCar = ctx.doorFaultCarNumber ?? 3;
    return [1, 2, 3, 4, 5, 6].map((i) => {
      const isMotorCar = i >= 2 && i <= 5;
      const isDoorFaultCar = (this.activeFault === 'car3_door_lock' || ctx.doorFaultActive) && i === doorFaultCar;
      const doorStatus: TcmsCarDoorStatus = isDoorFaultCar ? 'fault' : ctx.doorState === 'open' ? 'open' : 'closed';
      const tempC = Math.round(this.thermalLoadC + (isMotorCar ? (i % 2 === 0 ? 4 : 2) : -9) + (this.activeFault === 'inverter_overheat' && i === 2 ? 36 : 0));
      return {
        carNumber: i, isMotorCar, doorStatus, inverterTempC: tempC,
        brakeCylinderBar: this.activeFault === 'pressure_drop' && i === 5 ? 1.8 : cylinderBar,
        faultActive: faultCar === i || isDoorFaultCar, isolated: this.isolatedCarNumber === i,
      };
    });
  }
}
