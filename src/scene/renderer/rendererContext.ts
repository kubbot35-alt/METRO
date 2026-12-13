import * as THREE from 'three';
import type { CabControlId, ICabHoverTooltip } from '../../domain/cabControlsCatalog';
import type { IFreeCamDroneState } from '../../domain/freeCamDroneController';
import { LINE_M1_STATIONS, METRO_LINE_M1 } from '../../domain/routeData';
import { DEFAULT_GAME_SETTINGS } from '../../domain/settingsService';
import { getLineTrackAlignment, type TrackAlignment } from '../../domain/trackAlignment';
import type {
  CctvPreviewChannel,
  DoorSide,
  IGameSettings,
  ISimulationSnapshot,
  TimeOfDayId,
  TrainModelId,
} from '../../domain/types';
import type { ISwietokrzyskaWalkthroughState } from '../../domain/swietokrzyskaTransferHub';
import type { IAdTexturePool } from '../adTexturePool';
import type { ICabRig } from '../cabBuilder';
import type { IMuseumFlashSpritesRig } from '../effects/museumFlashSprites';
import type { ILiveMirrorSystem } from '../liveMirrorSystem';
import type { INightCrewRig } from '../nightCrewBuilder';
import type { IPassengerInteriorRig } from '../passengerInteriorBuilder';
import type { IHandoverDriverNpcRig } from '../passengers/handoverDriverNpcBuilder';
import type { IPassengerRig } from '../passengerManager';
import type { IRainSystemRig } from '../rainSystemBuilder';
import type { ISemaphoreRig } from '../semaphoreBuilder';
import type { IMetroStationsRig } from '../stationBuilder';
import type { ISurfaceDepotRig } from '../surfaceDepotBuilder';
import type { ITrackworkRig } from '../trackworkBuilder';
import type { ITrainConsistRig } from '../trainMeshBuilder';
import type { IMetroTunnelRig } from '../tunnelBuilder';
import type { ITunnelEffectsRig } from '../tunnelEffectsBuilder';
import type { ITurnaroundSidingRig } from '../turnaroundSidingBuilder';
import type { IWalkAroundVisualsRig } from '../walkAroundVisuals';
import type { WalkInteractableId } from '../../domain/walkAroundTypes';
import {
  createInitialMuseumState,
  type IMuseumShowroomState,
  type MuseumHotspotId,
} from '../../domain/museumXrayCatalog';
import type { ITrainXrayCutawayRig } from '../depot/trainXrayCutawayBuilder';
import type { IStationDutyPropsRig } from '../station/stationDutyPropsBuilder';
import type { TunnelEvacuationRampAndPaxRig } from '../tunnel/tunnelEvacuationRampAndPaxBuilder';
import type { ISceneResources } from '../types';
import type { IScenePostProcessing } from './scenePostProcessing';
import { disposeTrailingTrainRenderRig, type ITrailingTrainRenderRig } from './trailingTrainSync';
import { sharedAssetRegistry } from '../shared/assetRegistry';

