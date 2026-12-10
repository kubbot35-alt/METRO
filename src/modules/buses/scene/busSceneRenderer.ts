import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import {
  coreAssetRegistry,
  createLivingIncidentRig,
  createOsm3DWorldRig,
  createWinterSnowParticleRig,
  defaultHubSaveManager,
  loadCorridorGeoJson,
  SettingsStorageService,
  subscribeOsmCorridorUpdates,
  type WtpCorridorId,
} from '../../../core';
import type { StreetDetailDensityId } from '../../../domain/types';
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
import { createBusSignalsAndTrafficRig } from './busSignalsAndTrafficRig';
import { createBusStopsAndLandmarksRig } from './busStopsAndLandmarksBuilder';
import { createDepotR1AndLine179Rig } from './depotR1AndLine179Rig';
import { createRoadAndBuspasRig } from './roadAndBuspasBuilder';

export interface IBusSceneRenderer {
  renderFrame(snapshot: IBusSimulationSnapshot, elapsedSec?: number): void;
  afterDraw(cb: () => void): void;
  resize(width: number, height: number): void;
  adjustCameraLook(dYawRad: number, dPitchRad: number): void;
  setCameraFov(fovDeg: number): void;
  capturePhotoDataUrl(): string | null;
  raycastCabControl(clientX: number, clientY: number): BusCabControlId | null;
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

  renderer.setPixelRatio(isSoftwareGl ? 1.0 : Math.min(window.devicePixelRatio || 1, 1.75));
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
  const shadowExtent = 70;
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

  let activeLineId: '175' | '179' = '175';
  const settingsService = new SettingsStorageService();
  let lastStreetDensity: StreetDetailDensityId = settingsService.load().streetDetailDensity ?? 'high';
  const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const roadRig = createRoadAndBuspasRig(lastStreetDensity, maxAniso);
  const stopsRig = createBusStopsAndLandmarksRig();
  const signalsRig = createBusSignalsAndTrafficRig();
  const depotR1Rig = createDepotR1AndLine179Rig();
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

  scene.add(
    osmWorldRig.group,
    roadRig.group,
    stopsRig.group,
    signalsRig.group,
    depotR1Rig.group,
    urbino12Rig.root,
    urbino18Rig.root,
    ikarusRig.root,
    cabRig.group,
    ikarusCabRig.group,
    snowRig.points,
    livingIncidentRig.group,
  );

  let lookYawOffset = 0;
  let lookPitchOffset = 0;
  let lastWeather = '';
  let lastTod = '';
  let lastCorridorId: WtpCorridorId = 'line_175';
  let frameCounter = 0;
  let lastRenderClockSec = 0;
  let mirrorsRenderedOnce = false;
  let activeCabRef = cabRig;
  let disposed = false;
  const activeSunDir = new THREE.Vector3(0.4, 0.7, 0.5).normalize();

