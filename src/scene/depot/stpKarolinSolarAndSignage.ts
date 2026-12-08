import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { DepotId } from '../../domain/types';

export interface IDepotHallVariantController {
  setDepotId(depotId: DepotId): void;
  getDepotId(): DepotId;
  setMuseumOpenBay?(open: boolean): void;
}

export function createHallSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, c.width, 16);
  ctx.fillRect(0, c.height - 16, c.width, 16);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 44px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, c.width / 2, 86);
  ctx.fillStyle = '#fde047';
  ctx.font = '600 30px "JetBrains Mono", monospace';
  ctx.fillText(subtitle, c.width / 2, 146);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);
  return tex;
}

export function addStpKarolinSolarAndSignage(
  root: THREE.Group,
  surfY: number,
  maxAniso: number,
  signMat: THREE.MeshStandardMaterial,
  initialDepotId: DepotId,
  disposables: Array<{ dispose(): void }>,
  hangarSignMat?: THREE.MeshStandardMaterial,
): IDepotHallVariantController {
  const kabatyTex = createHallSignTexture(
    'STP KABATY · HALA POSTOJOWO-NAPRAWCZA M1',
    'LINIA M1 · TORY 1–3 · WYJAZD MAX 20 km/h',
    '#0f172a',
    '#2563eb',
    maxAniso,
  );
  const karolinTex = createHallSignTexture(
    'STP KAROLIN · HALA POSTOJOWO-NAPRAWCZA M2',
    'LINIA M2 ZACHÓD · ELEKTROWNIA PV 1.2 MWp · MAX 20 km/h',
    '#064e3b',
    '#10b981',
    maxAniso,
  );
  disposables.push(kabatyTex, karolinTex);

  const bannerGroup = new THREE.Group();
  root.add(bannerGroup);
  const interiorBanner = buildInteriorWallBanner(bannerGroup, surfY, kabatyTex, karolinTex, disposables);
  const solarGroup = buildRooftopPhotovoltaicArrays(root, surfY, disposables);
  addInteriorPvInverterStation(solarGroup, surfY, maxAniso, disposables);

  let currentId: DepotId = initialDepotId;
  let openBayActive = false;
  const applyVariant = (depotId: DepotId): void => {
    if (currentId === depotId && signMat.map === (depotId === 'stp_karolin' ? karolinTex : kabatyTex)) {
      return;
    }
    currentId = depotId;
    const activeTex = depotId === 'stp_karolin' ? karolinTex : kabatyTex;
    signMat.map = activeTex;
    signMat.emissiveMap = activeTex;
    signMat.needsUpdate = true;
    interiorBanner.map = activeTex;
    interiorBanner.emissiveMap = activeTex;
    interiorBanner.needsUpdate = true;
    if (hangarSignMat) {
      hangarSignMat.map = activeTex;
      hangarSignMat.emissiveMap = activeTex;
      hangarSignMat.needsUpdate = true;
    }
    solarGroup.visible = !openBayActive;
  };
  applyVariant(initialDepotId);

  return {
    setDepotId: applyVariant,
    getDepotId: () => currentId,
    setMuseumOpenBay: (open: boolean) => {
      openBayActive = open;
      bannerGroup.visible = !open;
      solarGroup.visible = !open;
    },
  };
}

function buildInteriorWallBanner(
  root: THREE.Group,
  surfY: number,
  kabatyTex: THREE.CanvasTexture,
  _karolinTex: THREE.CanvasTexture,
  disposables: Array<{ dispose(): void }>,
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    map: kabatyTex,
    emissiveMap: kabatyTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.52,
    roughness: 0.36,
  });
  const frameGeo = new RoundedBoxGeometry(0.12, 1.45, 7.6, 3, 0.03);
  const planeGeo = new THREE.PlaneGeometry(7.4, 1.32);
  disposables.push(mat, frameGeo, planeGeo);
  const bannerL = new THREE.Mesh(planeGeo, mat);
  bannerL.position.set(-1.38, surfY + 3.85, 86);
  bannerL.rotation.y = -Math.PI / 2;
  const bannerRear = new THREE.Mesh(planeGeo, mat);
  bannerRear.position.set(-5.2, surfY + 4.95, 118);
  bannerRear.rotation.y = Math.PI;
  root.add(bannerL, bannerRear);
  return mat;
}

