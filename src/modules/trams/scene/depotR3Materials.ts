import * as THREE from 'three';
import { registerTramVram } from '../vehicles/tramVehicleAssets';

export interface IDepotR3MaterialSuite {
  readonly brickWallMat: THREE.MeshStandardMaterial;
  readonly hallFloorMat: THREE.MeshStandardMaterial;
  readonly yardCobbleMat: THREE.MeshStandardMaterial;
  readonly steelDarkMat: THREE.MeshStandardMaterial;
  readonly steelLightMat: THREE.MeshStandardMaterial;
  readonly railSteelMat: THREE.MeshStandardMaterial;
  readonly concreteCurbMat: THREE.MeshStandardMaterial;
  readonly pitDarkMat: THREE.MeshStandardMaterial;
  readonly safetyYellowMat: THREE.MeshStandardMaterial;
  readonly wireBronzeMat: THREE.MeshStandardMaterial;
  readonly insulatorMat: THREE.MeshStandardMaterial;
  readonly clerestoryGlassMat: THREE.MeshStandardMaterial;
  readonly gateGlassMat: THREE.MeshStandardMaterial;
  readonly lampEmissiveMat: THREE.MeshStandardMaterial;
  readonly pitLampMat: THREE.MeshStandardMaterial;
}

function makeSeededRand(seedInit: number): () => number {
  let seed = seedInit >>> 0;
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function createHallConcreteTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    const rand = makeSeededRand(3109);
    ctx.fillStyle = '#5c646e';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4200; i += 1) {
      const v = 78 + Math.floor(rand() * 34);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(rand() * 512, rand() * 512, 3 + rand() * 5, 3 + rand() * 5);
    }
    ctx.strokeStyle = 'rgba(28,34,42,0.55)';
    ctx.lineWidth = 3;
    for (let p = 0; p < 512; p += 128) {
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(512, p);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 512);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 12);
  tex.anisotropy = maxAniso;
  return registerTramVram(tex, 'texture', 'r3-hall-concrete-tex');
}

function createDepotBrickWallTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    const rand = makeSeededRand(7421);
    // Upper industrial warm Warsaw brick
    ctx.fillStyle = '#6f4234';
    ctx.fillRect(0, 0, 512, 340);
    for (let row = 0; row < 21; row += 1) {
      const y = row * 16;
      const offset = (row % 2) * 24;
      for (let col = -1; col < 12; col += 1) {
        const x = col * 48 + offset;
        const delta = Math.floor(rand() * 24) - 12;
        ctx.fillStyle = `rgb(${118 + delta},${66 + Math.floor(delta * 0.6)},${51 + Math.floor(delta * 0.5)})`;
        ctx.fillRect(x + 2, y + 2, 44, 13);
      }
    }
    // Lower light-gray concrete workshop dado wainscot + subtle safety stripe
    ctx.fillStyle = '#535b66';
    ctx.fillRect(0, 340, 512, 172);
    ctx.fillStyle = '#d4a61e';
    ctx.fillRect(0, 336, 512, 8);
    ctx.fillStyle = '#313740';
    ctx.fillRect(0, 494, 512, 18);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(10, 1);
  tex.anisotropy = maxAniso;
  return registerTramVram(tex, 'texture', 'r3-brick-dado-tex');
}

function createYardCobbleBallastTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    const rand = makeSeededRand(9903);
    ctx.fillStyle = '#4e5258';
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 32; row += 1) {
      const y = row * 16;
      const off = (row % 2) * 12;
      for (let col = 0; col < 22; col += 1) {
        const x = col * 24 + off;
        const v = 74 + Math.floor(rand() * 34);
        ctx.fillStyle = `rgb(${v + 2},${v},${v - 2})`;
        ctx.fillRect(x + 1, y + 1, 21, 13);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 10);
  tex.anisotropy = maxAniso;
  return registerTramVram(tex, 'texture', 'r3-yard-cobble-tex');
}

/**
 * Generates crisp Warsaw WTP depot directional signs and bay headers (`SRGBColorSpace`).
 */
export function createDepotSignTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  cacheKey: string,
  maxAniso = 4,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, 512, 160);
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 512, 22);
    ctx.fillStyle = '#c81e2b';
    ctx.fillRect(0, 22, 512, 8);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 508, 156);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 256, 86);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 21px "JetBrains Mono", monospace';
    ctx.fillText(subtitle, 256, 130);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return registerTramVram(tex, 'texture', cacheKey);
}

/**
 * Builds the cohesive PBR material palette for Zajezdnia R-3 Mokotów with balanced roughness
 * and non-clipping albedo values suited for ACES Filmic tone mapping.
 */
export function createDepotR3MaterialSuite(maxAniso: number): IDepotR3MaterialSuite {
  const brickTex = createDepotBrickWallTexture(maxAniso);
  const floorTex = createHallConcreteTexture(maxAniso);
  const cobbleTex = createYardCobbleBallastTexture(maxAniso);

  return {
    brickWallMat: registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: brickTex, roughness: 0.86, metalness: 0.04 }),
      'material',
      'r3-v2-brick',
    ),
    hallFloorMat: registerTramVram(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: floorTex,
        roughness: 0.88,
        metalness: 0.05,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      'material',
      'r3-v2-floor',
    ),
    yardCobbleMat: registerTramVram(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: cobbleTex,
        roughness: 0.9,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      'material',
      'r3-v2-cobble',
    ),
    steelDarkMat: registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0x2b3440, roughness: 0.46, metalness: 0.58 }),
      'material',
      'r3-v2-steel-d',
    ),
    steelLightMat: registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0x5c6876, roughness: 0.42, metalness: 0.52 }),
      'material',
      'r3-v2-steel-l',
    ),
    railSteelMat: registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0x8d97a4, roughness: 0.3, metalness: 0.78 }),
      'material',
      'r3-v2-rail',
    ),
    concreteCurbMat: registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0x6b727c, roughness: 0.86, metalness: 0.05 }),
      'material',
      'r3-v2-curb',
    ),
    pitDarkMat: registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0x161b23, roughness: 0.94, metalness: 0.04 }),
      'material',
      'r3-v2-pit',
    ),
    safetyYellowMat: registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0xc99c18, roughness: 0.62, metalness: 0.08 }),
      'material',
      'r3-v2-safety-y',
    ),
    wireBronzeMat: registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0x7a8594, roughness: 0.34, metalness: 0.76 }),
      'material',
      'r3-v2-wire',
    ),
    insulatorMat: registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0x7c3f2c, roughness: 0.32, metalness: 0.14 }),
      'material',
      'r3-v2-insul',
    ),
    clerestoryGlassMat: registerTramVram(
      new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        emissive: 0x93c5fd,
        emissiveIntensity: 0.35,
        roughness: 0.2,
        metalness: 0.12,
      }),
      'material',
      'r3-v2-clerestory',
    ),
    gateGlassMat: registerTramVram(
      new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.18,
        roughness: 0.14,
        metalness: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      'material',
      'r3-v2-gate-glass',
    ),
    lampEmissiveMat: registerTramVram(
      new THREE.MeshStandardMaterial({
        color: 0xfff8dc,
        emissive: 0xfef3c7,
        emissiveIntensity: 1.35,
        roughness: 0.25,
      }),
      'material',
      'r3-v2-lamp',
    ),
    pitLampMat: registerTramVram(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xfde68a,
        emissiveIntensity: 0.9,
        roughness: 0.3,
      }),
      'material',
      'r3-v2-pit-lamp',
    ),
  };
}
