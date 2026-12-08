import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { DEPOT_HALL_BAY_LATERAL_X_M, DEPOT_WASH_END_M, DEPOT_WASH_START_M } from '../../domain/depotHallSystem';
import type { IDepotLatheAndWashState } from '../../domain/depotLatheAndWashSystem';
import { M1_SURFACE_ELEVATION_M } from '../../domain/trackAlignment';

export interface IDepotWashRig {
  update(
    dtSec: number,
    washSprayActive: boolean,
    depotVisible: boolean,
    latheWashState?: IDepotLatheAndWashState,
  ): void;
}

const MIST_PARTICLE_COUNT = 72;

function createWashSignTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0c4a6e';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 0, c.width, 14);
  ctx.fillRect(0, c.height - 14, c.width, 14);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 38px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MYJNIA AUTOMATYCZNA 3D', c.width / 2, 72);
  ctx.fillStyle = '#4ade80';
  ctx.font = '700 30px "JetBrains Mono", monospace';
  ctx.fillText('OPTYMALNIE 2–5 km/h · MAX 8 km/h', c.width / 2, 124);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function createRibbedBristleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  for (let x = 0; x < 128; x += 8) {
    ctx.fillStyle = x % 16 === 0 ? '#0284c7' : '#38bdf8';
    ctx.fillRect(x, 0, 6, 128);
    ctx.fillStyle = '#075985';
    ctx.fillRect(x + 6, 0, 2, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createMistSpriteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(224,242,254,0.92)');
  grad.addColorStop(0.5, 'rgba(186,230,253,0.45)');
  grad.addColorStop(1, 'rgba(186,230,253,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildWashPortalAndArches(
  root: THREE.Group,
  trackX: number,
  centerZ: number,
  surfY: number,
  maxAniso: number,
  disposables: Array<{ dispose(): void }>,
): { readonly statusMat: THREE.MeshStandardMaterial; readonly speedArrowMat: THREE.MeshStandardMaterial } {
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38, metalness: 0.55 });
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.26, roughness: 0.2, metalness: 0.1 });
  const signTex = createWashSignTexture(maxAniso);
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.48 });
  const statusMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.58 });
  const speedArrowMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.85 });

  const colGeo = new RoundedBoxGeometry(0.32, 5.1, 0.32, 2, 0.04);
  const beamGeo = new RoundedBoxGeometry(5.2, 0.36, 0.36, 2, 0.04);
  const roofGeo = new RoundedBoxGeometry(5.3, 0.16, 18.6, 2, 0.03);
  const sideScreenGeo = new RoundedBoxGeometry(0.08, 3.8, 18.0, 2, 0.02);
  const signGeo = new THREE.PlaneGeometry(4.9, 1.05);
  const statusGeo = new THREE.SphereGeometry(0.16, 10, 10);
  const arrowConeGeo = new THREE.ConeGeometry(0.24, 0.45, 12);

  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.15, 0.4, 0),
    new THREE.Vector3(-2.15, 4.35, 0),
    new THREE.Vector3(0, 4.75, 0),
    new THREE.Vector3(2.15, 4.35, 0),
    new THREE.Vector3(2.15, 0.4, 0),
  ]);
  const sprayArchGeo = new THREE.TubeGeometry(archCurve, 24, 0.075, 10, false);

  disposables.push(
    frameMat, pipeMat, glassMat, signTex, signMat, statusMat, speedArrowMat,
    colGeo, beamGeo, roofGeo, sideScreenGeo, signGeo, statusGeo, arrowConeGeo, sprayArchGeo,
  );

  const zList = [centerZ - 9, centerZ - 3, centerZ + 3, centerZ + 9];
  for (let i = 0; i < zList.length; i += 1) {
    const colL = new THREE.Mesh(colGeo, frameMat); colL.position.set(trackX - 2.45, surfY + 2.55, zList[i]);
    const colR = new THREE.Mesh(colGeo, frameMat); colR.position.set(trackX + 2.45, surfY + 2.55, zList[i]);
    const beam = new THREE.Mesh(beamGeo, frameMat); beam.position.set(trackX, surfY + 5.05, zList[i]);
    const arch = new THREE.Mesh(sprayArchGeo, pipeMat); arch.position.set(trackX, surfY, zList[i] + 0.35);
    root.add(colL, colR, beam, arch);
  }
  const roof = new THREE.Mesh(roofGeo, glassMat); roof.position.set(trackX, surfY + 5.2, centerZ);
  const scrL = new THREE.Mesh(sideScreenGeo, glassMat); scrL.position.set(trackX - 2.48, surfY + 2.4, centerZ);
  const scrR = new THREE.Mesh(sideScreenGeo, glassMat); scrR.position.set(trackX + 2.48, surfY + 2.4, centerZ);
  const signFront = new THREE.Mesh(signGeo, signMat); signFront.position.set(trackX, surfY + 5.65, centerZ + 9.2);
  const signRear = new THREE.Mesh(signGeo, signMat); signRear.position.set(trackX, surfY + 5.65, centerZ - 9.2); signRear.rotation.y = Math.PI;
  const lamp = new THREE.Mesh(statusGeo, statusMat); lamp.position.set(trackX + 2.1, surfY + 4.4, centerZ + 9.2);
  const arrow = new THREE.Mesh(arrowConeGeo, speedArrowMat);
  arrow.position.set(trackX - 2.1, surfY + 4.4, centerZ + 9.2);
  arrow.rotation.x = -Math.PI / 2;
  root.add(roof, scrL, scrR, signFront, signRear, lamp, arrow);
  return { statusMat, speedArrowMat };
}

