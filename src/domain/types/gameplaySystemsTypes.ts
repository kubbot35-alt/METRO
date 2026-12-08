import type { ChallengeId, DoorSide, FeedbackTone, MetroLineId, TimeOfDayId } from './coreTypes';
import type { AchievementId } from './telemetryAndCareerTypes';

export interface IAchievementSpec {
  readonly id: AchievementId;
  readonly title: string;
  readonly description: string;
  readonly category: 'course' | 'skill' | 'milestone' | 'challenge';
}

export interface IChallengeSpec {
  readonly id: ChallengeId;
  readonly title: string;
  readonly shortLabel: string;
  readonly badge: string;
  readonly description: string;
  readonly objectiveSummary: string;
  readonly tractionMultiplier: number;
  readonly skipStations: boolean;
  readonly stationPassLimitKmh: number | null;
  readonly maxAllowedDelaySec: number | null;
  readonly forceTimeOfDay: TimeOfDayId | null;
  readonly forceLineId?: MetroLineId | null;
  readonly forceLeadingTrain?: boolean;
  readonly stationSurge?: { readonly stationName: string; readonly waitingMultiplier: number } | null;
  readonly redSignalProbability: number | null;
  readonly doorFaultProbability: number | null;
  readonly czuwakMinSec: number | null;
  readonly czuwakMaxSec: number | null;
  readonly rewardAchievementId: AchievementId;
}

export interface IChallengeOutcome {
  readonly passed: boolean;
  readonly reason: string;
}

export type RadioDispatchCategory = 'traffic' | 'platform' | 'slippery' | 'inspection' | 'headway';

export interface IRadioDispatchState {
  readonly active: boolean;
  readonly messageId: number;
  readonly text: string;
  readonly spokenText: string;
  readonly stationName?: string;
  readonly category: RadioDispatchCategory;
  readonly remainingSec: number;
  readonly maxWindowSec: number;
  readonly acknowledgedCount: number;
  readonly slipperyRailsActive: boolean;
}

export type AcademyStepNumber = 1 | 2 | 3 | 4 | 5;

export type AcademyHighlightTarget =
  | 'headlights' | 'horn' | 'throttle' | 'signal'
  | 'czuwak' | 'radio' | 'doors-left' | 'doors-right' | null;

export interface IAcademySubTask {
  readonly label: string;
  readonly done: boolean;
}

export interface IAcademySnapshot {
  readonly currentStep: AcademyStepNumber;
  readonly totalSteps: number;
  readonly title: string;
  readonly instruction: string;
  readonly gamepadHint: string;
  readonly subTasks: readonly IAcademySubTask[];
  readonly highlightTarget: AcademyHighlightTarget;
  readonly completed: boolean;
  readonly stepFlashSec: number;
}

export interface ICameraNotice {
  readonly id: number;
  readonly label: string;
  readonly remainingSec: number;
}

export interface IFeedbackMessage {
  readonly id: number;
  readonly text: string;
  readonly pointsDelta: number;
  readonly tone: FeedbackTone;
  readonly remainingSec: number;
}

export interface IAnnouncementState {
  readonly id: number;
  readonly text: string;
  readonly spokenText?: string;
  readonly stationName?: string;
  readonly platformSide?: DoorSide;
  readonly kind: 'next' | 'arrival' | 'door_closing';
  readonly remainingSec: number;
}

export type PunctualityStatus = 'on-time' | 'slight-delay' | 'heavy-delay';
export type DoorFaultPhase = 'none' | 'awaiting-retry' | 'resetting';
export type TimetableEntryStatus =
  | 'upcoming'
  | 'at_station'
  | 'departed_on_time'
  | 'departed_early'
  | 'departed_late'
  | 'skipped';

export interface ITimetableStationEntry {
  readonly stationId: number;
  readonly stationIndex: number;
  readonly stationName: string;
  readonly stationCode: string;
  readonly platformSide: DoorSide;
  readonly distanceM: number;
  readonly plannedArrivalClockSec: number;
  readonly plannedDepartureClockSec: number;
  readonly actualArrivalClockSec: number | null;
  readonly actualDepartureClockSec: number | null;
  readonly arrivalDeviationSec: number | null;
  readonly departureDeviationSec: number | null;
  readonly earlyDepartureSec: number;
  readonly status: TimetableEntryStatus;
}

export interface IScheduleSnapshot {
  readonly currentClockSec: number;
  readonly nextArrivalClockSec: number;
  readonly nextDepartureClockSec?: number;
  readonly deviationSec: number;
  readonly status: PunctualityStatus;
  readonly averageDeviationSec: number;
  readonly punctualitySamples: number;
  readonly punctualArrivalsCount?: number;
  readonly earlyDeparturesCount?: number;
  readonly entries?: readonly ITimetableStationEntry[];
}

export interface IDoorFaultState {
  readonly phase: DoorFaultPhase;
  readonly remainingSec: number;
  readonly blockedCarNumber?: number | null;
  readonly photocellBlocked?: boolean;
}

export type CzuwakPhase = 'idle' | 'lamp' | 'buzzer' | 'lockout';

