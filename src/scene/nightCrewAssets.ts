import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { safeMergeGeometries } from './shared/sculptedGeometryUtils';

export interface ICrewVisualUnit {
  readonly root: THREE.Group;
  readonly wandPivot: THREE.Group;
  readonly beaconMat: THREE.MeshStandardMaterial;
  readonly haloMat: THREE.MeshBasicMaterial;
  readonly haloMesh: THREE.Mesh;
}

export interface ISharedCrewAssets {
  readonly legsGeo: THREE.BufferGeometry;
  readonly torsoGeo: THREE.BufferGeometry;
  readonly vestBandGeo: THREE.BufferGeometry;
  readonly headGeo: THREE.BufferGeometry;
  readonly helmetGeo: THREE.BufferGeometry;
  readonly wandGeo: THREE.CylinderGeometry;
  readonly tripodGeo: THREE.CylinderGeometry;
  readonly barrierGeo: THREE.BufferGeometry;
  readonly beaconGeo: THREE.CylinderGeometry;
  readonly haloGeo: THREE.SphereGeometry;
  readonly headlampGeo: THREE.BufferGeometry;
  readonly headlampHaloGeo: THREE.ConeGeometry;
  readonly pantsMat: THREE.MeshStandardMaterial;
  readonly vestMat: THREE.MeshStandardMaterial;
  readonly reflectiveMat: THREE.MeshStandardMaterial;
  readonly skinMat: THREE.MeshStandardMaterial;
  readonly helmetMat: THREE.MeshStandardMaterial;
  readonly headlampMat: THREE.MeshBasicMaterial;
  readonly headlampHaloMat: THREE.MeshBasicMaterial;
  readonly wandMat: THREE.MeshStandardMaterial;
  readonly metalMat: THREE.MeshStandardMaterial;
  readonly barrierMat: THREE.MeshStandardMaterial;
}

export function createHazardStripeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f97316';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#f8fafc';
    for (let x = -64; x < 320; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 22, 0);
      ctx.lineTo(x - 10, 64);
      ctx.lineTo(x - 32, 64);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildOrganicWorkerLegsGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1] as const) {
    const leg = new THREE.CapsuleGeometry(0.068, 0.56, 5, 12);
    leg.translate(s * 0.1, 0, 0);
    const boot = new THREE.CapsuleGeometry(0.052, 0.11, 4, 10);
    boot.rotateX(Math.PI / 2);
    boot.translate(s * 0.1, -0.34, 0.045);
    parts.push(leg, boot);
  }
  return safeMergeGeometries(parts);
}

function buildOrganicWorkerTorsoGeo(): THREE.BufferGeometry {
  const chest = new THREE.CapsuleGeometry(0.185, 0.42, 6, 14);
  chest.scale(1.08, 1.0, 0.78);
  const leftArm = new THREE.CapsuleGeometry(0.054, 0.42, 5, 10);
  leftArm.rotateZ(0.14);
  leftArm.translate(-0.24, -0.02, 0.02);
  const rightArm = new THREE.CapsuleGeometry(0.054, 0.36, 5, 10);
  rightArm.rotateZ(-0.18);
  rightArm.rotateX(-0.35);
  rightArm.translate(0.24, 0.02, 0.08);
  return safeMergeGeometries([chest, leftArm, rightArm]);
}

function buildWorkerHelmetGeo(): THREE.BufferGeometry {
  const dome = new THREE.SphereGeometry(0.165, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const brim = new THREE.TorusGeometry(0.166, 0.014, 8, 20);
  brim.rotateX(Math.PI / 2);
  const peak = new THREE.CylinderGeometry(0.11, 0.12, 0.016, 14, 1, false, -Math.PI * 0.35, Math.PI * 0.7);
  peak.translate(0, 0.005, 0.09);
  return safeMergeGeometries([dome, brim, peak]);
}

export function createSharedCrewAssets(stripeTex: THREE.CanvasTexture, disposables: Array<{ dispose(): void }>): ISharedCrewAssets {
  const vestBandGeo = new THREE.TorusGeometry(0.195, 0.024, 8, 22);
  vestBandGeo.rotateX(Math.PI / 2);
  vestBandGeo.scale(1.06, 1.0, 0.8);
  const headSphere = new THREE.SphereGeometry(0.135, 16, 12);
  const neck = new THREE.CylinderGeometry(0.055, 0.065, 0.1, 12);
  neck.translate(0, -0.14, 0);
  const assets: ISharedCrewAssets = {
    legsGeo: buildOrganicWorkerLegsGeo(),
    torsoGeo: buildOrganicWorkerTorsoGeo(),
    vestBandGeo,
    headGeo: safeMergeGeometries([headSphere, neck]),
    helmetGeo: buildWorkerHelmetGeo(),
    wandGeo: new THREE.CylinderGeometry(0.025, 0.025, 0.52, 12),
    tripodGeo: new THREE.CylinderGeometry(0.036, 0.14, 1.15, 12),
    barrierGeo: new RoundedBoxGeometry(0.92, 0.24, 0.08, 2, 0.018),
    beaconGeo: new THREE.CylinderGeometry(0.12, 0.14, 0.24, 18),
    haloGeo: new THREE.SphereGeometry(0.42, 14, 12),
    headlampGeo: new RoundedBoxGeometry(0.08, 0.045, 0.045, 2, 0.012),
    headlampHaloGeo: new THREE.ConeGeometry(0.28, 1.35, 12, 1, true),
    pantsMat: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.08 }),
    vestMat: new THREE.MeshStandardMaterial({ color: 0xd9f99d, emissive: 0xa3e635, emissiveIntensity: 0.42, roughness: 0.45 }),
    reflectiveMat: new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe2e8f0, emissiveIntensity: 0.55, roughness: 0.2, metalness: 0.4 }),
    skinMat: new THREE.MeshStandardMaterial({ color: 0xd6b89c, roughness: 0.8 }),
    helmetMat: new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.35, roughness: 0.35 }),
    headlampMat: new THREE.MeshBasicMaterial({ color: 0xf8fafc, fog: false }),
    headlampHaloMat: new THREE.MeshBasicMaterial({ color: 0xfffbeb, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    wandMat: new THREE.MeshStandardMaterial({ color: 0xfb923c, emissive: 0xf97316, emissiveIntensity: 0.95, roughness: 0.25 }),
    metalMat: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.7 }),
    barrierMat: new THREE.MeshStandardMaterial({ map: stripeTex, emissiveMap: stripeTex, emissive: 0xffedd5, emissiveIntensity: 0.42, roughness: 0.45 }),
  };
  disposables.push(stripeTex, ...Object.values(assets));
  return assets;
}

