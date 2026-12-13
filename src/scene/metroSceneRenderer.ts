import * as THREE from 'three';
import type { CabControlId, ICabHoverTooltip } from '../domain/cabControlsCatalog';
import type { ICabDecorConfig } from '../domain/cabDecorTypes';
import type { IFreeCamDroneState } from '../domain/freeCamDroneController';
import type { ISwietokrzyskaWalkthroughState } from '../domain/swietokrzyskaTransferHub';
import { CAMERA_FAR_PLANE_M, CAMERA_NEAR_PLANE_M } from '../domain/graphicsCalibration';
import type { CctvPreviewChannel, DoorSide, IGameSettings, IPhotoCameraState, ISimulationSnapshot, PhotoFilterId } from '../domain/types';
import { MetroCabMotionController, type ICabMotionController } from './cabMotionController';
import { CabDeskRaycaster, type ICabDeskRaycaster } from './renderer/cabDeskRaycaster';
import { PointerFreeLookController, type IFreeLookController } from './renderer/freeLookController';
import { createRendererContext, disposeAllRendererResources, type ISceneRendererContext } from './renderer/rendererContext';
import { SceneAtmosphereController, type ISceneAtmosphereController } from './renderer/sceneAtmosphereController';
import { SceneCameraController, type ISceneCameraController } from './renderer/sceneCameraController';
import { applyFreeCamDronePose, computeFreeCamAnchorPose } from './renderer/sceneDroneCameraHelper';
import { createScenePostProcessing } from './renderer/scenePostProcessing';
import { syncTrainAndWorldRigs } from './renderer/sceneRigSync';
import { captureFilteredScreenshotPng, pickCctvMonitorAtPointer } from './renderer/sceneScreenshotAndCctv';
import { SceneWorldBuilder, type ISceneWorldBuilder } from './renderer/sceneWorldBuilder';
import { applyGraphicsQualityToRenderer, attachCanvasResizeObserver, attachWebGlContextListeners, createMetroScene, createMetroWebGlRenderer, detectSoftwareWebGl, scheduleSoftwareGlFrame, setupSceneEnvironment } from './renderer/webGlLifecycle';
import { isModalOrUiOverlayTarget } from '../input/pointerLockGuard';
import type { WalkInteractableId } from '../domain/walkAroundTypes';
import type { IMuseumShowroomState, MuseumHotspotId } from '../domain/museumXrayCatalog';
import { pickMuseumHotspotAtPointer } from './renderer/museumShowroomCamera';
import { pickWalkAroundInteractableAtPointer } from './renderer/sceneWalkAroundHelper';
import { coreAssetRegistry } from '../core/assets/assetRegistry';
import { sharedAssetRegistry } from './shared/assetRegistry';
import type { IMetroSceneRenderer, IPhotoAnchorPose } from './types';

export class MetroSceneRenderer implements IMetroSceneRenderer {
  private readonly ctx: ISceneRendererContext;
  private readonly motion: ICabMotionController;
  private readonly atmosphere: ISceneAtmosphereController;
  private readonly cameras: ISceneCameraController;
  private readonly world: ISceneWorldBuilder;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private readonly cabRaycaster: ICabDeskRaycaster;
  private readonly freeLook: IFreeLookController;
  private museumDragPointerId: number | null = null;
  private museumDragLastX = 0;
  private museumDragLastY = 0;
  private museumDragDistPx = 0;

  public constructor(
    motion: ICabMotionController = new MetroCabMotionController(),
    atmosphere: ISceneAtmosphereController = new SceneAtmosphereController(),
    cameras: ISceneCameraController = new SceneCameraController(),
    world: ISceneWorldBuilder = new SceneWorldBuilder(),
    cabRaycaster: ICabDeskRaycaster = new CabDeskRaycaster(),
    freeLook: IFreeLookController = new PointerFreeLookController(),
  ) {
    this.ctx = createRendererContext(detectSoftwareWebGl());
    this.motion = motion; this.atmosphere = atmosphere;
    this.cameras = cameras; this.world = world;
    this.cabRaycaster = cabRaycaster; this.freeLook = freeLook;
  }

