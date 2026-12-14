import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { ISimulationSnapshot, LanguageId } from '../../domain/types';
import type { IDisposableResource } from '../shared/baseTrainConsist';
import { buildCabClockManometerPod, type ICabClockManometerPod } from './cabClockManometerPod';
import { buildCabDoorHandleUnit } from './cabDoorHandleBuilder';
import { buildCabEquipmentCabinet3d, type ICabEquipmentCabinetRig } from './cabEquipmentCabinet3d';
import { paintETimetableTablet, type ETimetablePageMode } from './eTimetablePainter';

export interface ICabAccessoriesRig {
  readonly group: THREE.Group;
  readonly interactiveMeshes: readonly THREE.Mesh[];
  cycleTimetablePage(): void;
  update(snapshot: ISimulationSnapshot, dtSec: number, language: LanguageId): void;
  dispose(): void;
}

function createPerforatedVisorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(10, 14, 20, 0.88)';
  ctx.fillRect(0, 0, 64, 64);
  ctx.clearRect(4, 4, 4, 4);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      ctx.fillStyle = 'rgba(16, 22, 32, 0.45)';
      ctx.fillRect(x + 2, y + 2, 4, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildSunVisorUnit(disposables: IDisposableResource[]): {
  group: THREE.Group;
  curtain: THREE.Mesh;
  hitMesh: THREE.Mesh;
} {
  const group = new THREE.Group();
  group.position.set(0, 0.56, -0.92);
  const cassetteGeo = new RoundedBoxGeometry(1.42, 0.042, 0.052, 1, 0.008);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.45 });
  const visorTex = createPerforatedVisorTexture();
  const visorMat = new THREE.MeshStandardMaterial({
    map: visorTex, transparent: true, opacity: 0.78, roughness: 0.7, side: THREE.DoubleSide,
  });
  const curtainGeo = new THREE.PlaneGeometry(1.34, 0.34);
  const curtain = new THREE.Mesh(curtainGeo, visorMat);
  curtain.position.set(0, -0.02, 0.01);
  curtain.scale.y = 0.08;
  const barGeo = new RoundedBoxGeometry(1.36, 0.018, 0.024, 2, 0.004);
  const bar = new THREE.Mesh(barGeo, frameMat);
  bar.position.set(0, -0.17, 0);
  curtain.add(bar);
  const hitMesh = new THREE.Mesh(new RoundedBoxGeometry(1.38, 0.14, 0.1, 1, 0.01), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  hitMesh.position.set(0, -0.05, 0.02);
  hitMesh.userData.cabControlId = 'sun_visor';
  group.add(new THREE.Mesh(cassetteGeo, frameMat), curtain, hitMesh);
  disposables.push(cassetteGeo, frameMat, visorTex, visorMat, curtainGeo, barGeo, hitMesh.geometry, hitMesh.material as THREE.Material);
  return { group, curtain, hitMesh };
}

function buildTabletUnit(maxAnisotropy: number, disposables: IDisposableResource[]): {
  group: THREE.Group;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  hitMesh: THREE.Mesh;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  const group = new THREE.Group();
  group.position.set(0.66, 0.04, -0.82);
  group.rotation.set(-0.08, -0.44, 0);
  const armGeo = new THREE.CylinderGeometry(0.012, 0.014, 0.24, 8);
  armGeo.rotateZ(Math.PI / 2);
  const armMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.72 });
  const arm = new THREE.Mesh(armGeo, armMat);
  arm.position.set(0.14, -0.02, -0.05);
  const bodyGeo = new RoundedBoxGeometry(0.24, 0.3, 0.02, 2, 0.008);
  const screenGeo = new THREE.PlaneGeometry(0.214, 0.268);
  const screenMat = new THREE.MeshStandardMaterial({ map: tex, color: 0xffffff, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.9, metalness: 0.02 });
  const screen = new THREE.Mesh(screenGeo, screenMat);
  screen.position.z = 0.011;
  const hitMesh = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.32, 0.06, 1, 0.01), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  hitMesh.userData.cabControlId = 'e_timetable';
  group.add(arm, new THREE.Mesh(bodyGeo, armMat), screen, hitMesh);
  disposables.push(tex, armGeo, armMat, bodyGeo, screenGeo, screenMat, hitMesh.geometry, hitMesh.material as THREE.Material);
  return { group, ctx, tex, hitMesh };
}

function buildDomeLightPod(disposables: IDisposableResource[]): {
  group: THREE.Group;
  bulbMat: THREE.MeshStandardMaterial;
  domeLight: THREE.PointLight;
  hitMesh: THREE.Mesh;
} {
  const group = new THREE.Group();
  group.position.set(-0.26, 0.56, -0.78);
  const housingGeo = new RoundedBoxGeometry(0.16, 0.036, 0.1, 1, 0.008);
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.4 });
  const lensGeo = new RoundedBoxGeometry(0.12, 0.012, 0.068, 2, 0.003);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.08, roughness: 0.2 });
  const lens = new THREE.Mesh(lensGeo, bulbMat);
  lens.position.y = -0.018;
  const domeLight = new THREE.PointLight(0xfff1d6, 0, 2.2, 1.8);
  domeLight.position.set(0, -0.08, 0.08);
  const hitMesh = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.09, 0.14, 1, 0.01), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  hitMesh.userData.cabControlId = 'cab_light';
  group.add(new THREE.Mesh(housingGeo, housingMat), lens, domeLight, hitMesh);
  disposables.push(housingGeo, housingMat, lensGeo, bulbMat, hitMesh.geometry, hitMesh.material as THREE.Material);
  return { group, bulbMat, domeLight, hitMesh };
}

