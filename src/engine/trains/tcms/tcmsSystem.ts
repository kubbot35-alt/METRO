import { FAULT_SPECS, buildTcmsCarsDiagnostic } from './tcmsFaultCatalog';
import {
  TCMS_BRAKE_ISOLATED_LIMIT_KMH,
  TCMS_CAR_COUNT,
  TCMS_PROCEDURE_BONUS_PTS,
  type IMutableCarIsolation,
  type ITcmsCarDiagnostic,
  type ITcmsCarIsolationOutcome,
  type ITcmsResolveOutcome,
  type ITcmsState,
  type ITcmsStepContext,
  type ITcmsStepOutcome,
  type ITcmsSystem,
  type TcmsCarDoorStatus,
  type TcmsCarIsolationKind,
  type TcmsFaultKind,
  type TcmsResolutionAction,
} from './tcmsTypes';

export {
  TCMS_BRAKE_ISOLATED_LIMIT_KMH,
  TCMS_CAR_COUNT,
  TCMS_PROCEDURE_BONUS_PTS,
  type ITcmsCarDiagnostic,
  type ITcmsCarIsolationOutcome,
  type ITcmsResolveOutcome,
  type ITcmsState,
  type ITcmsStepContext,
  type ITcmsStepOutcome,
  type ITcmsSystem,
  type TcmsCarDoorStatus,
  type TcmsCarIsolationKind,
  type TcmsFaultKind,
  type TcmsResolutionAction,
};

function formatIsolationMessages(
  kind: TcmsCarIsolationKind,
  carNumber: number,
  nowIsolated: boolean,
  activeTractionCars: number,
): { readonly messagePl: string; readonly messageEn: string } {
  if (kind === 'traction') {
    return {
      messagePl: nowIsolated
        ? `TCMS 2.0: Odizolowano napęd Wagonu #${carNumber} — skład jedzie na ${activeTractionCars}/6 mocy!`
        : `TCMS 2.0: Przywrócono napęd Wagonu #${carNumber} (${activeTractionCars}/6 mocy).`,
      messageEn: nowIsolated
        ? `TCMS 2.0: Car #${carNumber} traction isolated — running on ${activeTractionCars}/6 power!`
        : `TCMS 2.0: Car #${carNumber} traction restored (${activeTractionCars}/6 power).`,
    };
  }
  if (kind === 'doors') {
    return {
      messagePl: nowIsolated
        ? `TCMS 2.0: Drzwi Wagonu #${carNumber} zablokowane (naklejka 3D „DRZWI NIECZYNNE”).`
        : `TCMS 2.0: Zdjęto blokadę serwisową drzwi Wagonu #${carNumber}.`,
      messageEn: nowIsolated
        ? `TCMS 2.0: Car #${carNumber} doors locked out (3D "OUT OF ORDER" decal applied).`
        : `TCMS 2.0: Car #${carNumber} service door lockout removed.`,
    };
  }
  return {
    messagePl: nowIsolated
      ? `TCMS 2.0: Odizolowano hamulec pneumatyczny Wagonu #${carNumber} — zwolniono tarcze (limit ≤ ${TCMS_BRAKE_ISOLATED_LIMIT_KMH} km/h).`
      : `TCMS 2.0: Przywrócono hamulec pneumatyczny Wagonu #${carNumber}.`,
    messageEn: nowIsolated
      ? `TCMS 2.0: Car #${carNumber} pneumatic bogie brake isolated — discs released (limit ≤ ${TCMS_BRAKE_ISOLATED_LIMIT_KMH} km/h).`
      : `TCMS 2.0: Car #${carNumber} pneumatic bogie brake restored.`,
  };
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
    const messages = formatIsolationMessages(kind, carNumber, nowIsolated, activeTractionCars);

    return {
      changed: true,
      carNumber,
      kind,
      nowIsolated,
      faultCleared,
      bonusPoints,
      ...messages,
    };
  }

  public resolveActiveFault(action: TcmsResolutionAction): ITcmsResolveOutcome {
    if (this.activeFault === 'none') {
      return { resolved: false, bonusPoints: 0, clearedDoorFault: false, messagePl: '', messageEn: '' };
    }
    const prevFault = this.activeFault;
    const spec = FAULT_SPECS[prevFault];
    const carNum = this.customFaultCarNumber ?? spec.carNumber;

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
    const cars = buildTcmsCarsDiagnostic(
      ctx,
      this.activeFault,
      dynamicFaultCar,
      this.isolatedCarNumber,
      this.carIsolations,
      this.thermalLoadC,
    );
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
}
