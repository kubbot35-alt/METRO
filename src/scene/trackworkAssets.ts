import * as THREE from 'three';
import {
  buildWorkerMesh,
  createHazardStripeTexture,
  createSharedCrewAssets,
  type ISharedCrewAssets,
} from './nightCrewAssets';

export interface ITrackworkSlot {
  readonly startGroup: THREE.Group;
  readonly startSignMesh: THREE.Mesh;
  readonly endGroup: THREE.Group;
  readonly crewGroup: THREE.Group;
  readonly wallBeacons: readonly THREE.Group[];
  readonly waveArmPivot: THREE.Group;
  readonly beaconMat: THREE.MeshStandardMaterial;
  readonly haloMat: THREE.MeshBasicMaterial;
}

export interface ITrackworkSharedAssets {
  readonly postGeo: THREE.CylinderGeometry;
  readonly signGeo: THREE.PlaneGeometry;
  readonly beaconGeo: THREE.SphereGeometry;
  readonly haloGeo: THREE.PlaneGeometry;
  readonly recessGeo: THREE.BoxGeometry;
  readonly postMat: THREE.MeshStandardMaterial;
  readonly recessMat: THREE.MeshStandardMaterial;
  readonly startSignMat: THREE.MeshStandardMaterial;
  readonly startSignMats: ReadonlyMap<number, THREE.MeshStandardMaterial>;
  readonly endSignMat: THREE.MeshStandardMaterial;
  readonly haloTex: THREE.CanvasTexture;
  readonly crewAssets: ISharedCrewAssets;
}

export function createTrackworkSignTexture(label: string, sublabel: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 256, 192);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, 236, 172);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 68px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 76);
    ctx.font = 'bold 26px "Chakra Petch", sans-serif';
    ctx.fillText(sublabel, 128, 144);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBeaconHaloTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255, 220, 90, 0.95)');
    grad.addColorStop(0.4, 'rgba(245, 158, 11, 0.55)');
    grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTrackworkSharedAssets(maxAnisotropy: number, disposables: Array<{ dispose(): void }>): ITrackworkSharedAssets {
  const startSignMats = new Map<number, THREE.MeshStandardMaterial>();
  for (const limit of [25, 30, 40, 50] as const) {
    const tex = createTrackworkSignTexture(String(limit), 'ROBOTY', maxAnisotropy);
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.48, roughness: 0.35 });
    startSignMats.set(limit, mat);
    disposables.push(tex, mat);
  }
  const startSignMat = startSignMats.get(25)!;
  const endTex = createTrackworkSignTexture('KONIEC', 'ROBÓT', maxAnisotropy);
  const haloTex = createBeaconHaloTexture();
  const postGeo = new THREE.CylinderGeometry(0.045, 0.055, 2.35, 8);
  const signGeo = new THREE.PlaneGeometry(0.95, 0.72);
  const beaconGeo = new THREE.SphereGeometry(0.14, 10, 10);
  const haloGeo = new THREE.PlaneGeometry(1.25, 1.25);
  const recessGeo = new THREE.BoxGeometry(0.75, 2.35, 4.4);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.65 });
  const recessMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75, metalness: 0.25 });
  const endSignMat = new THREE.MeshStandardMaterial({ map: endTex, emissiveMap: endTex, emissive: 0xffffff, emissiveIntensity: 0.42, roughness: 0.35 });
  const crewAssets = createSharedCrewAssets(createHazardStripeTexture(), disposables);
  disposables.push(endTex, haloTex, postGeo, signGeo, beaconGeo, haloGeo, recessGeo, postMat, recessMat, endSignMat);
  return { postGeo, signGeo, beaconGeo, haloGeo, recessGeo, postMat, recessMat, startSignMat, startSignMats, endSignMat, haloTex, crewAssets };
}

