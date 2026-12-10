export * from './busRouteTypes';
export * from './line175Catalog';
export * from './line179Catalog';
export * from './lineN37Catalog';
export * from './line175SplineMath';
export * from './roadSignalSystem';

export interface IBusRouteDraft {
  readonly lineNumber: string;
  readonly corridorPl: string;
  readonly corridorEn: string;
  readonly lengthKm: number;
  readonly stopsCount: number;
}

export const PLANNED_BUS_ROUTES: readonly IBusRouteDraft[] = [
  {
    lineNumber: '175',
    corridorPl: 'Lotnisko Chopina ↔ Al. Żwirki i Wigury (BUSPAS) ↔ Dw. Centralny / Centrum ↔ Trakt Królewski ↔ Pl. Piłsudskiego',
    corridorEn: 'Chopin Airport ↔ Żwirki i Wigury Ave (BUSPAS) ↔ Central Station / Centrum ↔ Royal Route ↔ Piłsudski Sq.',
    lengthKm: 3.6,
    stopsCount: 10,
  },
  {
    lineNumber: '179',
    corridorPl: 'Ursynów Płn. (Pętla) ↔ Metro Ursynów ↔ Metro Stokłosy ↔ Metro Imielin ↔ Metro Natolin ↔ Os. Kabaty (Pętla)',
    corridorEn: 'Ursynów North (Loop) ↔ Metro Ursynów ↔ Metro Stokłosy ↔ Metro Imielin ↔ Metro Natolin ↔ Os. Kabaty (Loop)',
    lengthKm: 3.45,
    stopsCount: 9,
  },
  {
    lineNumber: 'N37',
    corridorPl: 'Os. Kabaty ↔ Al. KEN ↔ Metro Wilanowska ↔ Puławska ↔ Marszałkowska ↔ Dworzec Centralny (Pętla Zlotowa)',
    corridorEn: 'Os. Kabaty ↔ KEN Ave ↔ Metro Wilanowska ↔ Puławska ↔ Marszałkowska ↔ Central Station (Night Gathering)',
    lengthKm: 3.55,
    stopsCount: 9,
  },
];
