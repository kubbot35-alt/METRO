export * from './tramRouteTypes';
export * from './line9Catalog';
export * from './line17Catalog';
export * from './line9SplineMath';
export * from './tramTrackOffsetMath';
export * from './sbSignalSystem';

export interface ITramRouteDraft {
  readonly lineNumber: string;
  readonly corridorPl: string;
  readonly corridorEn: string;
  readonly lengthKm: number;
  readonly stopsCount: number;
}

export const PLANNED_TRAM_ROUTES: readonly ITramRouteDraft[] = [
  {
    lineNumber: '9',
    corridorPl: 'Pl. Narutowicza (Pętla) ↔ Al. Jerozolimskie ↔ Most Poniatowskiego ↔ Wiatraczna (Pętla)',
    corridorEn: 'Narutowicz Sq. (Loop) ↔ Al. Jerozolimskie ↔ Poniatowski Bridge ↔ Wiatraczna (Loop)',
    lengthKm: 3.68,
    stopsCount: 9,
  },
  {
    lineNumber: '17',
    corridorPl: 'Zajezdnia R-3 Mokotów (ul. Woronicza) ↔ Wołoska ↔ Pole Mokotowskie ↔ Dw. Centralny ↔ PKP Służewiec (Pętla)',
    corridorEn: 'R-3 Mokotów Depot (Woronicza) ↔ Wołoska ↔ Pole Mokotowskie ↔ Central Station ↔ PKP Służewiec (Loop)',
    lengthKm: 3.82,
    stopsCount: 8,
  },
];
