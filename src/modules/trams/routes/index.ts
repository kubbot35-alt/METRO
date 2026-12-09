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
    corridorPl: 'P+R Al. Krakowska ↔ Gocławek (Aleje Jerozolimskie · Most Poniatowskiego)',
    corridorEn: 'P+R Al. Krakowska ↔ Gocławek (Al. Jerozolimskie · Poniatowski Bridge)',
    lengthKm: 18.4,
    stopsCount: 34,
  },
  {
    lineNumber: '17',
    corridorPl: 'Winnica ↔ PKP Służewiec (Al. Jana Pawła II · Mokotów)',
    corridorEn: 'Winnica ↔ PKP Służewiec (Jana Pawła II Ave · Mokotów)',
    lengthKm: 23.1,
    stopsCount: 41,
  },
  {
    lineNumber: '33',
    corridorPl: 'Metro Młociny ↔ Kielecka (Broniewskiego · Al. Niepodległości)',
    corridorEn: 'Metro Młociny ↔ Kielecka (Broniewskiego · Niepodległości Ave)',
    lengthKm: 15.6,
    stopsCount: 28,
  },
];
