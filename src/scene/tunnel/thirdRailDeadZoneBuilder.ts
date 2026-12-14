import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { IThirdRailDeadZoneSpec } from '../../domain/thirdRailDeadZoneSystem';
import type { TrackAlignment } from '../../domain/trackAlignment';
import type { CullableRegistrar } from './tunnelTrackBedBuilder';

function createSectionSignTexture(
  kind: 'warn' | 'start' | 'end',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0c4a6e';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 14;
    ctx.strokeRect(12, 12, 232, 232);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(22, 22, 212, 212);

    // Classic blue-white railway We8 / section insulator pictogram
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 16;
    if (kind === 'start') {
      // Open circuit symbol (two vertical bars + break)
      ctx.fillRect(46, 56, 28, 110);
      ctx.fillRect(182, 56, 28, 110);
      ctx.fillRect(46, 152, 164, 24);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(108, 60, 40, 22);
    } else if (kind === 'end') {
      // Closed circuit / power restored symbol (connected U + 750V)
      ctx.fillRect(46, 54, 164, 26);
      ctx.fillRect(46, 54, 28, 114);
      ctx.fillRect(182, 54, 28, 114);
      ctx.fillRect(46, 146, 164, 26);
    } else {
      // Advance notice chevron + 0
      ctx.beginPath();
      ctx.moveTo(128, 44);
      ctx.lineTo(202, 118);
      ctx.lineTo(128, 174);
      ctx.lineTo(54, 118);
      ctx.closePath();
      ctx.lineWidth = 12;
      ctx.stroke();
      ctx.font = 'bold 64px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('0', 128, 112);
    }

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold 26px "JetBrains Mono", monospace';
    const caption = kind === 'start' ? 'WYŁĄCZ PRĄD' : kind === 'end' ? 'KONIEC · 750V' : 'STREFA MARTWA';
    ctx.fillText(caption, 128, 222);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createCollectorRampGeometry(isEntry: boolean): THREE.TubeGeometry {
  const dir = isEntry ? 1 : -1;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.22, 0),
    new THREE.Vector3(0, 0.21, -dir * 0.55),
    new THREE.Vector3(0, 0.145, -dir * 1.15),
    new THREE.Vector3(0, 0.085, -dir * 1.65),
  ]);
  return new THREE.TubeGeometry(curve, 16, 0.068, 12, false);
}

function createCurvedSignPostGeometry(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 1.35, 0),
    new THREE.Vector3(0.06, 1.92, 0),
    new THREE.Vector3(0.16, 2.08, 0),
  ]);
  return new THREE.TubeGeometry(curve, 16, 0.032, 12, false);
}

function placeSectionSign(
  group: THREE.Group,
  alignment: TrackAlignment,
  distM: number,
  postGeo: THREE.BufferGeometry,
  housingGeo: THREE.BufferGeometry,
  faceGeo: THREE.BufferGeometry,
  postMat: THREE.Material,
  housingMat: THREE.Material,
  faceMat: THREE.Material,
): void {
  const s = alignment.sample(distM);
  const pt = alignment.toWorldPoint(distM, -2.02, 0, false);
  const anchor = new THREE.Group();
  anchor.position.set(pt.x, pt.y, pt.z);
  anchor.rotation.set(0, s.yaw, 0);

  const post = new THREE.Mesh(postGeo, postMat);
  const housing = new THREE.Mesh(housingGeo, housingMat);
  housing.position.set(0.24, 2.08, 0);
  const face = new THREE.Mesh(faceGeo, faceMat);
  face.position.set(0.24, 2.08, 0.036);
  anchor.add(post, housing, face);
  group.add(anchor);
}

function placeCollectorRamp(
  group: THREE.Group,
  alignment: TrackAlignment,
  distM: number,
  rampGeo: THREE.BufferGeometry,
  capGeo: THREE.BufferGeometry,
  rampMat: THREE.Material,
  insulatorMat: THREE.Material,
): void {
  const s = alignment.sample(distM);
  const pt = alignment.toWorldPoint(distM, -1.32, 0, true);
  const anchor = new THREE.Group();
  anchor.position.set(pt.x, pt.y, pt.z);
  anchor.rotation.set(s.pitch, s.yaw, s.cantRollRad);

  const ramp = new THREE.Mesh(rampGeo, rampMat);
  const sleeve = new THREE.Mesh(capGeo, insulatorMat);
  sleeve.position.set(0, 0.22, 0);
  anchor.add(ramp, sleeve);
  group.add(anchor);
}

export function addThirdRailDeadZoneProps(
  root: THREE.Group,
  alignment: TrackAlignment,
  deadZones: readonly IThirdRailDeadZoneSpec[],
  maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>,
  registerCullable: CullableRegistrar,
): void {
  if (deadZones.length === 0) return;
  const postGeo = createCurvedSignPostGeometry();
  const housingGeo = new RoundedBoxGeometry(0.56, 0.56, 0.064, 3, 0.016);
  const faceGeo = new THREE.PlaneGeometry(0.5, 0.5);
  const entryRampGeo = createCollectorRampGeometry(true);
  const exitRampGeo = createCollectorRampGeometry(false);
  const sleeveGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.26, 16);
  sleeveGeo.rotateX(Math.PI / 2);

  const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.36, metalness: 0.55 });
  const rampMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.38, metalness: 0.35 });
  const insulatorMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.28, metalness: 0.18, emissive: 0x0369a1, emissiveIntensity: 0.3 });

  const warnTex = createSectionSignTexture('warn', maxAnisotropy);
  const startTex = createSectionSignTexture('start', maxAnisotropy);
  const endTex = createSectionSignTexture('end', maxAnisotropy);
  const createSignFaceMat = (tex: THREE.CanvasTexture): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: 0xffffff,
      emissiveIntensity: 0.22,
      roughness: 0.38,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
  const warnMat = createSignFaceMat(warnTex);
  const startMat = createSignFaceMat(startTex);
  const endMat = createSignFaceMat(endTex);

  disposables.push(
    postGeo, housingGeo, faceGeo, entryRampGeo, exitRampGeo, sleeveGeo,
    postMat, housingMat, rampMat, insulatorMat,
    warnTex, startTex, endTex, warnMat, startMat, endMat,
  );

  for (let i = 0; i < deadZones.length; i += 1) {
    const zone = deadZones[i];
    const zoneGroup = new THREE.Group();
    zoneGroup.name = `ThirdRailDeadZone_${zone.id}`;

    placeCollectorRamp(zoneGroup, alignment, zone.startM, entryRampGeo, sleeveGeo, rampMat, insulatorMat);
    placeCollectorRamp(zoneGroup, alignment, zone.endM, exitRampGeo, sleeveGeo, rampMat, insulatorMat);
    if (zone.startM >= 55) {
      placeSectionSign(zoneGroup, alignment, zone.startM - 55, postGeo, housingGeo, faceGeo, postMat, housingMat, warnMat);
    }
    placeSectionSign(zoneGroup, alignment, zone.startM - 2, postGeo, housingGeo, faceGeo, postMat, housingMat, startMat);
    placeSectionSign(zoneGroup, alignment, zone.endM + 2, postGeo, housingGeo, faceGeo, postMat, housingMat, endMat);

    root.add(zoneGroup);
    registerCullable(zone.startM - 70, zone.endM + 20, zoneGroup);
  }
}
