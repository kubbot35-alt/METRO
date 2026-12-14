import * as THREE from 'three';
import type { ITramSimulationSnapshot } from '../physics/tramPhysicsTypes';
import {
  LINE_9_SB_SIGNALS,
  LINE_9_TURNOUTS,
  LINE_17_SB_SIGNALS,
  LINE_17_TURNOUTS,
  resolveParallelRoadSignalAspect,
  sampleTramRouteSpline,
  TRAM_RIGHT_SB_SIGNAL_X_M,
  TRAM_RIGHT_TURNOUT_BOX_X_M,
  type ITramSbSignalSpec,
  type ITramTurnoutSpec,
  type TramLineId,
} from '../routes';
import { createRoundedPanelGeometry, registerTramVram } from '../vehicles/tramVehicleAssets';
import { isAiRoadTrafficAllowedAtS, isInIsolatedTramZone } from './tramZoneIsolationSpec';

export interface ISignalsAndTrafficRig {
  readonly group: THREE.Group;
  update(snapshot: ITramSimulationSnapshot, elapsedSec: number): void;
}

interface ISbSignalMeshNode {
  readonly id: string;
  readonly stopBarMat: THREE.MeshStandardMaterial;
  readonly goBarMat: THREE.MeshStandardMaterial;
  readonly roadRedMat: THREE.MeshStandardMaterial;
  readonly roadAmberMat: THREE.MeshStandardMaterial;
  readonly roadGreenMat: THREE.MeshStandardMaterial;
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

interface ILineRailInfraBundle {
  readonly group: THREE.Group;
  readonly sbNodes: readonly ISbSignalMeshNode[];
  readonly turnoutNodes: readonly ITurnoutMeshNode[];
}

function buildLineRailInfra(
  lineId: TramLineId,
  sbSpecs: readonly ITramSbSignalSpec[],
  turnoutSpecs: readonly ITramTurnoutSpec[],
  housingMat: THREE.Material,
  housingGeo: THREE.BufferGeometry,
  postGeo: THREE.BufferGeometry,
  hBarGeo: THREE.BufferGeometry,
  vBarGeo: THREE.BufferGeometry,
  turnoutBoxGeo: THREE.BufferGeometry,
  turnoutArrowMat: THREE.Material,
): ILineRailInfraBundle {
  const lineGroup = new THREE.Group();
  const sbNodes: ISbSignalMeshNode[] = [];
  const turnoutNodes: ITurnoutMeshNode[] = [];

  const sbBackGeo = createRoundedPanelGeometry(0.68, 1.02, 0.05, 0.04, 0.01);
  const sbBackMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45, metalness: 0.18 }),
    'material',
    `sb-back-${lineId}`,
  );
  const roadMastGeo = registerTramVram(new THREE.CylinderGeometry(0.09, 0.12, 6.2, 8), 'geometry', `road-sig-mast-${lineId}`);
  const roadArmGeo = createRoundedPanelGeometry(4.2, 0.11, 0.11, 0.02, 0.008);
  const roadHeadGeo = createRoundedPanelGeometry(0.42, 1.12, 0.24, 0.04, 0.01);
  const roadLensGeo = registerTramVram(new THREE.CircleGeometry(0.115, 12), 'geometry', `road-sig-lens-${lineId}`);
  const roadPoleMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.44, metalness: 0.65 }),
    'material',
    `road-sig-pole-${lineId}`,
  );

  for (const spec of sbSpecs) {
    const sample = sampleTramRouteSpline(spec.distanceM, lineId);
    const nodeRoot = new THREE.Group();
    nodeRoot.position.set(sample.x, sample.y, sample.z);
    nodeRoot.rotation.set(sample.pitchRad, sample.yawRad, 0, 'YXZ');

    // Polish SB Tram Signal ("kreski") on yellow-bordered high-visibility backing plate beside right-hand track
    const post = new THREE.Mesh(postGeo, housingMat);
    post.position.set(TRAM_RIGHT_SB_SIGNAL_X_M, 1.6, 0);
    post.castShadow = true;
    const sbBacking = new THREE.Mesh(sbBackGeo, sbBackMat);
    sbBacking.position.set(TRAM_RIGHT_SB_SIGNAL_X_M, 3.35, -0.11);
    const box = new THREE.Mesh(housingGeo, housingMat);
    box.position.set(TRAM_RIGHT_SB_SIGNAL_X_M, 3.35, 0);
    box.castShadow = true;

    const stopBarMat = registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfbbf24, emissiveIntensity: 0 }),
      'material',
      `sb-stop-${lineId}-${spec.id}`,
    );
    const goBarMat = registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xffffff, emissiveIntensity: 0 }),
      'material',
      `sb-go-${lineId}-${spec.id}`,
    );

    const stopBar = new THREE.Mesh(hBarGeo, stopBarMat);
    stopBar.position.set(0, 0.22, 0.13);
    const goBar = new THREE.Mesh(vBarGeo, goBarMat);
    goBar.position.set(0, -0.1, 0.13);
    box.add(stopBar, goBar);

    const isLoopSignal = isInIsolatedTramZone(lineId, spec.distanceM, 2);
    const roadRedMat = registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0x450a0a, emissive: 0xef4444, emissiveIntensity: 0.08 }),
      'material',
      `road-red-${lineId}-${spec.id}`,
    );
    const roadAmberMat = registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0x451a03, emissive: 0xf59e0b, emissiveIntensity: 0.08 }),
      'material',
      `road-amb-${lineId}-${spec.id}`,
    );
    const roadGreenMat = registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0x052e16, emissive: 0x22c55e, emissiveIntensity: 0.08 }),
      'material',
      `road-grn-${lineId}-${spec.id}`,
    );
    if (!isLoopSignal) {
      // Synchronized Warsaw Street Traffic Light (R/Y/G) strictly on public street junctions
      const roadMast = new THREE.Mesh(roadMastGeo, roadPoleMat);
      roadMast.position.set(11.4, 3.1, 0);
      roadMast.castShadow = true;
      const roadArm = new THREE.Mesh(roadArmGeo, roadPoleMat);
      roadArm.position.set(9.4, 5.75, 0);
      for (const [hx, hy] of [[7.8, 5.45], [11.1, 3.25]] as const) {
        const rHead = new THREE.Mesh(roadHeadGeo, housingMat);
        rHead.position.set(hx, hy, 0);
        const lR = new THREE.Mesh(roadLensGeo, roadRedMat);
        lR.position.set(0, 0.32, 0.13);
        const lA = new THREE.Mesh(roadLensGeo, roadAmberMat);
        lA.position.set(0, 0, 0.13);
        const lG = new THREE.Mesh(roadLensGeo, roadGreenMat);
        lG.position.set(0, -0.32, 0.13);
        rHead.add(lR, lA, lG);
        nodeRoot.add(rHead);
      }
      nodeRoot.add(roadMast, roadArm);
    }

    nodeRoot.add(post, sbBacking, box);
    lineGroup.add(nodeRoot);
    sbNodes.push({ id: spec.id, stopBarMat, goBarMat, roadRedMat, roadAmberMat, roadGreenMat });
  }

  for (const sw of turnoutSpecs) {
    const sample = sampleTramRouteSpline(sw.distanceM, lineId);
    const swRoot = new THREE.Group();
    swRoot.position.set(sample.x, sample.y, sample.z);
    swRoot.rotation.set(sample.pitchRad, sample.yawRad, 0, 'YXZ');

    const box = new THREE.Mesh(turnoutBoxGeo, housingMat);
    box.position.set(TRAM_RIGHT_TURNOUT_BOX_X_M, 0.42, 0);
    const barMesh = new THREE.Mesh(vBarGeo, turnoutArrowMat);
    barMesh.position.set(0, 0, 0.12);
    box.add(barMesh);
    swRoot.add(box);
    lineGroup.add(swRoot);
    turnoutNodes.push({ id: sw.id, barMesh });
  }

  return { group: lineGroup, sbNodes, turnoutNodes };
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
  const turnoutBoxGeo = createRoundedPanelGeometry(0.42, 0.42, 0.22, 0.04, 0.01);
  const turnoutArrowMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x38bdf8, emissiveIntensity: 1.6 }),
    'material',
    'turnout-arrow',
  );

  const line9Infra = buildLineRailInfra(
    '9',
    LINE_9_SB_SIGNALS,
    LINE_9_TURNOUTS,
    housingMat,
    housingGeo,
    postGeo,
    hBarGeo,
    vBarGeo,
    turnoutBoxGeo,
    turnoutArrowMat,
  );
  const line17Infra = buildLineRailInfra(
    '17',
    LINE_17_SB_SIGNALS,
    LINE_17_TURNOUTS,
    housingMat,
    housingGeo,
    postGeo,
    hBarGeo,
    vBarGeo,
    turnoutBoxGeo,
    turnoutArrowMat,
  );
  line17Infra.group.visible = false;
  group.add(line9Infra.group, line17Infra.group);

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

  // Crosswalk Pedestrians (11 dressed 3-part silhouettes: trousers, jacket, head)
  const pedLegGeo = registerTramVram(new THREE.CylinderGeometry(0.11, 0.12, 0.84, 8), 'geometry', 'ai-ped-legs');
  const pedTorsoGeo = registerTramVram(new THREE.CylinderGeometry(0.16, 0.14, 0.62, 8), 'geometry', 'ai-ped-torso');
  const pedHeadGeo = registerTramVram(new THREE.SphereGeometry(0.13, 10, 8), 'geometry', 'ai-ped-head');
  const pedLegMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.82 }),
    'material',
    'ai-ped-leg-mat',
  );
  const pedCoatMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 }),
    'material',
    'ai-ped-coat-mat',
  );
  const pedHeadMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.65 }),
    'material',
    'ai-ped-head-mat',
  );
  const pedLegInst = new THREE.InstancedMesh(pedLegGeo, pedLegMat, 11);
  const pedTorsoInst = new THREE.InstancedMesh(pedTorsoGeo, pedCoatMat, 11);
  const pedHeadInst = new THREE.InstancedMesh(pedHeadGeo, pedHeadMat, 11);
  const coatPalette = [0x2563eb, 0xb91c1c, 0x0f766e, 0xd97706, 0x475569, 0x7c3aed];
  const tmpColor = new THREE.Color();
  for (let pi = 0; pi < 11; pi += 1) {
    tmpColor.setHex(coatPalette[pi % coatPalette.length]);
    pedTorsoInst.setColorAt(pi, tmpColor);
  }
  if (pedTorsoInst.instanceColor) pedTorsoInst.instanceColor.needsUpdate = true;
  for (const inst of [pedLegInst, pedTorsoInst, pedHeadInst]) {
    inst.frustumCulled = false;
    inst.castShadow = true;
  }
  group.add(pedLegInst, pedTorsoInst, pedHeadInst);
  const dummy = new THREE.Object3D();

  return {
    group,
    update(snapshot: ITramSimulationSnapshot, elapsedSec: number): void {
      const blinkOn = Math.floor(elapsedSec * 4.5) % 2 === 0;
      const isNight = snapshot.timeOfDay === 'night' || snapshot.timeOfDay === 'sunset';
      aiHeadMat.emissiveIntensity = isNight ? 2.8 : 1.1;

      const isLine17 = snapshot.selectedLine === '17';
      line9Infra.group.visible = !isLine17;
      line17Infra.group.visible = isLine17;
      const activeInfra = isLine17 ? line17Infra : line9Infra;

      for (const node of activeInfra.sbNodes) {
        const st = snapshot.sbSignals.find((s) => s.spec.id === node.id);
        if (!st) continue;
        const isGo = st.aspect === 'go_straight' || st.aspect === 'go_right' || st.aspect === 'go_left';
        node.stopBarMat.emissiveIntensity = st.aspect === 'stop' ? 2.5 : 0.08;
        node.goBarMat.emissiveIntensity =
          isGo ? 2.5 : st.aspect === 'attention_blinking' && blinkOn ? 2.3 : 0.08;

        const roadAspect = resolveParallelRoadSignalAspect(st.aspect);
        node.roadRedMat.emissiveIntensity = roadAspect === 'red' ? 2.6 : 0.06;
        node.roadAmberMat.emissiveIntensity = roadAspect === 'amber' ? 2.6 : 0.06;
        node.roadGreenMat.emissiveIntensity = roadAspect === 'green' ? 2.6 : 0.06;
      }

      for (const tNode of activeInfra.turnoutNodes) {
        const sw = snapshot.turnouts.find((t) => t.spec.id === tNode.id);
        if (!sw) continue;
        tNode.barMesh.rotation.z = sw.currentDirection === 'straight' ? 0 : -0.62;
      }

      snapshot.aiVehicles.forEach((veh, idx) => {
        const vis = visuals[idx];
        if (!vis) return;
        const allowedOnStreet = isAiRoadTrafficAllowedAtS(snapshot.selectedLine, veh.sM, 4);
        vis.group.visible = allowedOnStreet;
        if (!allowedOnStreet) return;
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
        const allowed = isAiRoadTrafficAllowedAtS(snapshot.selectedLine, ped.crossingM, 8);
        if (!allowed) {
          dummy.scale.set(0, 0, 0);
          dummy.position.set(0, -50, 0);
          dummy.updateMatrix();
          pedLegInst.setMatrixAt(idx, dummy.matrix);
          pedTorsoInst.setMatrixAt(idx, dummy.matrix);
          pedHeadInst.setMatrixAt(idx, dummy.matrix);
          return;
        }
        const smp = sampleTramRouteSpline(ped.crossingM, snapshot.selectedLine);
        const cosY = Math.cos(smp.yawRad);
        const sinY = Math.sin(smp.yawRad);
        const px = smp.x + cosY * ped.lateralOffsetM;
        const pz = smp.z - sinY * ped.lateralOffsetM;
        dummy.scale.set(1, 1, 1);
        dummy.rotation.set(0, smp.yawRad + Math.PI * 0.5, 0);

        dummy.position.set(px, smp.y + 0.42, pz);
        dummy.updateMatrix();
        pedLegInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(px, smp.y + 1.12, pz);
        dummy.updateMatrix();
        pedTorsoInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(px, smp.y + 1.56, pz);
        dummy.updateMatrix();
        pedHeadInst.setMatrixAt(idx, dummy.matrix);
      });
      pedLegInst.instanceMatrix.needsUpdate = true;
      pedTorsoInst.instanceMatrix.needsUpdate = true;
      pedHeadInst.instanceMatrix.needsUpdate = true;
    },
  };
}
