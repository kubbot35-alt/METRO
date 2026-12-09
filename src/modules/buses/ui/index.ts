export interface IBusStageChecklistItem {
  readonly layer: string;
  readonly descPl: string;
  readonly descEn: string;
}

export const BUS_STAGE3_ARCHITECTURE_LAYERS: readonly IBusStageChecklistItem[] = [
  { layer: 'scene/', descPl: 'Ulice Warszawy, buspasy, zatoki przystankowe, ładowarki pantografowe', descEn: 'Warsaw avenues, bus lanes, bus bays, pantograph chargers' },
  { layer: 'physics/', descPl: 'Fizyka kół, przegub 18m, retarder, przyklęk ECAS i rampa', descEn: 'Wheel physics, 18m articulation joint, retarder, ECAS kneeling & ramp' },
  { layer: 'vehicles/', descPl: 'Kokpity VDV/FAP: Solaris Urbino 12 Electric & Urbino 18', descEn: 'VDV/FAP dashboards: Solaris Urbino 12 Electric & Urbino 18' },
  { layer: 'routes/', descPl: 'Linie 175 (Lotnisko), 180 (Trakt Królewski), 523 + zajezdnia MZA', descEn: 'Routes 175 (Airport), 180 (Royal Route), 523 + MZA depot' },
];
