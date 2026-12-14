import * as THREE from 'three';
import { sampleTramRouteSpline, type TramLineId } from '../routes';
import { createRoundedPanelGeometry, registerTramVram } from '../vehicles/tramVehicleAssets';
import { isInIsolatedTramZone } from './tramZoneIsolationSpec';

export interface IWarsawLandmarkArchitectureRig {
  readonly group: THREE.Group;
  setNightMode(isNight: boolean): void;
}

function createFacadeCanvasTex(kind: 'tenement' | 'tower' | 'block', maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    if (kind === 'tenement') {
      ctx.fillStyle = '#ddd2c1';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#b9a68c';
      ctx.fillRect(0, 420, 512, 92);
      for (let row = 0; row < 4; row += 1) {
        const y = 26 + row * 98;
        ctx.fillStyle = '#c8b8a0';
        ctx.fillRect(0, y - 10, 512, 8);
        for (let col = 0; col < 5; col += 1) {
          const x = 24 + col * 98;
          ctx.fillStyle = '#f5efe6';
          ctx.fillRect(x - 6, y - 6, 62, 74);
          const warm = (row + col) % 3 === 0;
          ctx.fillStyle = warm ? '#7c6f59' : '#2c3d4f';
          ctx.fillRect(x, y, 50, 62);
          ctx.fillStyle = '#f1ebe0';
          ctx.fillRect(x + 23, y, 4, 62);
          ctx.fillRect(x, y + 20, 50, 4);
        }
      }
    } else if (kind === 'block') {
      // Warsaw modernist wielka płyta (blokowisko) precast plaster panels + horizontal window bands
      ctx.fillStyle = '#d5d9dc';
      ctx.fillRect(0, 0, 512, 512);
      ctx.strokeStyle = 'rgba(92, 102, 112, 0.34)';
      ctx.lineWidth = 2;
      for (let row = 0; row < 6; row += 1) {
        const y = row * 85;
        ctx.fillStyle = row % 2 === 0 ? '#cfd4d8' : '#dde0e2';
        ctx.fillRect(0, y, 512, 85);
        ctx.strokeRect(0, y, 512, 85);
        for (let col = 0; col < 5; col += 1) {
          const x = 18 + col * 98;
          ctx.fillStyle = '#eef2f5';
          ctx.fillRect(x - 3, y + 16, 72, 42);
          ctx.fillStyle = (row + col) % 4 === 0 ? '#6e7b86' : '#35485a';
          ctx.fillRect(x, y + 19, 66, 36);
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(x + 31, y + 19, 4, 36);
        }
      }
    } else {
      ctx.fillStyle = '#223447';
      ctx.fillRect(0, 0, 512, 512);
      for (let row = 0; row < 8; row += 1) {
        const y = row * 64;
        ctx.fillStyle = '#384e64';
        ctx.fillRect(0, y, 512, 12);
        for (let col = 0; col < 6; col += 1) {
          const x = col * 85 + 6;
          const grad = ctx.createLinearGradient(x, y + 12, x + 70, y + 60);
          grad.addColorStop(0, '#78a8cc');
          grad.addColorStop(0.5, '#487091');
          grad.addColorStop(1, '#264159');
          ctx.fillStyle = grad;
          ctx.fillRect(x, y + 12, 72, 48);
        }
      }
      ctx.fillStyle = '#9aa8b8';
      for (let col = 0; col <= 6; col += 1) ctx.fillRect(col * 85, 0, 3, 512);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return registerTramVram(tex, 'texture', `warch-${kind}`);
}

function buildWarsawTenement(
  wallMat: THREE.Material,
  roofMat: THREE.Material,
  trimMat: THREE.Material,
  tintHex: number,
  heightFloors: number,
): THREE.Group {
  const g = new THREE.Group();
  const h = heightFloors * 3.5;
  const w = 16;
  const d = 11.5;

  const tintedWall = (wallMat as THREE.MeshStandardMaterial).clone();
  tintedWall.color.setHex(tintHex);
  registerTramVram(tintedWall, 'material', 'warch-ten-tint');

  const body = new THREE.Mesh(createRoundedPanelGeometry(w, h, d, 0.14, 0.04), tintedWall);
  body.position.y = h * 0.5;
  const plinth = new THREE.Mesh(createRoundedPanelGeometry(w + 0.35, 3.2, d + 0.35, 0.1, 0.03), trimMat);
  plinth.position.y = 1.6;
  const cornice = new THREE.Mesh(createRoundedPanelGeometry(w + 0.7, 0.55, d + 0.7, 0.08, 0.02), trimMat);
  cornice.position.y = h + 0.22;
  const mansard = new THREE.Mesh(createRoundedPanelGeometry(w - 0.6, 2.8, d - 0.6, 0.25, 0.06), roofMat);
  mansard.position.y = h + 1.8;
  g.add(body, plinth, cornice, mansard);

  // Projecting Warsaw wrought-iron balconies on upper floors
  const balGeo = createRoundedPanelGeometry(3.4, 0.22, 1.05, 0.04, 0.01);
  for (let f = 2; f < heightFloors; f += 1) {
    for (const bx of [-4.4, 0, 4.4] as const) {
      const bal = new THREE.Mesh(balGeo, trimMat);
      bal.position.set(bx, f * 3.5 - 0.4, d * 0.5 + 0.48);
      g.add(bal);
    }
  }
  return g;
}

function buildGlassSkyscraper(
  glassMat: THREE.Material,
  mullionMat: THREE.Material,
  crownGlowMat: THREE.Material,
  beaconMat: THREE.Material,
  totalHeightM: number,
  widthM: number,
): THREE.Group {
  const g = new THREE.Group();
  const h1 = totalHeightM * 0.62;
  const h2 = totalHeightM * 0.38;

  const baseTower = new THREE.Mesh(createRoundedPanelGeometry(widthM, h1, widthM * 0.85, 0.45, 0.12), glassMat);
  baseTower.position.y = h1 * 0.5;
  const upperTower = new THREE.Mesh(createRoundedPanelGeometry(widthM * 0.76, h2, widthM * 0.68, 0.38, 0.1), glassMat);
  upperTower.position.y = h1 + h2 * 0.5;
  const lobbyFrame = new THREE.Mesh(createRoundedPanelGeometry(widthM + 0.8, 5.2, widthM * 0.9, 0.2, 0.05), mullionMat);
  lobbyFrame.position.y = 2.6;
  const crownStrip = new THREE.Mesh(createRoundedPanelGeometry(widthM * 0.78, 1.35, widthM * 0.7, 0.12, 0.03), crownGlowMat);
  crownStrip.position.y = totalHeightM + 0.65;
  const spire = new THREE.Mesh(registerTramVram(new THREE.CylinderGeometry(0.18, 0.55, 18, 10), 'geometry', 'warch-spire'), mullionMat);
  spire.position.y = totalHeightM + 10;
  const beacon = new THREE.Mesh(registerTramVram(new THREE.SphereGeometry(0.45, 8, 8), 'geometry', 'warch-beacon'), beaconMat);
  beacon.position.y = totalHeightM + 19.2;

  g.add(baseTower, upperTower, lobbyFrame, crownStrip, spire, beacon);
  return g;
}

/**
 * Multi-part Warsaw modernist housing block (blokowisko / wielka płyta) with precast slab,
 * stairwell glazing band, rhythmic loggia balconies, entrance canopy, and rooftop lift penthouse.
 */
function buildWarsawHousingBlock(
  blockMat: THREE.Material,
  trimMat: THREE.Material,
  mullionMat: THREE.Material,
  tintHex: number,
  floors: number,
): THREE.Group {
  const g = new THREE.Group();
  const h = floors * 2.95;
  const w = 24;
  const d = 10.8;

  const tinted = (blockMat as THREE.MeshStandardMaterial).clone();
  tinted.color.setHex(tintHex);
  registerTramVram(tinted, 'material', 'warch-blk-tint');

  const body = new THREE.Mesh(createRoundedPanelGeometry(w, h, d, 0.12, 0.04), tinted);
  body.position.y = h * 0.5;
  const roofParapet = new THREE.Mesh(createRoundedPanelGeometry(w + 0.4, 0.65, d + 0.4, 0.06, 0.02), trimMat);
  roofParapet.position.y = h + 0.3;
  const liftPenthouse = new THREE.Mesh(createRoundedPanelGeometry(4.2, 2.5, 3.6, 0.08, 0.02), trimMat);
  liftPenthouse.position.set(0, h + 1.5, 0);
  const stairStrip = new THREE.Mesh(createRoundedPanelGeometry(2.1, h - 1.2, 0.18, 0.03, 0.01), mullionMat);
  stairStrip.position.set(0, h * 0.5 + 0.4, d * 0.5 + 0.06);
  const canopy = new THREE.Mesh(createRoundedPanelGeometry(4.6, 0.28, 1.9, 0.04, 0.01), trimMat);
  canopy.position.set(0, 2.85, d * 0.5 + 0.9);
  g.add(body, roofParapet, liftPenthouse, stairStrip, canopy);

  const loggiaGeo = createRoundedPanelGeometry(4.4, 1.05, 1.15, 0.04, 0.01);
  for (let f = 1; f < floors; f += 1) {
    for (const bx of [-7.6, 7.6] as const) {
      const loggia = new THREE.Mesh(loggiaGeo, trimMat);
      loggia.position.set(bx, f * 2.95 + 0.55, d * 0.5 + 0.52);
      g.add(loggia);
    }
  }
  return g;
}

function buildDoubleArmStreetlamps(
  lineId: TramLineId,
  totalLengthM: number,
  poleMat: THREE.Material,
  lampGlowMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const spacing = 42;
  const count = Math.floor(totalLengthM / spacing);
  const poleGeo = registerTramVram(new THREE.CylinderGeometry(0.08, 0.13, 8.6, 8), 'geometry', `slamp-p-${lineId}`);
  const headGeo = createRoundedPanelGeometry(1.45, 0.12, 0.32, 0.03, 0.01);
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, count * 2);
  const heads = new THREE.InstancedMesh(headGeo, lampGlowMat, count * 2);
  poles.frustumCulled = false;
  heads.frustumCulled = false;
  poles.castShadow = true;

  const dummy = new THREE.Object3D();
  let idx = 0;
  for (let i = 0; i < count; i += 1) {
    const s = i * spacing + 22;
    if (isInIsolatedTramZone(lineId, s, 6)) continue;
    const smp = sampleTramRouteSpline(s, lineId);
    const cosY = Math.cos(smp.yawRad);
    const sinY = Math.sin(smp.yawRad);
    for (const side of [-1, 1] as const) {
      const lat = side * 11.4;
      dummy.position.set(smp.x + cosY * lat, smp.y + 4.3, smp.z - sinY * lat);
      dummy.rotation.set(0, smp.yawRad, 0);
      dummy.updateMatrix();
      poles.setMatrixAt(idx, dummy.matrix);

      const armLat = side * 10.65;
      dummy.position.set(smp.x + cosY * armLat, smp.y + 8.55, smp.z - sinY * armLat);
      dummy.rotation.set(0, smp.yawRad, 0);
      dummy.updateMatrix();
      heads.setMatrixAt(idx, dummy.matrix);
      idx += 1;
    }
  }
  poles.count = idx;
  heads.count = idx;
  poles.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  g.add(poles, heads);
  return g;
}

