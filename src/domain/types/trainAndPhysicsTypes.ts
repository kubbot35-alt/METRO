export type {
  ITrainAudioProfile,
  TrainLiveryId,
  ITrainVisualProfile,
  ITrainLiverySpec,
  ITrainPhysicsConfig,
  ITrainModelSpec,
  IControlInput,
  ITrainKinematics,
  ITrainPhysicsModel,
} from '../../engine/types';

export type EcoDrivingGrade = 'A+' | 'A' | 'B' | 'C' | 'D';

export interface IEcoDrivingState {
  readonly currentPowerKw: number;
  readonly consumedKwh: number;
  readonly regeneratedKwh: number;
  readonly netEnergyKwh: number;
  readonly coastingDistanceM: number;
  readonly coastingRatio: number;
  readonly ecoScorePercent: number;
  readonly grade: EcoDrivingGrade;
  readonly xpBonus: number;
  readonly regeneratingActive: boolean;
  readonly coastingActive: boolean;
}
