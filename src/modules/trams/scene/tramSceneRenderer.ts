import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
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
import type { MirrorQualityId, StreetDetailDensityId } from '../../../domain/types';
import type { ITramSimulationSnapshot, TramTimeOfDay } from '../physics/tramPhysicsTypes';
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
import { createDepotR3AndLine17Rig } from './depotR3AndLine17Rig';
import { createSignalsAndTrafficRig } from './signalsAndTrafficRig';
import { createStopsAndLandmarksRig } from './stopsAndLandmarksBuilder';
import { createTrackAndCatenaryRig } from './trackAndCatenaryBuilder';
import { createTramManeuveringYardRig } from './tramManeuveringYardRig';

export interface ITramSceneRenderer {
  renderFrame(snapshot: ITramSimulationSnapshot, elapsedSec: number): void;
  afterDraw(cb: () => void): void;
  resize(width: number, height: number): void;
  adjustCameraLook(dYawRad: number, dPitchRad: number): void;
  setCameraFov(fovDeg: number): void;
  setCameraRollDeg(rollDeg: number): void;
  setPhotoSolarHour(hour: number | null): void;
  capturePhotoDataUrl(): string | null;
  raycastCabControl(clientX: number, clientY: number): TramCabControlId | 'ztm_validator' | 'passenger_stop' | null;
  dispose(): void;
}

interface ITramLightingPreset {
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

const TIME_PRESETS: Record<TramTimeOfDay, ITramLightingPreset> = {
  morning: {
    elevDeg: 20,
    azimDeg: 122,
    fogHex: 0xa4bdd6,
    sunColor: 0xffe4bc,
    sunInt: 2.25,
    hemiSky: 0x9ec7ee,
    hemiGround: 0x354030,
    hemiInt: 0.76,
    turbidity: 3.6,
    rayleigh: 2.1,
  },
  noon: {
    elevDeg: 43,
    azimDeg: 158,
    fogHex: 0x9cb8d4,
    sunColor: 0xfff3de,
    sunInt: 2.45,
    hemiSky: 0x95c2ed,
    hemiGround: 0x323d2d,
    hemiInt: 0.8,
    turbidity: 3.2,
    rayleigh: 2.15,
  },
  sunset: {
    elevDeg: 7.5,
    azimDeg: 248,
    fogHex: 0xb68674,
    sunColor: 0xffac68,
    sunInt: 2.0,
    hemiSky: 0xd99677,
    hemiGround: 0x2c2522,
    hemiInt: 0.68,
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
    hemiInt: 0.5,
    turbidity: 2.0,
    rayleigh: 0.35,
  },
};

function mirrorResolutionForQuality(q: MirrorQualityId): { readonly w: number; readonly h: number } {
  if (q === 'low') return { w: 128, h: 85 };
  if (q === 'high') return { w: 256, h: 170 };
  return { w: 192, h: 128 };
}

function lightingFromSolarHour(hour: number): { readonly preset: ITramLightingPreset; readonly isNight: boolean } {
  const h = ((hour % 24) + 24) % 24;
  // Smooth solar elevation peaking at 13:00 (+46 deg) and dipping below horizon at night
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
      sunInt: 2.15 + noonMix * 0.35,
      turbidity: 4.0 - noonMix * 0.8,
    },
    isNight: false,
  };
}

