export interface ITramStageChecklistItem {
  readonly layer: string;
  readonly descPl: string;
  readonly descEn: string;
}

export const TRAM_STAGE2_ARCHITECTURE_LAYERS: readonly ITramStageChecklistItem[] = [
  { layer: 'scene/', descPl: 'Sieć trakcyjna 600V, zwrotnice sterowane, sygnalizatory pałkowe', descEn: '600V overhead catenary, automated turnouts, tram bar signals' },
  { layer: 'physics/', descPl: 'Dynamika tramwaju, hamulce szynowe, piasecznica i poślizg', descEn: 'Tram dynamics, magnetic track brakes, sanding & wheel slip' },
  { layer: 'vehicles/', descPl: 'Kabiny 3D: Konstal 105Na, Pesa 120Na Swing, Hyundai 140N', descEn: '3D Cabs: Konstal 105Na, Pesa 120Na Swing, Hyundai 140N' },
  { layer: 'routes/', descPl: 'Korytarze linii 9, 17, 33 + zajezdnia R-3 Mokotów / R-5 Annopol', descEn: 'Corridors 9, 17, 33 + R-3 Mokotów / R-5 Annopol depots' },
];
