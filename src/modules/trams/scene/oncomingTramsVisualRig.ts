import * as THREE from 'three';
import {
  createInitialOncomingTramFleet,
  sampleOncomingTramSectionPoses,
  stepOncomingTramFleet,
  type IOncomingTramUnit,
} from '../physics/oncomingTramFleetLogic';
import type { TramLineId, TramVehicleId } from '../routes/tramRouteTypes';
import { createRoundedPanelGeometry, registerTramVram } from '../vehicles/tramVehicleAssets';

export interface IOncomingTramsVisualRig {
  readonly group: THREE.Group;
  update(lineId: TramLineId, dtSec: number, isNight: boolean): void;
}

interface IOncomingTramVisualSlot {
  readonly vehicleId: TramVehicleId;
  readonly root: THREE.Group;
  readonly sections: readonly THREE.Group[];
}

interface IOncomingSharedMaterials {
  readonly yellowMat: THREE.MeshStandardMaterial;
  readonly redMat: THREE.MeshStandardMaterial;
  readonly darkRoofMat: THREE.MeshStandardMaterial;
  readonly warsolinoSilverMat: THREE.MeshStandardMaterial;
  readonly glassMat: THREE.MeshStandardMaterial;
  readonly bogieMat: THREE.MeshStandardMaterial;
  readonly pantoMat: THREE.MeshStandardMaterial;
  readonly headlightMat: THREE.MeshStandardMaterial;
  readonly taillightMat: THREE.MeshStandardMaterial;
  readonly ledSignMat: THREE.MeshStandardMaterial;
}

function createSharedMaterials(): IOncomingSharedMaterials {
  const reg = <T extends THREE.Material>(m: T, k: string): T => registerTramVram(m, 'material', k);
  return {
    yellowMat: reg(new THREE.MeshStandardMaterial({ color: 0xf4c41c, roughness: 0.32, metalness: 0.14 }), 'ai-t-yel'),
    redMat: reg(new THREE.MeshStandardMaterial({ color: 0xc81e2b, roughness: 0.36, metalness: 0.14 }), 'ai-t-red'),
    darkRoofMat: reg(new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.56, metalness: 0.34 }), 'ai-t-roof'),
    warsolinoSilverMat: reg(new THREE.MeshStandardMaterial({ color: 0xd9e1ea, roughness: 0.28, metalness: 0.38 }), 'ai-t-sil'),
    glassMat: reg(new THREE.MeshStandardMaterial({ color: 0x0b1526, roughness: 0.12, metalness: 0.72 }), 'ai-t-gls'),
    bogieMat: reg(new THREE.MeshStandardMaterial({ color: 0x1a1f28, roughness: 0.76, metalness: 0.44 }), 'ai-t-bog'),
    pantoMat: reg(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.38, metalness: 0.62 }), 'ai-t-pan'),
    headlightMat: reg(new THREE.MeshStandardMaterial({ color: 0xfff8e1, emissive: 0xfff2cc, emissiveIntensity: 2.2 }), 'ai-t-hl'),
    taillightMat: reg(new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xef4444, emissiveIntensity: 1.5 }), 'ai-t-tl'),
    ledSignMat: reg(new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.85 }), 'ai-t-led'),
  };
}

function addPantographAssembly(parent: THREE.Group, mats: IOncomingSharedMaterials): void {
  const lower = new THREE.Mesh(createRoundedPanelGeometry(0.1, 0.08, 1.45, 0.01, 0.004), mats.pantoMat);
  lower.position.set(0, 3.85, 0.25);
  lower.rotation.x = 0.62;
  const upper = new THREE.Mesh(createRoundedPanelGeometry(0.1, 0.07, 1.55, 0.01, 0.004), mats.pantoMat);
  upper.position.set(0, 4.78, 0.15);
  upper.rotation.x = -0.62;
  const collector = new THREE.Mesh(createRoundedPanelGeometry(1.55, 0.07, 0.14, 0.01, 0.004), mats.bogieMat);
  collector.position.set(0, 5.26, -0.35);
  parent.add(lower, upper, collector);
}

function addSectionEndLights(
  parent: THREE.Group,
  lenM: number,
  isFront: boolean,
  isRear: boolean,
  mats: IOncomingSharedMaterials,
): void {
  const halfZ = lenM * 0.5;
  if (isFront) {
    const hlGeo = createRoundedPanelGeometry(0.28, 0.16, 0.08, 0.02, 0.006);
    for (const sx of [-0.76, 0.76] as const) {
      const hl = new THREE.Mesh(hlGeo, mats.headlightMat);
      hl.position.set(sx, 0.92, -halfZ - 0.03);
      parent.add(hl);
    }
    const led = new THREE.Mesh(createRoundedPanelGeometry(1.42, 0.24, 0.06, 0.02, 0.005), mats.ledSignMat);
    led.position.set(0, 2.86, -halfZ - 0.02);
    parent.add(led);
  }
  if (isRear) {
    const tlGeo = createRoundedPanelGeometry(0.26, 0.14, 0.08, 0.02, 0.006);
    for (const sx of [-0.78, 0.78] as const) {
      const tl = new THREE.Mesh(tlGeo, mats.taillightMat);
      tl.position.set(sx, 0.96, halfZ + 0.03);
      parent.add(tl);
    }
  }
}

