import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  coreAssetRegistry,
  createHeadlightGroundBeamRig,
  createInitialSurfaceSuspensionState,
  createLivingIncidentRig,
  createOsm3DWorldRig,
  createPantographArcSpriteRig,
  createSurfaceGlbRuntimeRig,
  createWinterSnowParticleRig,
  defaultHubSaveManager,
  loadCorridorGeoJson,
  SettingsStorageService,
  stepSurfaceSuspension,
  subscribeOsmCorridorUpdates,
  type WtpCorridorId,
} from '../../../core';
import {
  applyShadowMapQuality,
  createNextGenPostProcessingPipeline,
} from '../../../core/graphics/nextGenPostProcessing';
import { computeExposureMultiplier, resolveEffectivePixelRatio } from '../../../domain/graphicsCalibration';
import {
  computeSurfaceToneMappingExposure,
  resolveNextGenGraphicsProfile,
} from '../../../domain/nextGenGraphicsProfile';
import type { GraphicsQualityId, MirrorQualityId, StreetDetailDensityId } from '../../../domain/types';
import {
  computeStationarySafeSuspensionScale,
  createInitialTramCameraDampingState,
  stepTramCameraDamping,
} from '../physics/tramCameraDamping';
import type { ITramSimulationSnapshot } from '../physics/tramPhysicsTypes';
import type { TramVehicleId } from '../routes/tramRouteTypes';
import { evaluateElevationY, sampleTramRouteSpline } from '../routes/line9SplineMath';
import {
  createHyundai140nCabRig,
  createHyundai140nExteriorRig,
  createKonstal105NaCabRig,
  createKonstal105NaExteriorRig,
  createPesaSwingCabRig,
  createPesaSwingExteriorRig,
  type IPesaSwingCabRig,
  type TramCabControlId,
} from '../vehicles';
import {
  computeTramMirrorCameraPose,
  computeTramPantographCameraPose,
} from '../vehicles/tramMirrorOpticsMath';
import { createDepotR3AndLine17Rig } from './depotR3AndLine17Rig';
import { createOncomingTramsVisualRig } from './oncomingTramsVisualRig';
import { createSignalsAndTrafficRig } from './signalsAndTrafficRig';
import { createStopsAndLandmarksRig } from './stopsAndLandmarksBuilder';
import { createTrackAndCatenaryRig } from './trackAndCatenaryBuilder';
import { createTramAtmosphereRig } from './tramAtmosphereRig';
import { createTramManeuveringYardRig } from './tramManeuveringYardRig';
import { createTramTerminalLoopsRig } from './tramTerminalLoopsBuilder';

export interface ITramSceneRenderer {
  renderFrame(snapshot: ITramSimulationSnapshot, elapsedSec: number): void;
  afterDraw(cb: () => void): void;
  resize(width: number, height: number): void;
  adjustCameraLook(dYawRad: number, dPitchRad: number): void;
  resetCameraLook(): void;
  setCameraFov(fovDeg: number): void;
  setCameraRollDeg(rollDeg: number): void;
  setPhotoSolarHour(hour: number | null): void;
  capturePhotoDataUrl(): string | null;
  raycastCabControl(clientX: number, clientY: number): TramCabControlId | 'ztm_validator' | 'passenger_stop' | null;
  dispose(): void;
}

function mirrorResolutionForQuality(q: MirrorQualityId): { readonly w: number; readonly h: number } {
  if (q === 'low') return { w: 120, h: 188 };
  if (q === 'high') return { w: 164, h: 256 };
  return { w: 160, h: 250 };
}

