import type { DynamicTimeRate } from '../../engine/systems';
import type { ChallengeId, GameModeId, MetroLineId, TimeOfDayId, TrainModelId, WeatherModeId } from '../../engine/types';

export type RosterDayIndex = 0 | 1 | 2 | 3 | 4;

export interface IWeeklyRosterDaySpec {
  readonly dayIndex: RosterDayIndex;
  readonly dayCodePl: string;
  readonly dayCodeEn: string;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly descriptionPl: string;
  readonly descriptionEn: string;
  readonly lineId: MetroLineId;
  readonly trainModelId: TrainModelId;
  readonly timeOfDayId: TimeOfDayId;
  readonly weatherMode: WeatherModeId;
  readonly gameMode: GameModeId;
  readonly challengeId?: ChallengeId;
  readonly coldDarkStart: boolean;
  readonly depotHallStart: boolean;
  readonly dynamicTimeRate: DynamicTimeRate;
}

export interface IWeeklyRosterDayResult {
  readonly dayIndex: RosterDayIndex;
  readonly completed: boolean;
  readonly bestRatingPct: number;
  readonly completedAtIso: string | null;
}

export interface IWeeklyRosterState {
  readonly weekKey: string;
  readonly days: readonly IWeeklyRosterDayResult[];
  readonly weeklyBonusClaimed: boolean;
  readonly completedWeeksCount: number;
}

export interface IWeeklyRosterCompletionOutcome {
  readonly state: IWeeklyRosterState;
  readonly averageRatingPct: number;
  readonly completedDaysCount: number;
  readonly weeklyBonusAwardedNow: boolean;
  readonly bonusXp: number;
  readonly unlockedCabDecorNow: boolean;
}

export interface IWeeklyRosterService {
  getSchedule(): readonly IWeeklyRosterDaySpec[];
  loadState(): IWeeklyRosterState;
  saveState(state: IWeeklyRosterState): IWeeklyRosterState;
  recordDayCompletion(dayIndex: RosterDayIndex, ratingPct: number): IWeeklyRosterCompletionOutcome;
  resetWeek(): IWeeklyRosterState;
}
