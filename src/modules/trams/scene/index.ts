export interface ITramSceneDescriptor {
  readonly depotId: 'mokotow' | 'wola' | 'praga' | 'zoliborz' | 'annopol';
  readonly catenaryVoltageV: 600;
  readonly trackGaugeMm: 1435;
}

export const DEFAULT_TRAM_SCENE_DESCRIPTOR: ITramSceneDescriptor = {
  depotId: 'mokotow',
  catenaryVoltageV: 600,
  trackGaugeMm: 1435,
};
