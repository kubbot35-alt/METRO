import type { CabControlId, ICabHoverTooltip } from '../domain/cabControlsCatalog';
import type { ICabDecorConfig } from '../domain/cabDecorTypes';
import type { IFreeCamDroneState } from '../domain/freeCamDroneController';
import type { ISwietokrzyskaWalkthroughState } from '../domain/swietokrzyskaTransferHub';
import type { WalkInteractableId } from '../domain/walkAroundTypes';
import type {
  CctvPreviewChannel,
  DoorSide,
  IGameSettings,
  IPhotoCameraState,
  ISimulationSnapshot,
  PhotoFilterId,
} from '../domain/types';

export interface IPhotoAnchorPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly fovDeg: number;
  readonly keepInteriorVisible: boolean;
}

export interface ISceneResources {
  dispose(): void;
}

export interface IMetroSceneRenderer {
  mount(container: HTMLElement): void;
  applySettings?(settings: IGameSettings): void;
  setCctvPreviewState?(
    open: boolean,
    channel: CctvPreviewChannel,
    canvas: HTMLCanvasElement | null,
  ): void;
  setOnCctvMonitorClick?(callback: ((side: DoorSide) => void) | null): void;
  setOnCabControlHover?(callback: ((tooltip: ICabHoverTooltip | null) => void) | null): void;
  setOnCabControlClick?(callback: ((controlId: CabControlId) => void) | null): void;
  setOnMcbBreakerClick?(callback: ((id: import('../domain/equipmentCabinetSystem').McbCircuitId) => void) | null): void;
  setOnWalkAroundInteract?(callback: ((id: WalkInteractableId) => void) | null): void;
  setMuseumShowroomState?(state: import('../domain/museumXrayCatalog').IMuseumShowroomState): void;
  setOnMuseumHotspotSelect?(callback: ((id: import('../domain/museumXrayCatalog').MuseumHotspotId) => void) | null): void;
  setOnMuseumOrbitDelta?(callback: ((yawDelta: number, pitchDelta: number, zoomDelta: number) => void) | null): void;
  getFreeLookAngles?(): { readonly yawRad: number; readonly pitchRad: number };
  addExternalFreeLookDelta?(yawDeltaRad: number, pitchDeltaRad: number): void;
  cycleTimetablePage?(): void;
  setCabDecorConfig?(config: ICabDecorConfig): void;
  update(snapshot: ISimulationSnapshot, dtSec: number): void;
  getPhotoAnchorPose?(snapshot: ISimulationSnapshot): IPhotoAnchorPose | null;
  setPhotoModePose?(
    pose: IPhotoCameraState | null,
    snapshot: ISimulationSnapshot,
    keepInteriorVisible?: boolean,
  ): void;
  getFreeCamAnchorPose?(snapshot: ISimulationSnapshot): IPhotoAnchorPose | null;
  setFreeCamPose?(pose: IFreeCamDroneState | null, snapshot?: ISimulationSnapshot): void;
  setSwietokrzyskaWalkthroughState?(state: ISwietokrzyskaWalkthroughState | null): void;
  captureScreenshotPng?(
    filterId: PhotoFilterId,
    options?: { readonly exposureEv?: number; readonly showWatermark?: boolean },
  ): string | null;
  getDrawCalls?(): number;
  render(): void;
  isSoftwareRenderer(): boolean;
  scheduleNextFrame(callback: () => void): number;
  cancelScheduledFrame(handle: number): void;
  dispose(): void;
}
