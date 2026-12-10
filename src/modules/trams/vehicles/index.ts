export * from './tramVehicleAssets';
export * from './pesaSwingExteriorBuilder';
export * from './pesaSwingCabBuilder';
export * from './konstal105NaBuilder';
export * from './hyundai140nBuilder';
export * from './hyundai140nCabBuilder';

export interface ITramVehicleSpec {
  readonly id: 'pesa_120na_swing' | 'konstal_105na' | 'hyundai_140n_warsolino';
  readonly name: string;
  readonly fleetNumber: string;
  readonly era: string;
  readonly lengthM: number;
  readonly lowFloorPercent: number;
  readonly playable: boolean;
  readonly tractionPl: string;
  readonly tractionEn: string;
}

export const PLANNED_TRAM_VEHICLES: readonly ITramVehicleSpec[] = [
  {
    id: 'pesa_120na_swing',
    name: 'Pesa 120Na „Swing” (#3148)',
    fleetNumber: '3148',
    era: '2010–obecnie',
    lengthM: 30.1,
    lowFloorPercent: 100,
    playable: true,
    tractionPl: '5-członowy niskopodłogowy · 600V DC IGBT · Rekuperacja + Hamulec Szynowy',
    tractionEn: '5-section 100% low-floor · 600V DC IGBT · Regenerative + Magnetic Track Brake',
  },
  {
    id: 'konstal_105na',
    name: 'Konstal 105Na „Stopiątka” (2× skład #1252+1251)',
    fleetNumber: '1252+1251',
    era: '1979–2026',
    lengthM: 27.0,
    lowFloorPercent: 0,
    playable: true,
    tractionPl: 'Dwuwagonowy skład · Rozruch oporowy/stycznikowy 600V DC · Drzwi harmonijkowe',
    tractionEn: '2-car coupled set · 600V DC resistor/contactor traction · 4-leaf folding doors',
  },
  {
    id: 'hyundai_140n_warsolino',
    name: 'Hyundai Rotem 140N „Warsolino” (#4205 · Dwukierunkowy)',
    fleetNumber: '4205',
    era: '2022–obecnie',
    lengthM: 33.0,
    lowFloorPercent: 100,
    playable: true,
    tractionPl: 'Dwukierunkowy 33m (Kabina A/B) · Drzwi L+P · Asystent kolizyjny FCA + falownik SiC',
    tractionEn: 'Bidirectional 33m (Cab A/B) · Left+Right Doors · FCA Collision Assist + SiC Inverter',
  },
];
