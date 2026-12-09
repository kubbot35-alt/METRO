export type TramVehicleId = 'konstal_105na' | 'pesa_swing_120na' | 'hyundai_140n';

export interface ITramVehicleSpec {
  readonly id: TramVehicleId;
  readonly name: string;
  readonly era: string;
  readonly lengthM: number;
  readonly lowFloorPercent: number;
  readonly tractionPl: string;
  readonly tractionEn: string;
}

export const PLANNED_TRAM_VEHICLES: readonly ITramVehicleSpec[] = [
  {
    id: 'konstal_105na',
    name: 'Konstal 105Na (2× skład)',
    era: '1979–2026',
    lengthM: 27.0,
    lowFloorPercent: 0,
    tractionPl: 'Rozruch oporowy 600V DC · nastawnik nożny / ręczny',
    tractionEn: '600V DC resistor traction · classic controller',
  },
  {
    id: 'pesa_swing_120na',
    name: 'Pesa 120Na Swing',
    era: '2010–obecnie',
    lengthM: 30.1,
    lowFloorPercent: 100,
    tractionPl: 'Falowniki IGBT · 5-członowy niskopodłogowy',
    tractionEn: 'IGBT inverters · 5-section 100% low-floor',
  },
  {
    id: 'hyundai_140n',
    name: 'Hyundai Rotem 140N Warsolino',
    era: '2021–obecnie',
    lengthM: 32.5,
    lowFloorPercent: 100,
    tractionPl: 'Superkondensatory · dwukierunkowy · pakiet antykolizyjny',
    tractionEn: 'Supercapacitors · bi-directional · anti-collision suite',
  },
];
