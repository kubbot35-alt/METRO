import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';
import {
  coreAssetRegistry,
  createLivingIncidentRig,
  createOsm3DWorldRig,
  createWinterSnowParticleRig,
  loadCorridorGeoJson,
  subscribeOsmCorridorUpdates,
  type WtpCorridorId,
} from '../../../core';
import type { BusTimeOfDay, IBusSimulationSnapshot } from '../physics/busPhysicsTypes';
import { evaluateLine175ElevationY, sampleBusRouteSpline } from '../routes/line175SplineMath';
import {
  createSolarisUrbino18ExteriorRig,
  createSolarisUrbinoCabRig,
  createSolarisUrbinoExteriorRig,
  registerBusVram,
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

const TIME_PRESETS: Record<BusTimeOfDay, { readonly elevDeg: number; readonly azimDeg: number; readonly fogHex: number; readonly sunInt: number }> = {
  morning: { elevDeg: 15, azimDeg: 115, fogHex: 0x8ca9c9, sunInt: 2.35 },
  noon: { elevDeg: 45, azimDeg: 178, fogHex: 0x9dbbd9, sunInt: 2.85 },
  sunset: { elevDeg: 4, azimDeg: 250, fogHex: 0x7b5668, sunInt: 1.9 },
  night: { elevDeg: -12, azimDeg: 290, fogHex: 0x0b101b, sunInt: 0.35 },
};

export function createBusSceneRenderer(container: HTMLElement): IBusSceneRenderer {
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
  scene.environment = registerBusVram(envRt.texture, 'texture', 'bus-room-env');
  pmrem.dispose();

  const sky = new Sky();
  sky.scale.setScalar(4500);
  scene.add(sky);

  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.88);
  const sunLight = new THREE.DirectionalLight(0xfff4e0, 2.5);
  sunLight.position.set(120, 210, 95);
  scene.add(hemiLight, sunLight);

  const fog = new THREE.FogExp2(0x9dbbd9, 0.0008);
  scene.fog = fog;

  let activeLineId: '175' | '179' = '175';
  const maxAniso = isSoftwareGl ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const roadRig = createRoadAndBuspasRig();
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
  const cabRig = createSolarisUrbinoCabRig();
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
    cabRig.group,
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
  syncCorridorWorld('line_175');
  const unsubOsm = subscribeOsmCorridorUpdates((updatedId) => {
    if (updatedId === lastCorridorId) syncCorridorWorld(updatedId);
  });

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  function updateAtmosphere(snapshot: IBusSimulationSnapshot): void {
    if (snapshot.weather === lastWeather && snapshot.timeOfDay === lastTod) return;
    lastWeather = snapshot.weather;
    lastTod = snapshot.timeOfDay;
    const preset = TIME_PRESETS[snapshot.timeOfDay];
    const isRain = snapshot.weather === 'rain';
    const isWinter = snapshot.weather === 'winter_ice';
    roadRig.setWetness(isRain, isWinter);
    osmWorldRig.setNightMode(snapshot.timeOfDay === 'night');

    const phi = THREE.MathUtils.degToRad(90 - preset.elevDeg);
    const theta = THREE.MathUtils.degToRad(preset.azimDeg);
    const sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
    sky.material.uniforms['sunPosition'].value.copy(sunDir);
    sunLight.position.copy(sunDir).multiplyScalar(220);
    sunLight.intensity = isRain ? preset.sunInt * 0.65 : isWinter ? preset.sunInt * 0.78 : preset.sunInt;
    fog.color.setHex(
      isWinter
        ? snapshot.timeOfDay === 'night'
          ? 0x1e293b
          : 0xcbd5e1
        : isRain
          ? 0x475569
          : preset.fogHex,
    );
    fog.density = isWinter ? 0.0017 : isRain ? 0.0014 : 0.00075;
  }

  function updateCameraPose(snapshot: IBusSimulationSnapshot, elapsedSec: number): void {
    const { worldX, worldY, worldZ, busYawRad, busPitchRad, busRollRad } = snapshot;
    const cosY = Math.cos(busYawRad);
    const sinY = Math.sin(busYawRad);
    const isUrbino18 = snapshot.selectedVehicle === 'solaris_urbino_18_diesel';

    if (snapshot.phase === 'title') {
      const orbit = busYawRad - 0.54 + Math.sin(elapsedSec * 0.35) * 0.2;
      const dist = isUrbino18 ? 12.6 : 9.4;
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
      const lz = -4.22;
      camera.position.set(
        worldX + cosY * lx + sinY * lz,
        worldY + 1.88,
        worldZ - sinY * lx + cosY * lz,
      );
      camera.rotation.set(
        busPitchRad + lookPitchOffset - 0.13,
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
      const dist = isUrbino18 ? 14.5 : 11.2;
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
      const nextCorridor: WtpCorridorId = snapshot.selectedLine === '179' ? 'line_179' : 'line_175';
      if (nextCorridor !== lastCorridorId) {
        lastCorridorId = nextCorridor;
        syncCorridorWorld(nextCorridor);
      }

      const safeElapsed = typeof elapsedSec === 'number' && Number.isFinite(elapsedSec) ? elapsedSec : snapshot.elapsedSec;
      const frameDt = lastRenderClockSec > 0 ? Math.max(0.001, Math.min(0.05, safeElapsed - lastRenderClockSec)) : 0.016;
      lastRenderClockSec = safeElapsed;
      const isUrbino18 = snapshot.selectedVehicle === 'solaris_urbino_18_diesel';
      const activeExterior = isUrbino18 ? urbino18Rig : urbino12Rig;

      urbino12Rig.root.visible = !isUrbino18;
      urbino18Rig.root.visible = isUrbino18;

      updateAtmosphere(snapshot);
      activeExterior.update(snapshot, safeElapsed);
      cabRig.update(snapshot, safeElapsed);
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
        cabRig.group.visible = false;
        activeExterior.bodyGroup.visible = true;
        renderer.setRenderTarget(cabRig.leftMirrorTarget);
        renderer.render(scene, cabRig.leftMirrorCamera);
        renderer.setRenderTarget(cabRig.rightMirrorTarget);
        renderer.render(scene, cabRig.rightMirrorCamera);
        renderer.setRenderTarget(null);
        cabRig.group.visible = true;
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
      const targets = cabRig.interactiveControls.map((c) => c.mesh);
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
      osmWorldRig.dispose();
      envRt.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
      coreAssetRegistry.disposeModule('buses');
    },
  };
}