  const syncCorridorWorld = (corridorId: WtpCorridorId): void => {
    void loadCorridorGeoJson(corridorId).then((res) => {
      if (disposed) return;
      osmWorldRig.rebuildFromCollection(
        res.collection,
        res.stats.isCustomFromIndexedDb,
        res.stats.sourceLabel,
      );
    });
  };
  syncCorridorWorld('line_175');
  const unsubOsm = subscribeOsmCorridorUpdates((updatedId) => {
    if (updatedId === lastCorridorId) syncCorridorWorld(updatedId);
  });

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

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
    if (snapshot.weather === lastWeather && snapshot.timeOfDay === lastTod) return;
    const todChanged = snapshot.timeOfDay !== lastTod;
    lastWeather = snapshot.weather;
    lastTod = snapshot.timeOfDay;
    const preset = TIME_PRESETS[snapshot.timeOfDay];
    const isRain = snapshot.weather === 'rain';
    const isWinter = snapshot.weather === 'winter_ice';
    roadRig.setWetness(isRain, isWinter);
    osmWorldRig.setNightMode(snapshot.timeOfDay === 'night');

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
      ? snapshot.timeOfDay === 'night'
        ? 0x1a2434
        : 0xc9d6e3
      : isRain
        ? snapshot.timeOfDay === 'night'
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
    // Snap target to 2m grid to avoid directional shadow texel shimmer while driving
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
        worldY + (snapshot.selectedVehicle === 'ikarus_280' ? 1.92 : 1.88),
        worldZ - sinY * lx + cosY * lz,
      );
      camera.rotation.set(
        busPitchRad + lookPitchOffset - 0.085,
        busYawRad + lookYawOffset,
        -busRollRad,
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
      camera.rotation.set(-0.18, busYawRad + Math.PI + 0.12, 0, 'YXZ');
    } else if (snapshot.cameraMode === 'junction_look') {
      const lx = -0.52;
      const lz = -5.1;
      camera.position.set(
        worldX + cosY * lx + sinY * lz,
        worldY + 1.92,
        worldZ - sinY * lx + cosY * lz,
      );
      const sweepYaw = Math.sin(elapsedSec * 1.4) * 1.05;
      camera.rotation.set(busPitchRad - 0.04, busYawRad + sweepYaw, 0, 'YXZ');
    } else if (snapshot.cameraMode === 'walk') {
      const w = snapshot.walkAround;
      camera.position.set(w.x, w.y, w.z);
      camera.rotation.set(w.pitchRad + lookPitchOffset, w.yawRad + lookYawOffset, 0, 'YXZ');
    } else {
      const orbitYaw = busYawRad + lookYawOffset - 0.44;
      const dist = isLongArticulated ? 14.5 : 11.2;
      camera.position.set(
        worldX - Math.sin(orbitYaw) * dist,
        worldY + 3.0 + lookPitchOffset * 3,
        worldZ - Math.cos(orbitYaw) * dist,
      );
      camera.lookAt(worldX, worldY + 1.55, worldZ);
    }
  }

  return {
    renderFrame(snapshot: IBusSimulationSnapshot, elapsedSec?: number): void {
      if (disposed) return;
      frameCounter += 1;
      activeLineId = snapshot.selectedLine;
      roadRig.setLine(snapshot.selectedLine);
      stopsRig.setLine(snapshot.selectedLine);
      const nextCorridor: WtpCorridorId = snapshot.selectedLine === '179' ? 'line_179' : 'line_175';
      if (nextCorridor !== lastCorridorId) {
        lastCorridorId = nextCorridor;
        syncCorridorWorld(nextCorridor);
      }
      if (frameCounter % 30 === 0) {
        const nextDensity = settingsService.load().streetDetailDensity ?? 'high';
        if (nextDensity !== lastStreetDensity) {
          lastStreetDensity = nextDensity;
          roadRig.setDetailDensity(nextDensity);
        }
      }

      const safeElapsed = typeof elapsedSec === 'number' && Number.isFinite(elapsedSec) ? elapsedSec : snapshot.elapsedSec;
      const frameDt = lastRenderClockSec > 0 ? Math.max(0.001, Math.min(0.05, safeElapsed - lastRenderClockSec)) : 0.016;
      lastRenderClockSec = safeElapsed;
      const isUrbino18 = snapshot.selectedVehicle === 'solaris_urbino_18_diesel';
      const isIkarus = snapshot.selectedVehicle === 'ikarus_280';
      const activeExterior = isIkarus ? ikarusRig : isUrbino18 ? urbino18Rig : urbino12Rig;
      activeCabRef = isIkarus ? ikarusCabRig : cabRig;

      urbino12Rig.root.visible = !isUrbino18 && !isIkarus;
      urbino18Rig.root.visible = isUrbino18;
      ikarusRig.root.visible = isIkarus;
      cabRig.group.visible = !isIkarus && snapshot.phase === 'playing' && snapshot.cameraMode === 'cab';
      ikarusCabRig.group.visible = isIkarus && snapshot.phase === 'playing' && snapshot.cameraMode === 'cab';

      if (isIkarus && frameCounter % 15 === 1) {
        const liv = defaultHubSaveManager.loadHubProfile().surfaceLiveries.ikarus_280;
        if (liv) ikarusRig.setLivery?.(liv);
      }

      updateAtmosphere(snapshot);
      updateSunShadowTracking(snapshot.worldX, snapshot.worldY, snapshot.worldZ);
      roadRig.update(frameDt, snapshot.timeOfDay === 'night');
      activeExterior.update(snapshot, safeElapsed);
      activeCabRef.update(snapshot, safeElapsed);
      stopsRig.update(safeElapsed);
      signalsRig.update(snapshot);
      depotR1Rig.update(snapshot);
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

      const mirrorInterval = isSoftwareGl ? 6 : 3;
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
      lookYawOffset = Math.max(-1.4, Math.min(1.4, lookYawOffset + dYawRad));
      lookPitchOffset = Math.max(-0.65, Math.min(0.65, lookPitchOffset + dPitchRad));
    },
    setCameraFov(fovDeg: number): void {
      if (disposed) return;
      camera.fov = Math.max(25, Math.min(90, fovDeg));
      camera.updateProjectionMatrix();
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
    raycastCabControl(clientX: number, clientY: number): BusCabControlId | null {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const targets = activeCabRef.interactiveControls.map((c) => c.mesh);
      const hits = raycaster.intersectObjects(targets, true);
      for (const hit of hits) {
        let obj: THREE.Object3D | null = hit.object;
        while (obj) {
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
