import type {
  IMutableCarIsolation,
  ITcmsCarDiagnostic,
  ITcmsStepContext,
  TcmsCarDoorStatus,
  TcmsFaultKind,
  TcmsResolutionAction,
} from './tcmsTypes';

export interface IFaultSpec {
  readonly carNumber: number;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly hintPl: string;
  readonly hintEn: string;
  readonly recommended: TcmsResolutionAction;
}

export const FAULT_SPECS: Readonly<Record<Exclude<TcmsFaultKind, 'none'>, IFaultSpec>> = {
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

export function buildTcmsCarsDiagnostic(
  ctx: ITcmsStepContext,
  activeFault: TcmsFaultKind,
  faultCar: number | null,
  isolatedCarNumber: number | null,
  carIsolations: readonly IMutableCarIsolation[],
  thermalLoadC: number,
): readonly ITcmsCarDiagnostic[] {
  const cylinderBar = ctx.emergencyBrake ? 3.8 : Number((ctx.serviceBrake * 3.2).toFixed(1));
  const doorFaultCar = ctx.doorFaultCarNumber ?? 3;
  return [1, 2, 3, 4, 5, 6].map((carNumber) => {
    const iso = carIsolations[carNumber - 1];
    const isMotorCar = carNumber >= 2 && carNumber <= 5;
    const isDoorFaultCar =
      (activeFault === 'car3_door_lock' || activeFault === 'mechanical_door_jam' || ctx.doorFaultActive) &&
      carNumber === (activeFault === 'mechanical_door_jam' ? faultCar ?? 3 : doorFaultCar) &&
      !iso.doorsIsolated;
    const doorStatus: TcmsCarDoorStatus = iso.doorsIsolated
      ? 'isolated'
      : isDoorFaultCar
        ? 'fault'
        : ctx.doorState === 'open'
          ? 'open'
          : 'closed';
    const persistentTractionShort =
      activeFault === 'persistent_traction_short' && faultCar === carNumber && !iso.tractionIsolated;
    const mechanicalDoorJam =
      activeFault === 'mechanical_door_jam' && faultCar === carNumber && !iso.doorsIsolated;
    const brakeOverheated =
      activeFault === 'brake_disc_overheat' && faultCar === carNumber && !iso.brakeIsolated;

    const tempC = iso.tractionIsolated
      ? 31
      : Math.round(
          thermalLoadC +
            (isMotorCar ? (carNumber % 2 === 0 ? 4 : 2) : -9) +
            (activeFault === 'inverter_overheat' && carNumber === (faultCar ?? 2) ? 36 : 0) +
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
        : activeFault === 'pressure_drop' && carNumber === 5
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
        isolatedCarNumber === carNumber ||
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