class CabAccessoriesRig implements ICabAccessoriesRig {
  public readonly group = new THREE.Group();
  public readonly interactiveMeshes: readonly THREE.Mesh[];
  private readonly disposables: IDisposableResource[] = [];
  private readonly visorCurtain: THREE.Mesh;
  private readonly tabletCtx: CanvasRenderingContext2D;
  private readonly tabletTex: THREE.CanvasTexture;
  private readonly domeBulbMat: THREE.MeshStandardMaterial;
  private readonly domeLight: THREE.PointLight;
  private readonly equipmentCabinet: ICabEquipmentCabinetRig;
  private readonly clockManometerPod: ICabClockManometerPod;
  private tabletPage: ETimetablePageMode = 'full';
  private visorDeploy = 0;
  private accumSec = 1;
  private lastRenderKey = '';

  public constructor(maxAnisotropy: number) {
    this.group.name = 'SharedCabAccessoriesRig';
    const visor = buildSunVisorUnit(this.disposables);
    const tablet = buildTabletUnit(maxAnisotropy, this.disposables);
    const dome = buildDomeLightPod(this.disposables);
    const doorHandle = buildCabDoorHandleUnit(this.disposables);
    this.equipmentCabinet = buildCabEquipmentCabinet3d(maxAnisotropy, this.disposables);
    this.clockManometerPod = buildCabClockManometerPod(maxAnisotropy, this.disposables);
    this.visorCurtain = visor.curtain;
    this.tabletCtx = tablet.ctx;
    this.tabletTex = tablet.tex;
    this.domeBulbMat = dome.bulbMat;
    this.domeLight = dome.domeLight;
    this.interactiveMeshes = [
      visor.hitMesh,
      tablet.hitMesh,
      dome.hitMesh,
      doorHandle.hitMesh,
      ...this.equipmentCabinet.interactiveMeshes,
    ];
    this.group.add(visor.group, tablet.group, dome.group, doorHandle.group, this.equipmentCabinet.group, this.clockManometerPod.group);
  }

  public cycleTimetablePage(): void {
    this.tabletPage = this.tabletPage === 'full' ? 'mini' : this.tabletPage === 'mini' ? 'wtp' : 'full';
    this.accumSec = 1;
    this.lastRenderKey = '';
  }

  public update(snapshot: ISimulationSnapshot, dtSec: number, language: LanguageId): void {
    const isCab = snapshot.cameraMode === 'cab';
    this.group.visible = isCab;
    if (!isCab) return;
    this.equipmentCabinet.update(snapshot, dtSec);
    this.clockManometerPod.update(snapshot, dtSec);
    this.visorDeploy = THREE.MathUtils.damp(this.visorDeploy, snapshot.sunVisorDown ? 1 : 0, 10, Math.max(0.008, dtSec));
    const scaleY = 0.08 + this.visorDeploy * 0.92;
    this.visorCurtain.scale.y = scaleY;
    this.visorCurtain.position.y = -0.17 * scaleY;
    const domeTarget = snapshot.cabLightOn ? 0.52 : 0;
    this.domeLight.intensity = THREE.MathUtils.damp(this.domeLight.intensity, domeTarget, 12, Math.max(0.008, dtSec));
    this.domeBulbMat.emissiveIntensity = snapshot.cabLightOn ? 0.6 : 0.08;
    this.accumSec += Math.max(0.01, dtSec);
    if (this.accumSec < 0.25) return;
    this.accumSec = 0;
    const renderKey = [
      language,
      this.tabletPage,
      snapshot.line.id,
      snapshot.trainModel.id,
      Math.floor(snapshot.schedule.currentClockSec),
      Math.round(snapshot.schedule.deviationSec),
      snapshot.currentStation.stationIndex,
      Math.round(snapshot.currentStation.distanceToTargetM),
      Math.round(snapshot.kinematics.speedKmh),
      Math.round(snapshot.speedLimitKmh),
      snapshot.doorState,
      snapshot.schedule.earlyDeparturesCount ?? 0,
      snapshot.trackworkZones.length,
      snapshot.wtpLive?.status ?? 'off',
      snapshot.wtpLive?.warsawMinuteOfDay ?? 0,
    ].join('|');
    if (renderKey === this.lastRenderKey) return;
    this.lastRenderKey = renderKey;
    paintETimetableTablet(this.tabletCtx, snapshot, language, this.tabletPage);
    this.tabletTex.needsUpdate = true;
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}

export function buildCabAccessoriesRig(maxAnisotropy: number): ICabAccessoriesRig {
  return new CabAccessoriesRig(maxAnisotropy);
}