  public mount(container: HTMLElement): void {
    this.ctx.container = container;
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    this.ctx.scene = createMetroScene();
    this.ctx.camera = new THREE.PerspectiveCamera(this.ctx.settings.cabFovDeg, width / height, CAMERA_NEAR_PLANE_M, CAMERA_FAR_PLANE_M);
    this.ctx.camera.rotation.order = 'YXZ';
    const startFrame = this.ctx.alignment.sample(0);
    this.ctx.camera.position.set(startFrame.x, startFrame.y + 2.15, startFrame.z);
    this.ctx.camera.rotation.set(startFrame.pitch - 0.035, startFrame.yaw, 0);
    this.ctx.renderer = createMetroWebGlRenderer(width, height, this.ctx.isSoftwareGl);
    container.appendChild(this.ctx.renderer.domElement);
    this.ctx.renderer.domElement.addEventListener('pointerdown', this.handleCanvasPointerDown);
    this.ctx.renderer.domElement.addEventListener('pointermove', this.handleCanvasPointerMove);
    this.ctx.renderer.domElement.addEventListener('pointerup', this.handleCanvasPointerUp);
    this.ctx.renderer.domElement.addEventListener('pointerleave', this.handleCanvasPointerLeave);
    this.ctx.renderer.domElement.addEventListener('wheel', this.handleCanvasWheel, { passive: false });
    this.freeLook.attach(this.ctx.renderer.domElement);
    setupSceneEnvironment(this.ctx, this.ctx.renderer, this.ctx.scene);
    this.world.setupLights(this.ctx, this.ctx.scene, this.atmosphere);
    this.world.setupWorldAndCab(this.ctx, this.ctx.renderer, this.ctx.scene, this.ctx.camera);
    this.ctx.postProcessing = createScenePostProcessing(this.ctx.renderer, this.ctx.scene, this.ctx.camera, width, height, this.ctx.isSoftwareGl);
    this.applySettings(this.ctx.settings);
    this.atmosphere.applyAtmosphere(this.ctx, 1, 'rush', 'clear', 0.8, 0.0098);
    this.ctx.surfaceDepotRig?.sync(1, 'rush', 'clear', this.ctx.camera.position);
    attachWebGlContextListeners(this.ctx, () => {
      this.ctx.scene?.updateMatrixWorld(true);
      this.render();
    });
    attachCanvasResizeObserver(this.ctx, container, () => this.render());
    this.ctx.scene.updateMatrixWorld(true);
    coreAssetRegistry.register('metro', 'metro:shared-asset-pool', { dispose: () => sharedAssetRegistry.disposeAll() }, 'texture');
    coreAssetRegistry.register('metro', 'metro:webgl-renderer', { dispose: () => this.ctx.renderer?.renderLists?.dispose() }, 'renderTarget');
  }

  public applySettings(settings: IGameSettings): void {
    this.ctx.settings = settings;
    applyGraphicsQualityToRenderer(this.ctx, settings);
    this.ctx.cabRig?.setDecorQuality?.(settings.graphicsQuality);
    this.world.syncMirrorTextureBinding(this.ctx);
    this.ctx.liveMirrorSystem?.markDirty();
  }

  public setCctvPreviewState(open: boolean, channel: CctvPreviewChannel, canvas: HTMLCanvasElement | null): void {
    const changed = this.ctx.pipOpen !== open || this.ctx.pipChannel !== channel || this.ctx.pipCanvas !== canvas;
    this.ctx.pipOpen = open;
    this.ctx.pipChannel = channel;
    this.ctx.pipCanvas = canvas;
    if (changed) this.ctx.liveMirrorSystem?.markDirty();
  }

