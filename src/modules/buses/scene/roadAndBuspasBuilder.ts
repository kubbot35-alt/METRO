import * as THREE from 'three';
import {
  LINE_175_CHARGER_ZONES,
  LINE_175_TOTAL_DISTANCE_M,
  sampleLine175Spline,
} from '../routes';
import { createBusRoundedGeometry, registerBusVram } from '../vehicles/busVehicleAssets';

export interface IRoadAndBuspasRig {
  readonly group: THREE.Group;
  setWetness(isRain: boolean, isWinter?: boolean): void;
}

function createCobbleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#334155';
    for (let y = 0; y < 256; y += 16) {
      const shift = (y / 16) % 2 === 0 ? 0 : 12;
      for (let x = 0; x < 256; x += 24) {
        ctx.fillRect((x + shift) % 256, y, 20, 12);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return registerBusVram(tex, 'texture', 'royal-cobble');
}

export function createRoadAndBuspasRig(): IRoadAndBuspasRig {
  const group = new THREE.Group();

  const asphaltMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.76, metalness: 0.1 }),
    'material',
    'bus-asphalt',
  );
  const buspasRedMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x881d24, roughness: 0.68, metalness: 0.08 }),
    'material',
    'buspas-red',
  );
  const cobbleMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      map: createCobbleTexture(),
      roughness: 0.72,
      metalness: 0.12,
    }),
    'material',
    'royal-cobble-mat',
  );
  const curbMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 }),
    'material',
    'road-curb',
  );

  const groundGeo = registerBusVram(new THREE.PlaneGeometry(460, 4000), 'geometry', 'bus-city-ground');
  groundGeo.rotateX(-Math.PI * 0.5);
  const groundMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x151b24, roughness: 0.92 }),
    'material',
    'bus-ground-mat',
  );
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.position.set(0, -0.12, -1800);
  group.add(groundMesh);

  const segLen = 18;
  const segCount = Math.floor(LINE_175_TOTAL_DISTANCE_M / segLen);
  const wideRoadGeo = createBusRoundedGeometry(14.2, 0.14, segLen + 0.4, 0.05, 0.01);
  const royalRoadGeo = createBusRoundedGeometry(9.2, 0.15, segLen + 0.4, 0.05, 0.01);
  const buspasGeo = createBusRoundedGeometry(3.15, 0.16, segLen + 0.3, 0.04, 0.01);
  const curbGeo = createBusRoundedGeometry(0.32, 0.26, segLen + 0.2, 0.03, 0.01);

  for (let i = 0; i < segCount; i += 1) {
    const s = i * segLen + segLen * 0.5;
    const smp = sampleLine175Spline(s);
    const isCobble = smp.surfaceType === 'royal_route_cobble';

    const roadMesh = new THREE.Mesh(
      isCobble ? royalRoadGeo : wideRoadGeo,
      isCobble ? cobbleMat : asphaltMat,
    );
    roadMesh.position.set(smp.x, smp.y - 0.02, smp.z);
    roadMesh.rotation.set(smp.pitchRad, smp.yawRad, 0, 'YXZ');
    group.add(roadMesh);

    const cosY = Math.cos(smp.yawRad);
    const sinY = Math.sin(smp.yawRad);

    if (smp.hasBuspas) {
      const bp = new THREE.Mesh(buspasGeo, buspasRedMat);
      bp.position.set(
        smp.x + cosY * smp.buspasLaneOffsetM,
        smp.y + 0.01,
        smp.z - sinY * smp.buspasLaneOffsetM,
      );
      bp.rotation.set(smp.pitchRad, smp.yawRad, 0, 'YXZ');
      group.add(bp);
    }

    const rightCurb = new THREE.Mesh(curbGeo, curbMat);
    rightCurb.position.set(
      smp.x + cosY * (smp.curbRightOffsetM + 1.45),
      smp.y + 0.08,
      smp.z - sinY * (smp.curbRightOffsetM + 1.45),
    );
    rightCurb.rotation.set(smp.pitchRad, smp.yawRad, 0, 'YXZ');
    group.add(rightCurb);
  }

  // Sculpted Linden Tree Boulevard along Al. Żwirki i Wigury (InstancedMesh, frustumCulled = false)
  const treeCount = 76;
  const trunkGeo = registerBusVram(new THREE.CylinderGeometry(0.16, 0.24, 3.4, 8), 'geometry', 'tree-trunk');
  const crownGeo = registerBusVram(new THREE.SphereGeometry(1.85, 10, 10), 'geometry', 'tree-crown');
  const trunkMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 }), 'material', 'trunk-mat');
  const crownMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.75 }), 'material', 'crown-mat');
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
  trunkInst.frustumCulled = false;
  crownInst.frustumCulled = false;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < treeCount; i += 1) {
    const s = 230 + Math.floor(i / 2) * 34;
    const smp = sampleLine175Spline(s);
    const side = i % 2 === 0 ? -1 : 1;
    const lat = side * 8.4;
    const cosY = Math.cos(smp.yawRad);
    const sinY = Math.sin(smp.yawRad);
    const tx = smp.x + cosY * lat;
    const tz = smp.z - sinY * lat;

    dummy.position.set(tx, smp.y + 1.7, tz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, smp.y + 4.3, tz);
    dummy.updateMatrix();
    crownInst.setMatrixAt(i, dummy.matrix);
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  group.add(trunkInst, crownInst);

  // 450 kW Pantograph Fast Chargers at Chopin Airport & Piłsudski Sq.
  const mastMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.65 }),
    'material',
    'chg-mast',
  );
  const dockGreenMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.75 }),
    'material',
    'chg-dock-green',
  );
  const mastColGeo = registerBusVram(new THREE.CylinderGeometry(0.18, 0.22, 5.2, 12), 'geometry', 'chg-col');
  const mastArmGeo = createBusRoundedGeometry(2.6, 0.24, 0.55, 0.06, 0.02);
  const dockBayGeo = createBusRoundedGeometry(2.85, 0.05, 12.2, 0.08, 0.01);

  for (const zone of LINE_175_CHARGER_ZONES) {
    const smp = sampleLine175Spline(zone.centerS);
    const chgGroup = new THREE.Group();
    chgGroup.position.set(smp.x, smp.y, smp.z);
    chgGroup.rotation.set(smp.pitchRad, smp.yawRad, 0, 'YXZ');

    const dockBay = new THREE.Mesh(dockBayGeo, dockGreenMat);
    dockBay.position.set(zone.lateralOffsetM, 0.06, 0);
    const mastCol = new THREE.Mesh(mastColGeo, mastMat);
    mastCol.position.set(zone.lateralOffsetM + 2.1, 2.6, -2.0);
    const mastArm = new THREE.Mesh(mastArmGeo, mastMat);
    mastArm.position.set(zone.lateralOffsetM + 0.9, 4.95, -2.0);
    const hood = new THREE.Mesh(createBusRoundedGeometry(1.15, 0.16, 0.9, 0.04, 0.01), dockGreenMat);
    hood.position.set(zone.lateralOffsetM, 4.78, -2.0);

    chgGroup.add(dockBay, mastCol, mastArm, hood);
    group.add(chgGroup);
  }

  return {
    group,
    setWetness(isRain: boolean, isWinter = false): void {
      asphaltMat.roughness = isRain || isWinter ? 0.22 : 0.76;
      asphaltMat.metalness = isRain || isWinter ? 0.34 : 0.1;
      asphaltMat.color.setHex(isWinter ? 0x64748b : 0x1e2430);
      cobbleMat.roughness = isRain || isWinter ? 0.26 : 0.72;
      groundMat.color.setHex(isWinter ? 0xe2e8f0 : 0x151b24);
      curbMat.color.setHex(isWinter ? 0xcbd5e1 : 0x64748b);
      crownMat.color.setHex(isWinter ? 0xdbeafe : 0x166534);
    },
  };
}