export interface ISceneRendererContext {
  readonly isSoftwareGl: boolean;
  renderer: THREE.WebGLRenderer | null;
  scene: THREE.Scene | null;
  camera: THREE.PerspectiveCamera | null;
  headlight: THREE.SpotLight | null;
  headlightTarget: THREE.Object3D | null;
  hemiLight: THREE.HemisphereLight | null;
  sunLight: THREE.DirectionalLight | null;
  stationLightA: THREE.PointLight | null;
  stationLightB: THREE.PointLight | null;
  signalLight: THREE.PointLight | null;
  oncomingLight: THREE.SpotLight | null;
  oncomingLightTarget: THREE.Object3D | null;
  leadingLight: THREE.SpotLight | null;
  leadingLightTarget: THREE.Object3D | null;
  fppFlashlight: THREE.SpotLight | null;
  fppFlashlightTarget: THREE.Object3D | null;
  cabFillLight: THREE.PointLight | null;
  cabRig: ICabRig | null;
  playerTrainRig: ITrainConsistRig | null;
  passengerInteriorRig: IPassengerInteriorRig | null;
  oncomingTrainRig: ITrainConsistRig | null;
  leadingTrainRig: ITrainConsistRig | null;
  trailingTrain: ITrailingTrainRenderRig | null;
  semaphoreRig: ISemaphoreRig | null;
  passengerRig: IPassengerRig | null;
  trackworkRig: ITrackworkRig | null;
  surfaceDepotRig: ISurfaceDepotRig | null;
  tunnelRig: IMetroTunnelRig | null;
  stationsRig: IMetroStationsRig | null;
  rainRig: IRainSystemRig | null;
  tunnelEffectsRig: ITunnelEffectsRig | null;
  nightCrewRig: INightCrewRig | null;
  handoverNpcRig: IHandoverDriverNpcRig | null;
  museumFlashRig: IMuseumFlashSpritesRig | null;
  turnaroundSidingRig: ITurnaroundSidingRig | null;
  walkAroundRig: IWalkAroundVisualsRig | null;
  museumXrayRig: ITrainXrayCutawayRig | null;
  stationDutyPropsRig: IStationDutyPropsRig | null;
  tunnelEvacRampRig: TunnelEvacuationRampAndPaxRig | null;
  adTexturePool: IAdTexturePool | null;
  liveMirrorSystem: ILiveMirrorSystem | null;
  interiorSideBlend: number;
  freeLookYawRad: number;
  freeLookPitchRad: number;
  titleOrbitSec: number;
  museumState: IMuseumShowroomState;
  museumCamPos: THREE.Vector3;
  museumLookTarget: THREE.Vector3;
  museumCamInitialized: boolean;
  lastSeatSpotSig: string | null;
  onCctvMonitorClick: ((side: DoorSide) => void) | null;
  onCabControlHover: ((tooltip: ICabHoverTooltip | null) => void) | null;
  onCabControlClick: ((controlId: CabControlId) => void) | null;
  onMcbBreakerClick: ((id: import('../../domain/equipmentCabinetSystem').McbCircuitId) => void) | null;
  onWalkAroundInteract: ((id: WalkInteractableId) => void) | null;
  onMuseumHotspotSelect: ((id: MuseumHotspotId) => void) | null;
  onMuseumOrbitDelta: ((yawDelta: number, pitchDelta: number, zoomDelta: number) => void) | null;
  cabinetViewBlend: number;
  pipOpen: boolean;
  pipChannel: CctvPreviewChannel;
  pipCanvas: HTMLCanvasElement | null;
  freeCamPose: IFreeCamDroneState | null;
  swietokrzyskaWalkthrough: ISwietokrzyskaWalkthroughState | null;
  lastSnapshot: ISimulationSnapshot | null;
  lastDtSec: number;
  usingLiveMirrorTextures: boolean | null;
  settings: IGameSettings;
  passengerDensity: number;
  fogDensityScale: number;
  alignment: TrackAlignment;
  worldResources: ISceneResources[];
  envTexture: THREE.Texture | null;
  enableIbl: boolean;
  postProcessing: IScenePostProcessing | null;
  container: HTMLElement | null;
  resizeObserver: ResizeObserver | null;
  detachResizeListeners: (() => void) | null;
  detachContextListeners: (() => void) | null;
  contextLost: boolean;
  currentExposure: number;
  maxAniso: number;
  appliedLineSignature: string | null;
  appliedModelSignature: string | null;
  appliedOncomingModelId: TrainModelId | null;
  appliedLeadingModelId: TrainModelId | null;
  appliedTimeOfDayId: TimeOfDayId | null;
}