  public setOnCctvMonitorClick(callback: ((side: DoorSide) => void) | null): void { this.ctx.onCctvMonitorClick = callback; }
  public setOnCabControlHover(callback: ((tooltip: ICabHoverTooltip | null) => void) | null): void { this.ctx.onCabControlHover = callback; }
  public setOnCabControlClick(callback: ((controlId: CabControlId) => void) | null): void { this.ctx.onCabControlClick = callback; }
  public setOnMcbBreakerClick(callback: ((id: import('../domain/equipmentCabinetSystem').McbCircuitId) => void) | null): void { this.ctx.onMcbBreakerClick = callback; }
  public setOnWalkAroundInteract(callback: ((id: WalkInteractableId) => void) | null): void { this.ctx.onWalkAroundInteract = callback; }
  public setMuseumShowroomState(state: IMuseumShowroomState): void {
    const wasActive = this.ctx.museumState.active;
    this.ctx.museumState = state;
    if (!state.active || !state.xRayMode) {
      this.ctx.museumXrayRig?.restoreTrainSkin();
    }
    if (wasActive && !state.active) {
      this.ctx.museumCamInitialized = false;
    }
  }
  public setOnMuseumHotspotSelect(callback: ((id: MuseumHotspotId) => void) | null): void { this.ctx.onMuseumHotspotSelect = callback; }
  public setOnMuseumOrbitDelta(callback: ((yawDelta: number, pitchDelta: number, zoomDelta: number) => void) | null): void { this.ctx.onMuseumOrbitDelta = callback; }
  public getFreeLookAngles(): { readonly yawRad: number; readonly pitchRad: number } { return { yawRad: this.ctx.freeLookYawRad, pitchRad: this.ctx.freeLookPitchRad }; }
  public addExternalFreeLookDelta(yawDeltaRad: number, pitchDeltaRad: number): void { this.freeLook.addExternalDelta?.(yawDeltaRad, pitchDeltaRad); }
  public cycleTimetablePage(): void { this.ctx.cabRig?.cycleTimetablePage?.(); }
  public setCabDecorConfig(config: ICabDecorConfig): void { this.ctx.cabRig?.setCabDecorConfig?.(config); }

  public update(snapshot: ISimulationSnapshot, dtSec: number): void {
    if (!this.ctx.camera || !this.ctx.cabRig) return;
    this.ctx.lastSnapshot = snapshot;
    this.ctx.lastDtSec = dtSec;
    this.syncFreeLookState(snapshot, dtSec);
    const posM = snapshot.kinematics.positionM;
    const state = this.motion.step(snapshot, dtSec, this.ctx.settings.cabShakeEnabled);
    this.world.syncMetroLine(this.ctx, snapshot, this.atmosphere);
    this.world.syncTrainThemes(this.ctx, snapshot);
    this.atmosphere.syncTimeOfDayLighting(this.ctx, snapshot);
    const frame = this.ctx.alignment.sample(posM);
    const outBlend = snapshot.phase === 'title' ? 1 : snapshot.trackProfile.outdoorBlend;
    const dynamicClock = snapshot.dynamicCycle && snapshot.dynamicCycle.timeRate > 0 ? snapshot.dynamicCycle.liveClockSec : undefined;
    this.cameras.updateCameraView(this.ctx, snapshot, posM, frame, state, dtSec);
    this.atmosphere.applyAtmosphere(this.ctx, outBlend, snapshot.timeOfDay.id, snapshot.weather.mode, snapshot.timeOfDay.ambientLightIntensity, snapshot.timeOfDay.fogDensity, dtSec, snapshot.headlightMode === 'high' || snapshot.phase === 'title', snapshot.sunVisorDown && snapshot.cameraMode === 'cab', dynamicClock);
    const activeDepotId = snapshot.line.depotId ?? (snapshot.line.id === 'M2' ? 'stp_karolin' : 'stp_kabaty');
    this.ctx.surfaceDepotRig?.setDepotId?.(activeDepotId);
    this.ctx.surfaceDepotRig?.sync(
      outBlend,
      snapshot.timeOfDay.id,
      snapshot.weather.mode,
      this.ctx.camera.position,
      dynamicClock,
      snapshot.weather.wetness,
      snapshot.weather.lightningFlashIntensity,
    );
    this.ctx.rainRig?.update(snapshot, this.ctx.camera.position, dtSec);
    if (snapshot.phase !== 'title') this.atmosphere.updateHeadlightPose(this.ctx, snapshot, state);
    this.ctx.postProcessing?.setViewOpticalGrade(snapshot.phase === 'title' ? 'exterior' : snapshot.cameraMode, outBlend);
    syncTrainAndWorldRigs(this.ctx, this.atmosphere, snapshot, frame, state.rollRad, state.leverAngleRad, dtSec);
  }

