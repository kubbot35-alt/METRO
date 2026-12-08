import * as THREE from 'three';
import { resolveSkyAtmospherePreset } from '../../domain/skyAtmosphereCatalog';
import { M1_SURFACE_ELEVATION_M, type TrackAlignment } from '../../domain/trackAlignment';
import type { TimeOfDayId, WeatherModeId } from '../../domain/types';

export interface IDepotAtmosphereEffectsRig {
  sync(timeOfDayId: TimeOfDayId, weatherMode: WeatherModeId, elapsedSec: number, wetness?: number): void;
}

const MAST_COORDS: ReadonlyArray<readonly [number, number]> = [
  [-17.2, -32], [10.2, -32], [-17.2, -96], [10.2, -96], [-17.2, -162],
  [10.2, -162], [-12.5, -228], [7.8, -228], [-11.8, -284], [7.2, -284],
];

const PUDDLE_PLACEMENTS: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [-10.5, -24, 6.8, 3.8, 0.25], [6.4, -36, 5.4, 3.2, -0.4], [-14.2, -62, 8.2, 4.4, 0.6],
  [-4.2, -88, 6.0, 2.9, -0.2], [5.8, -110, 7.2, 3.6, 0.35], [-12.8, -138, 7.6, 4.2, -0.5],
  [4.8, -166, 6.4, 3.2, 0.18], [-8.6, -198, 6.9, 3.4, -0.32], [-3.8, -6, 3.8, 2.2, 0.15],
  [-3.6, 18, 4.2, 2.1, -0.22], [-3.9, 46, 3.6, 1.9, 0.3], [-9.2, -242, 6.5, 3.0, 0.12],
];

function createOrganicPuddleAlphaTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  const lobes: ReadonlyArray<readonly [number, number, number]> = [
    [64, 64, 42], [44, 56, 28], [84, 68, 26], [60, 44, 24], [74, 82, 22], [38, 72, 18],
  ];
  lobes.forEach(([cx, cy, r]) => {
    const grad = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.96)');
    grad.addColorStop(0.68, 'rgba(255,255,255,0.72)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

function createSoftConeGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255, 244, 214, 0.85)');
  grad.addColorStop(0.28, 'rgba(255, 232, 182, 0.36)');
  grad.addColorStop(0.7, 'rgba(255, 214, 150, 0.08)');
  grad.addColorStop(1, 'rgba(255, 214, 150, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMistTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 34, 6, 64, 34, 58);
  grad.addColorStop(0, 'rgba(232, 240, 250, 0.55)');
  grad.addColorStop(0.55, 'rgba(220, 232, 245, 0.22)');
  grad.addColorStop(1, 'rgba(220, 232, 245, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRainPuddles(root: THREE.Group, disposables: Array<{ dispose(): void }>): {
  group: THREE.Group;
  material: THREE.MeshPhysicalMaterial;
} {
  const alphaTex = createOrganicPuddleAlphaTexture();
  const material = new THREE.MeshPhysicalMaterial({
    color: 0x1e2b3a, roughness: 0.04, metalness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.03,
    envMapIntensity: 2.4, alphaMap: alphaTex, transparent: true, opacity: 0.86,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const planeGeo = new THREE.PlaneGeometry(1, 1);
  planeGeo.rotateX(-Math.PI / 2);
  const group = new THREE.Group();
  group.name = 'DepotReflectiveRainPuddles';
  PUDDLE_PLACEMENTS.forEach(([px, pz, sx, sz, rot]) => {
    const puddle = new THREE.Mesh(planeGeo, material);
    puddle.position.set(px, M1_SURFACE_ELEVATION_M + 0.028, pz);
    puddle.scale.set(sx, 1, sz);
    puddle.rotation.y = rot;
    group.add(puddle);
  });
  group.visible = false;
  root.add(group);
  disposables.push(alphaTex, material, planeGeo);
  return { group, material };
}

function buildHalogenVolumetricCones(root: THREE.Group, disposables: Array<{ dispose(): void }>): {
  group: THREE.Group;
  material: THREE.MeshBasicMaterial;
} {
  const coneTex = createSoftConeGlowTexture();
  const material = new THREE.MeshBasicMaterial({
    map: coneTex,
    color: 0xffe6b8,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const coneGeo = new THREE.CylinderGeometry(0.45, 5.2, 13.4, 14, 1, true);
  const group = new THREE.Group();
  group.name = 'DepotNightHalogenCones';
  MAST_COORDS.forEach(([mx, mz]) => {
    const cone = new THREE.Mesh(coneGeo, material);
    cone.position.set(mx + (mx < 0 ? 1.4 : -1.4), M1_SURFACE_ELEVATION_M + 6.65, mz);
    group.add(cone);
  });
  group.visible = false;
  root.add(group);
  disposables.push(coneTex, material, coneGeo);
  return { group, material };
}

function buildPortalMorningMist(root: THREE.Group, alignment: TrackAlignment, disposables: Array<{ dispose(): void }>): {
  group: THREE.Group;
  material: THREE.MeshBasicMaterial;
  layers: THREE.Mesh[];
} {
  const mistTex = createMistTexture();
  const material = new THREE.MeshBasicMaterial({
    map: mistTex,
    color: 0xe6eef8,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const planeGeo = new THREE.PlaneGeometry(24, 7.5);
  const group = new THREE.Group();
  group.name = 'PortalMorningMist';
  const layers: THREE.Mesh[] = [];
  const portalDist = alignment.tunnelPortalDistanceM ?? 480;
  [-44, -28, -14, -4].forEach((offset, idx) => {
    const pt = alignment.toWorldPoint(Math.max(40, portalDist + offset), 0, 2.8 + (idx % 2) * 0.9, false);
    const mesh = new THREE.Mesh(planeGeo, material);
    mesh.position.set(pt.x, pt.y, pt.z);
    mesh.rotation.y = (idx % 2 === 0 ? 1 : -1) * 0.14;
    group.add(mesh);
    layers.push(mesh);
  });
  root.add(group);
  disposables.push(mistTex, material, planeGeo);
  return { group, material, layers };
}

export function createDepotPuddlesAndMist(
  root: THREE.Group,
  alignment: TrackAlignment,
  disposables: Array<{ dispose(): void }>,
): IDepotAtmosphereEffectsRig {
  const puddles = buildRainPuddles(root, disposables);
  const halogens = buildHalogenVolumetricCones(root, disposables);
  const mist = buildPortalMorningMist(root, alignment, disposables);
  return {
    sync(timeOfDayId: TimeOfDayId, weatherMode: WeatherModeId, elapsedSec: number, wetness?: number): void {
      const preset = resolveSkyAtmospherePreset(timeOfDayId, weatherMode);
      const basePuddle = weatherMode === 'rain' ? 0.88 : weatherMode === 'snow' ? 0.24 : 0;
      const puddleOpacity = wetness !== undefined
        ? Math.max(weatherMode === 'snow' ? 0.24 : 0, Math.min(0.88, wetness * 0.88))
        : basePuddle;
      puddles.group.visible = puddleOpacity > 0.02;
      puddles.material.opacity = puddleOpacity;
      halogens.group.visible = preset.halogenGlowIntensity > 0.05;
      halogens.material.opacity = Math.min(0.42, preset.halogenGlowIntensity * 0.34);
      mist.group.visible = preset.portalMistOpacity > 0.04;
      mist.material.opacity = preset.portalMistOpacity * 0.62;
      mist.material.color.setHex(timeOfDayId === 'sunset' ? 0xf5d0ba : timeOfDayId === 'night_service' ? 0x8ea6cc : 0xe8eff8);
      for (let i = 0; i < mist.layers.length; i += 1) {
        mist.layers[i].position.x = Math.sin(elapsedSec * 0.22 + i * 1.4) * 1.6;
      }
    },
  };
}