export function createTramSceneRenderer(container: HTMLElement): ITramSceneRenderer {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.08, 2800);

  const isSoftwareGl = (() => {
    const probeGl = document.createElement('canvas').getContext('webgl2');
    if (!probeGl) return true;
    const ext = probeGl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probeGl.RENDERER;
    const gpu = String(probeGl.getParameter(param));
    probeGl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  })();

  const renderer = new THREE.WebGLRenderer({
    powerPreference: 'high-performance',
    antialias: !isSoftwareGl,
    preserveDrawingBuffer: isSoftwareGl,
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.88;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  if (isSoftwareGl) {
    camera.far = 640;
    camera.updateProjectionMatrix();
  }

  const gl = renderer.getContext() as WebGL2RenderingContext;
  const basePixelRatio = isSoftwareGl ? 0.75 : Math.min(window.devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(basePixelRatio);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  container.innerHTML = '';
  renderer.domElement.className = 'w-full h-full block select-none';
  container.appendChild(renderer.domElement);
  const initW = container.clientWidth || window.innerWidth || 1280;
  const initH = container.clientHeight || window.innerHeight || 800;
  camera.aspect = initW / initH;
  camera.updateProjectionMatrix();
  renderer.setSize(initW, initH, false);

  const atmo = createTramAtmosphereRig(isSoftwareGl);
  scene.add(atmo.sky, atmo.cloudDome, atmo.hemiLight, atmo.sunLight, atmo.sunLight.target);
  scene.fog = atmo.fog;
  scene.background = new THREE.Color(atmo.fog.color.getHex());

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  let currentEnvRt: THREE.WebGLRenderTarget | null = null;
  // Studio IBL baseline on every device (including software WebGL) so metallic rails & physical glass never reflect void
  currentEnvRt = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = currentEnvRt.texture;
  scene.environmentIntensity = 0.78;

  const postPipeline = createNextGenPostProcessingPipeline(renderer, scene, camera, initW, initH, isSoftwareGl, 'surface');

  let activeLineId: '9' | '17' = '9';
  const settingsService = new SettingsStorageService();
  let cachedSettings = settingsService.load();
  let lastGraphicsQuality: GraphicsQualityId = cachedSettings.graphicsQuality;
  let lastBloomEnabled = cachedSettings.bloomEnabled ?? true;
  let lastAoEnabled = cachedSettings.aoEnabled ?? false;
  let lastStreetDensity: StreetDetailDensityId = cachedSettings.streetDetailDensity ?? 'high';
  let lastMirrorQuality: MirrorQualityId = cachedSettings.mirrorQuality ?? 'medium';
  const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
  let lastEffectiveNight = false;

  const applyLiveGraphicsQuality = (): void => {
    const q = cachedSettings.graphicsQuality;
    const profile = resolveNextGenGraphicsProfile(q, isSoftwareGl, renderer.capabilities.isWebGL2, maxAniso, {
      bloomEnabled: cachedSettings.bloomEnabled,
      aoEnabled: cachedSettings.aoEnabled,
    });
    const effPr = isSoftwareGl
      ? 0.75
      : resolveEffectivePixelRatio(
          cachedSettings.resolutionScale,
          profile.pixelRatioCap,
          window.devicePixelRatio || 1,
          false,
        );
    renderer.setPixelRatio(effPr);
    applyShadowMapQuality(atmo.sunLight, renderer, q, isSoftwareGl);
    postPipeline.setPixelRatio(effPr);
    postPipeline.applyProfile(q, {
      bloomEnabled: cachedSettings.bloomEnabled,
      aoEnabled: cachedSettings.aoEnabled,
    });
    scene.environment = profile.enableIbl && currentEnvRt ? currentEnvRt.texture : null;
    scene.environmentIntensity = profile.enableIbl ? (lastEffectiveNight ? 0.36 : profile.iblIntensitySurface) : 0;
  };

  const trackRig = createTrackAndCatenaryRig(lastStreetDensity, maxAniso);
  const stopsRig = createStopsAndLandmarksRig();
  const signalsRig = createSignalsAndTrafficRig();
  const oncomingTramsRig = createOncomingTramsVisualRig();
  const depotR3Rig = createDepotR3AndLine17Rig(maxAniso);
  const terminalLoopsRig = createTramTerminalLoopsRig();
  const academyYardRig = createTramManeuveringYardRig();
  let lastAcademyTrialKey = '';
  const osmWorldRig = createOsm3DWorldRig({
    corridorId: 'line_9',
    moduleTag: 'trams',
    getElevation: (_x, z) => evaluateElevationY(Math.max(0, -z), activeLineId),
  });
  const pesaExterior = createPesaSwingExteriorRig(maxAniso);
  const pesaCab = createPesaSwingCabRig();
  const konstalExterior = createKonstal105NaExteriorRig();
  const konstalCab = createKonstal105NaCabRig();
  const hyundaiExterior = createHyundai140nExteriorRig(maxAniso);
  const hyundaiCab = createHyundai140nCabRig();
  hyundaiExterior.root.visible = false;
  hyundaiCab.group.visible = false;

  const snowRig = createWinterSnowParticleRig('trams', 420);
  const livingIncidentRig = createLivingIncidentRig('trams', 'trams');
  const pantoArcRig = createPantographArcSpriteRig('trams');
  const headlightBeamRig = createHeadlightGroundBeamRig('trams', 'tram-hl', -3.15, 0.9);
  const glbRig = createSurfaceGlbRuntimeRig();

  const initMirrorRes = isSoftwareGl ? { w: 84, h: 132 } : mirrorResolutionForQuality(lastMirrorQuality);
  const mirrorFar = isSoftwareGl ? 140 : 360;
  for (const cab of [pesaCab, konstalCab, hyundaiCab]) {
    cab.setMirrorResolution(initMirrorRes.w, initMirrorRes.h);
    cab.leftMirrorCamera.far = mirrorFar;
    cab.leftMirrorCamera.updateProjectionMatrix();
    cab.rightMirrorCamera.far = mirrorFar;
    cab.rightMirrorCamera.updateProjectionMatrix();
  }

  scene.add(
    osmWorldRig.group,
    trackRig.group,
    stopsRig.group,
    signalsRig.group,
    oncomingTramsRig.group,
    depotR3Rig.group,
    terminalLoopsRig.group,
    academyYardRig.group,
    livingIncidentRig.group,
    pesaExterior.root,
    pesaCab.group,
    konstalExterior.root,
    konstalCab.group,
    hyundaiExterior.root,
    hyundaiCab.group,
    headlightBeamRig.group,
    glbRig.exteriorGroup,
    snowRig.points,
    pantoArcRig.sprite,
  );
  applyLiveGraphicsQuality();

  let lookYawOffset = 0;
  let lookPitchOffset = 0;
  let cameraRollRad = 0;
  let photoSolarHourOverride: number | null = null;
  let lastWeather = '';
  let lastTimeOfDay = '';
  let lastSolarHourKey = '';
  let lastCorridorId: WtpCorridorId = 'line_9';
  let lastFrameElapsedSec = 0;
  let smoothedFps = 60;
  let frameCounter = 0;
  let lastMirrorRenderKey = '';
  let activeVehicle: TramVehicleId = 'pesa_120na_swing';
  let lastGadgetHost: THREE.Group | null = null;
  let suspensionState = createInitialSurfaceSuspensionState();
  let camDampState = createInitialTramCameraDampingState();
  let lastCamMode = '';
  let lastPhase = '';
  let lastCamPitchSusp = 0;
  let lastCamRollSusp = 0;
  let lastCamHeaveSusp = 0;
  let disposed = false;

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  const syncCorridorWorld = (corridorId: WtpCorridorId): void => {
    void loadCorridorGeoJson(corridorId).then((res) => {
      if (disposed) return;
      osmWorldRig.group.visible = res.stats.isCustomFromIndexedDb;
      if (res.stats.isCustomFromIndexedDb) {
        osmWorldRig.rebuildFromCollection(
          res.collection,
          res.stats.isCustomFromIndexedDb,
          res.stats.sourceLabel,
        );
      }
    });
  };
  osmWorldRig.group.visible = false;
  syncCorridorWorld('line_9');
  const unsubOsm = subscribeOsmCorridorUpdates((updatedId) => {
    if (updatedId === lastCorridorId) syncCorridorWorld(updatedId);
  });

  function updateAtmosphere(snapshot: ITramSimulationSnapshot): void {
    const solarKey = photoSolarHourOverride !== null ? photoSolarHourOverride.toFixed(1) : 'none';
    if (
      snapshot.weather === lastWeather &&
      snapshot.timeOfDay === lastTimeOfDay &&
      solarKey === lastSolarHourKey
    ) {
      return;
    }
    const lightingChanged = snapshot.timeOfDay !== lastTimeOfDay || solarKey !== lastSolarHourKey;
    lastWeather = snapshot.weather;
    lastTimeOfDay = snapshot.timeOfDay;
    lastSolarHourKey = solarKey;

    const { isNight } = atmo.applyLighting(snapshot.timeOfDay, snapshot.weather, photoSolarHourOverride);
    lastEffectiveNight = isNight;
    trackRig.setWetness(snapshot.weather === 'rain', snapshot.weather === 'winter_ice');
    osmWorldRig.setNightMode(isNight);

    const baseExp = computeSurfaceToneMappingExposure(
      isNight ? 'night' : snapshot.timeOfDay,
      snapshot.weather === 'rain',
      snapshot.weather === 'winter_ice',
    );
    const userExpScale = computeExposureMultiplier(cachedSettings.exposurePercent) / 0.72;
    renderer.toneMappingExposure = Math.max(0.65, Math.min(1.28, baseExp * userExpScale));

    if (!isSoftwareGl && (lightingChanged || !currentEnvRt)) {
      const nextRt = pmrem.fromScene(atmo.envSkyScene, 0.04);
      if (currentEnvRt) currentEnvRt.dispose();
      currentEnvRt = nextRt;
    }
    const profile = resolveNextGenGraphicsProfile(
      cachedSettings.graphicsQuality,
      isSoftwareGl,
      renderer.capabilities.isWebGL2,
      maxAniso,
    );
    scene.environment = profile.enableIbl && currentEnvRt ? currentEnvRt.texture : null;
    scene.environmentIntensity = profile.enableIbl ? (isNight ? 0.36 : profile.iblIntensitySurface) : 0;
    if (scene.background instanceof THREE.Color) {
      scene.background.copy(atmo.fog.color);
    }
  }

  function updateCameraPose(snapshot: ITramSimulationSnapshot, elapsedSec: number, dtSec: number): void {
    const front = snapshot.articulatedSections[0];
    const cosY = Math.cos(front.yawRad);
    const sinY = Math.sin(front.yawRad);
    const snapNow = snapshot.cameraMode !== lastCamMode || snapshot.phase !== lastPhase;
    lastCamMode = snapshot.cameraMode;
    lastPhase = snapshot.phase;

    if (snapshot.phase === 'title') {
      const orbitAngle = front.yawRad - 0.52 + Math.sin(elapsedSec * 0.35) * 0.22;
      const dist = snapshot.selectedVehicle === 'hyundai_140n_warsolino' ? 11.2 : 9.2;
      camera.position.set(
        front.x - Math.sin(orbitAngle) * dist,
        front.y + 2.45,
        front.z - Math.cos(orbitAngle) * dist,
      );
      camera.lookAt(front.x, front.y + 1.55, front.z);
      return;
    }

    if (snapshot.cameraMode === 'cab') {
      const localZ = -1.32;
      camDampState = stepTramCameraDamping(camDampState, {
        posX: front.x + sinY * localZ,
        posY: front.y + 1.90 + lastCamHeaveSusp,
        posZ: front.z + cosY * localZ,
        yawRad: front.yawRad,
        pitchRad: front.pitchRad - 0.10 + lastCamPitchSusp,
        rollRad: (front.rollRad ?? 0) * 0.55 + lastCamRollSusp + cameraRollRad,
        targetLookYawRad: lookYawOffset,
        targetLookPitchRad: lookPitchOffset,
        dtSec,
        snapImmediately: snapNow,
      });
      camera.position.set(camDampState.posX, camDampState.posY, camDampState.posZ);
      camera.rotation.set(
        camDampState.pitchRad + camDampState.lookPitchRad,
        camDampState.yawRad + camDampState.lookYawRad,
        camDampState.rollRad,
        'YXZ',
      );
    } else if (snapshot.cameraMode === 'mirror_left' || snapshot.cameraMode === 'mirror_right' || snapshot.cameraMode === 'mirror') {
      const side: -1 | 1 = snapshot.cameraMode === 'mirror_left' ? -1 : 1;
      const mp = computeTramMirrorCameraPose(front, side);
      camera.position.set(mp.posX, mp.posY, mp.posZ);
      camera.lookAt(
        mp.targetX + lookYawOffset * 3.5,
        mp.targetY + lookPitchOffset * 2.5,
        mp.targetZ,
      );
      if (Math.abs(cameraRollRad) > 0.001) camera.rotation.z += cameraRollRad;
    } else if (snapshot.cameraMode === 'pantograph') {
      const is105Cam = snapshot.selectedVehicle === 'konstal_105na';
      const pantoSec = is105Cam
        ? front
        : snapshot.articulatedSections[Math.min(1, snapshot.articulatedSections.length - 1)];
      const pp = computeTramPantographCameraPose(pantoSec, snapshot.pantographHeightM);
      camera.position.set(pp.posX, pp.posY, pp.posZ);
      camera.lookAt(pp.targetX, pp.targetY, pp.targetZ);
      if (Math.abs(cameraRollRad) > 0.001) camera.rotation.z += cameraRollRad;
    } else if (snapshot.cameraMode === 'cinematic') {
      const slowOrbit = front.yawRad + lookYawOffset + elapsedSec * 0.18 - 0.55;
      const dist = snapshot.selectedVehicle === 'hyundai_140n_warsolino' ? 14.2 : 12.2;
      const elev = 2.65 + Math.sin(elapsedSec * 0.24) * 0.45 + lookPitchOffset * 2.5;
      camera.position.set(
        front.x - Math.sin(slowOrbit) * dist,
        front.y + Math.max(1.2, elev),
        front.z - Math.cos(slowOrbit) * dist,
      );
      camera.lookAt(front.x, front.y + 1.6, front.z);
      if (Math.abs(cameraRollRad) > 0.001) camera.rotation.z += cameraRollRad;
    } else if (snapshot.cameraMode === 'passenger') {
      const seatIdx = (snapshot.passengerMode?.seatIndex ?? 0) % 3;
      const lx = seatIdx === 0 ? -0.18 : seatIdx === 1 ? -0.46 : 0.38;
      const lz = seatIdx === 0 ? 0.28 : seatIdx === 1 ? 1.38 : 2.35;
      const yawBias = seatIdx === 0 ? -0.05 : seatIdx === 1 ? -0.32 : 0.24;
      camera.position.set(
        front.x + cosY * lx + sinY * lz,
        front.y + 1.84 + lastCamHeaveSusp,
        front.z - sinY * lx + cosY * lz,
      );
      camera.rotation.set(
        front.pitchRad + lookPitchOffset - 0.05 + lastCamPitchSusp,
        front.yawRad + yawBias + lookYawOffset,
        lastCamRollSusp + cameraRollRad,
        'YXZ',
      );
    } else if (snapshot.cameraMode === 'walk') {
      const w = snapshot.walkAround;
      camera.position.set(w.x, w.y, w.z);
      camera.rotation.set(w.pitchRad + lookPitchOffset, w.yawRad + lookYawOffset, cameraRollRad, 'YXZ');
    } else {
      const orbitYaw = front.yawRad + lookYawOffset - 0.42;
      const dist = snapshot.selectedVehicle === 'hyundai_140n_warsolino' ? 13.5 : 11.5;
      camera.position.set(
        front.x - Math.sin(orbitYaw) * dist,
        front.y + 2.95 + lookPitchOffset * 3,
        front.z - Math.cos(orbitYaw) * dist,
      );
      camera.lookAt(front.x, front.y + 1.55, front.z);
      if (Math.abs(cameraRollRad) > 0.001) camera.rotation.z += cameraRollRad;
    }
  }

  return {
    renderFrame(snapshot: ITramSimulationSnapshot, elapsedSec: number): void {
      if (disposed) return;
      frameCounter += 1;
      const dtSec = lastFrameElapsedSec > 0 ? Math.min(0.05, Math.max(0.001, elapsedSec - lastFrameElapsedSec)) : 0.016;
      lastFrameElapsedSec = elapsedSec;
      smoothedFps = smoothedFps * 0.94 + Math.min(120, 1 / dtSec) * 0.06;

      activeLineId = snapshot.selectedLine;
      trackRig.setLine(snapshot.selectedLine);
      stopsRig.setLine(snapshot.selectedLine);
      stopsRig.setStartMode(snapshot.startMode);
      terminalLoopsRig.setContext(snapshot.selectedLine, snapshot.startMode);
      const nextCorridor: WtpCorridorId = snapshot.selectedLine === '17' ? 'line_17' : 'line_9';
      if (nextCorridor !== lastCorridorId) {
        lastCorridorId = nextCorridor;
        syncCorridorWorld(nextCorridor);
      }

      if (frameCounter % 30 === 0) {
        cachedSettings = settingsService.load();
        const nextQ = cachedSettings.graphicsQuality;
        const nextBloom = cachedSettings.bloomEnabled ?? true;
        const nextAo = cachedSettings.aoEnabled ?? false;
        if (nextQ !== lastGraphicsQuality || nextBloom !== lastBloomEnabled || nextAo !== lastAoEnabled) {
          lastGraphicsQuality = nextQ;
          lastBloomEnabled = nextBloom;
          lastAoEnabled = nextAo;
          applyLiveGraphicsQuality();
        }
        const nextDensity = cachedSettings.streetDetailDensity ?? 'high';
        if (nextDensity !== lastStreetDensity) {
          lastStreetDensity = nextDensity;
          trackRig.setDetailDensity(nextDensity);
        }
        const nextMirrorQ = cachedSettings.mirrorQuality ?? 'medium';
        if (nextMirrorQ !== lastMirrorQuality) {
          lastMirrorQuality = nextMirrorQ;
          const mr = mirrorResolutionForQuality(nextMirrorQ);
          pesaCab.setMirrorResolution(mr.w, mr.h);
          konstalCab.setMirrorResolution(mr.w, mr.h);
          hyundaiCab.setMirrorResolution(mr.w, mr.h);
        }
        if (!isSoftwareGl && cachedSettings.resolutionScale !== 'native') {
          const targetPr = smoothedFps < 44 ? Math.max(1.0, basePixelRatio * 0.78) : basePixelRatio;
          if (Math.abs(renderer.getPixelRatio() - targetPr) > 0.05) {
            renderer.setPixelRatio(targetPr);
            postPipeline.setPixelRatio(targetPr);
          }
        }
      }

      activeVehicle = snapshot.selectedVehicle;
      glbRig.setActiveVehicle(activeVehicle);
      const hasGlbExterior = glbRig.hasExteriorOverride();

      const is105 = activeVehicle === 'konstal_105na';
      const isWarsolino = activeVehicle === 'hyundai_140n_warsolino';
      const isPesa = !is105 && !isWarsolino;
      const activeCab: IPesaSwingCabRig = is105 ? konstalCab : isWarsolino ? hyundaiCab : pesaCab;
      const activeExtRig = is105 ? konstalExterior : isWarsolino ? hyundaiExterior : pesaExterior;
      const activeExtRoot = activeExtRig.root;

      if (lastGadgetHost !== activeCab.gadgetAnchor) {
        lastGadgetHost = activeCab.gadgetAnchor;
        activeCab.gadgetAnchor.add(glbRig.gadgetGroup);
      }

      const isInteriorView = snapshot.cameraMode === 'cab' || snapshot.cameraMode === 'passenger';
      const showBuiltInExterior = !hasGlbExterior && (snapshot.phase === 'title' || !isInteriorView);
      pesaExterior.root.visible = isPesa && showBuiltInExterior;
      pesaCab.group.visible = isPesa && snapshot.phase === 'playing' && isInteriorView;
      konstalExterior.root.visible = is105 && showBuiltInExterior;
      konstalCab.group.visible = is105 && snapshot.phase === 'playing' && isInteriorView;
      hyundaiExterior.root.visible = isWarsolino && showBuiltInExterior;
      hyundaiCab.group.visible = isWarsolino && snapshot.phase === 'playing' && isInteriorView;
      glbRig.exteriorGroup.visible = hasGlbExterior && !isInteriorView;

      const trialKey = `${snapshot.academyTrial.active ? snapshot.academyTrial.trialId : 'none'}:${snapshot.selectedLine}`;
      if (trialKey !== lastAcademyTrialKey) {
        lastAcademyTrialKey = trialKey;
        academyYardRig.setActiveTrial(
          snapshot.academyTrial.active ? snapshot.academyTrial.trialId : null,
          snapshot.selectedLine,
        );
      }

      if (isWarsolino && frameCounter % 15 === 1) {
        const liv = defaultHubSaveManager.loadHubProfile().surfaceLiveries.hyundai_140n_warsolino;
        if (liv) hyundaiExterior.setLivery(liv);
      }

      const frontPose = snapshot.articulatedSections[0];
      if (hasGlbExterior) {
        glbRig.exteriorGroup.position.set(frontPose.x, frontPose.y, frontPose.z);
        glbRig.exteriorGroup.rotation.set(frontPose.pitchRad, frontPose.yawRad, 0, 'YXZ');
      }

      // Gently damped bogie suspension with exact zero tremor when stationary
      const speedAbs = Math.abs(snapshot.speedKmh);
      const isStationary = speedAbs <= 0.4;
      const speedMs = speedAbs / 3.6;
      const lateralAccel = isStationary ? 0 : speedMs * speedMs * (snapshot.splineSample?.curvature ?? 0);
      const rawMotionScale = cachedSettings.cabShakeEnabled ? (cachedSettings.cabCameraMotionScale ?? 1.0) * 0.46 : 0;
      const motionScale = computeStationarySafeSuspensionScale(snapshot.speedKmh, rawMotionScale);
      const susp = stepSurfaceSuspension(suspensionState, {
        dtSec,
        speedKmh: isStationary ? 0 : snapshot.speedKmh,
        accelerationMs2: isStationary ? 0 : snapshot.accelerationMs2,
        lateralAccelMs2: lateralAccel,
        surfaceRoughness01: isStationary ? 0 : snapshot.splineSample?.surfaceType === 'bridge_viaduct' ? 0.3 : 0.14,
        bumpImpulseMs: isStationary ? 0 : snapshot.audioEvents.frogClatterPulse ? 0.12 : 0,
        motionScale,
        profile: 'tram_bogie',
      });
      suspensionState = susp.state;
      lastCamPitchSusp = isStationary ? 0 : susp.camPitchRad;
      lastCamRollSusp = isStationary ? 0 : susp.camRollRad;
      lastCamHeaveSusp = isStationary ? 0 : susp.camHeaveM;

      updateAtmosphere(snapshot);
      atmo.update(frontPose.x, frontPose.z, elapsedSec);
      atmo.updateSunShadow(frontPose.x, frontPose.y, frontPose.z);
      const effectiveNight = lastEffectiveNight;
      const isNightOrDusk = effectiveNight || snapshot.timeOfDay === 'sunset';

      trackRig.update(dtSec, effectiveNight);
      if (is105) {
        konstalExterior.update(snapshot, elapsedSec);
        konstalCab.update(snapshot, elapsedSec);
      } else if (isWarsolino) {
        hyundaiExterior.update(snapshot, elapsedSec);
        hyundaiCab.update(snapshot, elapsedSec);
      } else {
        pesaExterior.update(snapshot, elapsedSec);
        pesaCab.update(snapshot, elapsedSec);
      }
      depotR3Rig.update(snapshot, elapsedSec);
      stopsRig.update(elapsedSec);
      signalsRig.update(snapshot, elapsedSec);
      oncomingTramsRig.update(snapshot.selectedLine, dtSec, effectiveNight);

      // Night/dusk headlight ground projection beam
      headlightBeamRig.group.position.set(frontPose.x, frontPose.y, frontPose.z);
      headlightBeamRig.group.rotation.set(frontPose.pitchRad, frontPose.yawRad, 0, 'YXZ');
      headlightBeamRig.update(
        snapshot.headlightMode !== 'off',
        snapshot.headlightMode === 'high',
        isNightOrDusk,
      );

      const pantoPose = is105 ? frontPose : snapshot.articulatedSections[Math.min(1, snapshot.articulatedSections.length - 1)];
      snowRig.update(snapshot.weather === 'winter_ice', frontPose.x, frontPose.y, frontPose.z, dtSec);
      livingIncidentRig.update(snapshot.cityEvents, (sM) => sampleTramRouteSpline(sM, snapshot.selectedLine), elapsedSec);
      pantoArcRig.update(
        snapshot.pantographUp && snapshot.arcFlashIntensity > 0.05,
        pantoPose.x,
        pantoPose.y + snapshot.pantographHeightM + 0.06,
        pantoPose.z,
        snapshot.arcFlashIntensity,
      );

      // Live side rearview mirrors (temporarily show full lead + rear exterior sections so front doors & platform appear)
      const mirrorInterval = smoothedFps < 45 ? 4 : 2;
      const mirrorKey = `${snapshot.selectedVehicle}:${snapshot.selectedLine}:${snapshot.startMode}:${snapshot.phase}:${snapshot.cameraMode}`;
      const shouldRenderMirrors = isSoftwareGl
        ? mirrorKey !== lastMirrorRenderKey
        : mirrorKey !== lastMirrorRenderKey || frameCounter % mirrorInterval === 0;
      if (
        snapshot.phase === 'playing' &&
        snapshot.cameraMode === 'cab' &&
        shouldRenderMirrors
      ) {
        lastMirrorRenderKey = mirrorKey;
        const prevCabVis = activeCab.group.visible;
        const prevExtVis = activeExtRoot.visible;
        activeCab.group.visible = false;
        activeExtRoot.visible = !hasGlbExterior;
        activeExtRig.setLeadSectionVisible(true);
        renderer.setRenderTarget(activeCab.leftMirrorTarget);
        renderer.render(scene, activeCab.leftMirrorCamera);
        renderer.setRenderTarget(activeCab.rightMirrorTarget);
        renderer.render(scene, activeCab.rightMirrorCamera);
        renderer.setRenderTarget(null);
        activeCab.group.visible = prevCabVis;
        activeExtRoot.visible = prevExtVis;
      }

      updateCameraPose(snapshot, elapsedSec, dtSec);
      postPipeline.render();
    },
    afterDraw(cb: () => void): void {
      if (disposed) return;
      if (!isSoftwareGl || typeof gl.fenceSync !== 'function') {
        requestAnimationFrame(cb);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        setTimeout(cb, 220);
        return;
      }
      gl.flush();
      const startedAt = performance.now();
      const poll = (): void => {
        if (disposed) return;
        const st = gl.clientWaitSync(sync, 0, 0);
        if (
          st === gl.ALREADY_SIGNALED ||
          st === gl.CONDITION_SATISFIED ||
          st === gl.WAIT_FAILED ||
          performance.now() - startedAt > 1500
        ) {
          gl.deleteSync(sync);
          setTimeout(cb, 220);
        } else {
          setTimeout(poll, 16);
        }
      };
      setTimeout(poll, 16);
    },
    resize(width: number, height: number): void {
      if (disposed || width <= 0 || height <= 0) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      postPipeline.setSize(width, height);
    },
    adjustCameraLook(dYawRad: number, dPitchRad: number): void {
      lookYawOffset = Math.max(-1.65, Math.min(1.65, lookYawOffset + dYawRad));
      lookPitchOffset = Math.max(-0.65, Math.min(0.65, lookPitchOffset + dPitchRad));
    },
    resetCameraLook(): void {
      lookYawOffset = 0;
      lookPitchOffset = 0;
    },
    setCameraFov(fovDeg: number): void {
      if (disposed) return;
      camera.fov = Math.max(25, Math.min(90, fovDeg));
      camera.updateProjectionMatrix();
    },
    setCameraRollDeg(rollDeg: number): void {
      if (disposed) return;
      cameraRollRad = THREE.MathUtils.degToRad(Math.max(-25, Math.min(25, rollDeg)));
    },
    setPhotoSolarHour(hour: number | null): void {
      if (disposed) return;
      photoSolarHourOverride = hour === null ? null : Math.max(0, Math.min(24, hour));
    },
    capturePhotoDataUrl(): string | null {
      if (disposed) return null;
      try {
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL('image/png');
      } catch {
        return null;
      }
    },
    raycastCabControl(clientX: number, clientY: number): TramCabControlId | 'ztm_validator' | 'passenger_stop' | null {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const activeCabRig =
        activeVehicle === 'konstal_105na'
          ? konstalCab
          : activeVehicle === 'hyundai_140n_warsolino'
            ? hyundaiCab
            : pesaCab;
      const hits = raycaster.intersectObjects([activeCabRig.group], true);
      for (const hit of hits) {
        let obj: THREE.Object3D | null = hit.object;
        while (obj) {
          if (obj.userData?.passengerInteractId) {
            return obj.userData.passengerInteractId as 'ztm_validator' | 'passenger_stop';
          }
          if (obj.userData?.tramControlId) {
            return obj.userData.tramControlId as TramCabControlId;
          }
          obj = obj.parent;
        }
      }
      return null;
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      unsubOsm();
      glbRig.dispose();
      trackRig.dispose();
      osmWorldRig.dispose();
      if (currentEnvRt) {
        currentEnvRt.dispose();
        currentEnvRt = null;
      }
      postPipeline.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
      coreAssetRegistry.disposeModule('trams');
    },
  };
}