  public getPhotoAnchorPose(snapshot: ISimulationSnapshot): IPhotoAnchorPose | null { return this.cameras.getPhotoAnchorPose(this.ctx, snapshot); }
  public setPhotoModePose(pose: IPhotoCameraState | null, snapshot: ISimulationSnapshot, keepInteriorVisible = false): void { this.cameras.setPhotoModePose(this.ctx, pose, snapshot, keepInteriorVisible); }
  public getFreeCamAnchorPose(snapshot: ISimulationSnapshot): IPhotoAnchorPose | null { return computeFreeCamAnchorPose(this.ctx, snapshot); }
  public setFreeCamPose(pose: IFreeCamDroneState | null, snapshot?: ISimulationSnapshot): void {
    this.ctx.freeCamPose = pose && pose.active ? pose : null;
    if (this.ctx.freeCamPose && snapshot) applyFreeCamDronePose(this.ctx, this.ctx.freeCamPose, snapshot);
  }
  public setSwietokrzyskaWalkthroughState(state: ISwietokrzyskaWalkthroughState | null): void {
    this.ctx.swietokrzyskaWalkthrough = state && state.active ? state : null;
  }
  public captureScreenshotPng(
    filterId: PhotoFilterId,
    options?: { readonly exposureEv?: number; readonly showWatermark?: boolean },
  ): string | null {
    return captureFilteredScreenshotPng(this.ctx, filterId, () => this.render(), options);
  }
  public getDrawCalls(): number { return this.ctx.renderer?.info.render.calls ?? 0; }

  public render(): void {
    if (this.ctx.contextLost || !this.ctx.renderer || !this.ctx.scene || !this.ctx.camera) return;
    if (this.ctx.liveMirrorSystem && this.ctx.cabRig && this.ctx.playerTrainRig) {
      this.ctx.liveMirrorSystem.renderIfDue({
        renderer: this.ctx.renderer, scene: this.ctx.scene, snapshot: this.ctx.lastSnapshot, alignment: this.ctx.alignment,
        cabGroup: this.ctx.cabRig.group, playerTrainGroup: this.ctx.playerTrainRig.group,
        passengerInteriorGroup: this.ctx.passengerInteriorRig?.group ?? null,
        updatePassengerInterior: this.ctx.passengerInteriorRig ? (snap, dt) => this.ctx.passengerInteriorRig?.update(snap, dt) : undefined,
        cabFillLight: this.ctx.cabFillLight, quality: this.ctx.settings.graphicsQuality,
        liveMirrorsEnabled: this.ctx.settings.liveMirrorsEnabled, pipOpen: this.ctx.pipOpen,
        pipChannel: this.ctx.pipChannel, pipCanvas: this.ctx.pipCanvas, dtSec: this.ctx.lastDtSec,
      });
    }
    if (this.ctx.postProcessing?.isActive()) this.ctx.postProcessing.render();
    else this.ctx.renderer.render(this.ctx.scene, this.ctx.camera);
    if (typeof document !== 'undefined') {
      document.body.dataset.drawCalls = String(this.ctx.renderer.info.render.calls);
    }
  }

  public isSoftwareRenderer(): boolean { return this.ctx.isSoftwareGl; }

  public scheduleNextFrame(callback: () => void): number {
    return this.ctx.contextLost || !this.ctx.isSoftwareGl || !this.ctx.renderer
      ? window.requestAnimationFrame(callback)
      : scheduleSoftwareGlFrame(this.ctx.renderer, callback);
  }

  public cancelScheduledFrame(handle: number): void { window.cancelAnimationFrame(handle); window.clearTimeout(handle); }

  public dispose(): void {
    const dom = this.ctx.renderer?.domElement;
    dom?.removeEventListener('pointerdown', this.handleCanvasPointerDown);
    dom?.removeEventListener('pointermove', this.handleCanvasPointerMove);
    dom?.removeEventListener('pointerup', this.handleCanvasPointerUp);
    dom?.removeEventListener('pointerleave', this.handleCanvasPointerLeave);
    dom?.removeEventListener('wheel', this.handleCanvasWheel);
    this.freeLook.detach();
    this.ctx.detachContextListeners?.();
    this.ctx.detachContextListeners = null;
    this.ctx.detachResizeListeners?.();
    this.ctx.detachResizeListeners = null;
    this.ctx.resizeObserver?.disconnect();
    disposeAllRendererResources(this.ctx);
    coreAssetRegistry.unregister('metro:shared-asset-pool');
    coreAssetRegistry.unregister('metro:webgl-renderer');
    if (this.ctx.renderer && this.ctx.container && this.ctx.renderer.domElement.parentElement === this.ctx.container) {
      this.ctx.container.removeChild(this.ctx.renderer.domElement);
    }
    const rendererToDispose = this.ctx.renderer;
    this.ctx.renderer = null;
    if (rendererToDispose) {
      rendererToDispose.dispose();
      try {
        rendererToDispose.getContext().getExtension('WEBGL_lose_context')?.loseContext();
      } catch {
        // Context may already be lost
      }
    }
  }

