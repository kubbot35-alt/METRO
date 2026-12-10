import * as THREE from 'three';
import type { IBusSimulationSnapshot } from '../physics/busPhysicsTypes';
import { LINE_175_TRAFFIC_SIGNALS, sampleBusRouteSpline, sampleLine175Spline } from '../routes';
import { createBusRoundedGeometry, registerBusVram } from '../vehicles/busVehicleAssets';

export interface IBusSignalsAndTrafficRig {
  readonly group: THREE.Group;
  update(snapshot: IBusSimulationSnapshot): void;
}

interface IRoadSignalMeshNode {
  readonly id: string;
  readonly redMat: THREE.MeshStandardMaterial;
  readonly yellowMat: THREE.MeshStandardMaterial;
  readonly greenMat: THREE.MeshStandardMaterial;
  readonly s2ArrowMat: THREE.MeshStandardMaterial;
}

interface IAiBusVehicleVisual {
  readonly group: THREE.Group;
  readonly bodyMat: THREE.MeshStandardMaterial;
  readonly brakeMat: THREE.MeshStandardMaterial;
  readonly blinkerMat: THREE.MeshStandardMaterial;
}

export function createBusSignalsAndTrafficRig(): IBusSignalsAndTrafficRig {
  const group = new THREE.Group();

  const housingMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.5 }),
    'material',
    'road-sig-box',
  );
  const poleGeo = registerBusVram(new THREE.CylinderGeometry(0.08, 0.1, 4.6, 10), 'geometry', 'road-sig-pole');
  const boxGeo = createBusRoundedGeometry(0.44, 1.05, 0.24, 0.04, 0.01);
  const bulbGeo = registerBusVram(new THREE.SphereGeometry(0.11, 10, 10), 'geometry', 'road-sig-bulb');
  const s2BoxGeo = createBusRoundedGeometry(0.32, 0.32, 0.2, 0.03, 0.01);

  const signalNodes: IRoadSignalMeshNode[] = [];

  for (const spec of LINE_175_TRAFFIC_SIGNALS) {
    const smp = sampleLine175Spline(spec.distanceM);
    const sigRoot = new THREE.Group();
    sigRoot.position.set(smp.x, smp.y, smp.z);
    sigRoot.rotation.set(smp.pitchRad, smp.yawRad, 0, 'YXZ');

    const latX = smp.curbRightOffsetM + 1.65;
    const pole = new THREE.Mesh(poleGeo, housingMat);
    pole.position.set(latX, 2.3, 0);
    pole.castShadow = true;
    const box = new THREE.Mesh(boxGeo, housingMat);
    box.position.set(latX - 0.35, 4.15, 0);
    box.castShadow = true;

    const redMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.1 }), 'material', `sig-r-${spec.id}`);
    const yellowMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.1 }), 'material', `sig-y-${spec.id}`);
    const greenMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.1 }), 'material', `sig-g-${spec.id}`);
    const s2ArrowMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0 }), 'material', `sig-s2-${spec.id}`);

    const rBulb = new THREE.Mesh(bulbGeo, redMat);
    rBulb.position.set(0, 0.3, 0.11);
    const yBulb = new THREE.Mesh(bulbGeo, yellowMat);
    yBulb.position.set(0, 0, 0.11);
    const gBulb = new THREE.Mesh(bulbGeo, greenMat);
    gBulb.position.set(0, -0.3, 0.11);
    box.add(rBulb, yBulb, gBulb);

    if (spec.hasGreenArrowS2) {
      const s2Box = new THREE.Mesh(s2BoxGeo, housingMat);
      s2Box.position.set(0.36, -0.3, 0);
      const s2Bulb = new THREE.Mesh(bulbGeo, s2ArrowMat);
      s2Bulb.position.set(0, 0, 0.09);
      s2Box.add(s2Bulb);
      box.add(s2Box);
    }

    sigRoot.add(pole, box);
    group.add(sigRoot);
    signalNodes.push({ id: spec.id, redMat, yellowMat, greenMat, s2ArrowMat });
  }

  // AI Vehicles Pool (20 sculpted cars & MZA buses with wheels, headlights, dynamic STOP brake lights & shadows)
  const carGeo = createBusRoundedGeometry(1.84, 1.18, 4.3, 0.22, 0.05);
  const carCabinGeo = createBusRoundedGeometry(1.66, 0.58, 2.25, 0.14, 0.03);
  const mzaBusGeo = createBusRoundedGeometry(2.48, 2.78, 11.6, 0.24, 0.05);
  const busGlassBandGeo = createBusRoundedGeometry(2.52, 1.15, 11.1, 0.08, 0.02);
  const busRedSkirtGeo = createBusRoundedGeometry(2.5, 0.68, 11.64, 0.08, 0.02);
  const tailLampGeo = createBusRoundedGeometry(0.3, 0.13, 0.07, 0.02, 0.008);
  const headLampGeo = createBusRoundedGeometry(0.28, 0.12, 0.07, 0.02, 0.008);
  const blinkerGeo = createBusRoundedGeometry(0.14, 0.1, 0.07, 0.015, 0.006);
  const carWheelGeo = registerBusVram(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), 'geometry', 'bus-ai-car-wheel');
  carWheelGeo.rotateZ(Math.PI * 0.5);
  const busWheelGeo = registerBusVram(new THREE.CylinderGeometry(0.46, 0.46, 0.26, 12), 'geometry', 'bus-ai-bus-wheel');
  busWheelGeo.rotateZ(Math.PI * 0.5);

  const aiGlassMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.16, metalness: 0.6 }),
    'material',
    'bus-ai-glass',
  );
  const aiRedSkirtMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.38, metalness: 0.2 }),
    'material',
    'bus-ai-red',
  );
  const aiWheelMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.85, metalness: 0.12 }),
    'material',
    'bus-ai-wheel-mat',
  );
  const aiHeadlampMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xfff8e7, emissive: 0xfff3cc, emissiveIntensity: 1.6 }),
    'material',
    'bus-ai-headlamp',
  );

  const visuals: IAiBusVehicleVisual[] = [];

  for (let i = 0; i < 20; i += 1) {
    const isBus = i % 5 === 0;
    const vGrp = new THREE.Group();
    const mat = registerBusVram(
      new THREE.MeshStandardMaterial({ color: isBus ? 0xf5c71a : 0x38bdf8, roughness: 0.34, metalness: 0.24 }),
      'material',
      `bus-ai-veh-${i}`,
    );
    const brakeMat = registerBusVram(
      new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0xff2222, emissiveIntensity: 0.8 }),
      'material',
      `bus-ai-brake-${i}`,
    );
    const blinkerMat = registerBusVram(
      new THREE.MeshStandardMaterial({ color: 0x78350f, emissive: 0xf59e0b, emissiveIntensity: 0.05 }),
      'material',
      `bus-ai-blink-${i}`,
    );

    const mesh = new THREE.Mesh(isBus ? mzaBusGeo : carGeo, mat);
    mesh.position.y = isBus ? 1.5 : 0.72;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    vGrp.add(mesh);

    if (isBus) {
      const glassBand = new THREE.Mesh(busGlassBandGeo, aiGlassMat);
      glassBand.position.y = 2.0;
      const skirt = new THREE.Mesh(busRedSkirtGeo, aiRedSkirtMat);
      skirt.position.y = 0.58;
      vGrp.add(glassBand, skirt);
      for (const wz of [-3.5, 3.4] as const) {
        for (const wx of [-1.18, 1.18] as const) {
          const w = new THREE.Mesh(busWheelGeo, aiWheelMat);
          w.position.set(wx, 0.46, wz);
          vGrp.add(w);
        }
      }
      for (const tx of [-0.92, 0.92] as const) {
        const tl = new THREE.Mesh(tailLampGeo, brakeMat);
        tl.position.set(tx, 0.88, 5.82);
        const hl = new THREE.Mesh(headLampGeo, aiHeadlampMat);
        hl.position.set(tx, 0.82, -5.82);
        vGrp.add(tl, hl);
      }
      const bl = new THREE.Mesh(blinkerGeo, blinkerMat);
      bl.position.set(-1.12, 0.86, -5.78);
      vGrp.add(bl);
    } else {
      const carGlass = new THREE.Mesh(carCabinGeo, aiGlassMat);
      carGlass.position.set(0, 1.32, 0.08);
      carGlass.castShadow = true;
      vGrp.add(carGlass);
      for (const wz of [-1.32, 1.32] as const) {
        for (const wx of [-0.86, 0.86] as const) {
          const w = new THREE.Mesh(carWheelGeo, aiWheelMat);
          w.position.set(wx, 0.32, wz);
          vGrp.add(w);
        }
      }
      for (const tx of [-0.66, 0.66] as const) {
        const tl = new THREE.Mesh(tailLampGeo, brakeMat);
        tl.position.set(tx, 0.74, 2.16);
        const hl = new THREE.Mesh(headLampGeo, aiHeadlampMat);
        hl.position.set(tx, 0.68, -2.16);
        vGrp.add(tl, hl);
      }
      const bl = new THREE.Mesh(blinkerGeo, blinkerMat);
      bl.position.set(-0.84, 0.68, -2.12);
      vGrp.add(bl);
    }
    group.add(vGrp);
    visuals.push({ group: vGrp, bodyMat: mat, brakeMat, blinkerMat });
  }

  // Crosswalk Pedestrians (10 instanced capsules)
  const pedGeo = registerBusVram(new THREE.CapsuleGeometry(0.24, 1.15, 6, 10), 'geometry', 'bus-ai-ped');
  const pedMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 }), 'material', 'bus-ai-ped-mat');
  const pedInst = new THREE.InstancedMesh(pedGeo, pedMat, 10);
  pedInst.frustumCulled = false;
  pedInst.castShadow = true;
  group.add(pedInst);
  const dummy = new THREE.Object3D();

  return {
    group,
    update(snapshot: IBusSimulationSnapshot): void {
      const blinkOn = Math.floor(snapshot.elapsedSec * 3.8) % 2 === 0;
      const isNight = snapshot.timeOfDay === 'night' || snapshot.timeOfDay === 'sunset';
      aiHeadlampMat.emissiveIntensity = isNight ? 2.8 : 1.1;

      for (const node of signalNodes) {
        const st = snapshot.trafficSignals.find((s) => s.spec.id === node.id);
        if (!st) continue;
        node.redMat.emissiveIntensity = st.phase === 'red' || st.phase === 'red_yellow' ? 2.4 : 0.08;
        node.yellowMat.emissiveIntensity = st.phase === 'yellow' || st.phase === 'red_yellow' ? 2.4 : 0.08;
        node.greenMat.emissiveIntensity = st.phase === 'green' ? 2.4 : 0.08;
        node.s2ArrowMat.emissiveIntensity = st.s2ArrowActive ? 2.4 : 0.05;
      }

      snapshot.aiVehicles.forEach((veh, idx) => {
        const vis = visuals[idx];
        if (!vis) return;
        const smp = sampleBusRouteSpline(veh.sM, snapshot.selectedLine);
        const cosY = Math.cos(smp.yawRad);
        const sinY = Math.sin(smp.yawRad);
        vis.group.position.set(
          smp.x + cosY * veh.laneOffsetM,
          smp.y,
          smp.z - sinY * veh.laneOffsetM,
        );
        const yaw = veh.direction === 1 ? smp.yawRad : smp.yawRad + Math.PI;
        vis.group.rotation.set(smp.pitchRad * veh.direction, yaw, 0, 'YXZ');
        vis.bodyMat.color.setHex(veh.colorHex);
        // Bright red STOP brake lights whenever braking or stopped in traffic
        vis.brakeMat.emissiveIntensity = veh.braking || veh.speedKmh < 2.2 ? 3.5 : isNight ? 1.15 : 0.45;
        vis.blinkerMat.emissiveIntensity = veh.yieldedToBusBlinker && blinkOn ? 2.8 : 0.04;
      });

      snapshot.aiPedestrians.forEach((ped, idx) => {
        const smp = sampleBusRouteSpline(ped.crossingM, snapshot.selectedLine);
        const cosY = Math.cos(smp.yawRad);
        const sinY = Math.sin(smp.yawRad);
        dummy.position.set(
          smp.x + cosY * ped.lateralOffsetM,
          smp.y + 0.88,
          smp.z - sinY * ped.lateralOffsetM,
        );
        dummy.rotation.set(0, smp.yawRad + Math.PI * 0.5, 0);
        dummy.updateMatrix();
        pedInst.setMatrixAt(idx, dummy.matrix);
      });
      pedInst.instanceMatrix.needsUpdate = true;
    },
  };
}
