export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type DoorState = 'closed' | 'open';

export type DoorSide = 'left' | 'right';

export type SignalAspect = 'green' | 'yellow' | 'red';

export type WarsawSignalCode = 'S1' | 'S2' | 'S5' | 'S10' | 'S13' | 'Ms1' | 'Ms2' | 'Sz';

export type SemaphoreKind = 'tunnel' | 'mast' | 'dwarf_shunt';

export type ExamId = 'exam_seria81' | 'exam_inspiro' | 'exam_varsovia' | 'exam_alstom';

export type FeedbackTone = 'neutral' | 'success' | 'warning' | 'danger';

export type TrainModelId = 'seria81' | 'alstom' | 'inspiro' | 'varsovia';

export type TrainVisualTheme = 'retro' | 'alstom' | 'modern' | 'varsovia';

export type PhotoFilterId =
  | 'normal'
  | 'cinematic'
  | 'vhs'
  | 'noir'
  | 'night_cinema'
  | 'analog_81'
  | 'golden_hour'
  | 'mono';

export type StoryScenarioId = 'winter_morning_m1' | 'power_fault_node' | 'last_night_run';

export type ScenarioMedal = 'none' | 'bronze' | 'silver' | 'gold';

export type CameraMode = 'cab' | 'mirror' | 'exterior' | 'interior' | 'bogie' | 'station' | 'cinematic' | 'railfan';

export type CctvPreviewChannel = 'auto' | 'left' | 'right' | 'interior';

export type TimeOfDayId = 'rush' | 'midday' | 'sunset' | 'evening' | 'night_service';
export type ColdDarkStepId = 'battery' | 'third_rail' | 'brake_test' | 'reverser_sip';

export type HeadlightMode = 'off' | 'low' | 'high';

export type MetroLineId = string;

export type RouteDirection = 'normal' | 'reverse';

export type TrackAlignmentIntensity = 'flat' | 'moderate' | 'curvy';

export type GameModeId = 'duty' | 'full_shift' | 'sandbox' | 'challenge' | 'academy' | 'passenger' | 'trainspotting' | 'dispatcher' | 'exam' | 'station_duty';

export type LanguageId = 'pl' | 'en';

export type AtoStatus =
  | 'off'
  | 'cruising'
  | 'signal-hold'
  | 'approaching'
  | 'boarding'
  | 'departing';

export type DepotId = 'stp_kabaty' | 'stp_karolin';

export type ChallengeId =
  | 'inverter_fault'
  | 'technical_run'
  | 'black_series'
  | 'night_service'
  | 'rescue_towing'
  | 'rescue_vistula_m2'
  | 'stadium_match'
  | 'homologation_test'
  | 'museum_night'
  | 'depot_shunting'
  | 'tunnel_evacuation';

export type WeatherModeId = 'clear' | 'rain' | 'snow' | 'fog' | 'dynamic';

export type DynamicWeatherStageId =
  | 'clear_sky'
  | 'gathering_clouds'
  | 'thunderstorm'
  | 'clearing'
  | 'snow_squall';

export type GraphicsQualityId = 'low' | 'medium' | 'high' | 'ultra';

export type ResolutionScaleId = '75' | '100' | 'native';

export type PlatformLayout = 'island' | 'side';

export type TouchControlsMode = 'auto' | 'on' | 'off';

export type OncomingTrainMode =
  | 'cruise'
  | 'station-arriving'
  | 'station-dwelling'
  | 'station-departing';

export type NightCrewStatus = 'upcoming' | 'approaching' | 'passed_ok' | 'violated';

export type WheelSlipKind = 'none' | 'slip' | 'slide';

export interface IWeatherState {
  readonly mode: WeatherModeId;
  readonly wipersOn: boolean;
  readonly wiperPhaseRad: number;
  readonly rainIntensity: number;
  readonly snowIntensity: number;
  readonly frostIntensity: number;
  readonly wetRailsActive: boolean;
  readonly wheelSlipActive: boolean;
  readonly wheelSlipKind: WheelSlipKind;
  readonly sanderActive: boolean;
  readonly adhesionCoeff: number;
  readonly frictionMu?: number;
  readonly sandLevelPercent?: number;
  readonly sandEmpty?: boolean;
  readonly wspActive?: boolean;
  readonly wheelSlipIntensity?: number;
  readonly wetness?: number;
  readonly dynamicStage?: DynamicWeatherStageId;
  readonly lightningFlashIntensity?: number;
  readonly thunderCountdownSec?: number | null;
}