  private syncFreeLookState(snapshot: ISimulationSnapshot, dtSec: number): void {
    const waActive = Boolean(snapshot.walkAround?.active);
    const canLook = snapshot.phase === 'playing' && (waActive || snapshot.cameraMode === 'interior' || snapshot.gameMode === 'trainspotting');
    this.freeLook.setEnabled(canLook);
    const sig = `${snapshot.gameMode}|${snapshot.passengerView.seatId}|${snapshot.trainspotting.spotId}|${waActive ? 1 : 0}`;
    if (this.ctx.lastSeatSpotSig !== sig) { this.ctx.lastSeatSpotSig = sig; this.freeLook.reset(); }
    const angles = this.freeLook.step(dtSec);
    this.ctx.freeLookYawRad = canLook ? angles.yawRad : 0;
    this.ctx.freeLookPitchRad = canLook ? angles.pitchRad : 0;
  }

  private readonly handleCanvasPointerDown = (event: PointerEvent): void => {
    if (isModalOrUiOverlayTarget(event.target, this.ctx.renderer?.domElement ?? null)) return;
    if (this.ctx.museumState.active && this.ctx.lastSnapshot?.phase === 'title') {
      this.museumDragPointerId = event.pointerId;
      this.museumDragLastX = event.clientX;
      this.museumDragLastY = event.clientY;
      this.museumDragDistPx = 0;
      return;
    }
    if (pickWalkAroundInteractableAtPointer(this.ctx, event, this.raycaster, this.pointerNdc)) return;
    if (this.cabRaycaster.handlePointerDown(this.ctx, event)) return;
    pickCctvMonitorAtPointer(this.ctx, event, this.raycaster, this.pointerNdc);
  };

  private readonly handleCanvasPointerMove = (event: PointerEvent): void => {
    if (isModalOrUiOverlayTarget(event.target, this.ctx.renderer?.domElement ?? null)) {
      this.cabRaycaster.clearHover(this.ctx);
      return;
    }
    if (this.ctx.museumState.active && this.ctx.lastSnapshot?.phase === 'title') {
      if (this.museumDragPointerId === event.pointerId) {
        const dx = event.clientX - this.museumDragLastX;
        const dy = event.clientY - this.museumDragLastY;
        this.museumDragLastX = event.clientX;
        this.museumDragLastY = event.clientY;
        this.museumDragDistPx += Math.hypot(dx, dy);
        this.ctx.onMuseumOrbitDelta?.(-dx * 0.008, dy * 0.006, 0);
      }
      return;
    }
    this.cabRaycaster.handlePointerMove(this.ctx, event);
  };

  private readonly handleCanvasPointerUp = (event: PointerEvent): void => {
    if (this.museumDragPointerId === event.pointerId) {
      const wasClick = this.museumDragDistPx < 7;
      this.museumDragPointerId = null;
      if (wasClick && this.ctx.museumState.active && this.ctx.lastSnapshot?.phase === 'title') {
        pickMuseumHotspotAtPointer(this.ctx, event, this.raycaster, this.pointerNdc);
      }
    }
  };

  private readonly handleCanvasPointerLeave = (): void => {
    this.museumDragPointerId = null;
    this.cabRaycaster.clearHover(this.ctx);
  };

  private readonly handleCanvasWheel = (event: WheelEvent): void => {
    if (this.ctx.museumState.active && this.ctx.lastSnapshot?.phase === 'title') {
      event.preventDefault();
      this.ctx.onMuseumOrbitDelta?.(0, 0, Math.sign(event.deltaY) * 1.15);
    }
  };
}
