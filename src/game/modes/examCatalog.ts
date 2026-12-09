import type { ExamId, MetroLineId, TimeOfDayId, TrainLiveryId, TrainModelId } from '../../engine/types';
import { LICENSE_EXAM_CATALOG } from './examSpecsData';

export const EXAM_PASS_THRESHOLD_PTS = 85;
export const EXAM_MAX_SCORE_PTS = 100;

export interface IExamCriterionSpec {
  readonly id: string;
  readonly maxPoints: number;
  readonly labelPl: string;
  readonly labelEn: string;
}

export interface IExamSpec {
  readonly id: ExamId;
  readonly trainModelId: TrainModelId;
  readonly rewardLiveryId: TrainLiveryId;
  readonly lineId: MetroLineId;
  readonly startStationSlice: number;
  readonly stationCount: number;
  readonly timeOfDayId: TimeOfDayId;
  readonly coldDarkRequired: boolean;
  readonly depotHallStart: boolean;
  readonly forceLeadingTrain: boolean;
  readonly forceMinimalHud: boolean;
  readonly scriptedTcmsFaultAtM: number | null;
  readonly scriptedCzuwakAtM: number | null;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly badgePl: string;
  readonly badgeEn: string;
  readonly subtitlePl: string;
  readonly subtitleEn: string;
  readonly requirementsPl: readonly string[];
  readonly requirementsEn: readonly string[];
  readonly criteria: readonly IExamCriterionSpec[];
}

export interface IExamCriterionResult {
  readonly id: string;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly earnedPoints: number;
  readonly maxPoints: number;
  readonly status: 'pending' | 'passed' | 'failed';
  readonly detailPl: string;
  readonly detailEn: string;
}

export interface IExamReport {
  readonly examId: ExamId;
  readonly trainModelId: TrainModelId;
  readonly rewardLiveryId: TrainLiveryId;
  readonly totalScore: number;
  readonly maxScore: number;
  readonly passThreshold: number;
  readonly passed: boolean;
  readonly abortedByS1: boolean;
  readonly criteria: readonly IExamCriterionResult[];
  readonly summaryPl: string;
  readonly summaryEn: string;
}

export interface IExamState {
  readonly active: boolean;
  readonly examId: ExamId;
  readonly spec: IExamSpec;
  readonly liveScore: number;
  readonly maxScore: number;
  readonly passThreshold: number;
  readonly criteria: readonly IExamCriterionResult[];
  readonly report: IExamReport | null;
}

export { LICENSE_EXAM_CATALOG };

export function getLicenseExamSpec(examId: ExamId): IExamSpec {
  return LICENSE_EXAM_CATALOG.find((e) => e.id === examId) ?? LICENSE_EXAM_CATALOG[0];
}
