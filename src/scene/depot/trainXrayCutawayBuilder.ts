import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { DEPOT_HALL_BAY_LATERAL_X_M } from '../../domain/depotHallSystem';
import {
  MUSEUM_XRAY_HOTSPOTS,
  type IMuseumShowroomState,
  type MuseumHotspotId,
} from '../../domain/museumXrayCatalog';
import { M1_SURFACE_ELEVATION_M } from '../../domain/trackAlignment';
import { RAIL_CROWN_HEIGHT_M } from '../../domain/graphicsCalibration';

export const MUSEUM_SHOWCASE_TRAIN_Z = 75.5;

export interface ITrainXrayCutawayRig {
  readonly group: THREE.Group;
  readonly interactiveMeshes: readonly THREE.Mesh[];
  sync(state: IMuseumShowroomState, trainGroup: THREE.Object3D | null, dtSec: number): void;
  restoreTrainSkin(): void;
  dispose(): void;
}

interface IHotspotVisual {
  readonly id: MuseumHotspotId;
  readonly root: THREE.Group;
  readonly ringMat: THREE.MeshStandardMaterial;
  readonly coreMat: THREE.MeshStandardMaterial;
  readonly hitMesh: THREE.Mesh;
}

export function buildTrainXrayCutawayRig(scene: THREE.Scene): ITrainXrayCutawayRig {
  const disposables: Array<{ dispose(): void }> = [];
  const group = new THREE.Group();
  group.name = 'MuseumTrainXrayCutawayRig';
  group.position.set(DEPOT_HALL_BAY_LATERAL_X_M, M1_SURFACE_ELEVATION_M + RAIL_CROWN_HEIGHT_M, MUSEUM_SHOWCASE_TRAIN_Z);
  group.visible = false;
  scene.add(group);

  // Materials for sculpted internal sub-assemblies
  const motorMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.42, roughness: 0.3, metalness: 0.78 });
  const inverterMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xc2410c, emissiveIntensity: 0.35, roughness: 0.32, metalness: 0.7 });
  const hvCableMat = new THREE.MeshStandardMaterial({ color: 0xfb923c, emissive: 0xea580c, emissiveIntensity: 0.48, roughness: 0.4, metalness: 0.25 });
  const airTankMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 0.36, roughness: 0.28, metalness: 0.72 });
  const couplerMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xa16207, emissiveIntensity: 0.38, roughness: 0.25, metalness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xbe123c, emissiveIntensity: 0.45, roughness: 0.3, metalness: 0.75 });
  const hvacMat = new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.34, roughness: 0.32, metalness: 0.68 });
  const blueprintGhostMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0369a1,
    emissiveIntensity: 0.14,
    transparent: true,
    opacity: 0.18,
    roughness: 0.18,
    metalness: 0.12,
    depthWrite: false,
  });
  const blueprintEdgeMat = new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.36 });
  disposables.push(motorMat, inverterMat, hvCableMat, airTankMat, couplerMat, shoeMat, hvacMat, blueprintGhostMat, blueprintEdgeMat);

  // 1. Traction Motors & Gearboxes (Lead & Rear Bogies of Car 1: localZ = +3.7 & +16.3)
  const motorGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.92, 20);
  motorGeo.rotateZ(Math.PI / 2);
  const gearboxGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.26, 20);
  gearboxGeo.rotateZ(Math.PI / 2);
  const axleGeo = new THREE.CylinderGeometry(0.085, 0.085, 1.82, 16);
  axleGeo.rotateZ(Math.PI / 2);
  disposables.push(motorGeo, gearboxGeo, axleGeo);

  for (const bogieZ of [3.7, 16.3]) {
    for (const offsetZ of [-1.1, 1.1]) {
      const m = new THREE.Mesh(motorGeo, motorMat);
      m.position.set(0.18, 0.54, bogieZ + offsetZ);
      const gb = new THREE.Mesh(gearboxGeo, couplerMat);
      gb.position.set(-0.36, 0.54, bogieZ + offsetZ);
      const ax = new THREE.Mesh(axleGeo, motorMat);
      ax.position.set(0, 0.44, bogieZ + offsetZ);
      group.add(m, gb, ax);
    }
  }

  // 2. Underfloor IGBT Traction Inverters + TubeGeometry HV Cabling (localZ = 7.5..12.5)
  const invGeo = new RoundedBoxGeometry(1.55, 0.44, 2.35, 3, 0.08);
  const invMeshA = new THREE.Mesh(invGeo, inverterMat);
  invMeshA.position.set(-0.32, 0.56, 8.8);
  const invMeshB = new THREE.Mesh(invGeo, inverterMat);
  invMeshB.position.set(0.32, 0.56, 11.6);
  const hvCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.78, 0.56, 3.7),
    new THREE.Vector3(-0.82, 0.56, 8.8),
    new THREE.Vector3(-0.62, 0.56, 13.8),
    new THREE.Vector3(-0.78, 0.56, 16.3),
  ]);
  const hvCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.78, 0.56, 3.7),
    new THREE.Vector3(0.84, 0.56, 10.2),
    new THREE.Vector3(0.78, 0.56, 16.3),
  ]);
  const hvTubeGeoL = new THREE.TubeGeometry(hvCurveL, 28, 0.045, 8, false);
  const hvTubeGeoR = new THREE.TubeGeometry(hvCurveR, 28, 0.045, 8, false);
  disposables.push(invGeo, hvTubeGeoL, hvTubeGeoR);
  group.add(invMeshA, invMeshB, new THREE.Mesh(hvTubeGeoL, hvCableMat), new THREE.Mesh(hvTubeGeoR, hvCableMat));

  // 3. Pneumatic Air Reservoirs (CapsuleGeometry) & Screw Compressor (localZ = 13.0..15.2)
  const tankGeo = new THREE.CapsuleGeometry(0.21, 1.35, 10, 20);
  tankGeo.rotateX(Math.PI / 2);
  const compGeo = new THREE.CylinderGeometry(0.26, 0.28, 0.85, 20);
  compGeo.rotateZ(Math.PI / 2);
  disposables.push(tankGeo, compGeo);
  const tankL = new THREE.Mesh(tankGeo, airTankMat);
  tankL.position.set(-0.68, 0.62, 13.6);
  const tankR = new THREE.Mesh(tankGeo, airTankMat);
  tankR.position.set(0.68, 0.62, 13.6);
  const compMesh = new THREE.Mesh(compGeo, airTankMat);
  compMesh.position.set(0, 0.58, 14.5);
  group.add(tankL, tankR, compMesh);

  // 4. Scharfenberg Coupler + Crash Energy Absorber (front nose localZ = -0.5..1.4)
  const couplerHeadGeo = new THREE.TorusGeometry(0.22, 0.075, 12, 24);
  const absorberTubeGeo = new THREE.CylinderGeometry(0.11, 0.13, 1.65, 18);
  absorberTubeGeo.rotateX(Math.PI / 2);
  const anticlimberGeo = new RoundedBoxGeometry(1.72, 0.22, 0.34, 3, 0.05);
  disposables.push(couplerHeadGeo, absorberTubeGeo, anticlimberGeo);
  const headMesh = new THREE.Mesh(couplerHeadGeo, couplerMat);
  headMesh.position.set(0, 0.72, -0.32);
  const absCenter = new THREE.Mesh(absorberTubeGeo, couplerMat);
  absCenter.position.set(0, 0.72, 0.58);
  const absLeft = new THREE.Mesh(absorberTubeGeo, inverterMat);
  absLeft.position.set(-0.74, 0.88, 0.82);
  const absRight = new THREE.Mesh(absorberTubeGeo, inverterMat);
  absRight.position.set(0.74, 0.88, 0.82);
  const anticlimber = new THREE.Mesh(anticlimberGeo, couplerMat);
  anticlimber.position.set(0, 0.92, -0.05);
  group.add(headMesh, absCenter, absLeft, absRight, anticlimber);

  // 5. 750V Collector Shoe + SOP-2 Induction Antennas (localZ = 2.6..4.4)
  const shoeBeamGeo = new RoundedBoxGeometry(0.46, 0.08, 0.68, 2, 0.02);
  const sopCoilGeo = new THREE.TorusGeometry(0.24, 0.045, 10, 22);
  sopCoilGeo.rotateX(Math.PI / 2);
  disposables.push(shoeBeamGeo, sopCoilGeo);
  const shoeL = new THREE.Mesh(shoeBeamGeo, shoeMat);
  shoeL.position.set(-1.32, 0.42, 3.7);
  const shoeR = new THREE.Mesh(shoeBeamGeo, shoeMat);
  shoeR.position.set(1.32, 0.42, 3.7);
  const sopL = new THREE.Mesh(sopCoilGeo, shoeMat);
  sopL.position.set(-0.62, 0.34, 1.9);
  const sopR = new THREE.Mesh(sopCoilGeo, shoeMat);
  sopR.position.set(0.62, 0.34, 1.9);
  group.add(shoeL, shoeR, sopL, sopR);

  // 6. Roof HVAC Unit + Dual Condenser Fans + Ductwork (localY = 3.25..3.65, localZ = 5.5..14.5)
  const hvacPodGeo = new RoundedBoxGeometry(1.78, 0.34, 3.4, 3, 0.09);
  const fanRingGeo = new THREE.TorusGeometry(0.36, 0.05, 10, 22);
  fanRingGeo.rotateX(Math.PI / 2);
  const ductCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 3.16, 2.2),
    new THREE.Vector3(0, 3.16, 10.0),
    new THREE.Vector3(0, 3.16, 18.0),
  ]);
  const ductGeo = new THREE.TubeGeometry(ductCurve, 24, 0.14, 10, false);
  disposables.push(hvacPodGeo, fanRingGeo, ductGeo);
  const hvacPod = new THREE.Mesh(hvacPodGeo, hvacMat);
  hvacPod.position.set(0, 3.46, 9.6);
  const fanA = new THREE.Mesh(fanRingGeo, airTankMat);
  fanA.position.set(0, 3.64, 8.7);
  const fanB = new THREE.Mesh(fanRingGeo, airTankMat);
  fanB.position.set(0, 3.64, 10.5);
  group.add(hvacPod, fanA, fanB, new THREE.Mesh(ductGeo, hvacMat));

  // 6 Clickable 3D Hotspot Markers
  const ringGeo = new THREE.TorusGeometry(0.34, 0.042, 10, 26);
  const coreGeo = new THREE.OctahedronGeometry(0.16, 0);
  const hitGeo = new THREE.SphereGeometry(0.78, 10, 10);
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  disposables.push(ringGeo, coreGeo, hitGeo, hitMat);

  const hotspotVisuals: IHotspotVisual[] = MUSEUM_XRAY_HOTSPOTS.map((hs) => {
    const root = new THREE.Group();
    root.position.set(hs.localX, hs.localY, hs.localZ);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.0,
      roughness: 0.15,
    });
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.userData.museumHotspotId = hs.id;
    root.add(new THREE.Mesh(ringGeo, ringMat), new THREE.Mesh(coreGeo, coreMat), hitMesh);
    group.add(root);
    disposables.push(ringMat, coreMat);
    return { id: hs.id, root, ringMat, coreMat, hitMesh };
  });

  const interactiveMeshes = hotspotVisuals.map((v) => v.hitMesh);

  // Track original train materials & temporary blueprint edges so we restore 100% cleanly
  const savedMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  const spawnedEdgeLines: THREE.LineSegments[] = [];
  let appliedTrainRef: THREE.Object3D | null = null;
  let xrayApplied = false;
  let clock = 0;

  const restoreTrainSkin = (): void => {
    if (!xrayApplied) return;
    savedMaterials.forEach((origMat, mesh) => {
      mesh.material = origMat;
    });
    savedMaterials.clear();
    for (let i = 0; i < spawnedEdgeLines.length; i += 1) {
      const line = spawnedEdgeLines[i];
      line.parent?.remove(line);
      line.geometry.dispose();
    }
    spawnedEdgeLines.length = 0;
    appliedTrainRef = null;
    xrayApplied = false;
  };

  const applyXraySkin = (trainGroup: THREE.Object3D): void => {
    restoreTrainSkin();
    let edgeCount = 0;
    trainGroup.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      if (child.userData.museumHotspotId || child.userData.walkInteractableId) return;
      savedMaterials.set(child, child.material);
      child.material = blueprintGhostMat;
      if (edgeCount < 36 && child.geometry && child.geometry.attributes.position && child.geometry.attributes.position.count <= 2400) {
        const edges = new THREE.EdgesGeometry(child.geometry, 26);
        const lines = new THREE.LineSegments(edges, blueprintEdgeMat);
        child.add(lines);
        spawnedEdgeLines.push(lines);
        edgeCount += 1;
      }
    });
    appliedTrainRef = trainGroup;
    xrayApplied = true;
  };

  return {
    group,
    interactiveMeshes,
    restoreTrainSkin,
    sync(state: IMuseumShowroomState, trainGroup: THREE.Object3D | null, dtSec: number): void {
      const showXray = state.active && state.xRayMode;
      group.visible = showXray;
      if (!showXray) {
        if (xrayApplied) restoreTrainSkin();
        return;
      }
      if (trainGroup && (!xrayApplied || appliedTrainRef !== trainGroup)) {
        applyXraySkin(trainGroup);
      }
      clock += Math.max(0.01, Math.min(dtSec, 0.05));
      for (let i = 0; i < hotspotVisuals.length; i += 1) {
        const hv = hotspotVisuals[i];
        const selected = state.selectedHotspotId === hv.id;
        hv.root.rotation.y = clock * (selected ? 2.4 : 1.2);
        const s = selected ? 1.28 + Math.sin(clock * 6) * 0.08 : 0.96 + Math.sin(clock * 3 + i) * 0.06;
        hv.root.scale.setScalar(s);
        const hex = selected ? 0xf59e0b : 0x38bdf8;
        hv.ringMat.color.setHex(hex);
        hv.ringMat.emissive.setHex(hex);
        hv.coreMat.emissive.setHex(selected ? 0xfef08a : 0x7dd3fc);
      }
    },
    dispose(): void {
      restoreTrainSkin();
      scene.remove(group);
      disposables.forEach((d) => d.dispose());
    },
  };
}
