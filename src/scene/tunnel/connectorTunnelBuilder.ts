import * as THREE from 'three';
import { resolveConnectorZoneSpan } from '../../domain/connectorRouteSpec';
import type { TrackAlignment } from '../../domain/trackAlignment';
import type { IStationSpec } from '../../domain/types';

type RegisterCullableFn = (startM: number, endM: number, object: THREE.Object3D) => void;
type DisposableList = Array<{ dispose(): void }>;

interface IConnectorMaterials {
  readonly ribGeo: THREE.BoxGeometry;
  readonly ribMat: THREE.MeshStandardMaterial;
  readonly panelGeo: THREE.BoxGeometry;
  readonly panelMat: THREE.MeshStandardMaterial;
  readonly lampGeo: THREE.BoxGeometry;
  readonly lampMat: THREE.MeshStandardMaterial;
}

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

function createDwarfSignalLenses(code: 'Ms1' | 'Ms2', disposables: DisposableList): readonly THREE.Mesh[] {
  const lensGeo = new THREE.CircleGeometry(0.09, 16);
  const blueMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    emissive: 0x2563eb,
    emissiveIntensity: code === 'Ms1' ? 1.35 : 0.2,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe2e8f0,
    emissiveIntensity: code === 'Ms2' ? 1.35 : 0.18,
  });
  const topLens = new THREE.Mesh(lensGeo, blueMat);
  topLens.position.set(0, 0.56, 0.185);
  const bottomLens = new THREE.Mesh(lensGeo, whiteMat);
  bottomLens.position.set(0, 0.32, 0.185);
  disposables.push(lensGeo, blueMat, whiteMat);
  return [topLens, bottomLens];
}

function buildDwarfShuntingSignal(
  code: 'Ms1' | 'Ms2',
  subtitle: string,
  maxAnisotropy: number,
  disposables: DisposableList,
): THREE.Group {
  const group = new THREE.Group();
  const housingGeo = new THREE.BoxGeometry(0.42, 0.72, 0.36);
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.75, metalness: 0.35 });
  const housing = new THREE.Mesh(housingGeo, housingMat);
  housing.position.y = 0.42;

  const [topLens, bottomLens] = createDwarfSignalLenses(code, disposables);
  const plaqueTex = createShuntingPlaqueTexture(code, subtitle, maxAnisotropy);
  const plaqueGeo = new THREE.PlaneGeometry(0.48, 0.24);
  const plaqueMat = new THREE.MeshBasicMaterial({ map: plaqueTex });
  const plaque = new THREE.Mesh(plaqueGeo, plaqueMat);
  plaque.position.set(0, 0.92, 0.08);

  group.add(housing, topLens, bottomLens, plaque);
  disposables.push(housingGeo, housingMat, plaqueTex, plaqueGeo, plaqueMat);
  return group;
}

function createConnectorMaterials(disposables: DisposableList): IConnectorMaterials {
  const ribGeo = new THREE.BoxGeometry(4.6, 4.4, 0.38);
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x1c2128, roughness: 0.92, metalness: 0.18 });
  const panelGeo = new THREE.BoxGeometry(0.18, 4.2, 16.4);
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x14181f, roughness: 0.95, metalness: 0.08 });
  const lampGeo = new THREE.BoxGeometry(0.18, 0.12, 0.95);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.55 });
  disposables.push(ribGeo, ribMat, panelGeo, panelMat, lampGeo, lampMat);
  return { ribGeo, ribMat, panelGeo, panelMat, lampGeo, lampMat };
}

function buildConnectorFrameSegment(
  alignment: TrackAlignment,
  distanceM: number,
  mats: IConnectorMaterials,
): THREE.Group {
  const sample = alignment.sample(distanceM);
  const frame = new THREE.Group();
  frame.position.set(sample.x, sample.y + 2.1, sample.z);
  frame.rotation.y = sample.yaw;
  frame.rotation.z = sample.cantRollRad;

  const wallL = new THREE.Mesh(mats.ribGeo, mats.ribMat);
  wallL.scale.set(0.09, 1, 1);
  wallL.position.set(-2.22, 0, 0);
  const wallR = new THREE.Mesh(mats.ribGeo, mats.ribMat);
  wallR.scale.set(0.09, 1, 1);
  wallR.position.set(2.22, 0, 0);
  const ceiling = new THREE.Mesh(mats.ribGeo, mats.ribMat);
  ceiling.scale.set(1.02, 0.1, 1);
  ceiling.position.set(0, 2.15, 0);
  const sideShellL = new THREE.Mesh(mats.panelGeo, mats.panelMat);
  sideShellL.position.set(-2.32, 0, 0);
  const lamp = new THREE.Mesh(mats.lampGeo, mats.lampMat);
  lamp.position.set(-2.05, 1.45, 0);
  frame.add(wallL, wallR, ceiling, sideShellL, lamp);
  return frame;
}

function placeShuntingSignal(
  group: THREE.Group,
  alignment: TrackAlignment,
  distanceM: number,
  lateralM: number,
  code: 'Ms1' | 'Ms2',
  subtitle: string,
  maxAnisotropy: number,
  disposables: DisposableList,
): void {
  const sample = alignment.sample(distanceM);
  const pt = alignment.toWorldPoint(distanceM, lateralM, 0.05);
  const signal = buildDwarfShuntingSignal(code, subtitle, maxAnisotropy, disposables);
  signal.position.set(pt.x, pt.y, pt.z);
  signal.rotation.y = sample.yaw;
  group.add(signal);
}

export function addConnectorTunnelDetails(
  root: THREE.Group,
  alignment: TrackAlignment,
  stations: readonly IStationSpec[],
  maxAnisotropy: number,
  disposables: DisposableList,
  register: RegisterCullableFn,
): void {
  const span = resolveConnectorZoneSpan(alignment.lineId, stations);
  if (!span) {
    return;
  }
  const group = new THREE.Group();
  group.name = 'M1M2TechnicalConnectorTunnel';
  const mats = createConnectorMaterials(disposables);
  for (let s = span.startM; s <= span.endM; s += 16) {
    group.add(buildConnectorFrameSegment(alignment, s, mats));
  }
  const midDist = (span.startM + span.endM) * 0.5;
  placeShuntingSignal(group, alignment, span.startM - 6, 1.95, 'Ms2', 'M1→M2 20 km/h', maxAnisotropy, disposables);
  placeShuntingSignal(group, alignment, midDist, -1.92, 'Ms1', 'ŁĄCZNICA TECH.', maxAnisotropy, disposables);
  placeShuntingSignal(group, alignment, span.endM - 6, 1.95, 'Ms2', 'WŁĄCZENIE M2', maxAnisotropy, disposables);
  root.add(group);
  register(span.startM - 40, span.endM + 40, group);
}
