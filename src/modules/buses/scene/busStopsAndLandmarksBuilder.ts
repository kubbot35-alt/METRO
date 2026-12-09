import * as THREE from 'three';
import { createManagedWtpLiveService, releaseManagedWtpLiveService } from '../../../core';
import { LINE_175_STOPS, sampleLine175Spline, type IBusStopSpec } from '../routes';
import { createBusRoundedGeometry, registerBusVram } from '../vehicles/busVehicleAssets';

export interface IBusStopsAndLandmarksRig {
  readonly group: THREE.Group;
  update(elapsedSec: number): void;
}

function createBusStopSipTexture(stop: IBusStopSpec): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = stop.isOnDemand ? '#dc2626' : '#f5c71a';
    ctx.fillRect(0, 0, 512, 60);
    ctx.fillStyle = stop.isOnDemand ? '#ffffff' : '#0f172a';
    ctx.font = 'bold 27px "Chakra Petch", sans-serif';
    ctx.fillText(
      `175 · ${stop.namePl.toUpperCase()}`,
      16,
      40,
    );

    const wtpSvc = createManagedWtpLiveService({ autoPolling: false });
    const snap = wtpSvc.getSnapshot();
    releaseManagedWtpLiveService(wtpSvc);
    const mult = snap.activeGameplayEffect.aiHeadwayMultiplier;
    const rows = [
      { line: '175', dest: 'Pl. Piłsudskiego', min: Math.max(1, Math.round(2 * mult)) },
      { line: '188', dest: 'Gocławek Wschodni', min: 6 },
      { line: '180', dest: 'Wilanów (Trakt Król.)', min: 9 },
    ];
    ctx.font = 'bold 23px "JetBrains Mono", monospace';
    rows.forEach((r, idx) => {
      const y = 112 + idx * 45;
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(r.line.padEnd(4, ' '), 18, y);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(r.dest.slice(0, 20), 92, y);
      ctx.fillStyle = '#34d399';
      ctx.fillText(`${r.min} min`, 400, y);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return registerBusVram(tex, 'texture', `bus-sip-${stop.id}`);
}

export function createBusStopsAndLandmarksRig(): IBusStopsAndLandmarksRig {
  const group = new THREE.Group();

  const sidewalkGeo = createBusRoundedGeometry(3.0, 0.3, 28, 0.08, 0.02);
  const tactileGeo = createBusRoundedGeometry(0.24, 0.32, 27.4, 0.02, 0.01);
  const canopyGeo = createBusRoundedGeometry(2.1, 0.12, 7.6, 0.05, 0.015);
  const backGlassGeo = createBusRoundedGeometry(0.08, 2.2, 7.3, 0.03, 0.01);
  const totemGeo = registerBusVram(new THREE.CylinderGeometry(0.13, 0.15, 3.2, 12), 'geometry', 'bus-totem');
  const nzSignGeo = createBusRoundedGeometry(0.75, 0.42, 0.08, 0.03, 0.01);
  const sipBoxGeo = createBusRoundedGeometry(1.36, 0.68, 0.14, 0.04, 0.01);

  const platMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 }), 'material', 'bus-plat');
  const yellowMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0xf5c71a, roughness: 0.38 }), 'material', 'bus-yel');
  const redNzMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xb91c1c, emissiveIntensity: 0.6 }), 'material', 'nz-red');
  const darkMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.55 }), 'material', 'bus-dark');
  const glassMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.24, depthWrite: false }),
    'material',
    'bus-shelter-glass',
  );

  const wavingArms: THREE.Object3D[] = [];
  const paxBodyGeo = registerBusVram(new THREE.CapsuleGeometry(0.22, 1.1, 6, 10), 'geometry', 'stop-pax');
  const paxArmGeo = registerBusVram(new THREE.CapsuleGeometry(0.07, 0.55, 4, 8), 'geometry', 'stop-pax-arm');
  const paxMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.5 }), 'material', 'stop-pax-mat');

  for (const stop of LINE_175_STOPS) {
    const smp = sampleLine175Spline(stop.distanceM);
    const stopRoot = new THREE.Group();
    stopRoot.position.set(smp.x, smp.y, smp.z);
    stopRoot.rotation.set(smp.pitchRad, smp.yawRad, 0, 'YXZ');

    const baseLat = stop.bayLateralOffsetM + 2.55;
    const plat = new THREE.Mesh(sidewalkGeo, platMat);
    plat.position.set(baseLat, 0.14, 0);
    const tactile = new THREE.Mesh(tactileGeo, yellowMat);
    tactile.position.set(baseLat - 1.32, 0.15, 0);
    const canopy = new THREE.Mesh(canopyGeo, darkMat);
    canopy.position.set(baseLat + 0.25, 2.52, 0);
    const glass = new THREE.Mesh(backGlassGeo, glassMat);
    glass.position.set(baseLat + 1.12, 1.38, 0);
    const totem = new THREE.Mesh(totemGeo, yellowMat);
    totem.position.set(baseLat - 0.95, 1.72, -10.5);

    if (stop.isOnDemand) {
      const nzSign = new THREE.Mesh(nzSignGeo, redNzMat);
      nzSign.position.set(baseLat - 0.95, 2.95, -10.5);
      stopRoot.add(nzSign);
    }

    const sipTex = createBusStopSipTexture(stop);
    const sipFaceMat = registerBusVram(new THREE.MeshBasicMaterial({ map: sipTex }), 'material', `bus-sip-mat-${stop.id}`);
    const sipBox = new THREE.Mesh(sipBoxGeo, darkMat);
    sipBox.position.set(baseLat - 0.2, 2.26, -4.6);
    const faceGeo = registerBusVram(new THREE.PlaneGeometry(1.28, 0.6), 'geometry', `bus-sip-f-${stop.id}`);
    const fFront = new THREE.Mesh(faceGeo, sipFaceMat);
    fFront.position.z = 0.075;
    const fBack = new THREE.Mesh(faceGeo, sipFaceMat);
    fBack.position.z = -0.075;
    fBack.rotation.y = Math.PI;
    sipBox.add(fFront, fBack);

    // Waiting passenger (waves hand if NŻ on-demand stop!)
    const paxGroup = new THREE.Group();
    paxGroup.position.set(baseLat - 0.85, 0.95, -2.5);
    const paxBody = new THREE.Mesh(paxBodyGeo, paxMat);
    paxGroup.add(paxBody);
    if (stop.isOnDemand) {
      const armPivot = new THREE.Group();
      armPivot.position.set(-0.26, 0.38, 0);
      const armMesh = new THREE.Mesh(paxArmGeo, yellowMat);
      armMesh.position.y = 0.28;
      armPivot.add(armMesh);
      paxGroup.add(armPivot);
      wavingArms.push(armPivot);
    }

    stopRoot.add(plat, tactile, canopy, glass, totem, sipBox, paxGroup);
    group.add(stopRoot);
  }

  // 1. Chopin Airport Terminal A Canopy & Facade (s = 25..170m)
  const airportSmp = sampleLine175Spline(85);
  const airportCanopy = new THREE.Mesh(createBusRoundedGeometry(16, 0.65, 130, 0.2, 0.06), darkMat);
  airportCanopy.position.set(airportSmp.x + 11.5, airportSmp.y + 5.8, airportSmp.z);
  const airportFacade = new THREE.Mesh(createBusRoundedGeometry(8, 12, 128, 0.3, 0.08), glassMat);
  airportFacade.position.set(airportSmp.x + 18.5, airportSmp.y + 6.0, airportSmp.z);
  group.add(airportCanopy, airportFacade);

  // 2. Pomnik Lotnika Monument at s = 1175m & PKiN at s = 2280m
  const stoneMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0xd6d3c4, roughness: 0.6 }), 'material', 'bus-stone');
  const lotnikSmp = sampleLine175Spline(1175);
  const lotnikPlinth = new THREE.Mesh(createBusRoundedGeometry(4.5, 9.5, 4.5, 0.3, 0.08), stoneMat);
  lotnikPlinth.position.set(lotnikSmp.x - 12.5, lotnikSmp.y + 4.75, lotnikSmp.z);
  group.add(lotnikPlinth);

  const pkinSmp = sampleLine175Spline(2260);
  const pkinTower = new THREE.Mesh(createBusRoundedGeometry(36, 135, 36, 1.2, 0.3), stoneMat);
  pkinTower.position.set(pkinSmp.x - 85, 67, pkinSmp.z);
  group.add(pkinTower);

  // 3. Royal Route Tenements (Nowy Świat & Krakowskie Przedmieście, s = 2500..3340m)
  const pastelColors = [0xfef3c7, 0xfde68a, 0xfecdd3, 0xe0e7ff];
  for (let i = 0; i < 16; i += 1) {
    const s = 2500 + i * 52;
    const smp = sampleLine175Spline(s);
    const side = i % 2 === 0 ? -1 : 1;
    const tenMat = registerBusVram(
      new THREE.MeshStandardMaterial({ color: pastelColors[i % pastelColors.length], roughness: 0.72 }),
      'material',
      `tenement-${i}`,
    );
    const tenMesh = new THREE.Mesh(createBusRoundedGeometry(9.5, 16.5, 38, 0.3, 0.08), tenMat);
    const cosY = Math.cos(smp.yawRad);
    const sinY = Math.sin(smp.yawRad);
    tenMesh.position.set(smp.x + cosY * (side * 12.8), smp.y + 8.2, smp.z - sinY * (side * 12.8));
    tenMesh.rotation.y = smp.yawRad;
    group.add(tenMesh);
  }

  return {
    group,
    update(elapsedSec: number): void {
      const waveAngle = -0.75 + Math.sin(elapsedSec * 5.5) * 0.45;
      for (const arm of wavingArms) {
        arm.rotation.z = waveAngle;
      }
    },
  };
}
