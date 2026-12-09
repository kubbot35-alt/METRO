export * from './tramRouteTypes';
export * from './line9Catalog';
export * from './line17Catalog';
export * from './line9SplineMath';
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
    lengthKm: 3.2,
    stopsCount: 9,
  },
  {
    lineNumber: '17',
    corridorPl: 'PKP Służewiec / Zajezdnia R-3 Mokotów ↔ Wołoska ↔ Pole Mokotowskie ↔ Dw. Centralny ↔ Rondo ONZ',
    corridorEn: 'Służewiec / R-3 Mokotów Depot ↔ Wołoska ↔ Pole Mokotowskie ↔ Central Station ↔ Rondo ONZ',
    lengthKm: 3.1,
    stopsCount: 8,
  },
];
