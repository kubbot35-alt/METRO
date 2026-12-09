import type { DoorSide, DoorState, GameModeId, GamePhase, PlatformLayout, TrainModelId, TurnaroundPhase } from './types';
import type { StationWalkZone } from './stationMezzanineGeometry';

export type WalkAroundLocation = 'depot' | 'station' | 'siding' | 'tunnel' | 'som_station';
export type WalkSurfaceType = 'concrete' | 'granite' | 'car_floor';
export type InspectionPointId = 'coupler' | 'shoe' | 'lights_glass';
export type TunnelInteractableId = 'tunnel_valve' | 'tunnel_shoe' | 'tunnel_obstacle';
export type SomInteractableId = 'som_escalator' | 'som_sos' | 'som_luggage' | 'som_aed';
export type WalkInteractableId =
  | InspectionPointId
  | TunnelInteractableId
  | SomInteractableId
  | 'front_cab'
  | 'rear_cab'
  | 'service_board'
  | 'ticket_machine';

export interface IInspectionCheckpoint {
  readonly id: InspectionPointId;
  readonly inspected: boolean;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly detailPl: string;
  readonly detailEn: string;
  readonly localX: number;
  readonly localZ: number;
  readonly heightY: number;
}

export interface IWalkAroundMoveInput {
  readonly forward: boolean;
  readonly backward: boolean;
  readonly left: boolean;
  readonly right: boolean;
  readonly sprint: boolean;
  readonly yawRad?: number;
  readonly pitchRad?: number;
}

export interface IWalkAroundContext {
  readonly phase: GamePhase;
  readonly gameMode: GameModeId;
  readonly trainModelId: TrainModelId;
  readonly speedKmh: number;
  readonly positionM: number;
  readonly hasSurfaceStart: boolean;
  readonly inDepotArea: boolean;
  readonly distanceToStationM: number;
  readonly nearestStationDistanceM?: number;
  readonly platformLayout?: PlatformLayout;
  readonly passengerPlatformRoamActive?: boolean;
  readonly platformSide: DoorSide;
  readonly doorState: DoorState;
  readonly turnaroundPhase: TurnaroundPhase;
  readonly turnaroundStep1Secured?: boolean;
  readonly coldDarkEnabled: boolean;
  readonly parkingBrakeSecured?: boolean;
  readonly tunnelInterventionActive?: boolean;
  readonly tunnelTargetId?: TunnelInteractableId | null;
  readonly tunnelTargetLocalX?: number;
  readonly tunnelTargetLocalZ?: number;
  readonly tunnelVestEquipped?: boolean;
  readonly somTargetId?: SomInteractableId | null;
  readonly somTargetLocalX?: number;
  readonly somTargetLocalZ?: number;
}

export interface IWalkAroundState {
  readonly active: boolean;
  readonly canEnter: boolean;
  readonly location: WalkAroundLocation;
  readonly platformSide: DoorSide;
  readonly localX: number;
  readonly localZ: number;
  readonly floorY?: number;
  readonly walkZone?: StationWalkZone;
  readonly anchorStationDistanceM?: number | null;
  readonly eyeY: number;
  readonly yawRad: number;
  readonly pitchRad: number;
  readonly bobPhase: number;
  readonly bobOffsetY: number;
  readonly isMoving: boolean;
  readonly inInteriorCorridor: boolean;
  readonly canUseInteriorCorridor: boolean;
  readonly surfaceType: WalkSurfaceType;
  readonly checkpoints: readonly IInspectionCheckpoint[];
  readonly inspectedCount: number;
  readonly totalCheckpoints: number;
  readonly inspectionCompleted: boolean;
  readonly inspectionXpBonusPct: number;
  readonly nearbyInteractable: WalkInteractableId | null;
  readonly canBoardFrontCab: boolean;
  readonly canBoardRearCab: boolean;
  readonly flashlightOn: boolean;
  readonly thirdRailBlocked: boolean;
  readonly fareGateBlocked?: boolean;
  readonly hasValidTicket?: boolean;
  readonly vestEquipped: boolean;
}

export interface IWalkAroundStepResult {
  readonly footstepTriggered: boolean;
  readonly surfaceType: WalkSurfaceType;
}

export interface IWalkInteractOutcome {
  readonly action:
    | 'none'
    | 'inspected'
    | 'board_front_cab'
    | 'board_rear_cab'
    | 'service_board'
    | 'ticket_machine'
    | 'tunnel_repair'
    | 'som_interact';
  readonly checkpointId?: InspectionPointId;
  readonly tunnelTargetId?: TunnelInteractableId;
  readonly somTargetId?: SomInteractableId;
  readonly allCompletedNow?: boolean;
  readonly feedbackPl?: string;
  readonly bonusPoints?: number;
}

export interface IWalkAroundController {
  reset(): void;
  canEnter(ctx: IWalkAroundContext): boolean;
  enter(ctx: IWalkAroundContext): boolean;
  forceEnterSomStation(platformSide: DoorSide): void;
  exit(): boolean;
  toggleFlashlight(): boolean;
  grantFareTicket?(): void;
  step(move: IWalkAroundMoveInput, ctx: IWalkAroundContext, dtSec: number): IWalkAroundStepResult;
  interact(ctx: IWalkAroundContext, explicitTarget?: WalkInteractableId): IWalkInteractOutcome;
  inspectPoint(id: InspectionPointId, ctx: IWalkAroundContext): IWalkInteractOutcome;
  setLookAngles(yawRad: number, pitchRad: number): void;
  getState(ctx: IWalkAroundContext): IWalkAroundState;
}
