import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import {
  coreAssetRegistry,
  createHeadlightGroundBeamRig,
  createInitialSurfaceSuspensionState,
  createLivingIncidentRig,
  createOsm3DWorldRig,
  createSurfaceGlbRuntimeRig,
  createWinterSnowParticleRig,
  defaultHubSaveManager,
  loadCorridorGeoJson,
  SettingsStorageService,
  stepSurfaceSuspension,
  subscribeOsmCorridorUpdates,
  type WtpCorridorId,
} from '../../../core';
import type { MirrorQualityId, StreetDetailDensityId } from '../../../domain/types';
import type { BusTimeOfDay, IBusSimulationSnapshot } from '../physics/busPhysicsTypes';
import { evaluateLine175ElevationY, sampleBusRouteSpline } from '../routes/line175SplineMath';
import {
  createIkarus280CabRig,
  createIkarus280ExteriorRig,
  createSolarisUrbino18ExteriorRig,
  createSolarisUrbinoCabRig,
  createSolarisUrbinoExteriorRig,
  type BusCabControlId,
} from '../vehicles';
import { createBusManeuveringYardRig } from './busManeuveringYardRig';
import { createBusSignalsAndTrafficRig } from './busSignalsAndTrafficRig';
import { createBusStopsAndLandmarksRig } from './busStopsAndLandmarksBuilder';
import { createDepotR1AndLine179Rig } from './depotR1AndLine179Rig';
import { createNightCentralGatheringRig } from './nightCentralGatheringRig';
import { createRoadAndBuspasRig } from './roadAndBuspasBuilder';

export interface IBusSceneRenderer {
  renderFrame(snapshot: IBusSimulationSnapshot, elapsedSec?: number): void;
  afterDraw(cb: () => void): void;
  resize(width: number, height: number): void;
  adjustCameraLook(dYawRad: number, dPitchRad: number): void;
  setCameraFov(fovDeg: number): void;
  setCameraRollDeg(rollDeg: number): void;
  setPhotoSolarHour(hour: number | null): void;
  capturePhotoDataUrl(): string | null;
  raycastCabControl(clientX: number, clientY: number): BusCabControlId | 'ztm_validator' | 'passenger_stop' | null;
  dispose(): void;
}

interface ITimeOfDayLightingPreset {
  readonly elevDeg: number;
  readonly azimDeg: number;
  readonly fogHex: number;
  readonly sunColor: number;
  readonly sunInt: number;
  readonly hemiSky: number;
  readonly hemiGround: number;
  readonly hemiInt: number;
  readonly turbidity: number;
  readonly rayleigh: number;
}

const TIME_PRESETS: Record<BusTimeOfDay, ITimeOfDayLightingPreset> = {
  morning: {
    elevDeg: 20,
    azimDeg: 124,
    fogHex: 0xa4bdd6,
    sunColor: 0xffe4bc,
    sunInt: 2.2,
    hemiSky: 0x9ec7ee,
    hemiGround: 0x354030,
    hemiInt: 0.74,
    turbidity: 3.6,
    rayleigh: 2.1,
  },
  noon: {
    elevDeg: 42,
    azimDeg: 152,
    fogHex: 0x9cb8d4,
    sunColor: 0xfff3de,
    sunInt: 2.35,
    hemiSky: 0x95c2ed,
    hemiGround: 0x323d2d,
    hemiInt: 0.78,
    turbidity: 3.2,
    rayleigh: 2.15,
  },
  sunset: {
    elevDeg: 8,
    azimDeg: 248,
    fogHex: 0xb68674,
    sunColor: 0xffac68,
    sunInt: 1.95,
    hemiSky: 0xd99677,
    hemiGround: 0x2c2522,
    hemiInt: 0.66,
    turbidity: 7.8,
    rayleigh: 2.6,
  },
  night: {
    elevDeg: -10,
    azimDeg: 290,
    fogHex: 0x0c1322,
    sunColor: 0x7ba1d6,
    sunInt: 0.42,
    hemiSky: 0x1e2c44,
    hemiGround: 0x0b0f17,
    hemiInt: 0.48,
    turbidity: 2.0,
    rayleigh: 0.35,
  },
};

function mirrorResolutionForQuality(q: MirrorQualityId): { readonly w: number; readonly h: number } {
  if (q === 'low') return { w: 128, h: 85 };
  if (q === 'high') return { w: 256, h: 170 };
  return { w: 192, h: 128 };
}

