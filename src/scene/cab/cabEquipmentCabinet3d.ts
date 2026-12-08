import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { MCB_BREAKER_CATALOG, type McbCircuitId } from '../../domain/equipmentCabinetSystem';
import type { ISimulationSnapshot } from '../../domain/types';
import type { IDisposableResource } from '../shared/baseTrainConsist';

export interface ICabEquipmentCabinetRig {
  readonly group: THREE.Group;
  readonly interactiveMeshes: readonly THREE.Mesh[];
  update(snapshot: ISimulationSnapshot, dtSec: number): void;
}

interface IMcb3dUnit {
  readonly id: McbCircuitId;
  readonly leverPivot: THREE.Group;
  readonly statusMat: THREE.MeshStandardMaterial;
  currentAngleRad: number;
}

const SHORT_LABELS: Readonly<Record<McbCircuitId, { code: string; top: string; sub: string }>> = {
  mcb_traction: { code: 'MCB-1', top: 'TRAKCJA / IGBT', sub: 'TRACTION DRIVE' },
  mcb_doors: { code: 'MCB-2', top: 'STER. DRZWI', sub: 'DOOR CONTROL' },
  mcb_compressor: { code: 'MCB-3', top: 'SPRĘŻARKA 5 BAR', sub: 'COMPRESSOR' },
  mcb_lighting: { code: 'MCB-4', top: 'OŚWIETL. SKŁADU', sub: 'SALOON LIGHTS' },
  mcb_sop2_radio: { code: 'MCB-5', top: 'SOP-2 / RADIO', sub: 'ATP & CAB RADIO' },
  mcb_hvac: { code: 'MCB-6', top: 'KLIMATYZACJA', sub: 'HVAC CLIMATE' },
};

function createCabinetFaceplateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 500, 372);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(10, 10, 492, 44);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 16px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SZAFA APARATUROWA · MCB CIRCUIT BREAKERS [7]', 256, 37);

  MCB_BREAKER_CATALOG.forEach((spec, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const cx = 96 + col * 160;
    const cy = 128 + row * 152;
    const info = SHORT_LABELS[spec.id];
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 68, cy - 60, 136, 136);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 14px "JetBrains Mono", monospace';
    ctx.fillText(info.code, cx, cy - 40);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.fillText(info.top, cx, cy + 52);
    ctx.fillStyle = '#64748b';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText(info.sub, cx, cy + 67);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function buildCabEquipmentCabinet3d(
  maxAnisotropy: number,
  disposables: IDisposableResource[],
): ICabEquipmentCabinetRig {
  const group = new THREE.Group();
  group.name = 'CabEquipmentCabinet3D';
  group.position.set(0.76, 0.04, -0.38);
  group.rotation.set(0, -1.107, 0);

  const outerGeo = new RoundedBoxGeometry(0.49, 0.37, 0.036, 3, 0.012);
  const innerGeo = new RoundedBoxGeometry(0.46, 0.34, 0.042, 3, 0.01);
  const plateGeo = new THREE.PlaneGeometry(0.445, 0.325);
  const outerMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.72 });
  const innerMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.48, metalness: 0.55 });
  const faceTex = createCabinetFaceplateTexture(maxAnisotropy);
  const plateMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    emissiveMap: faceTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.32,
    roughness: 0.4,
    metalness: 0.2,
  });
  const plateMesh = new THREE.Mesh(plateGeo, plateMat);
  plateMesh.position.z = 0.022;
  group.add(new THREE.Mesh(outerGeo, outerMat), new THREE.Mesh(innerGeo, innerMat), plateMesh);
  disposables.push(outerGeo, innerGeo, plateGeo, outerMat, innerMat, faceTex, plateMat);

  const { units, interactiveMeshes } = buildMcbBreakerUnits(group, disposables);

  return {
    group,
    interactiveMeshes,
    update(snapshot: ISimulationSnapshot, dtSec: number): void {
      const breakers = snapshot.equipmentCabinet?.breakers ?? [];
      const dt = Math.max(0.008, Math.min(0.1, dtSec));
      const pulse = Math.sin(snapshot.elapsedTimeSec * 11) > 0;
      for (let i = 0; i < units.length; i += 1) {
        const unit = units[i];
        const st = breakers.find((b) => b.id === unit.id);
        const isOn = st ? st.on : true;
        const tripped = st ? st.trippedByFault : false;
        const targetAngle = isOn ? -0.52 : 0.52;
        unit.currentAngleRad = THREE.MathUtils.damp(unit.currentAngleRad, targetAngle, 18, dt);
        unit.leverPivot.rotation.x = unit.currentAngleRad;
        if (isOn) {
          unit.statusMat.color.setHex(0x22c55e);
          unit.statusMat.emissive.setHex(0x22c55e);
          unit.statusMat.emissiveIntensity = 0.95;
        } else if (tripped) {
          unit.statusMat.color.setHex(0xef4444);
          unit.statusMat.emissive.setHex(0xef4444);
          unit.statusMat.emissiveIntensity = pulse ? 1.8 : 0.35;
        } else {
          unit.statusMat.color.setHex(0xf59e0b);
          unit.statusMat.emissive.setHex(0xf59e0b);
          unit.statusMat.emissiveIntensity = 0.75;
        }
      }
    },
  };
}

