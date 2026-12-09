export * from './TramTitleOverlay';
export * from './TramPlayingHud';
export * from './TramModals';

export interface ITramStageChecklistItem {
  readonly layer: string;
  readonly descPl: string;
  readonly descEn: string;
}

export const TRAM_STAGE2_ARCHITECTURE_LAYERS: readonly ITramStageChecklistItem[] = [
  { layer: 'scene/', descPl: 'Sieć trakcyjna 600V, zwrotnice sterowane, sygnalizatory pałkowe SB', descEn: '600V overhead catenary, automated turnouts, SB tram bar signals' },
  { layer: 'physics/', descPl: 'Dynamika tramwaju, hamulce szynowe, piasecznica i poślizg', descEn: 'Tram dynamics, magnetic track brakes, sanding & wheel slip' },
  { layer: 'vehicles/', descPl: 'Pesa 120Na Swing #3148 (5 członów, klikalna kabina 3D)', descEn: 'Pesa 120Na Swing #3148 (5 sections, clickable 3D cab)' },
  { layer: 'routes/', descPl: 'Linia 9: Pl. Narutowicza ↔ Most Poniatowskiego ↔ Wiatraczna', descEn: 'Line 9: Narutowicz Sq. ↔ Poniatowski Bridge ↔ Wiatraczna' },
];