export function createTrackworkSlot(
  root: THREE.Group, assets: ITrackworkSharedAssets, disposables: Array<{ dispose(): void }>,
): ITrackworkSlot {
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xffb020, emissiveIntensity: 1.15, roughness: 0.25, fog: false });
  const haloMat = new THREE.MeshBasicMaterial({ map: assets.haloTex, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  disposables.push(beaconMat, haloMat);
  const startUnit = createSignPostGroup(assets, assets.startSignMat, beaconMat, haloMat);
  const endUnit = createSignPostGroup(assets, assets.endSignMat);
  const { crewGroup, waveArmPivot } = createSafeRecessCrewGroup(assets, beaconMat, haloMat);
  const wallBeacons = [0, 1, 2].map(() => createWallBeaconGroup(assets, beaconMat, haloMat));
  startUnit.group.visible = false;
  endUnit.group.visible = false;
  crewGroup.visible = false;
  wallBeacons.forEach((b) => { b.visible = false; root.add(b); });
  root.add(startUnit.group, endUnit.group, crewGroup);
  return { startGroup: startUnit.group, startSignMesh: startUnit.sign, endGroup: endUnit.group, crewGroup, wallBeacons, waveArmPivot, beaconMat, haloMat };
}

function createWallBeaconGroup(
  assets: ITrackworkSharedAssets, beaconMat: THREE.MeshStandardMaterial, haloMat: THREE.MeshBasicMaterial,
): THREE.Group {
  const g = new THREE.Group();
  const bracket = new THREE.Mesh(assets.crewAssets.wandGeo, assets.postMat);
  bracket.rotation.z = Math.PI / 2;
  bracket.position.set(0.18, 2.35, 0);
  const beacon = new THREE.Mesh(assets.beaconGeo, beaconMat);
  beacon.position.set(0, 2.35, 0);
  const halo = new THREE.Mesh(assets.haloGeo, haloMat);
  halo.position.set(-0.08, 2.35, 0.08);
  g.add(bracket, beacon, halo);
  return g;
}

function createSafeRecessCrewGroup(
  assets: ITrackworkSharedAssets, beaconMat: THREE.MeshStandardMaterial, haloMat: THREE.MeshBasicMaterial,
): { readonly crewGroup: THREE.Group; readonly waveArmPivot: THREE.Group } {
  const crewGroup = new THREE.Group();
  const recessAlcove = new THREE.Mesh(assets.recessGeo, assets.recessMat);
  recessAlcove.position.set(0.55, 1.18, 0);
  crewGroup.add(recessAlcove);
  [-1.2, 1.2].forEach((zOff) => {
    const bar = new THREE.Mesh(assets.crewAssets.barrierGeo, assets.crewAssets.barrierMat);
    bar.position.set(-0.22, 0.86, zOff);
    bar.rotation.y = Math.PI / 2;
    const beacon = new THREE.Mesh(assets.beaconGeo, beaconMat);
    beacon.position.set(-0.22, 1.14, zOff);
    const halo = new THREE.Mesh(assets.haloGeo, haloMat);
    halo.position.set(-0.26, 1.14, zOff + 0.08);
    crewGroup.add(bar, beacon, halo);
  });
  const w1 = buildWorkerMesh(assets.crewAssets, true);
  w1.group.position.set(0.16, 0, -1.05);
  w1.group.rotation.y = -0.35;
  const w2 = buildWorkerMesh(assets.crewAssets, false);
  w2.group.position.set(0.28, 0, 0.05);
  w2.group.rotation.y = -0.5;
  const w3 = buildWorkerMesh(assets.crewAssets, false);
  w3.group.position.set(0.22, 0, 1.15);
  w3.group.rotation.y = -0.25;
  crewGroup.add(w1.group, w2.group, w3.group);
  return { crewGroup, waveArmPivot: w1.wandPivot };
}

function createSignPostGroup(
  assets: ITrackworkSharedAssets, signMat: THREE.MeshStandardMaterial,
  beaconMat?: THREE.MeshStandardMaterial, haloMat?: THREE.MeshBasicMaterial,
): { readonly group: THREE.Group; readonly sign: THREE.Mesh } {
  const group = new THREE.Group();
  const post = new THREE.Mesh(assets.postGeo, assets.postMat); post.position.y = 1.18;
  const sign = new THREE.Mesh(assets.signGeo, signMat); sign.position.set(0, 2.02, 0.08);
  group.add(post, sign);
  if (beaconMat && haloMat) {
    const beacon = new THREE.Mesh(assets.beaconGeo, beaconMat); beacon.position.set(0, 2.6, 0.08);
    const halo = new THREE.Mesh(assets.haloGeo, haloMat); halo.position.set(0, 2.6, 0.22);
    group.add(beacon, halo);
  }
  return { group, sign };
}
