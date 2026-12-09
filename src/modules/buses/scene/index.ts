export interface IBusSceneDescriptor {
  readonly depotId: 'woronicza' | 'ostrobramska' | 'stalowa' | 'kleszczowa';
  readonly busLanePriorityEnabled: boolean;
  readonly chargerGantryVoltageV: 750;
}

export const DEFAULT_BUS_SCENE_DESCRIPTOR: IBusSceneDescriptor = {
  depotId: 'woronicza',
  busLanePriorityEnabled: true,
  chargerGantryVoltageV: 750,
};