export interface ILightingAndSparksState {
  readonly headlightMode: HeadlightMode;
  readonly cabLightOn: boolean;
  readonly sunVisorDown: boolean;
  readonly dimHighBeamPromptActive: boolean;
  readonly highBeamCourtesyCount: number;
  readonly sparkIntensity: number;
  readonly sparkSide: DoorSide;
  readonly sparkEventId: number;
}

export interface INightCrewCheckpoint {
  readonly id: number;
  readonly distanceM: number;
  readonly side: DoorSide;
  readonly locationKind: 'tunnel' | 'station';
  readonly locationLabel: string;
  readonly status: NightCrewStatus;
  readonly hornSounded: boolean;
  readonly maxPassSpeedKmh: number;
}

export interface INightGrindingZone {
  readonly id: number;
  readonly startM: number;
  readonly endM: number;
  readonly locationLabel: string;
  readonly progress01: number;
  readonly completed: boolean;
}

export interface INightInspectionState {
  readonly active: boolean;
  readonly checkpoints: readonly INightCrewCheckpoint[];
  readonly activeApproachCrew: INightCrewCheckpoint | null;
  readonly activeApproachDistanceM: number | null;
  readonly speedSafeNow: boolean;
  readonly totalCount: number;
  readonly passedCount: number;
  readonly violatedCount: number;
  readonly maxWorkSpeedKmh?: number;
  readonly adjacentThirdRailDeenergized?: boolean;
  readonly grinderEnabled?: boolean;
  readonly grinderSparkingNow?: boolean;
  readonly grindingZones?: readonly INightGrindingZone[];
  readonly activeGrindingZone?: INightGrindingZone | null;
  readonly overallGrindingPercent?: number;
  readonly grindingZonesCompletedCount?: number;
}

export type HudVisibilityMode = 'full' | 'minimal' | 'clean';

export type OperationalEventsMode = 'off' | 'low' | 'realistic' | 'frequent';

export type StreetDetailDensityId = 'low' | 'medium' | 'high';
export type MirrorQualityId = 'low' | 'medium' | 'high';

export interface IGameSettings {
  readonly masterVolume: number;
  readonly trainVolume: number;
  readonly voiceVolume: number;
  readonly alertsVolume: number;
  readonly propulsionVolume?: number;
  readonly trackEnvVolume?: number;
  readonly pneumaticsCabVolume?: number;
  readonly paRadioVolume?: number;
  readonly voiceAnnouncerEnabled?: boolean;
  readonly graphicsQuality: GraphicsQualityId;
  readonly resolutionScale?: ResolutionScaleId;
  readonly streetDetailDensity?: StreetDetailDensityId;
  readonly mirrorQuality?: MirrorQualityId;
  readonly cabCameraMotionScale?: number;
  readonly cabFovDeg: number;
  readonly showFps: boolean;
  readonly gamepadVibration: boolean;
  readonly gamepadVibrationIntensity?: number;
  readonly keyBindings?: Partial<import('../keyBindings').IKeyBindingsMap>;
  readonly touchControlsMode: TouchControlsMode;
  readonly liveMirrorsEnabled: boolean;
  readonly sop2InterventionEnabled: boolean;
  readonly caShpEnabled?: boolean;
  readonly cabShakeEnabled: boolean;
  readonly hudMode?: HudVisibilityMode;
  readonly bloomEnabled?: boolean;
  readonly aoEnabled?: boolean;
  readonly exposurePercent?: number;
  readonly coldDarkHintsEnabled?: boolean;
  readonly operationalEventsMode?: OperationalEventsMode;
  readonly randomEventsEnabled?: boolean;
  readonly defaultWeatherMode?: WeatherModeId;
  readonly language: LanguageId;
}
