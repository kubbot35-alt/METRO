import * as THREE from 'three';
import type { ITramSimulationSnapshot } from '../physics/tramPhysicsTypes';
import { LINE_9_SB_SIGNALS, LINE_9_TURNOUTS, sampleLine9Spline, sampleTramRouteSpline } from '../routes';
import { createRoundedPanelGeometry, registerTramVram } from '../vehicles/tramVehicleAssets';

export interface ISignalsAndTrafficRig {
  readonly group: THREE.Group;
  update(snapshot: ITramSimulationSnapshot, elapsedSec: number): void;
}

interface ISbSignalMeshNode {
  readonly id: string;
  readonly stopBarMat: THREE.MeshStandardMaterial;
  readonly goBarMat: THREE.MeshStandardMaterial;
}

interface ITurnoutMeshNode {
  readonly id: string;
  readonly barMesh: THREE.Mesh;
}

interface ITramAiVehicleVisual {
  readonly group: THREE.Group;
  readonly bodyMat: THREE.MeshStandardMaterial;
  readonly brakeMat: THREE.MeshStandardMaterial;
}

export function createSignalsAndTrafficRig(): ISignalsAndTrafficRig {
  const group = new THREE.Group();

  const housingMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.5 }),
    'material',
    'sb-housing',
  );
  const housingGeo = createRoundedPanelGeometry(0.54, 0.88, 0.24, 0.05, 0.015);
  const postGeo = registerTramVram(new THREE.CylinderGeometry(0.06, 0.07, 3.2, 10), 'geometry', 'sb-post');
  const hBarGeo = createRoundedPanelGeometry(0.38, 0.08, 0.04, 0.02, 0.005);
  const vBarGeo = createRoundedPanelGeometry(0.08, 0.42, 0.04, 0.02, 0.005);

  const sbNodes: ISbSignalMeshNode[] = [];

  for (const spec of LINE_9_SB_SIGNALS) {
    const sample = sampleLine9Spline(spec.distanceM);
    const nodeRoot = new THREE.Group();
    nodeRoot.position.set(sample.x, sample.y, sample.z);
    nodeRoot.rotation.set(sample.pitchRad, sample.yawRad, 0, 'YXZ');

    const post = new THREE.Mesh(postGeo, housingMat);
    post.position.set(2.15, 1.6, 0);
    post.castShadow = true;
    const box = new THREE.Mesh(housingGeo, housingMat);
    box.position.set(2.15, 3.35, 0);
    box.castShadow = true;

    const stopBarMat = registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfbbf24, emissiveIntensity: 0 }),
      'material',
      `sb-stop-${spec.id}`,
    );
    const goBarMat = registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xffffff, emissiveIntensity: 0 }),
      'material',
      `sb-go-${spec.id}`,
    );

    const stopBar = new THREE.Mesh(hBarGeo, stopBarMat);
    stopBar.position.set(0, 0.22, 0.13);
    const goBar = new THREE.Mesh(vBarGeo, goBarMat);
    goBar.position.set(0, -0.1, 0.13);
    box.add(stopBar, goBar);

    nodeRoot.add(post, box);
    group.add(nodeRoot);
    sbNodes.push({ id: spec.id, stopBarMat, goBarMat });
  }

  const turnoutNodes: ITurnoutMeshNode[] = [];
  const turnoutBoxGeo = createRoundedPanelGeometry(0.42, 0.42, 0.22, 0.04, 0.01);
  const turnoutArrowMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x38bdf8, emissiveIntensity: 1.6 }),
    'material',
    'turnout-arrow',
  );

  for (const sw of LINE_9_TURNOUTS) {
    const sample = sampleLine9Spline(sw.distanceM);
    const swRoot = new THREE.Group();
    swRoot.position.set(sample.x, sample.y, sample.z);
    swRoot.rotation.set(sample.pitchRad, sample.yawRad, 0, 'YXZ');

    const box = new THREE.Mesh(turnoutBoxGeo, housingMat);
    box.position.set(1.85, 0.42, 0);
    const barMesh = new THREE.Mesh(vBarGeo, turnoutArrowMat);
    barMesh.position.set(0, 0, 0.12);
    box.add(barMesh);
    swRoot.add(box);
    group.add(swRoot);
    turnoutNodes.push({ id: sw.id, barMesh });
  }

  // AI Vehicles Pool (20 sculpted cars & MZA buses with wheels, headlights, dynamic STOP brake lamps & shadows)
  const carGeo = createRoundedPanelGeometry(1.82, 1.18, 4.2, 0.22, 0.05);
  const carCabinGeo = createRoundedPanelGeometry(1.64, 0.56, 2.25, 0.14, 0.03);
  const busGeo = createRoundedPanelGeometry(2.45, 2.75, 11.4, 0.24, 0.05);
  const aiBusGlassGeo = createRoundedPanelGeometry(2.49, 1.12, 10.9, 0.08, 0.02);
  const aiBusRedGeo = createRoundedPanelGeometry(2.47, 0.66, 11.44, 0.08, 0.02);
  const aiTailGeo = createRoundedPanelGeometry(0.28, 0.13, 0.08, 0.02, 0.008);
  const aiHeadGeo = createRoundedPanelGeometry(0.28, 0.12, 0.08, 0.02, 0.008);
  const carWheelGeo = registerTramVram(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), 'geometry', 'tram-ai-cwheel');
  carWheelGeo.rotateZ(Math.PI * 0.5);
  const busWheelGeo = registerTramVram(new THREE.CylinderGeometry(0.46, 0.46, 0.26, 12), 'geometry', 'tram-ai-bwheel');
  busWheelGeo.rotateZ(Math.PI * 0.5);

  const aiGlassMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.16, metalness: 0.6 }),
    'material',
    'tram-ai-glass',
  );
  const aiRedMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.38, metalness: 0.2 }),
    'material',
    'tram-ai-red',
  );
  const aiWheelMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.85, metalness: 0.12 }),
    'material',
    'tram-ai-wheel-mat',
  );
  const aiHeadMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xfff8e7, emissive: 0xfff3cc, emissiveIntensity: 1.5 }),
    'material',
    'tram-ai-headlamp',
  );

  const visuals: ITramAiVehicleVisual[] = [];

  for (let i = 0; i < 20; i += 1) {
    const isBus = i % 5 === 0;
    const vGroup = new THREE.Group();
    const mat = registerTramVram(
      new THREE.MeshStandardMaterial({
        color: isBus ? 0xf5c71a : 0x38bdf8,
        roughness: 0.34,
        metalness: 0.25,
      }),
      'material',
      `ai-veh-${i}`,
    );
    const brakeMat = registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0xff2222, emissiveIntensity: 0.8 }),
      'material',
      `ai-brake-${i}`,
    );

    const mesh = new THREE.Mesh(isBus ? busGeo : carGeo, mat);
    mesh.position.y = isBus ? 1.5 : 0.72;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    vGroup.add(mesh);

    if (isBus) {
      const glassBand = new THREE.Mesh(aiBusGlassGeo, aiGlassMat);
      glassBand.position.y = 2.0;
      const redSkirt = new THREE.Mesh(aiBusRedGeo, aiRedMat);
      redSkirt.position.y = 0.58;
      vGroup.add(glassBand, redSkirt);
      for (const wz of [-3.4, 3.3] as const) {
        for (const wx of [-1.16, 1.16] as const) {
          const w = new THREE.Mesh(busWheelGeo, aiWheelMat);
          w.position.set(wx, 0.46, wz);
          vGroup.add(w);
        }
      }
      for (const tx of [-0.9, 0.9] as const) {
        const tl = new THREE.Mesh(aiTailGeo, brakeMat);
        tl.position.set(tx, 0.88, 5.72);
        const hl = new THREE.Mesh(aiHeadGeo, aiHeadMat);
        hl.position.set(tx, 0.82, -5.72);
        vGroup.add(tl, hl);
      }
    } else {
      const carGlass = new THREE.Mesh(carCabinGeo, aiGlassMat);
      carGlass.position.set(0, 1.32, 0.08);
      carGlass.castShadow = true;
      vGroup.add(carGlass);
      for (const wz of [-1.3, 1.3] as const) {
        for (const wx of [-0.85, 0.85] as const) {
          const w = new THREE.Mesh(carWheelGeo, aiWheelMat);
          w.position.set(wx, 0.32, wz);
          vGroup.add(w);
        }
      }
      for (const tx of [-0.66, 0.66] as const) {
        const tl = new THREE.Mesh(aiTailGeo, brakeMat);
        tl.position.set(tx, 0.74, 2.12);
        const hl = new THREE.Mesh(aiHeadGeo, aiHeadMat);
        hl.position.set(tx, 0.68, -2.12);
        vGroup.add(tl, hl);
      }
    }
    group.add(vGroup);
    visuals.push({ group: vGroup, bodyMat: mat, brakeMat });
  }

  // Crosswalk Pedestrians (11 capsules)
  const pedGeo = registerTramVram(new THREE.CapsuleGeometry(0.24, 1.15, 6, 10), 'geometry', 'ai-ped');
  const pedMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 }),
    'material',
    'ai-ped-mat',
  );
  const pedInst = new THREE.InstancedMesh(pedGeo, pedMat, 11);
  pedInst.frustumCulled = false;
  pedInst.castShadow = true;
  group.add(pedInst);
  const dummy = new THREE.Object3D();

  return {
    group,
    update(snapshot: ITramSimulationSnapshot, elapsedSec: number): void {
      const blinkOn = Math.floor(elapsedSec * 4.5) % 2 === 0;
      const isNight = snapshot.timeOfDay === 'night' || snapshot.timeOfDay === 'sunset';
      aiHeadMat.emissiveIntensity = isNight ? 2.8 : 1.1;

      for (const node of sbNodes) {
        const st = snapshot.sbSignals.find((s) => s.spec.id === node.id);
        if (!st) continue;
        node.stopBarMat.emissiveIntensity = st.aspect === 'stop' ? 2.4 : 0.08;
        node.goBarMat.emissiveIntensity =
          st.aspect === 'go_straight'
            ? 2.4
            : st.aspect === 'attention_blinking' && blinkOn
              ? 2.2
              : 0.08;
      }

      for (const tNode of turnoutNodes) {
        const sw = snapshot.turnouts.find((t) => t.spec.id === tNode.id);
        if (!sw) continue;
        tNode.barMesh.rotation.z = sw.currentDirection === 'straight' ? 0 : -0.62;
      }

      snapshot.aiVehicles.forEach((veh, idx) => {
        const vis = visuals[idx];
        if (!vis) return;
        const smp = sampleTramRouteSpline(veh.sM, snapshot.selectedLine);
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
        vis.brakeMat.emissiveIntensity = veh.braking || veh.speedKmh < 2.2 ? 3.5 : isNight ? 1.15 : 0.45;
      });

      snapshot.aiPedestrians.forEach((ped, idx) => {
        const smp = sampleTramRouteSpline(ped.crossingM, snapshot.selectedLine);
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
