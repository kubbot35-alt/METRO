import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { computeCabLampStates, type CabControlId } from '../../domain/cabControlsCatalog';
import type { ISimulationSnapshot } from '../../domain/types';

export interface IColdDarkSwitchPanelRig {
  readonly interactiveMeshes: readonly THREE.Mesh[];
  update(snapshot: ISimulationSnapshot, elapsedSec: number, dtSec?: number): void;
}

interface IColdDarkSwitchEntry {
  readonly id: CabControlId;
  readonly togglePivot: THREE.Group;
  readonly ledMat: THREE.MeshStandardMaterial;
}

const COLD_DARK_SWITCH_IDS: readonly CabControlId[] = [
  'cd_battery',
  'cd_third_rail',
  'cd_brake_test',
  'cd_reverser_sip',
];

function createPanelLabelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0a0f18';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ROZRUCH / STARTUP', 128, 13);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 13px "JetBrains Mono", monospace';
  ['1:BAT', '2:750V', '3:HAM', '4:SIP'].forEach((lbl, idx) => {
    ctx.fillText(lbl, 34 + idx * 62, 56);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

function createToggleSwitch(
  id: CabControlId,
  localX: number,
  metalMat: THREE.MeshStandardMaterial,
  hitMat: THREE.MeshBasicMaterial,
  disposables: Array<{ dispose(): void }>,
): { group: THREE.Group; entry: IColdDarkSwitchEntry; hitMesh: THREE.Mesh } {
  const group = new THREE.Group();
  group.position.set(localX, 0.012, -0.008);
  const togglePivot = new THREE.Group();
  const nutGeo = new THREE.CylinderGeometry(0.0085, 0.0095, 0.006, 12);
  const stalkGeo = new THREE.CylinderGeometry(0.0042, 0.0052, 0.028, 12);
  const tipGeo = new THREE.SphereGeometry(0.0072, 12, 10);
  const ledGeo = new THREE.SphereGeometry(0.0058, 12, 10);
  const hitGeo = new THREE.BoxGeometry(0.068, 0.068, 0.068);
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x1e293b, emissiveIntensity: 0.2, roughness: 0.25 });
  disposables.push(nutGeo, stalkGeo, tipGeo, ledGeo, hitGeo, ledMat);

  const nut = new THREE.Mesh(nutGeo, metalMat);
  nut.position.y = 0.002;
  const stalk = new THREE.Mesh(stalkGeo, metalMat);
  stalk.position.y = 0.014;
  const tip = new THREE.Mesh(tipGeo, metalMat);
  tip.position.y = 0.028;
  togglePivot.add(stalk, tip);
  togglePivot.rotation.x = 0.42;

  const led = new THREE.Mesh(ledGeo, ledMat);
  led.position.set(0, 0.006, -0.02);
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.y = 0.02;
  hitMesh.userData.cabControlId = id;
  group.add(nut, togglePivot, led, hitMesh);
  return { group, entry: { id, togglePivot, ledMat }, hitMesh };
}

export function attachColdDarkSwitchPanel(
  root: THREE.Group,
  anchorY: number,
  anchorZ: number,
  disposables: Array<{ dispose(): void }>,
): IColdDarkSwitchPanelRig {
  const panelGroup = new THREE.Group();
  panelGroup.name = 'ColdDarkStartupSwitchPanel';
  panelGroup.position.set(0.49, anchorY + 0.016, anchorZ + 0.072);
  panelGroup.rotation.set(0.32, -0.22, 0);

  const housingGeo = new RoundedBoxGeometry(0.306, 0.022, 0.086, 3, 0.006);
  const plateGeo = new THREE.PlaneGeometry(0.285, 0.072);
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f1520, roughness: 0.52, metalness: 0.56 });
  const labelTex = createPanelLabelTexture();
  const plateMat = new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.45, metalness: 0.2 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ef, roughness: 0.24, metalness: 0.88 });
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  disposables.push(housingGeo, plateGeo, housingMat, labelTex, plateMat, metalMat, hitMat);

  const plate = new THREE.Mesh(plateGeo, plateMat);
  plate.rotation.x = -Math.PI / 2;
  plate.position.y = 0.012;
  panelGroup.add(new THREE.Mesh(housingGeo, housingMat), plate);

  const entries: IColdDarkSwitchEntry[] = [];
  const interactiveMeshes: THREE.Mesh[] = [];
  COLD_DARK_SWITCH_IDS.forEach((id, idx) => {
    const built = createToggleSwitch(id, -0.112 + idx * 0.075, metalMat, hitMat, disposables);
    panelGroup.add(built.group);
    entries.push(built.entry);
    interactiveMeshes.push(built.hitMesh);
  });
  root.add(panelGroup);

  return {
    interactiveMeshes,
    update(snapshot: ISimulationSnapshot, elapsedSec: number, dtSec = 0.016): void {
      const safeDt = Math.max(0.001, Math.min(dtSec, 0.1));
      const states = computeCabLampStates(snapshot, elapsedSec);
      for (let i = 0; i < entries.length; i += 1) {
        const entry = entries[i];
        const st = states[entry.id];
        entry.ledMat.emissive.setHex(st.emissiveHex);
        entry.ledMat.emissiveIntensity = THREE.MathUtils.damp(entry.ledMat.emissiveIntensity, st.intensity, 18, safeDt);
        const targetAngle = st.active ? -0.46 : 0.46;
        entry.togglePivot.rotation.x = THREE.MathUtils.damp(entry.togglePivot.rotation.x, targetAngle, 16, safeDt);
      }
    },
  };
}
