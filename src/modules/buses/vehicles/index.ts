export type BusVehicleId = 'solaris_urbino_12_electric' | 'solaris_urbino_18_cng' | 'solaris_urbino_18_electric';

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
    name: 'Solaris Urbino 12 Electric',
    fleetClass: 'MZA R-1 Woronicza',
    lengthM: 12.0,
    doorsCount: 3,
    powertrainPl: 'Napęd elektryczny z ładowaniem pantografowym na pętlach',
    powertrainEn: 'Battery-electric drive with terminus pantograph fast charging',
  },
  {
    id: 'solaris_urbino_18_electric',
    name: 'Solaris Urbino 18 Electric (Przegubowy)',
    fleetClass: 'MZA R-3 Ostrobramska',
    lengthM: 18.0,
    doorsCount: 4,
    powertrainPl: 'Przegubowiec 18m · retarder 3-stopniowy · przyklęk ECAS',
    powertrainEn: '18m articulated bus · 3-stage retarder · ECAS kneeling suspension',
  },
  {
    id: 'solaris_urbino_18_cng',
    name: 'Solaris Urbino 18 CNG',
    fleetClass: 'MZA R-2 Kleszczowa',
    lengthM: 18.0,
    doorsCount: 4,
    powertrainPl: 'Silnik gazowy CNG · skrzynia Voith Diwa · obsługa linii przyspieszonych',
    powertrainEn: 'CNG engine · Voith Diwa gearbox · express arterial routes',
  },
];