function buildMcbBreakerUnits(
  cabinetGroup: THREE.Group,
  disposables: IDisposableResource[],
): { units: IMcb3dUnit[]; interactiveMeshes: THREE.Mesh[] } {
  const bodyGeo = new RoundedBoxGeometry(0.082, 0.072, 0.024, 2, 0.005);
  const windowGeo = new RoundedBoxGeometry(0.044, 0.014, 0.008, 2, 0.002);
  const barrelGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.036, 14);
  barrelGeo.rotateZ(Math.PI / 2);
  const paddleGeo = new RoundedBoxGeometry(0.028, 0.03, 0.014, 2, 0.004);
  const gripGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.034, 14);
  gripGeo.rotateZ(Math.PI / 2);
  const hitGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.06, 12);
  hitGeo.rotateX(Math.PI / 2);

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.35 });
  const leverMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.28, metalness: 0.45 });
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  disposables.push(bodyGeo, windowGeo, barrelGeo, paddleGeo, gripGeo, hitGeo, bodyMat, leverMat, hitMat);

  const units: IMcb3dUnit[] = [];
  const interactiveMeshes: THREE.Mesh[] = [];

  MCB_BREAKER_CATALOG.forEach((spec, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const localX = -0.138 + col * 0.138;
    const localY = 0.05 - row * 0.132;

    const unitGroup = new THREE.Group();
    unitGroup.position.set(localX, localY, 0.031);

    const statusMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 0.95,
      roughness: 0.25,
    });
    disposables.push(statusMat);

    const statusWindow = new THREE.Mesh(windowGeo, statusMat);
    statusWindow.position.set(0, 0.02, 0.011);

    const leverPivot = new THREE.Group();
    leverPivot.position.set(0, -0.006, 0.012);
    const barrel = new THREE.Mesh(barrelGeo, bodyMat);
    const paddle = new THREE.Mesh(paddleGeo, leverMat);
    paddle.position.set(0, 0, 0.014);
    const grip = new THREE.Mesh(gripGeo, leverMat);
    grip.position.set(0, 0, 0.024);
    leverPivot.add(barrel, paddle, grip);
    leverPivot.rotation.x = -0.52;

    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.set(0, 0, 0.02);
    hitMesh.userData.mcbCircuitId = spec.id;

    unitGroup.add(new THREE.Mesh(bodyGeo, bodyMat), statusWindow, leverPivot, hitMesh);
    cabinetGroup.add(unitGroup);
    units.push({ id: spec.id, leverPivot, statusMat, currentAngleRad: -0.52 });
    interactiveMeshes.push(hitMesh);
  });

  return { units, interactiveMeshes };
}