export function createCrewVisualUnit(assets: ISharedCrewAssets, disposables: Array<{ dispose(): void }>): ICrewVisualUnit {
  const root = new THREE.Group();
  const workerA = buildWorkerMesh(assets, true);
  workerA.group.position.set(0, 0, 1.2);
  const workerB = buildWorkerMesh(assets, false);
  workerB.group.position.set(0.22, 0, -1.6);
  workerB.group.rotation.y = 0.45;
  const tripod = new THREE.Mesh(assets.tripodGeo, assets.metalMat);
  tripod.position.set(-0.18, 0.575, 4.6);
  const barrier = new THREE.Mesh(assets.barrierGeo, assets.barrierMat);
  barrier.position.set(-0.18, 0.72, 4.72);
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xfb923c, emissive: 0xf97316, emissiveIntensity: 1.1, roughness: 0.25 });
  const haloMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  disposables.push(beaconMat, haloMat);
  const beaconDome = new THREE.Mesh(assets.beaconGeo, beaconMat);
  beaconDome.position.set(-0.18, 1.26, 4.6);
  const haloMesh = new THREE.Mesh(assets.haloGeo, haloMat);
  haloMesh.position.set(-0.18, 1.28, 4.6);
  const rearBeacon = new THREE.Mesh(assets.beaconGeo, beaconMat);
  rearBeacon.position.set(0.1, 0.14, -3.2);
  root.add(workerA.group, workerB.group, tripod, barrier, beaconDome, haloMesh, rearBeacon);
  return { root, wandPivot: workerA.wandPivot, beaconMat, haloMat, haloMesh };
}

export function buildWorkerMesh(assets: ISharedCrewAssets, withWand: boolean): { readonly group: THREE.Group; readonly wandPivot: THREE.Group } {
  const group = new THREE.Group();
  const legs = new THREE.Mesh(assets.legsGeo, assets.pantsMat);
  legs.position.y = 0.39;
  const torso = new THREE.Mesh(assets.torsoGeo, assets.vestMat);
  torso.position.y = 1.1;
  const bandA = new THREE.Mesh(assets.vestBandGeo, assets.reflectiveMat);
  bandA.position.y = 0.96;
  const bandB = new THREE.Mesh(assets.vestBandGeo, assets.reflectiveMat);
  bandB.position.y = 1.2;
  const head = new THREE.Mesh(assets.headGeo, assets.skinMat);
  head.position.y = 1.58;
  const helmet = new THREE.Mesh(assets.helmetGeo, assets.helmetMat);
  helmet.position.y = 1.62;
  const headlamp = new THREE.Mesh(assets.headlampGeo, assets.headlampMat);
  headlamp.position.set(0, 1.67, 0.165);
  const lampBeam = new THREE.Mesh(assets.headlampHaloGeo, assets.headlampHaloMat);
  lampBeam.rotation.x = -Math.PI * 0.44;
  lampBeam.position.set(0, 1.56, 0.82);
  group.add(legs, torso, bandA, bandB, head, helmet, headlamp, lampBeam);
  const wandPivot = new THREE.Group();
  wandPivot.position.set(0.24, 1.32, 0.08);
  if (withWand) {
    const wand = new THREE.Mesh(assets.wandGeo, assets.wandMat);
    wand.position.y = 0.26;
    wandPivot.add(wand);
  }
  group.add(wandPivot);
  return { group, wandPivot };
}
