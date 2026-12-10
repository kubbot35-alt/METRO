import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';
import {
  coreAssetRegistry,
  createLivingIncidentRig,
  createOsm3DWorldRig,
  createPantographArcSpriteRig,
  createWinterSnowParticleRig,
  defaultHubSaveManager,
  loadCorridorGeoJson,
  SettingsStorageService,
  subscribeOsmCorridorUpdates,
  type WtpCorridorId,
} from '../../../core';
import type { StreetDetailDensityId } from '../../../domain/types';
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
  registerTramVram,
  type TramCabControlId,
} from '../vehicles';
import { createDepotR3AndLine17Rig } from './depotR3AndLine17Rig';
import { createSignalsAndTrafficRig } from './signalsAndTrafficRig';
import { createStopsAndLandmarksRig } from './stopsAndLandmarksBuilder';
import { createTrackAndCatenaryRig } from './trackAndCatenaryBuilder';

export interface ITramSceneRenderer {
  renderFrame(snapshot: ITramSimulationSnapshot, elapsedSec: number): void;
  afterDraw(cb: () => void): void;
  resize(width: number, height: number): void;
  adjustCameraLook(dYawRad: number, dPitchRad: number): void;
  setCameraFov(fovDeg: number): void;
  capturePhotoDataUrl(): string | null;
  raycastCabControl(clientX: number, clientY: number): TramCabControlId | null;
  dispose(): void;
}

const TIME_PRESETS: Record<TramTimeOfDay, { readonly elevDeg: number; readonly azimDeg: number; readonly fogHex: number; readonly sunInt: number }> = {
  morning: { elevDeg: 14, azimDeg: 112, fogHex: 0x8ba7c7, sunInt: 2.3 },
  noon: { elevDeg: 44, azimDeg: 175, fogHex: 0x9cb9d9, sunInt: 2.8 },
  sunset: { elevDeg: 4, azimDeg: 248, fogHex: 0x7c5869, sunInt: 1.9 },
  night: { elevDeg: -12, azimDeg: 290, fogHex: 0x0b101b, sunInt: 0.35 },
};