/**
 * Adds bespoke multi-part Warsaw architectural silhouettes along tram routes:
 * classic kamienice with cornices, mansard roofs & balconies; Rondo ONZ & Centrum
 * tiered curtain-wall glass skyscrapers; and double-arm Warsaw LED streetlamps.
 */
export function createWarsawLandmarkArchitectureRig(
  lineId: TramLineId,
  totalLengthM: number,
  maxAnisotropy: number,
): IWarsawLandmarkArchitectureRig {
  const group = new THREE.Group();
  const tenTex = createFacadeCanvasTex('tenement', maxAnisotropy);
  const towTex = createFacadeCanvasTex('tower', maxAnisotropy);
  const blkTex = createFacadeCanvasTex('block', maxAnisotropy);

  const tenementMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: tenTex, roughness: 0.84, metalness: 0.05 }),
    'material',
    `warch-ten-mat-${lineId}`,
  );
  const blockMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: blkTex, roughness: 0.88, metalness: 0.04 }),
    'material',
    `warch-blk-mat-${lineId}`,
  );
  const glassTowerMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: towTex,
      roughness: 0.24,
      metalness: 0.56,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.04,
    }),
    'material',
    `warch-tow-mat-${lineId}`,
  );
  const roofMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x734a3a, roughness: 0.8, metalness: 0.12 }),
    'material',
    `warch-roof-${lineId}`,
  );
  const trimMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xd8d2c7, roughness: 0.76, metalness: 0.08 }),
    'material',
    `warch-trim-${lineId}`,
  );
  const mullionMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x2b3847, roughness: 0.4, metalness: 0.65 }),
    'material',
    `warch-mul-${lineId}`,
  );
  const crownGlowMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x7dd3fc, emissiveIntensity: 0.4 }),
    'material',
    `warch-crown-${lineId}`,
  );
  const beaconMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.8 }),
    'material',
    `warch-bcn-${lineId}`,
  );
  const lampGlowMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.35 }),
    'material',
    `warch-lamp-${lineId}`,
  );

  // Place classic Warsaw tenements (kamienice) along Ochota / Śródmieście / Mokotów
  const tenementTints = [0xefe5d3, 0xe6d7bf, 0xe6d2c7, 0xdde3e4, 0xebe2d0];
  const tenementStations =
    lineId === '17'
      ? [360, 620, 1040, 1480, 1980, 2420, 2880]
      : [240, 560, 860, 1180, 1580, 2820, 3180];
  tenementStations.forEach((s, idx) => {
    if (isInIsolatedTramZone(lineId, s, 18)) return;
    const smp = sampleTramRouteSpline(s, lineId);
    const cosY = Math.cos(smp.yawRad);
    const sinY = Math.sin(smp.yawRad);
    const side = idx % 2 === 0 ? -1 : 1;
    const lat = side * 23.5;
    const ten = buildWarsawTenement(tenementMat, roofMat, trimMat, tenementTints[idx % tenementTints.length], 4 + (idx % 3));
    ten.position.set(smp.x + cosY * lat, smp.y, smp.z - sinY * lat);
    ten.rotation.y = smp.yawRad + (side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5);
    group.add(ten);
  });

  // Place iconic Warsaw housing blocks (blokowiska / wielka płyta) along Grochów, Ochota & Mokotów
  const blockTints = [0xe4e2dc, 0xdbe2e6, 0xe8dfd0, 0xd8dfd8, 0xe3dcd5];
  const blockSpecs: readonly { readonly s: number; readonly side: -1 | 1; readonly floors: number }[] =
    lineId === '17'
      ? [
          { s: 820, side: 1, floors: 7 },
          { s: 1290, side: -1, floors: 9 },
          { s: 1760, side: 1, floors: 8 },
          { s: 2240, side: -1, floors: 10 },
          { s: 3320, side: 1, floors: 8 },
        ]
      : [
          { s: 360, side: 1, floors: 8 },
          { s: 720, side: -1, floors: 9 },
          { s: 2740, side: 1, floors: 10 },
          { s: 3000, side: -1, floors: 8 },
          { s: 3290, side: 1, floors: 9 },
        ];
  blockSpecs.forEach((spec, idx) => {
    if (isInIsolatedTramZone(lineId, spec.s, 18)) return;
    const smp = sampleTramRouteSpline(spec.s, lineId);
    const cosY = Math.cos(smp.yawRad);
    const sinY = Math.sin(smp.yawRad);
    const lat = spec.side * 27.5;
    const blk = buildWarsawHousingBlock(blockMat, trimMat, mullionMat, blockTints[idx % blockTints.length], spec.floors);
    blk.position.set(smp.x + cosY * lat, smp.y, smp.z - sinY * lat);
    blk.rotation.y = smp.yawRad + (spec.side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5);
    group.add(blk);
  });

  // Place tiered Warsaw glass skyscrapers near Mokotów Business Park / Centrum / Rondo ONZ
  const towerSpecs =
    lineId === '17'
      ? [
          { s: 440, lat: 38, h: 52, w: 21 },
          { s: 1120, lat: -38, h: 64, w: 22 },
          { s: 2560, lat: -38, h: 92, w: 24 },
          { s: 2780, lat: 40, h: 112, w: 26 },
          { s: 3060, lat: -36, h: 105, w: 25 },
          { s: 3240, lat: 38, h: 88, w: 22 },
        ]
      : [
          { s: 1080, lat: 38, h: 96, w: 24 },
          { s: 1320, lat: 42, h: 114, w: 26 },
          { s: 1520, lat: -40, h: 84, w: 22 },
        ];
  for (const spec of towerSpecs) {
    if (isInIsolatedTramZone(lineId, spec.s, 18)) continue;
    const smp = sampleTramRouteSpline(spec.s, lineId);
    const cosY = Math.cos(smp.yawRad);
    const sinY = Math.sin(smp.yawRad);
    const tower = buildGlassSkyscraper(glassTowerMat, mullionMat, crownGlowMat, beaconMat, spec.h, spec.w);
    tower.position.set(smp.x + cosY * spec.lat, smp.y, smp.z - sinY * spec.lat);
    tower.rotation.y = smp.yawRad;
    group.add(tower);
  }

  group.add(buildDoubleArmStreetlamps(lineId, totalLengthM, mullionMat, lampGlowMat));

  return {
    group,
    setNightMode(isNight: boolean): void {
      glassTowerMat.emissiveIntensity = isNight ? 0.32 : 0.04;
      crownGlowMat.emissiveIntensity = isNight ? 1.85 : 0.45;
      lampGlowMat.emissiveIntensity = isNight ? 2.4 : 0.35;
    },
  };
}
