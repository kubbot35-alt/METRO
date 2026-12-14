import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { M1_SURFACE_ELEVATION_M } from '../../domain/trackAlignment';
import type { DepotId } from '../../domain/types';
import { createHallSignTexture } from './stpKarolinSolarAndSignage';

export interface IDepotControlTowerRig {
  setDepotId(depotId: DepotId): void;
}

interface ITowerMaterials {
  readonly concrete: THREE.MeshStandardMaterial;
  readonly steel: THREE.MeshStandardMaterial;
  readonly darkSteel: THREE.MeshStandardMaterial;
  readonly glass: THREE.MeshPhysicalMaterial;
  readonly consoleGlow: THREE.MeshStandardMaterial;
  readonly warmLight: THREE.MeshStandardMaterial;
  readonly beaconRed: THREE.MeshStandardMaterial;
}

function createTowerMaterials(disposables: Array<{ dispose(): void }>): ITowerMaterials {
  const concrete = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.84, metalness: 0.1 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.68 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.72 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a, roughness: 0.08, metalness: 0.25,
    clearcoat: 0.9, clearcoatRoughness: 0.06, transparent: true, opacity: 0.58,
  });
  const consoleGlow = new THREE.MeshStandardMaterial({
    color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.48, roughness: 0.25,
  });
  const warmLight = new THREE.MeshStandardMaterial({
    color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.45, roughness: 0.2,
  });
  const beaconRed = new THREE.MeshStandardMaterial({
    color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.75, roughness: 0.2,
  });
  disposables.push(concrete, steel, darkSteel, glass, consoleGlow, warmLight, beaconRed);
  return { concrete, steel, darkSteel, glass, consoleGlow, warmLight, beaconRed };
}

function buildTowerSubstructure(
  tower: THREE.Group, mats: ITowerMaterials, disposables: Array<{ dispose(): void }>,
): void {
  const baseGeo = new RoundedBoxGeometry(6.2, 3.4, 7.4, 2, 0.08);
  const doorGeo = new RoundedBoxGeometry(0.12, 2.15, 1.05, 2, 0.02);
  const stairGeo = new RoundedBoxGeometry(1.1, 0.14, 4.4, 2, 0.02);
  const deckGeo = new RoundedBoxGeometry(7.2, 0.36, 8.4, 2, 0.06);
  const roofGeo = new RoundedBoxGeometry(7.5, 0.34, 8.7, 2, 0.06);
  disposables.push(baseGeo, doorGeo, stairGeo, deckGeo, roofGeo);
  const base = new THREE.Mesh(baseGeo, mats.concrete); base.position.set(0, 1.7, 0); base.receiveShadow = true;
  const door = new THREE.Mesh(doorGeo, mats.darkSteel); door.position.set(-3.1, 1.08, -1.8);
  const stair = new THREE.Mesh(stairGeo, mats.steel); stair.position.set(0, 1.75, 5.4); stair.rotation.x = -0.62;
  const deck = new THREE.Mesh(deckGeo, mats.steel); deck.position.set(0, 3.55, 0);
  const roof = new THREE.Mesh(roofGeo, mats.darkSteel); roof.position.set(0, 6.72, 0);
  tower.add(base, door, stair, deck, roof);
}

function buildDispatcherDeck(
  tower: THREE.Group, mats: ITowerMaterials, disposables: Array<{ dispose(): void }>,
): void {
  const glassGeo = new RoundedBoxGeometry(6.8, 2.8, 8.0, 2, 0.05);
  const frameColGeo = new RoundedBoxGeometry(0.22, 2.9, 0.22, 2, 0.02);
  const deskGeo = new RoundedBoxGeometry(0.95, 0.9, 5.6, 2, 0.04);
  const mimicGeo = new RoundedBoxGeometry(0.18, 1.05, 4.8, 2, 0.03);
  const ceilingLampGeo = new RoundedBoxGeometry(1.6, 0.08, 5.2, 2, 0.02);
  const mastGeo = new THREE.CylinderGeometry(0.06, 0.1, 4.2, 12);
  const beaconGeo = new THREE.SphereGeometry(0.14, 12, 12);
  disposables.push(glassGeo, frameColGeo, deskGeo, mimicGeo, ceilingLampGeo, mastGeo, beaconGeo);

  const glassBox = new THREE.Mesh(glassGeo, mats.glass); glassBox.position.set(0, 5.1, 0);
  const desk = new THREE.Mesh(deskGeo, mats.darkSteel); desk.position.set(-1.95, 4.18, 0);
  const mimic = new THREE.Mesh(mimicGeo, mats.consoleGlow); mimic.position.set(1.65, 5.25, 0);
  const ceiling = new THREE.Mesh(ceilingLampGeo, mats.warmLight); ceiling.position.set(-0.6, 6.48, 0);
  const mast = new THREE.Mesh(mastGeo, mats.steel); mast.position.set(1.8, 8.95, -1.8);
  const beacon = new THREE.Mesh(beaconGeo, mats.beaconRed); beacon.position.set(1.8, 11.1, -1.8);
  tower.add(glassBox, desk, mimic, ceiling, mast, beacon);

  for (const cx of [-3.35, 3.35]) {
    for (const cz of [-3.95, 0, 3.95]) {
      const col = new THREE.Mesh(frameColGeo, mats.darkSteel);
      col.position.set(cx, 5.1, cz);
      tower.add(col);
    }
  }
}

export function addDepotControlTower(
  root: THREE.Group,
  maxAniso: number,
  initialDepotId: DepotId,
  disposables: Array<{ dispose(): void }>,
): IDepotControlTowerRig {
  const surfY = M1_SURFACE_ELEVATION_M;
  const tower = new THREE.Group();
  tower.name = 'DepotNastawniaDysponujaca';
  tower.position.set(13.2, surfY, -58);
  const mats = createTowerMaterials(disposables);
  buildTowerSubstructure(tower, mats, disposables);
  buildDispatcherDeck(tower, mats, disposables);

  const kabatyTex = createHallSignTexture('NASTAWNIA STP KABATY', 'DYŻURNY RUCHU · MANEWRY Ms1/Ms2', '#0f172a', '#2563eb', maxAniso);
  const karolinTex = createHallSignTexture('NASTAWNIA STP KAROLIN', 'DYŻURNY RUCHU M2 · MANEWRY Ms1/Ms2', '#064e3b', '#10b981', maxAniso);
  const signGeo = new THREE.PlaneGeometry(6.8, 0.92);
  const signMat = new THREE.MeshStandardMaterial({
    map: initialDepotId === 'stp_karolin' ? karolinTex : kabatyTex,
    emissiveMap: initialDepotId === 'stp_karolin' ? karolinTex : kabatyTex,
    emissive: 0xffffff, emissiveIntensity: 0.28, roughness: 0.32,
  });
  disposables.push(kabatyTex, karolinTex, signGeo, signMat);

  const signFace = new THREE.Mesh(signGeo, signMat);
  signFace.position.set(-3.66, 3.6, 0);
  signFace.rotation.y = -Math.PI / 2;
  tower.add(signFace);
  root.add(tower);

  let currentId: DepotId = initialDepotId;
  return {
    setDepotId: (depotId: DepotId) => {
      if (currentId === depotId) return;
      currentId = depotId;
      const tex = depotId === 'stp_karolin' ? karolinTex : kabatyTex;
      signMat.map = tex;
      signMat.emissiveMap = tex;
      signMat.needsUpdate = true;
    },
  };
}
