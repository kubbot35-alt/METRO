import type { ISpeedLimitZone, TrackAlignmentIntensity } from './trackTypes';

export type MetroLineId = string;

export type RouteDirection = 'normal' | 'reverse';

export type DoorSide = 'left' | 'right';

export type DoorState = 'closed' | 'open';

export type PlatformLayout = 'island' | 'side';

export type DepotId = 'stp_kabaty' | 'stp_karolin';

export type TimeOfDayId = 'rush' | 'midday' | 'sunset' | 'evening' | 'night_service';

export type LanguageId = 'pl' | 'en';

export type TurnaroundPhase =
  | 'inactive'
  | 'entering_siding'
  | 'ready_to_switch'
  | 'switching_cab';

export interface IStationSpec {
  readonly id: number;
  readonly name: string;
  readonly code: string;
  readonly distanceM: number;
  readonly stopZoneHalfWidthM: number;
  readonly platformLengthM: number;
  readonly platformLayout?: PlatformLayout;
  readonly platformSide?: DoorSide;
  readonly accentHex: number;
  readonly wallBaseHex?: number;
  readonly waitingPassengers: number;
}

export interface IMetroLineSpec {
  readonly id: MetroLineId;
  readonly badgeCode?: string;
  readonly isCustom?: boolean;
  readonly name: string;
  readonly routeLabel: string;
  readonly destinationLed: string;
  readonly oppositeDestinationLed: string;
  readonly colorHex: number;
  readonly cssColor: string;
  readonly hasSurfaceStart: boolean;
  readonly tunnelPortalDistanceM: number | null;
  readonly depotId?: DepotId;
  readonly alignmentIntensity?: TrackAlignmentIntensity;
  readonly direction?: RouteDirection;
  readonly startStationIndex?: number;
  readonly fullStationCount?: number;
  readonly stations: readonly IStationSpec[];
  readonly speedZones: readonly ISpeedLimitZone[];
}

export interface IStationProgress {
  readonly stationIndex: number;
  readonly station: IStationSpec;
  readonly distanceToTargetM: number;
  readonly inStopZone: boolean;
  readonly boarded: boolean;
}

export interface ICustomStationDraft {
  readonly name: string;
  readonly wallHex: string;
  readonly platformLayout: PlatformLayout;
  readonly spacingFromPrevM: number;
}

export interface ICustomLineDraft {
  readonly id: string;
  readonly name: string;
  readonly destinationLed: string;
  readonly cssColor: string;
  readonly hasSurfaceStart: boolean;
  readonly alignmentIntensity: TrackAlignmentIntensity;
  readonly stations: readonly ICustomStationDraft[];
}
