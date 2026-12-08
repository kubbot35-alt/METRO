import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { IHermeticGatesSnapshot } from '../../domain/hermeticGatesSystem';
import type { TrackAlignment } from '../../domain/trackAlignment';
import type { IStationSpec, MetroLineId } from '../../domain/types';

export interface IHermeticGatesRig {
  sync(snapshot: IHermeticGatesSnapshot | undefined, elapsedSec: number): void;
  dispose(): void;
}

interface IGateVisualInstance {
  readonly id: string;
  readonly leftLeaf: THREE.Group;
  readonly rightLeaf: THREE.Group;
  readonly leftPistonRod: THREE.Mesh;
  readonly rightPistonRod: THREE.Mesh;
  readonly beaconMat: THREE.MeshStandardMaterial;
}

function createHazardChevronTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#111827';
    for (let x = -64; x < 320; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 64);
      ctx.lineTo(x + 24, 64);
      ctx.lineTo(x + 56, 0);
      ctx.lineTo(x + 32, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('WROTA HERMETYCZNE · 750V', 14, 38);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createConcreteArchGeometry(): THREE.ExtrudeGeometry {
  const outer = new THREE.Shape();
  outer.moveTo(-4.15, 0);
  outer.lineTo(-4.15, 3.6);
  outer.absarc(0, 3.6, 4.15, Math.PI, 0, true);
  outer.lineTo(4.15, 0);
  outer.lineTo(2.75, 0);
  outer.lineTo(2.75, 3.35);
  outer.absarc(0, 3.35, 2.75, 0, Math.PI, false);
  outer.lineTo(-2.75, 0);
  outer.closePath();

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: 0.95,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 3,
    curveSegments: 24,
  });
  geo.translate(0, 0, -0.475);
  return geo;
}

function buildGateDistancesForLine(lineId: MetroLineId, stations: readonly IStationSpec[]): Array<{ readonly id: string; readonly distanceM: number }> {
  if (lineId !== 'M1' && lineId !== 'M1_M2_CONNECTOR' && lineId !== 'MUSEUM_NIGHT') {
    return [];
  }
  const politechnikaIndex = stations.findIndex((s) => s.name.includes('Politechnika'));
  const maxIndex = politechnikaIndex > 0 ? politechnikaIndex : Math.min(stations.length - 1, 6);
  const pairs: Array<{ readonly a: IStationSpec; readonly b: IStationSpec }> = [];
  for (let i = 0; i < maxIndex; i += 1) {
    const a = stations[i];
    const b = stations[i + 1];
    if (a && b && b.distanceM - a.distanceM >= 450) {
      pairs.push({ a, b });
    }
  }
  const selected = pairs.filter((_, idx) => idx % 2 === 0 || pairs.length <= 4).slice(0, 5);
  return selected.map((pair, idx) => ({
    id: `m1_wh_${idx + 1}`,
    distanceM: Math.round(pair.a.distanceM + (pair.b.distanceM - pair.a.distanceM) * 0.42),
  }));
}