function buildRotatingBrushes(
  root: THREE.Group, trackX: number, centerZ: number, surfY: number, disposables: Array<{ dispose(): void }>,
): { readonly vertical: readonly THREE.Group[]; readonly baseX: readonly number[]; readonly roofBrush: THREE.Group } {
  const bristleTex = createRibbedBristleTexture();
  const blueMat = new THREE.MeshStandardMaterial({ map: bristleTex, color: 0x38bdf8, roughness: 0.68, metalness: 0.12 });
  const yellowMat = new THREE.MeshStandardMaterial({ map: bristleTex, color: 0xfacc15, roughness: 0.65, metalness: 0.12 });
  const coreMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.85 });
  const spindleGeo = new THREE.CylinderGeometry(0.08, 0.08, 3.6, 12);
  const discGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.46, 16);
  const roofBrushGeo = new THREE.CylinderGeometry(0.36, 0.36, 2.8, 14);
  disposables.push(bristleTex, blueMat, yellowMat, coreMat, spindleGeo, discGeo, roofBrushGeo);

  const vertical: THREE.Group[] = [];
  const baseX: number[] = [];
  const positions: ReadonlyArray<[number, number]> = [
    [trackX - 1.92, centerZ + 4.2], [trackX + 1.92, centerZ + 4.2],
    [trackX - 1.92, centerZ - 4.2], [trackX + 1.92, centerZ - 4.2],
  ];
  for (let i = 0; i < positions.length; i += 1) {
    const brush = new THREE.Group();
    brush.position.set(positions[i][0], surfY + 2.05, positions[i][1]);
    brush.add(new THREE.Mesh(spindleGeo, coreMat));
    for (let s = 0; s < 6; s += 1) {
      const disc = new THREE.Mesh(discGeo, s % 2 === 0 ? blueMat : yellowMat);
      disc.position.y = -1.25 + s * 0.5;
      brush.add(disc);
    }
    root.add(brush);
    vertical.push(brush);
    baseX.push(positions[i][0]);
  }
  const roofBrush = new THREE.Group();
  roofBrush.position.set(trackX, surfY + 4.05, centerZ);
  const cyl = new THREE.Mesh(roofBrushGeo, blueMat);
  cyl.rotation.z = Math.PI / 2;
  roofBrush.add(cyl);
  root.add(roofBrush);
  return { vertical, baseX, roofBrush };
}