function buildOncomingSection(
  vehicleId: TramVehicleId,
  secIdx: number,
  totalSec: number,
  mats: IOncomingSharedMaterials,
): THREE.Group {
  const g = new THREE.Group();
  const is105 = vehicleId === 'konstal_105na';
  const isWarsolino = vehicleId === 'hyundai_140n_warsolino';
  const lenM = is105 ? 12.8 : isWarsolino ? 6.05 : 5.45;
  const bodyMat = isWarsolino ? mats.warsolinoSilverMat : mats.yellowMat;

  const hull = new THREE.Mesh(createRoundedPanelGeometry(2.38, 2.68, lenM, 0.08, 0.02), bodyMat);
  hull.position.y = 1.72;
  hull.castShadow = true;
  hull.receiveShadow = true;

  const skirt = new THREE.Mesh(createRoundedPanelGeometry(2.41, 0.66, lenM + 0.04, 0.04, 0.01), mats.redMat);
  skirt.position.y = 0.72;
  const winBand = new THREE.Mesh(createRoundedPanelGeometry(2.42, 1.18, lenM - 0.22, 0.04, 0.01), mats.glassMat);
  winBand.position.y = 2.02;
  const roof = new THREE.Mesh(createRoundedPanelGeometry(2.26, 0.26, lenM - 0.28, 0.05, 0.01), mats.darkRoofMat);
  roof.position.y = 3.16;
  const bogie = new THREE.Mesh(createRoundedPanelGeometry(1.78, 0.34, Math.min(2.6, lenM * 0.45), 0.04, 0.01), mats.bogieMat);
  bogie.position.y = 0.26;
  g.add(hull, skirt, winBand, roof, bogie);

  if (isWarsolino) {
    const yellowStripe = new THREE.Mesh(createRoundedPanelGeometry(2.43, 0.28, lenM + 0.03, 0.02, 0.006), mats.yellowMat);
    yellowStripe.position.y = 1.18;
    g.add(yellowStripe);
  }
  if ((is105 && secIdx === 0) || (!is105 && secIdx === 1)) {
    addPantographAssembly(g, mats);
  }
  addSectionEndLights(g, lenM, secIdx === 0, secIdx === totalSec - 1, mats);
  return g;
}

function buildOncomingTramSlot(vehicleId: TramVehicleId, mats: IOncomingSharedMaterials): IOncomingTramVisualSlot {
  const root = new THREE.Group();
  const count = vehicleId === 'konstal_105na' ? 2 : 5;
  const sections: THREE.Group[] = [];
  for (let i = 0; i < count; i += 1) {
    const sec = buildOncomingSection(vehicleId, i, count, mats);
    root.add(sec);
    sections.push(sec);
  }
  return { vehicleId, root, sections };
}

/**
 * Renders the mixed Warsaw WTP oncoming AI tram fleet (Pesa 120Na Swing, Konstal 105Na,
 * Hyundai 140N Warsolino) running along the left-hand track (-1.60m) with safe 0.80m clearance.
 */
export function createOncomingTramsVisualRig(): IOncomingTramsVisualRig {
  const group = new THREE.Group();
  group.name = 'warsaw-oncoming-ai-trams';
  const mats = createSharedMaterials();

  let activeLine: TramLineId = '9';
  let fleetByLine: Record<TramLineId, readonly IOncomingTramUnit[]> = {
    '9': createInitialOncomingTramFleet('9'),
    '17': createInitialOncomingTramFleet('17'),
  };

  const slots: readonly IOncomingTramVisualSlot[] = fleetByLine['9'].map((unit) => {
    const slot = buildOncomingTramSlot(unit.vehicleId, mats);
    group.add(slot.root);
    return slot;
  });

  return {
    group,
    update(lineId: TramLineId, dtSec: number, isNight: boolean): void {
      activeLine = lineId;
      fleetByLine = {
        ...fleetByLine,
        [activeLine]: stepOncomingTramFleet(fleetByLine[activeLine], activeLine, dtSec),
      };
      mats.headlightMat.emissiveIntensity = isNight ? 3.2 : 1.75;
      mats.taillightMat.emissiveIntensity = isNight ? 2.1 : 1.15;
      mats.ledSignMat.emissiveIntensity = isNight ? 2.2 : 1.45;

      const units = fleetByLine[activeLine];
      for (let i = 0; i < slots.length; i += 1) {
        const unit = units[i];
        const slot = slots[i];
        if (!unit) {
          slot.root.visible = false;
          continue;
        }
        slot.root.visible = true;
        const poses = sampleOncomingTramSectionPoses(unit, activeLine);
        for (let sIdx = 0; sIdx < slot.sections.length; sIdx += 1) {
          const p = poses[sIdx];
          const mesh = slot.sections[sIdx];
          if (!p || !mesh) continue;
          mesh.position.set(p.x, p.y, p.z);
          mesh.rotation.set(p.pitchRad, p.yawRad, 0, 'YXZ');
        }
      }
    },
  };
}
