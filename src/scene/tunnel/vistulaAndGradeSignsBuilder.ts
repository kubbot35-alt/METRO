import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { TrackAlignment } from '../../domain/trackAlignment';
import type { IVistulaUnderRiverSpan } from '../../domain/trackAlignmentZones';
import { enforceCrispTextureFiltering } from '../shared/textureSharpness';
import type { CullableRegistrar } from './tunnelTrackBedBuilder';

function createGradientBoardTexture(permille: number, isVistula: boolean, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = isVistula ? '#0284c7' : '#0f172a';
    ctx.lineWidth = 16;
    ctx.strokeRect(12, 12, 488, 232);
    const dirArrow = permille < 0 ? '↓' : '↑';
    const absVal = Math.abs(Math.round(permille));
    ctx.fillStyle = permille < 0 ? '#b91c1c' : '#0f172a';
    ctx.font = 'bold 124px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${dirArrow} ${absVal}‰`, 256, isVistula ? 112 : 132);
    if (isVistula) {
      ctx.fillStyle = '#0369a1';
      ctx.font = 'bold 34px "Inter", sans-serif';
      ctx.fillText('TUNEL POD WISŁĄ', 256, 204);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  enforceCrispTextureFiltering(tex, maxAnisotropy);
  return tex;
}

function createVistulaPumpPlaqueTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#052e16';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 176);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = 'bold 34px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('POMPOWNIA PODWODNA', 256, 68);
    ctx.fillStyle = '#ecfdf5';
    ctx.font = 'bold 42px "JetBrains Mono", monospace';
    ctx.fillText('WISŁA · -19 m p.p.w.', 256, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  enforceCrispTextureFiltering(tex, maxAnisotropy);
  return tex;
}

function createCurvedPostGeometry(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 1.35, 0),
    new THREE.Vector3(0.08, 2.05, 0),
    new THREE.Vector3(0.24, 2.24, 0),
  ]);
  return new THREE.TubeGeometry(curve, 14, 0.038, 10, false);
}

export function addGradientIndicatorBoards(
  root: THREE.Group,
  alignment: TrackAlignment,
  maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>,
  registerCullable: CullableRegistrar,
): void {
  const postGeo = createCurvedPostGeometry();
  const backingGeo = new RoundedBoxGeometry(1.16, 0.58, 0.06, 2, 0.02);
  const faceGeo = new THREE.PlaneGeometry(1.08, 0.52);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.72 });
  disposables.push(postGeo, backingGeo, faceGeo, postMat);

  const matCache = new Map<string, THREE.MeshStandardMaterial>();
  for (const zone of alignment.gradeZones) {
    const permille = Math.round(zone.peakGrade * 1000);
    if (Math.abs(permille) < 12) continue;
    const isVistula =
      alignment.vistulaSpan !== null &&
      zone.startM >= alignment.vistulaSpan.startM - 20 &&
      zone.endM <= alignment.vistulaSpan.endM + 20;
    const key = `${permille}:${isVistula ? 'w' : 's'}`;
    let faceMat = matCache.get(key);
    if (!faceMat) {
      const tex = createGradientBoardTexture(permille, isVistula, maxAnisotropy);
      faceMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: 0xffffff,
        emissiveIntensity: 0.44,
        roughness: 0.34,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      disposables.push(tex, faceMat);
      matCache.set(key, faceMat);
    }
    const signDistM = Math.max(20, zone.startM - 12);
    placeGradientBoard(root, alignment, signDistM, postGeo, backingGeo, faceGeo, postMat, faceMat, registerCullable);
  }
}

function placeGradientBoard(
  root: THREE.Group,
  alignment: TrackAlignment,
  distM: number,
  postGeo: THREE.TubeGeometry,
  backingGeo: THREE.BufferGeometry,
  faceGeo: THREE.PlaneGeometry,
  postMat: THREE.MeshStandardMaterial,
  faceMat: THREE.MeshStandardMaterial,
  registerCullable: CullableRegistrar,
): void {
  const s = alignment.sample(distM);
  const pt = alignment.toWorldPoint(distM, -2.26, 0, false);
  const group = new THREE.Group();
  group.position.set(pt.x, pt.y, pt.z);
  group.rotation.set(0, s.yaw, 0);
  const post = new THREE.Mesh(postGeo, postMat);
  const back = new THREE.Mesh(backingGeo, postMat);
  back.position.set(0.32, 2.24, 0);
  const face = new THREE.Mesh(faceGeo, faceMat);
  face.position.set(0.32, 2.24, 0.036);
  group.add(post, back, face);
  root.add(group);
  registerCullable(distM - 20, distM + 20, group);
}