function buildWaterMistSystem(
  root: THREE.Group, trackX: number, centerZ: number, surfY: number, disposables: Array<{ dispose(): void }>,
): { points: THREE.Points; positions: Float32Array; speeds: Float32Array; mat: THREE.PointsMaterial } {
  const positions = new Float32Array(MIST_PARTICLE_COUNT * 3);
  const speeds = new Float32Array(MIST_PARTICLE_COUNT);
  for (let i = 0; i < MIST_PARTICLE_COUNT; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    positions[i * 3] = trackX + side * (1.2 + (i % 7) * 0.18);
    positions[i * 3 + 1] = surfY + 0.5 + ((i * 37) % 34) * 0.1;
    positions[i * 3 + 2] = centerZ - 7.5 + ((i * 19) % 150) * 0.1;
    speeds[i] = 0.9 + (i % 5) * 0.32;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const spriteTex = createMistSpriteTexture();
  const mat = new THREE.PointsMaterial({
    map: spriteTex,
    color: 0xe0f2fe,
    size: 0.95,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(geo, spriteTex, mat);
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  root.add(points);
  return { points, positions, speeds, mat };
}

export function addAutomaticTrainWash(
  root: THREE.Group,
  maxAniso: number,
  disposables: Array<{ dispose(): void }>,
): IDepotWashRig {
  const surfY = M1_SURFACE_ELEVATION_M;
  const trackX = DEPOT_HALL_BAY_LATERAL_X_M;
  const centerZ = -((DEPOT_WASH_START_M + DEPOT_WASH_END_M) * 0.5);
  const portal = buildWashPortalAndArches(root, trackX, centerZ, surfY, maxAniso, disposables);
  const brushes = buildRotatingBrushes(root, trackX, centerZ, surfY, disposables);
  const mist = buildWaterMistSystem(root, trackX, centerZ, surfY, disposables);

  return {
    update(dtSec, washSprayActive, depotVisible, latheWashState): void {
      if (!depotVisible) return;
      const dt = Math.min(dtSec, 0.05);
      const contact01 = latheWashState?.brushContact01 ?? (washSprayActive ? 1 : 0);
      const spinSpeed = washSprayActive ? 8.4 : 2.1;
      for (let i = 0; i < brushes.vertical.length; i += 1) {
        const dir = i % 2 === 0 ? 1 : -1;
        brushes.vertical[i].rotation.y += dir * spinSpeed * dt;
        brushes.vertical[i].position.x = brushes.baseX[i] + dir * contact01 * 0.34;
      }
      brushes.roofBrush.rotation.x += spinSpeed * 0.85 * dt;
      const aborted = latheWashState?.washCyclePhase === 'aborted_overspeed';
      portal.statusMat.emissive.setHex(aborted ? 0xef4444 : washSprayActive ? 0x38bdf8 : 0x22c55e);
      portal.statusMat.emissiveIntensity = washSprayActive || aborted ? 1.0 : 0.55;
      portal.speedArrowMat.color.setHex(aborted ? 0xef4444 : 0x22c55e);
      portal.speedArrowMat.emissive.setHex(aborted ? 0xef4444 : 0x22c55e);

      const targetOpacity = washSprayActive ? 0.48 : 0.14;
      mist.mat.opacity += (targetOpacity - mist.mat.opacity) * Math.min(1, dt * 4.5);
      mist.mat.size = washSprayActive ? 1.35 : 0.85;
      const attr = mist.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < MIST_PARTICLE_COUNT; i += 1) {
        let y = mist.positions[i * 3 + 1] + mist.speeds[i] * (washSprayActive ? 1.8 : 0.6) * dt;
        if (y > surfY + 4.2) y = surfY + 0.45;
        mist.positions[i * 3 + 1] = y;
      }
      attr.needsUpdate = true;
    },
  };
}