export function addM1HermeticGates(
  parent: THREE.Group,
  alignment: TrackAlignment,
  stations: readonly IStationSpec[],
  lineId: MetroLineId,
  maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>,
  registerCullable: (startM: number, endM: number, object: THREE.Object3D) => void,
): IHermeticGatesRig {
  const gateSpecs = buildGateDistancesForLine(lineId, stations);
  if (gateSpecs.length === 0) {
    return { sync: () => {}, dispose: () => {} };
  }

  const chevronTex = createHazardChevronTexture(maxAnisotropy);
  const archGeo = createConcreteArchGeometry();
  const leafGeo = new RoundedBoxGeometry(2.55, 4.4, 0.34, 3, 0.05);
  const ribGeo = new RoundedBoxGeometry(0.16, 4.15, 0.42, 2, 0.03);
  const sealGeo = new THREE.CylinderGeometry(0.055, 0.055, 4.35, 16);
  const stripeGeo = new RoundedBoxGeometry(2.42, 0.32, 0.38, 2, 0.02);
  const cylHousingGeo = new THREE.CylinderGeometry(0.13, 0.13, 1.45, 20);
  cylHousingGeo.rotateZ(Math.PI / 2);
  const pistonRodGeo = new THREE.CylinderGeometry(0.065, 0.065, 1.5, 18);
  pistonRodGeo.rotateZ(Math.PI / 2);
  const beaconBaseGeo = new THREE.CylinderGeometry(0.14, 0.17, 0.14, 20);
  const beaconDomeGeo = new THREE.SphereGeometry(0.13, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.65);

  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.08, 0.04),
    new THREE.Vector3(0.35, 0.38, 0.18),
    new THREE.Vector3(0.75, 0.15, 0.06),
  ]);
  const hoseGeo = new THREE.TubeGeometry(hoseCurve, 12, 0.028, 10, false);

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.88, metalness: 0.08 });
  const steelLeafMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.44, metalness: 0.72 });
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.78 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.92, metalness: 0.05 });
  const chevronMat = new THREE.MeshStandardMaterial({ map: chevronTex, roughness: 0.55, metalness: 0.12 });
  const actuatorMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.82 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.18, metalness: 0.94 });
  const hoseMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8, metalness: 0.1 });

  disposables.push(
    chevronTex,
    archGeo,
    leafGeo,
    ribGeo,
    sealGeo,
    stripeGeo,
    cylHousingGeo,
    pistonRodGeo,
    beaconBaseGeo,
    beaconDomeGeo,
    hoseGeo,
    concreteMat,
    steelLeafMat,
    ribMat,
    rubberMat,
    chevronMat,
    actuatorMat,
    chromeMat,
    hoseMat,
  );

  const instances: IGateVisualInstance[] = [];

  for (const spec of gateSpecs) {
    const sample = alignment.sample(spec.distanceM);
    const gateGroup = new THREE.Group();
    gateGroup.name = `HermeticGate_${spec.id}`;
    gateGroup.position.set(sample.x, sample.y, sample.z);
    gateGroup.rotation.order = 'YXZ';
    gateGroup.rotation.set(sample.pitch, sample.yaw, 0);

    const archMesh = new THREE.Mesh(archGeo, concreteMat);
    gateGroup.add(archMesh);

    const buildLeaf = (sideSign: -1 | 1): THREE.Group => {
      const leaf = new THREE.Group();
      const body = new THREE.Mesh(leafGeo, steelLeafMat);
      body.position.set(0, 2.25, 0);
      leaf.add(body);

      for (const ribX of [-0.82, 0, 0.82]) {
        const rib = new THREE.Mesh(ribGeo, ribMat);
        rib.position.set(ribX, 2.25, 0);
        leaf.add(rib);
      }

      const stripe = new THREE.Mesh(stripeGeo, chevronMat);
      stripe.position.set(0, 1.68, 0);
      leaf.add(stripe);

      const gasket = new THREE.Mesh(sealGeo, rubberMat);
      gasket.position.set(-sideSign * 1.29, 2.25, 0);
      leaf.add(gasket);

      // Start fully retracted inside concrete bulkhead pockets
      leaf.position.set(sideSign * 3.85, 0, 0);
      return leaf;
    };

    const leftLeaf = buildLeaf(-1);
    const rightLeaf = buildLeaf(1);
    gateGroup.add(leftLeaf, rightLeaf);

    // Hydraulic cylinder actuators + flexible hoses
    const leftHousing = new THREE.Mesh(cylHousingGeo, actuatorMat);
    leftHousing.position.set(-3.35, 3.55, 0.56);
    const rightHousing = new THREE.Mesh(cylHousingGeo, actuatorMat);
    rightHousing.position.set(3.35, 3.55, 0.56);

    const leftPistonRod = new THREE.Mesh(pistonRodGeo, chromeMat);
    leftPistonRod.position.set(-2.95, 3.55, 0.56);
    const rightPistonRod = new THREE.Mesh(pistonRodGeo, chromeMat);
    rightPistonRod.position.set(2.95, 3.55, 0.56);

    const leftHose = new THREE.Mesh(hoseGeo, hoseMat);
    leftHose.position.set(-3.95, 3.55, 0.56);
    const rightHose = new THREE.Mesh(hoseGeo, hoseMat);
    rightHose.position.set(3.2, 3.55, 0.56);

    // Amber warning beacon (emissive only, ZERO PointLight)
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.18,
      roughness: 0.25,
      metalness: 0.1,
    });
    disposables.push(beaconMat);

    const beaconBase = new THREE.Mesh(beaconBaseGeo, ribMat);
    beaconBase.position.set(0, 4.95, 0.52);
    const beaconDome = new THREE.Mesh(beaconDomeGeo, beaconMat);
    beaconDome.position.set(0, 5.02, 0.52);

    gateGroup.add(leftHousing, rightHousing, leftPistonRod, rightPistonRod, leftHose, rightHose, beaconBase, beaconDome);
    parent.add(gateGroup);
    registerCullable(spec.distanceM - 25, spec.distanceM + 25, gateGroup);

    instances.push({
      id: spec.id,
      leftLeaf,
      rightLeaf,
      leftPistonRod,
      rightPistonRod,
      beaconMat,
    });
  }

  return {
    sync(snapshot: IHermeticGatesSnapshot | undefined, elapsedSec: number): void {
      const units = snapshot?.gates ?? [];
      const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 9.5);
      for (let i = 0; i < instances.length; i += 1) {
        const inst = instances[i];
        const unit = units.find((u) => u.id === inst.id);
        const c = unit ? unit.closure01 : 0;
        // Open = ±3.85m (clear of tunnel gauge), Closed = ±1.29m (sealed flush at track center)
        const leafOffset = 3.85 - c * 2.56;
        inst.leftLeaf.position.x = -leafOffset;
        inst.rightLeaf.position.x = leafOffset;
        inst.leftPistonRod.position.x = -2.95 + c * 1.15;
        inst.rightPistonRod.position.x = 2.95 - c * 1.15;
        inst.beaconMat.emissiveIntensity = unit?.beaconActive ? 0.45 + pulse * 1.75 : 0.14;
      }
    },
    dispose(): void {
      // Geometries and materials disposed via shared tunnel disposables array
    },
  };
}