export function addVistulaPumpRoomDetails(
  root: THREE.Group,
  alignment: TrackAlignment,
  maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>,
  registerCullable: CullableRegistrar,
): void {
  const span = alignment.vistulaSpan;
  if (!span) return;
  const group = new THREE.Group();
  group.name = 'VistulaPumpRoomGroup';
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.38, metalness: 0.72 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.82 });
  const greenLampMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 1.55,
    roughness: 0.25,
  });
  disposables.push(pipeMat, steelMat, greenLampMat);

  addVistulaDrainagePipelines(group, alignment, span, pipeMat, disposables);
  addVistulaValvesAndGreenLamps(group, alignment, span, steelMat, greenLampMat, disposables);
  addVistulaPumpPlaques(group, alignment, span, steelMat, maxAnisotropy, disposables);

  root.add(group);
  registerCullable(span.startM, span.endM, group);
}

function addVistulaDrainagePipelines(
  group: THREE.Group,
  alignment: TrackAlignment,
  span: IVistulaUnderRiverSpan,
  pipeMat: THREE.MeshStandardMaterial,
  disposables: Array<{ dispose(): void }>,
): void {
  const startM = span.troughStartM - 24;
  const endM = span.troughEndM + 24;
  const steps = 18;
  const configs = [
    { latX: -2.68, y: 1.05, r: 0.11 },
    { latX: -2.62, y: 1.44, r: 0.085 },
    { latX: 2.68, y: 1.05, r: 0.11 },
    { latX: 2.62, y: 1.44, r: 0.085 },
  ];
  for (const cfg of configs) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const d = startM + ((endM - startM) * i) / steps;
      const wp = alignment.toWorldPoint(d, cfg.latX, cfg.y, false);
      pts.push(new THREE.Vector3(wp.x, wp.y, wp.z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 36, cfg.r, 10, false);
    disposables.push(tubeGeo);
    group.add(new THREE.Mesh(tubeGeo, pipeMat));
  }
}

function addVistulaValvesAndGreenLamps(
  group: THREE.Group,
  alignment: TrackAlignment,
  span: IVistulaUnderRiverSpan,
  steelMat: THREE.MeshStandardMaterial,
  greenLampMat: THREE.MeshStandardMaterial,
  disposables: Array<{ dispose(): void }>,
): void {
  const riserGeo = new THREE.CylinderGeometry(0.075, 0.075, 1.35, 12);
  const wheelGeo = new THREE.TorusGeometry(0.18, 0.025, 8, 18);
  const lampGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.85, 10);
  lampGeo.rotateX(Math.PI / 2);
  disposables.push(riserGeo, wheelGeo, lampGeo);

  for (let d = span.troughStartM; d <= span.troughEndM; d += 18) {
    const s = alignment.sample(d);
    for (const side of [-1, 1] as const) {
      const wp = alignment.toWorldPoint(d, side * 2.58, 0.68, false);
      const riser = new THREE.Mesh(riserGeo, steelMat);
      riser.position.set(wp.x, wp.y, wp.z);
      const wheel = new THREE.Mesh(wheelGeo, steelMat);
      wheel.position.set(wp.x - side * 0.14, wp.y + 0.56, wp.z);
      wheel.rotation.y = s.yaw + Math.PI / 2;
      const lampPt = alignment.toWorldPoint(d, side * 2.38, 3.02, false);
      const lamp = new THREE.Mesh(lampGeo, greenLampMat);
      lamp.position.set(lampPt.x, lampPt.y, lampPt.z);
      lamp.rotation.y = s.yaw;
      group.add(riser, wheel, lamp);
    }
  }
}

function addVistulaPumpPlaques(
  group: THREE.Group,
  alignment: TrackAlignment,
  span: IVistulaUnderRiverSpan,
  steelMat: THREE.MeshStandardMaterial,
  maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>,
): void {
  const backGeo = new RoundedBoxGeometry(1.78, 0.68, 0.07, 2, 0.02);
  const faceGeo = new THREE.PlaneGeometry(1.7, 0.62);
  const tex = createVistulaPumpPlaqueTexture(maxAnisotropy);
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: 0xffffff,
    emissiveIntensity: 0.52,
    roughness: 0.35,
  });
  disposables.push(backGeo, faceGeo, tex, faceMat);

  for (const distM of [span.troughStartM + 8, span.troughEndM - 8]) {
    const s = alignment.sample(distM);
    const wp = alignment.toWorldPoint(distM, 2.55, 2.38, false);
    const holder = new THREE.Group();
    holder.position.set(wp.x, wp.y, wp.z);
    holder.rotation.set(0, s.yaw - Math.PI / 2, 0);
    const back = new THREE.Mesh(backGeo, steelMat);
    const face = new THREE.Mesh(faceGeo, faceMat);
    face.position.set(0, 0, 0.042);
    holder.add(back, face);
    group.add(holder);
  }
}