function lightingFromSolarHour(hour: number): { readonly preset: ITimeOfDayLightingPreset; readonly isNight: boolean } {
  const h = ((hour % 24) + 24) % 24;
  const elevDeg = Math.sin(((h - 6.5) / 13) * Math.PI) * 46;
  const azimDeg = 75 + (h / 24) * 240;
  if (elevDeg < -2) {
    return { preset: { ...TIME_PRESETS.night, elevDeg, azimDeg }, isNight: true };
  }
  if (elevDeg < 13) {
    const t = Math.max(0, Math.min(1, (elevDeg + 2) / 15));
    return {
      preset: {
        ...TIME_PRESETS.sunset,
        elevDeg,
        azimDeg,
        sunInt: 0.8 + t * 1.25,
      },
      isNight: elevDeg < 2,
    };
  }
  const noonMix = Math.min(1, (elevDeg - 13) / 30);
  return {
    preset: {
      ...TIME_PRESETS.noon,
      elevDeg,
      azimDeg,
      sunInt: 2.1 + noonMix * 0.3,
      turbidity: 4.0 - noonMix * 0.8,
    },
    isNight: false,
  };
}

export function createBusSceneRenderer(container: HTMLElement): IBusSceneRenderer {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.08, 1800);

  const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance', antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.72;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const gl = renderer.getContext() as WebGL2RenderingContext;
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpuStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(gpuStr);

  const basePixelRatio = isSoftwareGl ? 1.0 : Math.min(window.devicePixelRatio || 1, 1.75);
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

  // Physical THREE.Sky dome + dedicated PMREM sky environment scene for realistic IBL reflections
  const sky = new Sky();
  sky.scale.setScalar(4500);
  scene.add(sky);

  const envSkyScene = new THREE.Scene();
  const envSky = new Sky();
  envSky.scale.setScalar(100);
  envSkyScene.add(envSky);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  let currentEnvRt: THREE.WebGLRenderTarget | null = null;

  // Calibrated 2026 Daylight Rig: Cool Sky / Dark Earth Hemisphere + Real Sun Shadow DirectionalLight
  const hemiLight = new THREE.HemisphereLight(0xaad0f5, 0x364232, 0.88);
  const sunLight = new THREE.DirectionalLight(0xfff5e4, 2.95);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 360;
  const shadowExtent = 72;
  sunLight.shadow.camera.left = -shadowExtent;
  sunLight.shadow.camera.right = shadowExtent;
  sunLight.shadow.camera.top = shadowExtent;
  sunLight.shadow.camera.bottom = -shadowExtent;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.035;
  scene.add(hemiLight, sunLight, sunLight.target);

  // Horizon-matched linear atmospheric fog (eliminates hard horizon cut-off!)
  const fog = new THREE.Fog(0xb9cfe3, 140, 420);
  scene.fog = fog;
  scene.background = new THREE.Color(0xb9cfe3);

  let activeLineId: '175' | '179' | 'N37' = '175';
  const settingsService = new SettingsStorageService();
  let cachedSettings = settingsService.load();
  let lastStreetDensity: StreetDetailDensityId = cachedSettings.streetDetailDensity ?? 'high';
  let lastMirrorQuality: MirrorQualityId = cachedSettings.mirrorQuality ?? 'medium';
  const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const roadRig = createRoadAndBuspasRig(lastStreetDensity, maxAniso);
  const stopsRig = createBusStopsAndLandmarksRig();
  const signalsRig = createBusSignalsAndTrafficRig();
  const depotR1Rig = createDepotR1AndLine179Rig();
  const nightZlotRig = createNightCentralGatheringRig();
  const academyYardRig = createBusManeuveringYardRig();
  let lastAcademyTrialKey = '';
  const osmWorldRig = createOsm3DWorldRig({
    corridorId: 'line_175',
    moduleTag: 'buses',
    getElevation: (_x, z) => evaluateLine175ElevationY(Math.max(0, -z), activeLineId),
  });
  const urbino12Rig = createSolarisUrbinoExteriorRig(maxAniso);
  const urbino18Rig = createSolarisUrbino18ExteriorRig(maxAniso);
  const ikarusRig = createIkarus280ExteriorRig(maxAniso);
  const cabRig = createSolarisUrbinoCabRig();
  const ikarusCabRig = createIkarus280CabRig();
  ikarusRig.root.visible = false;
  ikarusCabRig.group.visible = false;

  const snowRig = createWinterSnowParticleRig('buses', 420);
  const livingIncidentRig = createLivingIncidentRig('buses', 'buses');
  const headlightBeamRig = createHeadlightGroundBeamRig('buses', 'bus-hl', -5.85, 0.92);
  const glbRig = createSurfaceGlbRuntimeRig();

  const initMirrorRes = mirrorResolutionForQuality(lastMirrorQuality);
  cabRig.setMirrorResolution(initMirrorRes.w, initMirrorRes.h);
  ikarusCabRig.setMirrorResolution(initMirrorRes.w, initMirrorRes.h);

  scene.add(
    osmWorldRig.group,
    roadRig.group,
    stopsRig.group,
    signalsRig.group,
    depotR1Rig.group,
    nightZlotRig.group,
    academyYardRig.group,
    urbino12Rig.root,
    urbino18Rig.root,
    ikarusRig.root,
    cabRig.group,
    ikarusCabRig.group,
    headlightBeamRig.group,
    glbRig.exteriorGroup,
    snowRig.points,
    livingIncidentRig.group,
  );

  let lookYawOffset = 0;
  let lookPitchOffset = 0;
  let cameraRollRad = 0;
  let photoSolarHourOverride: number | null = null;
  let lastWeather = '';
  let lastTod = '';
  let lastSolarHourKey = '';
  let lastCorridorId: WtpCorridorId = 'line_175';
  let frameCounter = 0;
  let smoothedFps = 60;
  let lastRenderClockSec = 0;
  let mirrorsRenderedOnce = false;
  let activeCabRef = cabRig;
  let lastGadgetHost: THREE.Group | null = null;
  let suspensionState = createInitialSurfaceSuspensionState();
  let lastCamPitchSusp = 0;
  let lastCamRollSusp = 0;
  let lastCamHeaveSusp = 0;
  let disposed = false;

  const activeSunDir = new THREE.Vector3(0.4, 0.7, 0.5).normalize();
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
  syncCorridorWorld('line_175');
  const unsubOsm = subscribeOsmCorridorUpdates((updatedId) => {
    if (updatedId === lastCorridorId) syncCorridorWorld(updatedId);
  });

  function applySkyUniforms(
    targetSky: Sky,
    sunDir: THREE.Vector3,
    turbidity: number,
    rayleigh: number,
  ): void {
    const u = targetSky.material.uniforms;
    if (u['turbidity']) u['turbidity'].value = turbidity;
    if (u['rayleigh']) u['rayleigh'].value = rayleigh;
    if (u['mieCoefficient']) u['mieCoefficient'].value = 0.005;
    if (u['mieDirectionalG']) u['mieDirectionalG'].value = 0.82;
    if (u['sunPosition']) u['sunPosition'].value.copy(sunDir);
  }

  function updateAtmosphere(snapshot: IBusSimulationSnapshot): void {
    const solarKey = photoSolarHourOverride !== null ? photoSolarHourOverride.toFixed(1) : 'none';
    if (snapshot.weather === lastWeather && snapshot.timeOfDay === lastTod && solarKey === lastSolarHourKey) {
      return;
    }
    const todChanged = snapshot.timeOfDay !== lastTod || solarKey !== lastSolarHourKey;
    lastWeather = snapshot.weather;
    lastTod = snapshot.timeOfDay;
    lastSolarHourKey = solarKey;

    const resolved =
      photoSolarHourOverride !== null
        ? lightingFromSolarHour(photoSolarHourOverride)
        : { preset: TIME_PRESETS[snapshot.timeOfDay], isNight: snapshot.timeOfDay === 'night' };
    const preset = resolved.preset;
    const isNight = resolved.isNight;
    const isRain = snapshot.weather === 'rain';
    const isWinter = snapshot.weather === 'winter_ice';
    roadRig.setWetness(isRain, isWinter);
    osmWorldRig.setNightMode(isNight);

    const phi = THREE.MathUtils.degToRad(90 - preset.elevDeg);
    const theta = THREE.MathUtils.degToRad(preset.azimDeg);
    activeSunDir.setFromSphericalCoords(1, phi, theta).normalize();

    const turb = isRain ? 9.0 : isWinter ? 6.5 : preset.turbidity;
    const rayl = isRain ? 0.9 : isWinter ? 1.15 : preset.rayleigh;
    applySkyUniforms(sky, activeSunDir, turb, rayl);
    applySkyUniforms(envSky, activeSunDir, turb, rayl);

    if (todChanged || !currentEnvRt) {
      const nextRt = pmrem.fromScene(envSkyScene, 0.04);
      if (currentEnvRt) currentEnvRt.dispose();
      currentEnvRt = nextRt;
      scene.environment = nextRt.texture;
    }

    sunLight.color.setHex(preset.sunColor);
    sunLight.intensity = isRain ? preset.sunInt * 0.62 : isWinter ? preset.sunInt * 0.78 : preset.sunInt;
    hemiLight.color.setHex(isRain ? 0x8ea2b8 : preset.hemiSky);
    hemiLight.groundColor.setHex(isWinter ? 0x8d9aa6 : preset.hemiGround);
    hemiLight.intensity = isRain ? preset.hemiInt * 0.85 : preset.hemiInt;

    const fogHex = isWinter
      ? isNight
        ? 0x1a2434
        : 0xc9d6e3
      : isRain
        ? isNight
          ? 0x121824
          : 0x6f7e8e
        : preset.fogHex;
    fog.color.setHex(fogHex);
    fog.near = isWinter ? 95 : isRain ? 105 : 140;
    fog.far = isWinter ? 300 : isRain ? 330 : 420;
    if (scene.background instanceof THREE.Color) {
      scene.background.setHex(fogHex);
    }
  }

  function updateSunShadowTracking(worldX: number, worldY: number, worldZ: number): void {
    const snapX = Math.round(worldX * 0.5) * 2;
    const snapY = Math.round(worldY * 0.5) * 2;
    const snapZ = Math.round(worldZ * 0.5) * 2;
    sunLight.target.position.set(snapX, snapY, snapZ);
    const sunDist = 140;
    const clampedY = Math.max(0.28, activeSunDir.y);
    sunLight.position.set(
      snapX + activeSunDir.x * sunDist,
      snapY + clampedY * sunDist,
      snapZ + activeSunDir.z * sunDist,
    );
    sunLight.target.updateMatrixWorld();
  }

  function updateCameraPose(snapshot: IBusSimulationSnapshot, elapsedSec: number): void {
    const { worldX, worldY, worldZ, busYawRad, busPitchRad, busRollRad } = snapshot;
    const cosY = Math.cos(busYawRad);
    const sinY = Math.sin(busYawRad);
    const isLongArticulated =
      snapshot.selectedVehicle === 'solaris_urbino_18_diesel' || snapshot.selectedVehicle === 'ikarus_280';

    if (snapshot.phase === 'title') {
      const orbit = busYawRad - 0.54 + Math.sin(elapsedSec * 0.35) * 0.2;
      const dist = isLongArticulated ? 12.6 : 9.4;
      camera.position.set(
        worldX - Math.sin(orbit) * dist,
        worldY + 2.6,
        worldZ - Math.cos(orbit) * dist,
      );
      camera.lookAt(worldX, worldY + 1.55, worldZ);
      return;
    }

    if (snapshot.cameraMode === 'cab') {
      const lx = -0.52;
      const lz = snapshot.selectedVehicle === 'ikarus_280' ? -4.32 : -4.22;
      camera.position.set(
        worldX + cosY * lx + sinY * lz,
        worldY + (snapshot.selectedVehicle === 'ikarus_280' ? 1.92 : 1.88) + lastCamHeaveSusp,
        worldZ - sinY * lx + cosY * lz,
      );
      camera.rotation.set(
        busPitchRad + lookPitchOffset - 0.085 + lastCamPitchSusp,
        busYawRad + lookYawOffset,
        -busRollRad + lastCamRollSusp + cameraRollRad,
        'YXZ',
      );
    } else if (snapshot.cameraMode === 'curb_doors') {
      const lx = 1.62;
      const lz = -4.9;
      camera.position.set(
        worldX + cosY * lx + sinY * lz,
        worldY + 2.15,
        worldZ - sinY * lx + cosY * lz,
      );
      camera.rotation.set(-0.18, busYawRad + Math.PI + 0.12, cameraRollRad, 'YXZ');
    } else if (snapshot.cameraMode === 'junction_look') {
      const lx = -0.52;
      const lz = -5.1;
      camera.position.set(
        worldX + cosY * lx + sinY * lz,
        worldY + 1.92,
        worldZ - sinY * lx + cosY * lz,
      );
      const sweepYaw = Math.sin(elapsedSec * 1.4) * 1.05;
      camera.rotation.set(busPitchRad - 0.04, busYawRad + sweepYaw, cameraRollRad, 'YXZ');
    } else if (snapshot.cameraMode === 'cinematic') {
      const slowOrbit = busYawRad + lookYawOffset + elapsedSec * 0.18 - 0.58;
      const dist = isLongArticulated ? 15.2 : 12.2;
      const elev = 2.75 + Math.sin(elapsedSec * 0.25) * 0.45 + lookPitchOffset * 2.5;
      camera.position.set(
        worldX - Math.sin(slowOrbit) * dist,
        worldY + Math.max(1.2, elev),
        worldZ - Math.cos(slowOrbit) * dist,
      );
      camera.lookAt(worldX, worldY + 1.55, worldZ);
      if (Math.abs(cameraRollRad) > 0.001) camera.rotation.z += cameraRollRad;
    } else if (snapshot.cameraMode === 'walk') {
      const w = snapshot.walkAround;
      camera.position.set(w.x, w.y, w.z);
      camera.rotation.set(w.pitchRad + lookPitchOffset, w.yawRad + lookYawOffset, cameraRollRad, 'YXZ');
    } else if (snapshot.cameraMode === 'passenger') {
      // Passenger seat inside saloon looking forward-right toward ZTM ticket validator, red STOP button & city window
      const seatZOffsets = [-2.05, -0.75, 0.55] as const;
      const seatXOffsets = [-0.28, -0.68, 0.62] as const;
      const seatIdx = snapshot.passengerMode.seatIndex % 3;
      const localX = seatXOffsets[seatIdx];
      const localZ = seatZOffsets[seatIdx];
      const cosY = Math.cos(busYawRad);
      const sinY = Math.sin(busYawRad);
      camera.position.set(
        worldX + cosY * localX + sinY * localZ,
        worldY + 1.84 + lastCamHeaveSusp,
        worldZ - sinY * localX + cosY * localZ,
      );
      camera.rotation.set(
        -0.06 + lookPitchOffset + lastCamPitchSusp,
        busYawRad - 0.14 + lookYawOffset,
        lastCamRollSusp + cameraRollRad,
        'YXZ',
      );
    } else {
      const orbitYaw = busYawRad + lookYawOffset - 0.44;
      const dist = isLongArticulated ? 14.5 : 11.2;
      camera.position.set(
        worldX - Math.sin(orbitYaw) * dist,
        worldY + 3.0 + lookPitchOffset * 3,
        worldZ - Math.cos(orbitYaw) * dist,
      );
      camera.lookAt(worldX, worldY + 1.55, worldZ);
      if (Math.abs(cameraRollRad) > 0.001) camera.rotation.z += cameraRollRad;
    }
  }

  return {
    renderFrame(snapshot: IBusSimulationSnapshot, elapsedSec?: number): void {
      if (disposed) return;
      frameCounter += 1;
      activeLineId = snapshot.selectedLine;
      roadRig.setLine(snapshot.selectedLine);
      stopsRig.setLine(snapshot.selectedLine);
      const nextCorridor: WtpCorridorId =
        snapshot.selectedLine === '179' ? 'line_179' : snapshot.selectedLine === 'N37' ? 'line_n37' : 'line_175';
      if (nextCorridor !== lastCorridorId) {
        lastCorridorId = nextCorridor;
        syncCorridorWorld(nextCorridor);
      }

      const safeElapsed = typeof elapsedSec === 'number' && Number.isFinite(elapsedSec) ? elapsedSec : snapshot.elapsedSec;
      const frameDt = lastRenderClockSec > 0 ? Math.max(0.001, Math.min(0.05, safeElapsed - lastRenderClockSec)) : 0.016;
      lastRenderClockSec = safeElapsed;
      smoothedFps = smoothedFps * 0.94 + Math.min(120, 1 / frameDt) * 0.06;

      if (frameCounter % 30 === 0) {
        cachedSettings = settingsService.load();
        const nextDensity = cachedSettings.streetDetailDensity ?? 'high';
        if (nextDensity !== lastStreetDensity) {
          lastStreetDensity = nextDensity;
          roadRig.setDetailDensity(nextDensity);
        }
        const nextMirrorQ = cachedSettings.mirrorQuality ?? 'medium';
        if (nextMirrorQ !== lastMirrorQuality) {
          lastMirrorQuality = nextMirrorQ;
          const mr = mirrorResolutionForQuality(nextMirrorQ);
          cabRig.setMirrorResolution(mr.w, mr.h);
          ikarusCabRig.setMirrorResolution(mr.w, mr.h);
        }
        if (!isSoftwareGl && cachedSettings.resolutionScale !== 'native') {
          const targetPr = smoothedFps < 44 ? Math.max(1.0, basePixelRatio * 0.78) : basePixelRatio;
          if (Math.abs(renderer.getPixelRatio() - targetPr) > 0.05) {
            renderer.setPixelRatio(targetPr);
          }
        }
      }

      glbRig.setActiveVehicle(snapshot.selectedVehicle);
      const hasGlbExterior = glbRig.hasExteriorOverride();

      const isUrbino18 = snapshot.selectedVehicle === 'solaris_urbino_18_diesel';
      const isIkarus = snapshot.selectedVehicle === 'ikarus_280';
      const activeExterior = isIkarus ? ikarusRig : isUrbino18 ? urbino18Rig : urbino12Rig;
      activeCabRef = isIkarus ? ikarusCabRig : cabRig;

      if (lastGadgetHost !== activeCabRef.gadgetAnchor) {
        lastGadgetHost = activeCabRef.gadgetAnchor;
        activeCabRef.gadgetAnchor.add(glbRig.gadgetGroup);
      }

      const inInteriorView = snapshot.cameraMode === 'cab' || snapshot.cameraMode === 'passenger';
      urbino12Rig.root.visible = !isUrbino18 && !isIkarus && !hasGlbExterior;
      urbino18Rig.root.visible = isUrbino18 && !hasGlbExterior;
      ikarusRig.root.visible = isIkarus && !hasGlbExterior;
      cabRig.group.visible = !isIkarus && snapshot.phase === 'playing' && inInteriorView;
      ikarusCabRig.group.visible = isIkarus && snapshot.phase === 'playing' && inInteriorView;
      glbRig.exteriorGroup.visible = hasGlbExterior && !inInteriorView;

      if (hasGlbExterior) {
        glbRig.exteriorGroup.position.set(snapshot.worldX, snapshot.worldY, snapshot.worldZ);
        glbRig.exteriorGroup.rotation.set(snapshot.busPitchRad, snapshot.busYawRad, -snapshot.busRollRad, 'YXZ');
      }

      if (isIkarus && frameCounter % 15 === 1) {
        const liv = defaultHubSaveManager.loadHubProfile().surfaceLiveries.ikarus_280;
        if (liv) ikarusRig.setLivery?.(liv);
      }

      // Pneumatic bus suspension physics (dive on brake, squat on accel, cornering roll, cobble & curb jolts)
      const speedMs = Math.abs(snapshot.speedKmh) / 3.6;
      const steerLateral = speedMs * Math.sin(snapshot.frontWheelAngleRad) * 0.42;
      const cobbleRough = Math.max(0.28, snapshot.audioEvents.cobbleRumbleLevel ?? 0);
      const curbBump = snapshot.audioEvents.curbBumpPulse || snapshot.curbImpactActive ? 0.32 : 0;
      const motionScale = cachedSettings.cabShakeEnabled ? (cachedSettings.cabCameraMotionScale ?? 1.0) : 0;
      const susp = stepSurfaceSuspension(suspensionState, {
        dtSec: frameDt,
        speedKmh: snapshot.speedKmh,
        accelerationMs2: snapshot.accelerationMs2,
        lateralAccelMs2: steerLateral,
        surfaceRoughness01: cobbleRough,
        bumpImpulseMs: curbBump,
        motionScale,
        profile: 'bus_pneumatic',
      });
      suspensionState = susp.state;
      lastCamPitchSusp = susp.camPitchRad;
      lastCamRollSusp = susp.camRollRad;
      lastCamHeaveSusp = susp.camHeaveM;

      updateAtmosphere(snapshot);
      updateSunShadowTracking(snapshot.worldX, snapshot.worldY, snapshot.worldZ);
      const effectiveNight =
        photoSolarHourOverride !== null
          ? lightingFromSolarHour(photoSolarHourOverride).isNight
          : snapshot.timeOfDay === 'night';
      const isNightOrDusk = effectiveNight || snapshot.timeOfDay === 'sunset';

      roadRig.update(frameDt, effectiveNight);
      activeExterior.update(snapshot, safeElapsed);
      activeCabRef.update(snapshot, safeElapsed);
      stopsRig.update(safeElapsed);
      signalsRig.update(snapshot);
      depotR1Rig.update(snapshot);
      nightZlotRig.update(snapshot.nightGathering, safeElapsed);
      const trialKey = `${snapshot.academyTrial.trialId ?? 'none'}:${snapshot.selectedLine}`;
      if (trialKey !== lastAcademyTrialKey) {
        lastAcademyTrialKey = trialKey;
        academyYardRig.setTrial(snapshot.academyTrial.trialId, snapshot.selectedLine);
      }

      // Night/dusk headlight road illumination beam
      headlightBeamRig.group.position.set(snapshot.worldX, snapshot.worldY, snapshot.worldZ);
      headlightBeamRig.group.rotation.set(snapshot.busPitchRad, snapshot.busYawRad, 0, 'YXZ');
      headlightBeamRig.update(
        snapshot.headlightMode !== 'day_led' || effectiveNight,
        snapshot.headlightMode === 'high',
        isNightOrDusk,
      );

      snowRig.update(
        snapshot.weather === 'winter_ice',
        snapshot.worldX,
        snapshot.worldY,
        snapshot.worldZ,
        frameDt,
      );
      livingIncidentRig.update(
        snapshot.cityEvents,
        (sM) => sampleBusRouteSpline(sM, snapshot.selectedLine),
        safeElapsed,
      );

      const mirrorInterval = isSoftwareGl ? 6 : smoothedFps < 45 ? 5 : 3;
      if (
        snapshot.phase === 'playing' &&
        snapshot.cameraMode === 'cab' &&
        (!mirrorsRenderedOnce || frameCounter % mirrorInterval === 0)
      ) {
        mirrorsRenderedOnce = true;
        activeCabRef.group.visible = false;
        activeExterior.bodyGroup.visible = true;
        renderer.setRenderTarget(activeCabRef.leftMirrorTarget);
        renderer.render(scene, activeCabRef.leftMirrorCamera);
        renderer.setRenderTarget(activeCabRef.rightMirrorTarget);
        renderer.render(scene, activeCabRef.rightMirrorCamera);
        renderer.setRenderTarget(null);
        activeCabRef.group.visible = true;
        activeExterior.bodyGroup.visible = false;
      }

      updateCameraPose(snapshot, safeElapsed);
      renderer.render(scene, camera);
    },
    afterDraw(cb: () => void): void {
      if (disposed) return;
      if (!isSoftwareGl || typeof gl.fenceSync !== 'function') {
        requestAnimationFrame(cb);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = (): void => {
        if (disposed || !sync) return;
        const st = gl.clientWaitSync(sync, 0, 0);
        if (st === gl.ALREADY_SIGNALED || st === gl.CONDITION_SATISFIED) {
          gl.deleteSync(sync);
          setTimeout(cb, 80);
        } else {
          setTimeout(poll, 4);
        }
      };
      setTimeout(poll, 4);
    },
    resize(width: number, height: number): void {
      if (disposed || width <= 0 || height <= 0) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    },
    adjustCameraLook(dYawRad: number, dPitchRad: number): void {
      lookYawOffset = Math.max(-1.65, Math.min(1.65, lookYawOffset + dYawRad));
      lookPitchOffset = Math.max(-0.65, Math.min(0.65, lookPitchOffset + dPitchRad));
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
    raycastCabControl(clientX: number, clientY: number): BusCabControlId | 'ztm_validator' | 'passenger_stop' | null {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const targets = [...activeCabRef.interactiveControls.map((c) => c.mesh), activeCabRef.group];
      const hits = raycaster.intersectObjects(targets, true);
      for (const hit of hits) {
        let obj: THREE.Object3D | null = hit.object;
        while (obj) {
          if (obj.userData?.passengerInteractId) {
            return obj.userData.passengerInteractId as 'ztm_validator' | 'passenger_stop';
          }
          if (obj.userData?.busControlId) {
            return obj.userData.busControlId as BusCabControlId;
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
      nightZlotRig.dispose();
      academyYardRig.dispose();
      roadRig.dispose();
      osmWorldRig.dispose();
      if (currentEnvRt) {
        currentEnvRt.dispose();
        currentEnvRt = null;
      }
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
      coreAssetRegistry.disposeModule('buses');
    },
  };
}
