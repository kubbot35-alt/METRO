export * from './busVehicleAssets';
export * from './solarisUrbinoExteriorBuilder';
export * from './solarisUrbino18Builder';
export * from './solarisUrbinoCabBuilder';
export * from './ikarus280Builder';
export * from './ikarus280CabBuilder';

export type { BusVehicleId } from '../routes/busRouteTypes';
import type { BusVehicleId } from '../routes/busRouteTypes';

export interface IBusVehicleSpec {
  readonly id: BusVehicleId;
  readonly name: string;
  readonly fleetClass: string;
  readonly lengthM: number;
  readonly doorsCount: number;
  readonly powertrainPl: string;
  readonly powertrainEn: string;
}

export const PLANNED_BUS_VEHICLES: readonly IBusVehicleSpec[] = [
  {
    id: 'solaris_urbino_12_electric',
    name: 'Solaris Urbino 12 Electric (#5842)',
    fleetClass: 'MZA R-1 Woronicza',
    lengthM: 12.0,
    doorsCount: 3,
    powertrainPl: 'Napęd elektryczny z ładowaniem pantografowym 450 kW na pętlach + przyklęk ECAS',
    powertrainEn: 'Battery-electric drive with 450 kW terminus pantograph fast charging + ECAS kneeling',
  },
  {
    id: 'solaris_urbino_18_diesel',
    name: 'Solaris Urbino 18 Diesel (#8832 · Przegubowy)',
    fleetClass: 'MZA R-1 Woronicza',
    lengthM: 18.0,
    doorsCount: 4,
    powertrainPl: 'Przegubowiec 18m · Silnik Euro 6 Diesel + 6-biegowy automat ZF · 4 pary drzwi · Anti-Jackknife',
    powertrainEn: '18m articulated bus · Euro 6 Diesel + 6-speed ZF automatic · 4 door pairs · Anti-Jackknife',
  },
  {
    id: 'ikarus_280',
    name: 'Ikarus 280.26 (#5740 · Klasyk PRL / Zabytek)',
    fleetClass: 'MZA R-1 Woronicza / KMKM',
    lengthM: 16.5,
    doorsCount: 4,
    powertrainPl: 'Wysokopodłogowy przegubowiec 16,5m · Rába-MAN D2156 (192 KM) + manual 5-biegowy · Wyjący most Rába',
    powertrainEn: 'High-floor 16.5m articulated classic · Rába-MAN D2156 (192 HP) + 5-speed manual · Rába axle whine',
  },
];