export function createTramSceneRenderer(container: HTMLElement): ITramSceneRenderer {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.08, 1800);

  const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance', antialias: false });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.72;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const gl = renderer.getContext() as WebGL2RenderingContext;
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpuStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(gpuStr);

  renderer.setPixelRatio(isSoftwareGl ? 1.0 : Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = !isSoftwareGl;

  container.innerHTML = '';
  renderer.domElement.className = 'w-full h-full block select-none';
  container.appendChild(renderer.domElement);
  const initW = container.clientWidth || window.innerWidth || 1280;
  const initH = container.clientHeight || window.innerHeight || 800;
  camera.aspect = initW / initH;
  camera.updateProjectionMatrix();
  renderer.setSize(initW, initH, false);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRt = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = registerTramVram(envRt.texture, 'texture', 'room-env');
  pmrem.dispose();

  const sky = new Sky();
  sky.scale.setScalar(4500);
  scene.add(sky);

  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.85);
  const sunLight = new THREE.DirectionalLight(0xfff4e0, 2.5);
  sunLight.position.set(120, 210, 95);
  scene.add(hemiLight, sunLight);

  const fog = new THREE.FogExp2(0x9cb9d9, 0.00085);
  scene.fog = fog;

  let activeLineId: '9' | '17' = '9';
  const settingsService = new SettingsStorageService();
  let lastStreetDensity: StreetDetailDensityId = settingsService.load().streetDetailDensity ?? 'high';
  const maxAniso = isSoftwareGl ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const trackRig = createTrackAndCatenaryRig(lastStreetDensity);
  const stopsRig = createStopsAndLandmarksRig();
  const signalsRig = createSignalsAndTrafficRig();
  const depotR3Rig = createDepotR3AndLine17Rig();
  const osmWorldRig = createOsm3DWorldRig({
    corridorId: 'line_9',
    moduleTag: 'trams',
    getElevation: (_x, z) => evaluateElevationY(Math.max(0, -z), activeLineId),
  });
  const pesaExterior = createPesaSwingExteriorRig(maxAniso);
  const pesaCab = createPesaSwingCabRig();
  const konstalExterior = createKonstal105NaExteriorRig(maxAniso);
  const konstalCab = createKonstal105NaCabRig();
  const hyundaiExterior = createHyundai140nExteriorRig(maxAniso);
  const hyundaiCab = createHyundai140nCabRig();
  hyundaiExterior.root.visible = false;
  hyundaiCab.group.visible = false;
  const snowRig = createWinterSnowParticleRig('trams');
  const livingIncidentRig = createLivingIncidentRig('trams', 'trams');
  const pantoArcRig = createPantographArcSpriteRig('trams');

  scene.add(
    osmWorldRig.group,
    trackRig.group,
    stopsRig.group,
    signalsRig.group,
    depotR3Rig.group,
    livingIncidentRig.group,
    pesaExterior.root,
    pesaCab.group,
    konstalExterior.root,
    konstalCab.group,
    hyundaiExterior.root,
    hyundaiCab.group,
    snowRig.points,
    pantoArcRig.sprite,
  );

  let lookYawOffset = 0;
  let lookPitchOffset = 0;
  let lastWeather = '';
  let lastTimeOfDay = '';
  let lastCorridorId: WtpCorridorId = 'line_9';
  let lastFrameElapsedSec = 0;
  let frameCounter = 0;
  let activeVehicle: TramVehicleId = 'pesa_120na_swing';
  let disposed = false;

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
  syncCorridorWorld('line_9');
  const unsubOsm = subscribeOsmCorridorUpdates((updatedId) => {
    if (updatedId === lastCorridorId) syncCorridorWorld(updatedId);
  });

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  function updateAtmosphere(snapshot: ITramSimulationSnapshot): void {
    if (snapshot.weather === lastWeather && snapshot.timeOfDay === lastTimeOfDay) return;
    lastWeather = snapshot.weather;
    lastTimeOfDay = snapshot.timeOfDay;
    const preset = TIME_PRESETS[snapshot.timeOfDay];
    const isRain = snapshot.weather === 'rain';
    const isWinter = snapshot.weather === 'winter_ice';
    trackRig.setWetness(isRain, isWinter);
    osmWorldRig.setNightMode(snapshot.timeOfDay === 'night');

    const phi = THREE.MathUtils.degToRad(90 - preset.elevDeg);
    const theta = THREE.MathUtils.degToRad(preset.azimDeg);
    const sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
    sky.material.uniforms['sunPosition'].value.copy(sunDir);
    sunLight.position.copy(sunDir).multiplyScalar(220);
    sunLight.intensity = isWinter ? preset.sunInt * 0.78 : isRain ? preset.sunInt * 0.65 : preset.sunInt;
    const targetFogHex = isWinter
      ? snapshot.timeOfDay === 'night'
        ? 0x1e293b
        : 0xcbd5e1
      : isRain
        ? 0x475569
        : preset.fogHex;
    fog.color.setHex(targetFogHex);
    fog.density = isWinter ? 0.0016 : isRain ? 0.00145 : 0.00075;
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
      const localZ = -1.74;
      camera.position.set(front.x + sinY * localZ, front.y + 1.92, front.z + cosY * localZ);
      camera.rotation.set(front.pitchRad + lookPitchOffset - 0.13, front.yawRad + lookYawOffset, 0, 'YXZ');
    } else if (snapshot.cameraMode === 'pantograph') {
      const sec2 = snapshot.articulatedSections[Math.min(1, snapshot.articulatedSections.length - 1)];
      camera.position.set(sec2.x + 2.3, sec2.y + 4.45, sec2.z + 4.2);
      camera.lookAt(sec2.x, sec2.y + 4.3, sec2.z);
    } else if (snapshot.cameraMode === 'mirror') {
      camera.position.set(front.x + cosY * 1.48, front.y + 2.18, front.z - sinY * 1.48 - 2.6);
      camera.rotation.set(-0.08, front.yawRad + Math.PI + 0.14, 0, 'YXZ');
    } else if (snapshot.cameraMode === 'walk') {
      const w = snapshot.walkAround;
      camera.position.set(w.x, w.y, w.z);
      camera.rotation.set(w.pitchRad + lookPitchOffset, w.yawRad + lookYawOffset, 0, 'YXZ');
    } else {
      const orbitYaw = front.yawRad + lookYawOffset - 0.42;
      const dist = snapshot.selectedVehicle === 'hyundai_140n_warsolino' ? 13.5 : 11.5;
      camera.position.set(
        front.x - Math.sin(orbitYaw) * dist,
        front.y + 2.95 + lookPitchOffset * 3,
        front.z - Math.cos(orbitYaw) * dist,
      );
      camera.lookAt(front.x, front.y + 1.55, front.z);
    }
  }

  return {
    renderFrame(snapshot: ITramSimulationSnapshot, elapsedSec: number): void {
      if (disposed) return;
      frameCounter += 1;
      const dtSec = lastFrameElapsedSec > 0 ? Math.min(0.05, Math.max(0.001, elapsedSec - lastFrameElapsedSec)) : 0.016;
      lastFrameElapsedSec = elapsedSec;
      activeLineId = snapshot.selectedLine;
      trackRig.setLine(snapshot.selectedLine);
      const nextCorridor: WtpCorridorId = snapshot.selectedLine === '17' ? 'line_17' : 'line_9';
      if (nextCorridor !== lastCorridorId) {
        lastCorridorId = nextCorridor;
        syncCorridorWorld(nextCorridor);
      }
      if (frameCounter % 30 === 0) {
        const nextDensity = settingsService.load().streetDetailDensity ?? 'high';
        if (nextDensity !== lastStreetDensity) {
          lastStreetDensity = nextDensity;
          trackRig.setDetailDensity(nextDensity);
        }
      }

      activeVehicle = snapshot.selectedVehicle;
      const is105 = activeVehicle === 'konstal_105na';
      const isWarsolino = activeVehicle === 'hyundai_140n_warsolino';
      const isPesa = !is105 && !isWarsolino;
      pesaExterior.root.visible = isPesa;
      pesaCab.group.visible = isPesa && snapshot.phase === 'playing' && snapshot.cameraMode === 'cab';
      konstalExterior.root.visible = is105;
      konstalCab.group.visible = is105 && snapshot.phase === 'playing' && snapshot.cameraMode === 'cab';
      hyundaiExterior.root.visible = isWarsolino;
      hyundaiCab.group.visible = isWarsolino && snapshot.phase === 'playing' && snapshot.cameraMode === 'cab';

      if (isWarsolino && frameCounter % 15 === 1) {
        const liv = defaultHubSaveManager.loadHubProfile().surfaceLiveries.hyundai_140n_warsolino;
        if (liv) hyundaiExterior.setLivery(liv);
      }

      updateAtmosphere(snapshot);
      trackRig.update(dtSec, snapshot.timeOfDay === 'night');
      if (is105) {
        konstalExterior.update(snapshot);
        konstalCab.update(snapshot, elapsedSec);
      } else if (isWarsolino) {
        hyundaiExterior.update(snapshot, elapsedSec);
        hyundaiCab.update(snapshot, elapsedSec);
      } else {
        pesaExterior.update(snapshot, elapsedSec);
        pesaCab.update(snapshot, elapsedSec);
      }
      depotR3Rig.update(snapshot);
      stopsRig.update(elapsedSec);
      signalsRig.update(snapshot, elapsedSec);

      const frontPose = snapshot.articulatedSections[0];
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
      lookYawOffset = Math.max(-1.35, Math.min(1.35, lookYawOffset + dYawRad));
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
    raycastCabControl(clientX: number, clientY: number): TramCabControlId | null {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const controls =
        activeVehicle === 'konstal_105na'
          ? konstalCab.interactiveControls
          : activeVehicle === 'hyundai_140n_warsolino'
            ? hyundaiCab.interactiveControls
            : pesaCab.interactiveControls;
      const targets = controls.map((c) => c.mesh);
      const hits = raycaster.intersectObjects(targets, true);
      for (const hit of hits) {
        let obj: THREE.Object3D | null = hit.object;
        while (obj) {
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
      trackRig.dispose();
      osmWorldRig.dispose();
      envRt.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
      coreAssetRegistry.disposeModule('trams');
    },
  };
}
