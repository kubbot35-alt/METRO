import * as THREE from 'three';
import { resolveConnectorZoneSpan } from '../../domain/connectorRouteSpec';
import type { TrackAlignment } from '../../domain/trackAlignment';
import type { IStationSpec } from '../../domain/types';

type RegisterCullableFn = (startM: number, endM: number, object: THREE.Object3D) => void;

function createShuntingPlaqueTexture(code: string, subtitle: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 120);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 42px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(code, 128, 56);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(subtitle, 128, 98);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildDwarfShuntingSignal(
  code: 'Ms1' | 'Ms2',
  subtitle: string,
  maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>,
): THREE.Group {
  const group = new THREE.Group();
  const housingGeo = new THREE.BoxGeometry(0.42, 0.72, 0.36);
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.75, metalness: 0.35 });
  const housing = new THREE.Mesh(housingGeo, housingMat);
  housing.position.y = 0.42;

  const lensGeo = new THREE.CircleGeometry(0.088, 16);
  const blueMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    emissive: 0x2563eb,
    emissiveIntensity: code === 'Ms1' ? 2.8 : 0.35,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe2e8f0,
    emissiveIntensity: code === 'Ms2' ? 3.2 : 0.25,
  });
  const topLens = new THREE.Mesh(lensGeo, blueMat);
  topLens.position.set(0, 0.56, 0.185);
  const bottomLens = new THREE.Mesh(lensGeo, whiteMat);
  bottomLens.position.set(0, 0.32, 0.185);

  const plaqueTex = createShuntingPlaqueTexture(code, subtitle, maxAnisotropy);
  const plaqueGeo = new THREE.PlaneGeometry(0.46, 0.23);
  const plaqueMat = new THREE.MeshBasicMaterial({ map: plaqueTex });
  const plaque = new THREE.Mesh(plaqueGeo, plaqueMat);
  plaque.position.set(0, 0.92, 0.08);

  group.add(housing, topLens, bottomLens, plaque);
  disposables.push(housingGeo, housingMat, lensGeo, blueMat, whiteMat, plaqueTex, plaqueGeo, plaqueMat);
  return group;
}

export function addConnectorTunnelDetails(
  root: THREE.Group,
  alignment: TrackAlignment,
  stations: readonly IStationSpec[],
  maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>,
  register: RegisterCullableFn,
): void {
  const span = resolveConnectorZoneSpan(alignment.lineId, stations);
  if (!span) {
    return;
  }
  const group = new THREE.Group();
  group.name = 'M1M2TechnicalConnectorTunnel';

  const ribGeo = new THREE.BoxGeometry(4.6, 4.4, 0.38);
  const ribMat = new THREE.MeshStandardMaterial({
    color: 0x1c2128,
    roughness: 0.92,
    metalness: 0.18,
  });
  const lampGeo = new THREE.BoxGeometry(0.18, 0.12, 0.95);
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.9,
  });
  disposables.push(ribGeo, ribMat, lampGeo, lampMat);

  for (let s = span.startM; s <= span.endM; s += 16) {
    const sample = alignment.sample(s);
    const frame = new THREE.Group();
    frame.position.set(sample.x, sample.y + 2.1, sample.z);
    frame.rotation.y = sample.yaw;
    frame.rotation.z = sample.cantRollRad;

    const wallL = new THREE.Mesh(ribGeo, ribMat);
    wallL.scale.set(0.09, 1, 1);
    wallL.position.set(-2.22, 0, 0);
    const wallR = new THREE.Mesh(ribGeo, ribMat);
    wallR.scale.set(0.09, 1, 1);
    wallR.position.set(2.22, 0, 0);
    const ceiling = new THREE.Mesh(ribGeo, ribMat);
    ceiling.scale.set(1.02, 0.1, 1);
    ceiling.position.set(0, 2.15, 0);
    const lamp = new THREE.Mesh(lampGeo, lampMat);
    lamp.position.set(-2.05, 1.45, 0);

    frame.add(wallL, wallR, ceiling, lamp);
    group.add(frame);
  }

  const entrySample = alignment.sample(span.startM - 6);
  const entryPt = alignment.toWorldPoint(span.startM - 6, 1.95, 0.05);
  const entrySignal = buildDwarfShuntingSignal('Ms2', 'M1→M2 20 km/h', maxAnisotropy, disposables);
  entrySignal.position.set(entryPt.x, entryPt.y, entryPt.z);
  entrySignal.rotation.y = entrySample.yaw;

  const midDist = (span.startM + span.endM) * 0.5;
  const midSample = alignment.sample(midDist);
  const midPt = alignment.toWorldPoint(midDist, -1.92, 0.05);
  const midSignal = buildDwarfShuntingSignal('Ms1', 'ŁĄCZNICA TECH.', maxAnisotropy, disposables);
  midSignal.position.set(midPt.x, midPt.y, midPt.z);
  midSignal.rotation.y = midSample.yaw;

  const exitSample = alignment.sample(span.endM - 6);
  const exitPt = alignment.toWorldPoint(span.endM - 6, 1.95, 0.05);
  const exitSignal = buildDwarfShuntingSignal('Ms2', 'WŁĄCZENIE M2', maxAnisotropy, disposables);
  exitSignal.position.set(exitPt.x, exitPt.y, exitPt.z);
  exitSignal.rotation.y = exitSample.yaw;

  group.add(entrySignal, midSignal, exitSignal);
  root.add(group);
  register(span.startM - 40, span.endM + 40, group);
}