export function createTramSceneRenderer(container: HTMLElement): ITramSceneRenderer {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.08, 1800);

  const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance', antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.74;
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

  // Physical THREE.Sky dome + dedicated PMREM sky environment scene (2026 daylight IBL)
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

  // Calibrated 2026 Daylight Rig: Cool Sky / Urban Earth Hemisphere + Real 2048x2048 Sun Shadow
  const hemiLight = new THREE.HemisphereLight(0xaad0f5, 0x364232, 0.82);
  const sunLight = new THREE.DirectionalLight(0xfff5e4, 2.45);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 360;
  const shadowExtent = 75;
  sunLight.shadow.camera.left = -shadowExtent;
  sunLight.shadow.camera.right = shadowExtent;
  sunLight.shadow.camera.top = shadowExtent;
  sunLight.shadow.camera.bottom = -shadowExtent;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.024;
  scene.add(hemiLight, sunLight, sunLight.target);

  // Horizon-matched linear atmospheric fog (eliminates hard horizon cut-off!)
  const fog = new THREE.Fog(0xb9cfe3, 135, 420);
  scene.fog = fog;
  scene.background = new THREE.Color(0xb9cfe3);

  let activeLineId: '9' | '17' = '9';
  const settingsService = new SettingsStorageService();
  let cachedSettings = settingsService.load();
  let lastStreetDensity: StreetDetailDensityId = cachedSettings.streetDetailDensity ?? 'high';
  let lastMirrorQuality: MirrorQualityId = cachedSettings.mirrorQuality ?? 'medium';
  const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const trackRig = createTrackAndCatenaryRig(lastStreetDensity, maxAniso);
  const stopsRig = createStopsAndLandmarksRig();
  const signalsRig = createSignalsAndTrafficRig();
  const depotR3Rig = createDepotR3AndLine17Rig();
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

  const initMirrorRes = mirrorResolutionForQuality(lastMirrorQuality);
  pesaCab.setMirrorResolution(initMirrorRes.w, initMirrorRes.h);
  konstalCab.setMirrorResolution(initMirrorRes.w, initMirrorRes.h);
  hyundaiCab.setMirrorResolution(initMirrorRes.w, initMirrorRes.h);

  scene.add(
    osmWorldRig.group,
    trackRig.group,
    stopsRig.group,
    signalsRig.group,
    depotR3Rig.group,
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
  let mirrorsRenderedOnce = false;
  let activeVehicle: TramVehicleId = 'pesa_120na_swing';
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
  syncCorridorWorld('line_9');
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

    const resolved =
      photoSolarHourOverride !== null
        ? lightingFromSolarHour(photoSolarHourOverride)
        : { preset: TIME_PRESETS[snapshot.timeOfDay], isNight: snapshot.timeOfDay === 'night' };
    const preset = resolved.preset;
    const isNight = resolved.isNight;
    const isRain = snapshot.weather === 'rain';
    const isWinter = snapshot.weather === 'winter_ice';
    trackRig.setWetness(isRain, isWinter);
    osmWorldRig.setNightMode(isNight);

    const phi = THREE.MathUtils.degToRad(90 - preset.elevDeg);
    const theta = THREE.MathUtils.degToRad(preset.azimDeg);
    activeSunDir.setFromSphericalCoords(1, phi, theta).normalize();

    const turb = isRain ? 9.0 : isWinter ? 6.5 : preset.turbidity;
    const rayl = isRain ? 0.9 : isWinter ? 1.15 : preset.rayleigh;
    applySkyUniforms(sky, activeSunDir, turb, rayl);
    applySkyUniforms(envSky, activeSunDir, turb, rayl);

    if (lightingChanged || !currentEnvRt) {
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
    fog.near = isWinter ? 95 : isRain ? 105 : 135;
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
    const sunDist = 145;
    const clampedY = Math.max(0.28, activeSunDir.y);
    sunLight.position.set(
      snapX + activeSunDir.x * sunDist,
      snapY + clampedY * sunDist,
      snapZ + activeSunDir.z * sunDist,
    );
    sunLight.target.updateMatrixWorld();
  }

  function updateCameraPose(snapshot: ITramSimulationSnapshot, elapsedSec: number): void {
    const front = snapshot.articulatedSections[0];
    const cosY = Math.cos(front.yawRad);
    const sinY = Math.sin(front.yawRad);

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
      camera.position.set(
        front.x + sinY * localZ,
        front.y + 1.90 + lastCamHeaveSusp,
        front.z + cosY * localZ,
      );
      camera.rotation.set(
        front.pitchRad + lookPitchOffset - 0.11 + lastCamPitchSusp,
        front.yawRad + lookYawOffset,
        lastCamRollSusp + cameraRollRad,
        'YXZ',
      );
    } else if (snapshot.cameraMode === 'pantograph') {
      const sec2 = snapshot.articulatedSections[Math.min(1, snapshot.articulatedSections.length - 1)];
      camera.position.set(sec2.x + 2.3, sec2.y + 4.45, sec2.z + 4.2);
      camera.lookAt(sec2.x, sec2.y + 4.3, sec2.z);
      if (Math.abs(cameraRollRad) > 0.001) camera.rotation.z += cameraRollRad;
    } else if (snapshot.cameraMode === 'mirror') {
      camera.position.set(front.x + cosY * 1.48, front.y + 2.18, front.z - sinY * 1.48 - 2.6);
      camera.rotation.set(-0.08, front.yawRad + Math.PI + 0.14, cameraRollRad, 'YXZ');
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
      // Passenger seat inside saloon looking forward past 3D yellow ZTM ticket validator, red STOP button & motorman cab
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
      const nextCorridor: WtpCorridorId = snapshot.selectedLine === '17' ? 'line_17' : 'line_9';
      if (nextCorridor !== lastCorridorId) {
        lastCorridorId = nextCorridor;
        syncCorridorWorld(nextCorridor);
      }

      if (frameCounter % 30 === 0) {
        cachedSettings = settingsService.load();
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
      const activeExtRoot = is105 ? konstalExterior.root : isWarsolino ? hyundaiExterior.root : pesaExterior.root;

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

      // Bogie suspension & natural cab motion
      const speedMs = Math.abs(snapshot.speedKmh) / 3.6;
      const lateralAccel = speedMs * speedMs * (snapshot.splineSample?.curvature ?? 0);
      const motionScale = cachedSettings.cabShakeEnabled ? (cachedSettings.cabCameraMotionScale ?? 1.0) : 0;
      const susp = stepSurfaceSuspension(suspensionState, {
        dtSec,
        speedKmh: snapshot.speedKmh,
        accelerationMs2: snapshot.accelerationMs2,
        lateralAccelMs2: lateralAccel,
        surfaceRoughness01: snapshot.splineSample?.surfaceType === 'bridge_viaduct' ? 0.42 : 0.24,
        bumpImpulseMs: snapshot.audioEvents.frogClatterPulse ? 0.26 : 0,
        motionScale,
        profile: 'tram_bogie',
      });
      suspensionState = susp.state;
      lastCamPitchSusp = susp.camPitchRad;
      lastCamRollSusp = susp.camRollRad;
      lastCamHeaveSusp = susp.camHeaveM;

      updateAtmosphere(snapshot);
      updateSunShadowTracking(frontPose.x, frontPose.y, frontPose.z);
      const effectiveNight =
        photoSolarHourOverride !== null
          ? lightingFromSolarHour(photoSolarHourOverride).isNight
          : snapshot.timeOfDay === 'night';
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

      // Live side rearview mirrors (rendered at adaptive cadence to preserve 60 FPS)
      const mirrorInterval = isSoftwareGl ? 8 : smoothedFps < 45 ? 5 : 3;
      if (
        snapshot.phase === 'playing' &&
        snapshot.cameraMode === 'cab' &&
        (!mirrorsRenderedOnce || frameCounter % mirrorInterval === 0)
      ) {
        mirrorsRenderedOnce = true;
        const prevCabVis = activeCab.group.visible;
        const prevExtVis = activeExtRoot.visible;
        activeCab.group.visible = false;
        activeExtRoot.visible = false;
        renderer.setRenderTarget(activeCab.leftMirrorTarget);
        renderer.render(scene, activeCab.leftMirrorCamera);
        renderer.setRenderTarget(activeCab.rightMirrorTarget);
        renderer.render(scene, activeCab.rightMirrorCamera);
        renderer.setRenderTarget(null);
        activeCab.group.visible = prevCabVis;
        activeExtRoot.visible = prevExtVis;
      }

      updateCameraPose(snapshot, elapsedSec);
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