function buildRooftopPhotovoltaicArrays(
  root: THREE.Group,
  surfY: number,
  disposables: Array<{ dispose(): void }>,
): THREE.Group {
  const pvGroup = new THREE.Group();
  pvGroup.name = 'StpKarolinRooftopPvArrays';
  const cellGeo = new RoundedBoxGeometry(2.1, 0.08, 1.25, 3, 0.02);
  const strutGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.38, 12);
  const cellMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0x1e3a8a,
    emissiveIntensity: 0.22,
    roughness: 0.16,
    metalness: 0.78,
  });
  const strutMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.72 });
  disposables.push(cellGeo, strutGeo, cellMat, strutMat);

  const rows = 14;
  const cols = 5;
  const total = rows * cols * 2;
  const cells = new THREE.InstancedMesh(cellGeo, cellMat, total);
  const struts = new THREE.InstancedMesh(strutGeo, strutMat, total);
  populatePvInstances(cells, struts, surfY, rows, cols);
  pvGroup.add(cells, struts);
  root.add(pvGroup);
  return pvGroup;
}

function populatePvInstances(
  cells: THREE.InstancedMesh,
  struts: THREE.InstancedMesh,
  surfY: number,
  rows: number,
  cols: number,
): void {
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      // Array 1: Stabling Hall roof (x: -16.2 .. -3.8, y: surfY + 8.58, z: 72 .. 166)
      const hallX = -16.0 + c * 3.0;
      const hallZ = 72 + r * 7.2;
      placeSinglePvPanel(cells, struts, dummy, idx, hallX, surfY + 8.58, hallZ);
      idx += 1;
      // Array 2: Outdoor Hangar roof (hangar center x=-29, width=16 -> x: -34.6 .. -23.4, y: surfY + 11.95, z: -136 .. -42)
      const hangarX = -34.6 + c * 2.8;
      const hangarZ = -136 + r * 7.2;
      placeSinglePvPanel(cells, struts, dummy, idx, hangarX, surfY + 11.95, hangarZ);
      idx += 1;
    }
  }
  cells.frustumCulled = false;
  struts.frustumCulled = false;
  cells.computeBoundingSphere();
  struts.computeBoundingSphere();
}

function placeSinglePvPanel(
  cells: THREE.InstancedMesh,
  struts: THREE.InstancedMesh,
  dummy: THREE.Object3D,
  idx: number,
  x: number,
  y: number,
  z: number,
): void {
  dummy.position.set(x, y, z);
  dummy.rotation.set(-0.32, 0, 0);
  dummy.updateMatrix();
  cells.setMatrixAt(idx, dummy.matrix);
  dummy.position.set(x, y - 0.22, z);
  dummy.rotation.set(0, 0, 0);
  dummy.updateMatrix();
  struts.setMatrixAt(idx, dummy.matrix);
}

function addInteriorPvInverterStation(
  pvGroup: THREE.Group,
  surfY: number,
  maxAniso: number,
  disposables: Array<{ dispose(): void }>,
): void {
  const cabGeo = new RoundedBoxGeometry(0.48, 1.85, 2.2, 3, 0.05);
  const cabMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.38, metalness: 0.46 });
  const screenTex = createHallSignTexture(
    'FALOWNIKI FOTOWOLTAIKI PV · STP KAROLIN',
    'MOC: 1180 kWp · ZASILANIE HALI + REKUPERACJA 750V DC',
    '#022c22',
    '#10b981',
    maxAniso,
  );
  const screenGeo = new THREE.PlaneGeometry(1.95, 0.48);
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissiveMap: screenTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.55,
  });
  disposables.push(cabGeo, cabMat, screenTex, screenGeo, screenMat);
  const cab = new THREE.Mesh(cabGeo, cabMat);
  cab.position.set(-1.42, surfY + 1.15, 81.5);
  const scr = new THREE.Mesh(screenGeo, screenMat);
  scr.position.set(-1.67, surfY + 1.52, 81.5);
  scr.rotation.y = -Math.PI / 2;
  pvGroup.add(cab, scr);
}
