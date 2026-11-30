import * as THREE from 'three';
import type { ITrainVisualProfile } from '../../domain/types';

export interface ICustomLiveryDecalOverlay {
  readonly group: THREE.Group;
  applyVisual(visual: ITrainVisualProfile): void;
  dispose(): void;
}

function drawFleetDecalCanvas(
  canvas: HTMLCanvasElement,
  fleetNumber: string,
  sideText: string,
  accentHex: number,
  dirtRatio: number,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const accentCss = `#${accentHex.toString(16).padStart(6, '0')}`;
  if (fleetNumber || sideText) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(14, 18, w - 28, h - 36);
    ctx.fillStyle = accentCss;
    ctx.fillRect(14, 18, 12, h - 36);
    ctx.fillRect(14, h - 24, w - 28, 6);
    if (fleetNumber) {
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 58px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`#${fleetNumber}`, 40, h * 0.52);
    }
    if (sideText) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 42px "Inter", system-ui, sans-serif';
      ctx.textAlign = fleetNumber ? 'right' : 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sideText.toUpperCase(), fleetNumber ? w - 36 : w * 0.5, h * 0.52);
    }
  }
  if (dirtRatio > 0.08) {
    const alpha = Math.min(0.42, dirtRatio * 0.45);
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, `rgba(74, 58, 42, ${alpha.toFixed(3)})`);
    grad.addColorStop(1, 'rgba(74, 58, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
}

export function applyPaintFinishAndWearToConsist(
  consistRoot: THREE.Object3D,
  visual: ITrainVisualProfile,
): void {
  const finish = visual.paintFinish;
  const dirt = Math.max(0, Math.min(1, visual.dirtRatio ?? 0));
  if (!finish && dirt <= 0.01) return;
  consistRoot.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mat = obj.material;
    if (!(mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial)) return;
    if (mat.transparent && mat.opacity < 0.7) return;
    if (mat.emissiveIntensity > 0.4) return;
    if (finish) {
      applyFinishProfile(mat, finish, dirt);
    } else if (dirt > 0.05) {
      mat.roughness = Math.min(0.92, Math.max(mat.roughness, 0.22 + dirt * 0.42));
      if (mat instanceof THREE.MeshPhysicalMaterial) {
        mat.clearcoat = Math.max(0.08, mat.clearcoat * (1 - dirt * 0.75));
      }
    }
    mat.needsUpdate = true;
  });
}

function applyFinishProfile(
  mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  finish: 'gloss' | 'matte' | 'metallic',
  dirt: number,
): void {
  const dirtRoughAdd = dirt * 0.32;
  if (finish === 'gloss') {
    mat.roughness = Math.min(0.88, 0.14 + dirtRoughAdd);
    mat.metalness = 0.24;
    if (mat instanceof THREE.MeshPhysicalMaterial) {
      mat.clearcoat = Math.max(0.15, 0.95 - dirt * 0.7);
      mat.clearcoatRoughness = Math.min(0.65, 0.06 + dirt * 0.38);
    }
  } else if (finish === 'matte') {
    mat.roughness = Math.min(0.96, 0.72 + dirtRoughAdd * 0.5);
    mat.metalness = 0.08;
    if (mat instanceof THREE.MeshPhysicalMaterial) {
      mat.clearcoat = 0;
      mat.clearcoatRoughness = 0.8;
    }
  } else {
    mat.roughness = Math.min(0.76, 0.2 + dirtRoughAdd);
    mat.metalness = 0.78;
    if (mat instanceof THREE.MeshPhysicalMaterial) {
      mat.clearcoat = Math.max(0.12, 0.65 - dirt * 0.5);
      mat.clearcoatRoughness = Math.min(0.55, 0.14 + dirt * 0.3);
    }
  }
}

export function createCustomLiveryDecalOverlay(maxAnisotropy: number): ICustomLiveryDecalOverlay {
  const group = new THREE.Group();
  group.name = 'CustomLiveryDecals';
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 160;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    roughness: 0.32,
    metalness: 0.15,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    depthWrite: false,
  });
  const sideGeo = new THREE.PlaneGeometry(5.6, 0.78);
  const noseGeo = new THREE.PlaneGeometry(1.18, 0.24);
  const leftSide = new THREE.Mesh(sideGeo, mat);
  leftSide.position.set(-1.425, 1.32, 4.6);
  leftSide.rotation.y = -Math.PI / 2;
  const rightSide = new THREE.Mesh(sideGeo, mat);
  rightSide.position.set(1.425, 1.32, 4.6);
  rightSide.rotation.y = Math.PI / 2;
  const noseDecal = new THREE.Mesh(noseGeo, mat);
  noseDecal.position.set(0, 1.16, -0.05);
  noseDecal.rotation.y = Math.PI;
  group.add(leftSide, rightSide, noseDecal);
  group.visible = false;

  let lastSig = '';
  return {
    group,
    applyVisual(visual: ITrainVisualProfile): void {
      const num = visual.customFleetNumber?.trim() ?? '';
      const txt = visual.customSideText?.trim() ?? '';
      const dirt = Math.round((visual.dirtRatio ?? 0) * 20) / 20;
      const show = num.length > 0 || txt.length > 0;
      group.visible = show;
      if (!show) return;
      const sig = `${num}|${txt}|${visual.stripeHex}|${dirt}`;
      if (sig === lastSig) return;
      lastSig = sig;
      drawFleetDecalCanvas(canvas, num, txt, visual.stripeHex, dirt);
      tex.needsUpdate = true;
    },
    dispose(): void {
      sideGeo.dispose();
      noseGeo.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}