export interface ICzuwakState {
  readonly active: boolean;
  readonly remainingSec: number;
  readonly maxWindowSec: number;
  readonly phase?: CzuwakPhase;
  readonly enabled?: boolean;
  readonly buzzerActive?: boolean;
  readonly tcmsResetRequired?: boolean;
  readonly inactivitySec?: number;
  readonly lampDurationSec?: number;
  readonly buzzerDurationSec?: number;
}

export type ComfortEventKind = 'harsh_brake' | 'emergency_brake' | 'lever_jerk' | 'fast_curve';

export interface IPassengerComfortState {
  readonly currentPercent: number;
  readonly averagePercent: number;
  readonly longitudinalG: number;
  readonly lateralG: number;
  readonly totalG: number;
  readonly smoothDrivingActive: boolean;
  readonly harshEventsCount: number;
  readonly endBonusPoints: number;
}

export type PaAnnouncementId =
  | 'stand_clear_doors'
  | 'tunnel_stop_apology'
  | 'wet_rails_caution'
  | 'passenger_ebrake_check'
  | 'terminus_exit'
  | 'nonstop_pass';

export interface IPaAnnouncementSpec {
  readonly id: PaAnnouncementId;
  readonly shortTitlePl: string;
  readonly shortTitleEn: string;
  readonly textPl: string;
  readonly textEn: string;
  readonly effectHintPl: string;
  readonly effectHintEn: string;
  readonly cooldownSec: number;
}

export interface IPaActiveMessage {
  readonly id: number;
  readonly specId: PaAnnouncementId;
  readonly textPl: string;
  readonly textEn: string;
  readonly remainingSec: number;
}

export interface IPaIntercomState {
  readonly activeMessage: IPaActiveMessage | null;
  readonly cooldownRemainingSec: number;
  readonly announcementsUsedCount: number;
  readonly doorFaultProtectionActive: boolean;
}

import type { TurnaroundPhase } from '../../engine/types/stationTypes';
export type { TurnaroundPhase };

export type TurnaroundProcedureStepId =
  | 'secure_active_cab'
  | 'move_to_opposite_cab'
  | 'activate_opposite_cab'
  | 'completed';

export interface ITurnaroundProcedureState {
  readonly activeStep: TurnaroundProcedureStepId;
  readonly leverNeutral: boolean;
  readonly parkingBrakeApplied: boolean;
  readonly deskDeactivated: boolean;
  readonly step1Complete: boolean;
  readonly movedToOppositeCab: boolean;
  readonly walkAroundBonusEarned: boolean;
  readonly step2Complete: boolean;
  readonly oppositeDeskActivated: boolean;
  readonly markerLightsConfigured: boolean;
  readonly sipDirectionReversed: boolean;
  readonly radioDepartureReported: boolean;
  readonly step3Complete: boolean;
}

export type TurnaroundProcedureActionId =
  | 'apply_parking_brake'
  | 'deactivate_desk'
  | 'move_walk_transfer'
  | 'activate_opposite_desk'
  | 'configure_lights'
  | 'reverse_sip'
  | 'report_radio_ready'
  | 'start_cab_switch';

export type LiveDispatchOrderKind = 'station_hold' | 'short_turn' | 'substitute_sz';

export interface ILiveDispatchOrderState {
  readonly active: boolean;
  readonly orderId: number;
  readonly kind: LiveDispatchOrderKind | null;
  readonly confirmed: boolean;
  readonly stationIndex: number | null;
  readonly stationName: string;
  readonly signalId: number | null;
  readonly signalDesignation: string;
  readonly holdTotalSec: number;
  readonly holdRemainingSec: number;
  readonly readyForShortTurnSiding: boolean;
  readonly messagePl: string;
  readonly messageEn: string;
  readonly completedCount: number;
  readonly violatedCount: number;
}

export interface ITurnaroundState {
  readonly phase: TurnaroundPhase;
  readonly canEnterSiding: boolean;
  readonly directTerminusMode?: boolean;
  readonly sidingStartM: number;
  readonly bufferStopM: number;
  readonly distanceToBufferM: number;
  readonly inStopZone: boolean;
  readonly maxSidingSpeedKmh: number;
  readonly switchProgress: number;
  readonly legsCompleted: number;
  readonly cumulativeDistanceM: number;
  readonly technicalDiversionCompleted?: boolean;
  readonly procedure?: ITurnaroundProcedureState;
}

export type Sop2Status = 'normal' | 'warning' | 'intervention';

export type Sop2TargetReason = 'curve' | 'station' | 'signal' | 'trackwork' | 'zone' | null;

export interface ISop2State {
  readonly currentLimitKmh: number;
  readonly targetLimitKmh: number | null;
  readonly targetDistanceM: number | null;
  readonly targetReason: Sop2TargetReason;
  readonly status: Sop2Status;
  readonly excessKmh: number;
  readonly overspeedHoldSec: number;
  readonly interventionActive: boolean;
  readonly interventionEnabled: boolean;
  readonly interventionsCount: number;
}
