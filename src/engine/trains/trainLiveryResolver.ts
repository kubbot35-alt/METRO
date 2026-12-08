import { TRAIN_LIVERIES } from './trainLiveryData';
import type {
  ITrainLiverySpec,
  ITrainModelSpec,
  ITrainVisualProfile,
  TrainLiveryId,
  TrainModelId,
} from '../types/trainTypes';

export { TRAIN_LIVERIES };

export function getLiveriesForTrain(trainModelId: TrainModelId): readonly ITrainLiverySpec[] {
  return TRAIN_LIVERIES.filter((l) => l.supportedTrains.includes(trainModelId));
}

export function getLiverySpec(liveryId: TrainLiveryId): ITrainLiverySpec {
  return TRAIN_LIVERIES.find((l) => l.id === liveryId) ?? TRAIN_LIVERIES[0];
}

export function applyLiveryToVisualProfile(
  baseVisual: ITrainVisualProfile,
  trainModelId: TrainModelId,
  liveryId: TrainLiveryId,
): ITrainVisualProfile {
  const spec = getLiverySpec(liveryId);
  if (!spec.supportedTrains.includes(trainModelId)) {
    return { ...baseVisual, liveryId: 'default' };
  }
  const override = spec.visualOverrides[trainModelId];
  return override ? { ...baseVisual, ...override, liveryId: spec.id } : { ...baseVisual, liveryId: spec.id };
}

export function applyLiveryToTrainSpec(
  baseSpec: ITrainModelSpec,
  liveryId: TrainLiveryId,
): ITrainModelSpec {
  return {
    ...baseSpec,
    visual: applyLiveryToVisualProfile(baseSpec.visual, baseSpec.id, liveryId),
  };
}