export function createRendererContext(isSoftwareGl: boolean): ISceneRendererContext {
  return {
    isSoftwareGl,
    renderer: null, scene: null, camera: null, headlight: null, headlightTarget: null,
    hemiLight: null, sunLight: null, stationLightA: null, stationLightB: null,
    signalLight: null, oncomingLight: null, oncomingLightTarget: null, leadingLight: null, leadingLightTarget: null, fppFlashlight: null, fppFlashlightTarget: null, cabFillLight: null, cabRig: null,
    playerTrainRig: null, passengerInteriorRig: null, oncomingTrainRig: null, leadingTrainRig: null, trailingTrain: null,
    semaphoreRig: null, passengerRig: null, trackworkRig: null, surfaceDepotRig: null,
    tunnelRig: null, stationsRig: null, rainRig: null, tunnelEffectsRig: null,
    nightCrewRig: null, handoverNpcRig: null, museumFlashRig: null, turnaroundSidingRig: null, walkAroundRig: null, museumXrayRig: null, stationDutyPropsRig: null, tunnelEvacRampRig: null, adTexturePool: null, liveMirrorSystem: null,
    interiorSideBlend: 1, freeLookYawRad: 0, freeLookPitchRad: 0, titleOrbitSec: 0,
    museumState: createInitialMuseumState(), museumCamPos: new THREE.Vector3(), museumLookTarget: new THREE.Vector3(), museumCamInitialized: false,
    lastSeatSpotSig: null,
    onCctvMonitorClick: null, onCabControlHover: null, onCabControlClick: null, onMcbBreakerClick: null, onWalkAroundInteract: null, onMuseumHotspotSelect: null, onMuseumOrbitDelta: null, cabinetViewBlend: 0, pipOpen: false, pipChannel: 'auto',
    pipCanvas: null, freeCamPose: null, swietokrzyskaWalkthrough: null, lastSnapshot: null, lastDtSec: 0.016, usingLiveMirrorTextures: null,
    settings: DEFAULT_GAME_SETTINGS, passengerDensity: 1.0, fogDensityScale: 1.0,
    alignment: getLineTrackAlignment(METRO_LINE_M1.id, LINE_M1_STATIONS),
    worldResources: [], envTexture: null, enableIbl: true, postProcessing: null, container: null,
    resizeObserver: null, detachResizeListeners: null, detachContextListeners: null, contextLost: false, currentExposure: 1.0,
    maxAniso: 4, appliedLineSignature: null, appliedModelSignature: null,
    appliedOncomingModelId: null, appliedLeadingModelId: null, appliedTimeOfDayId: null,
  };
}

export function disposeLineWorldRigs(ctx: ISceneRendererContext): void {
  ctx.worldResources.forEach((res) => res.dispose());
  ctx.worldResources = [];
  ctx.tunnelRig?.dispose();
  ctx.tunnelRig = null;
  ctx.stationsRig?.dispose();
  ctx.stationsRig = null;
  ctx.surfaceDepotRig?.dispose();
  ctx.surfaceDepotRig = null;
  ctx.turnaroundSidingRig?.dispose();
  ctx.turnaroundSidingRig = null;
  ctx.passengerRig?.dispose();
  ctx.passengerRig = null;
  ctx.semaphoreRig?.dispose();
  ctx.semaphoreRig = null;
  sharedAssetRegistry.disposeByPrefixes(['m3_', 'psd_', 'm2_west_']);
  ctx.renderer?.renderLists?.dispose();
}

export function disposeAllRendererResources(ctx: ISceneRendererContext): void {
  disposeLineWorldRigs(ctx);
  ctx.adTexturePool?.dispose();
  ctx.rainRig?.dispose();
  ctx.tunnelEffectsRig?.dispose();
  ctx.nightCrewRig?.dispose();
  ctx.handoverNpcRig?.dispose();
  ctx.museumFlashRig?.dispose();
  ctx.liveMirrorSystem?.dispose();
  ctx.playerTrainRig?.dispose();
  ctx.passengerInteriorRig?.dispose();
  ctx.oncomingTrainRig?.dispose();
  ctx.leadingTrainRig?.dispose();
  disposeTrailingTrainRenderRig(ctx.scene, ctx.trailingTrain);
  ctx.trailingTrain = null;
  ctx.trackworkRig?.dispose();
  ctx.walkAroundRig?.dispose();
  ctx.museumXrayRig?.dispose();
  ctx.stationDutyPropsRig?.dispose();
  ctx.tunnelEvacRampRig?.dispose();
  ctx.cabRig?.dispose();
  ctx.postProcessing?.dispose();
  ctx.postProcessing = null;
  ctx.envTexture?.dispose();
  sharedAssetRegistry.disposeAll();
}
