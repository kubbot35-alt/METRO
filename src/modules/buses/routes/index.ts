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
    corridorPl: 'Lotnisko Chopina ↔ Pl. Piłsudskiego (Żwirki i Wigury · Al. Jerozolimskie)',
    corridorEn: 'Chopin Airport ↔ Piłsudski Sq. (Żwirki i Wigury · Al. Jerozolimskie)',
    lengthKm: 13.8,
    stopsCount: 24,
  },
  {
    lineNumber: '180',
    corridorPl: 'Chomiczówka ↔ Wilanów (Trakt Królewski · Krakowskie Przedmieście)',
    corridorEn: 'Chomiczówka ↔ Wilanów (Royal Route · Krakowskie Przedmieście)',
    lengthKm: 21.6,
    stopsCount: 43,
  },
  {
    lineNumber: '523',
    corridorPl: 'Stare Bemowo ↔ PKP Olszynka Grochowska (Trasa Łazienkowska)',
    corridorEn: 'Stare Bemowo ↔ PKP Olszynka Grochowska (Łazienkowska Route)',
    lengthKm: 19.2,
    stopsCount: 29,
  },
];
