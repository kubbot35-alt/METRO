import * as THREE from 'three';
import {
  LINE_9_SECTION_INSULATORS,
  LINE_9_TOTAL_DISTANCE_M,
  sampleLine9Spline,
} from '../routes';
import { createRoundedPanelGeometry, registerTramVram } from '../vehicles/tramVehicleAssets';

export interface ITrackAndCatenaryRig {
  readonly group: THREE.Group;
  setWetness(isRain: boolean, isWinter?: boolean): void;
}

function buildTerminalLoopReturnRibbon(
  centerS: number,
  radiusX: number,
  mat: THREE.Material,
): THREE.Mesh {
  const pts: THREE.Vector3[] = [];
  const baseSample = sampleLine9Spline(centerS);
  for (let i = 0; i <= 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    const lx = baseSample.x + Math.cos(a) * radiusX - radiusX;
    const lz = baseSample.z + Math.sin(a) * 32;
    pts.push(new THREE.Vector3(lx, baseSample.y + 0.04, lz));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const geo = registerTramVram(new THREE.TubeGeometry(curve, 48, 1.45, 6, true), 'geometry', 'loop-ribbon');
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.y = 0.08;
  return mesh;
}

export function createTrackAndCatenaryRig(): ITrackAndCatenaryRig {
  const group = new THREE.Group();

  const asphaltMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.78, metalness: 0.1 }),
    'material',
    'corridor-asphalt',
  );
  const sedumGreenMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x2d5a3c, roughness: 0.86, metalness: 0.04 }),
    'material',
    'sedum-trackbed',
  );
  const bridgeDeckMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.65, metalness: 0.16 }),
    'material',
    'bridge-deck',
  );
  const steelRailMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 }),
    'material',
    'steel-rail',
  );
  const poleMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.6 }),
    'material',
    'catenary-pole',
  );
  const wireMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.75 }),
    'material',
    'contact-wire',
  );
  const insulatorMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0xf5c71a,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      roughness: 0.3,
    }),
    'material',
    'section-insulator',
  );

  const groundGeo = registerTramVram(new THREE.PlaneGeometry(420, 3600), 'geometry', 'city-ground');
  groundGeo.rotateX(-Math.PI * 0.5);
  const groundMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.92, metalness: 0.04 }),
    'material',
    'city-ground-mat',
  );
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.position.set(0, -0.12, -1600);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  const leftRailPts: THREE.Vector3[] = [];
  const rightRailPts: THREE.Vector3[] = [];
  const wirePts: THREE.Vector3[] = [];

  const segLen = 16;
  const segCount = Math.floor(LINE_9_TOTAL_DISTANCE_M / segLen);
  const roadStripGeo = createRoundedPanelGeometry(15.5, 0.14, segLen + 0.4, 0.05, 0.01);
  const trackStripGeo = createRoundedPanelGeometry(3.4, 0.18, segLen + 0.3, 0.06, 0.02);

  for (let i = 0; i <= segCount; i += 1) {
    const s = Math.min(LINE_9_TOTAL_DISTANCE_M, i * segLen);
    const sample = sampleLine9Spline(s);
    const cosY = Math.cos(sample.yawRad);
    const sinY = Math.sin(sample.yawRad);
    const rightX = cosY * 0.717;
    const rightZ = -sinY * 0.717;

    leftRailPts.push(new THREE.Vector3(sample.x - rightX, sample.y + 0.11, sample.z - rightZ));
    rightRailPts.push(new THREE.Vector3(sample.x + rightX, sample.y + 0.11, sample.z + rightZ));
    wirePts.push(new THREE.Vector3(sample.x, sample.y + sample.wireHeightM, sample.z));

    if (i < segCount) {
      const midSample = sampleLine9Spline(s + segLen * 0.5);
      const roadMesh = new THREE.Mesh(
        roadStripGeo,
        midSample.surfaceType === 'bridge_viaduct' ? bridgeDeckMat : asphaltMat,
      );
      roadMesh.position.set(midSample.x, midSample.y - 0.02, midSample.z);
      roadMesh.rotation.set(midSample.pitchRad, midSample.yawRad, 0, 'YXZ');
      roadMesh.receiveShadow = true;
      group.add(roadMesh);

      const bedMat =
        midSample.surfaceType === 'ballast_green'
          ? sedumGreenMat
          : midSample.surfaceType === 'bridge_viaduct'
            ? bridgeDeckMat
            : asphaltMat;
      const bedMesh = new THREE.Mesh(trackStripGeo, bedMat);
      bedMesh.position.set(midSample.x, midSample.y + 0.01, midSample.z);
      bedMesh.rotation.set(midSample.pitchRad, midSample.yawRad, 0, 'YXZ');
      group.add(bedMesh);
    }
  }

  group.add(
    buildTerminalLoopReturnRibbon(70, 22, asphaltMat),
    buildTerminalLoopReturnRibbon(3075, -24, asphaltMat),
  );

  const leftRailGeo = registerTramVram(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(leftRailPts), 360, 0.035, 6, false),
    'geometry',
    'rail-l',
  );
  const rightRailGeo = registerTramVram(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rightRailPts), 360, 0.035, 6, false),
    'geometry',
    'rail-r',
  );
  const contactWireGeo = registerTramVram(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wirePts), 360, 0.022, 6, false),
    'geometry',
    'wire-600v',
  );
  group.add(
    new THREE.Mesh(leftRailGeo, steelRailMat),
    new THREE.Mesh(rightRailGeo, steelRailMat),
    new THREE.Mesh(contactWireGeo, wireMat),
  );

  const poleStep = 32;
  const poleCount = Math.floor(LINE_9_TOTAL_DISTANCE_M / poleStep);
  const poleColumnGeo = registerTramVram(new THREE.CylinderGeometry(0.11, 0.15, 6.2, 10), 'geometry', 'pole-col');
  const armBeamGeo = registerTramVram(new THREE.CylinderGeometry(0.04, 0.05, 2.7, 8), 'geometry', 'pole-arm');
  armBeamGeo.rotateZ(Math.PI * 0.5);

  const poleInst = new THREE.InstancedMesh(poleColumnGeo, poleMat, poleCount);
  const armInst = new THREE.InstancedMesh(armBeamGeo, poleMat, poleCount);
  poleInst.frustumCulled = false;
  armInst.frustumCulled = false;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < poleCount; i += 1) {
    const sample = sampleLine9Spline(i * poleStep + 12);
    const cosY = Math.cos(sample.yawRad);
    const sinY = Math.sin(sample.yawRad);
    const px = sample.x - cosY * 2.55;
    const pz = sample.z + sinY * 2.55;

    dummy.position.set(px, sample.y + 3.05, pz);
    dummy.rotation.set(0, sample.yawRad, 0);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sample.x - cosY * 1.25, sample.y + sample.wireHeightM + 0.12, sample.z + sinY * 1.25);
    dummy.rotation.set(0, sample.yawRad, 0);
    dummy.updateMatrix();
    armInst.setMatrixAt(i, dummy.matrix);
  }
  poleInst.instanceMatrix.needsUpdate = true;
  armInst.instanceMatrix.needsUpdate = true;
  group.add(poleInst, armInst);

  const insGeo = createRoundedPanelGeometry(0.75, 0.22, 1.4, 0.04, 0.015);
  for (const zone of LINE_9_SECTION_INSULATORS) {
    const midS = (zone.startM + zone.endM) * 0.5;
    const sample = sampleLine9Spline(midS);
    const marker = new THREE.Mesh(insGeo, insulatorMat);
    marker.position.set(sample.x, sample.y + sample.wireHeightM + 0.08, sample.z);
    marker.rotation.set(sample.pitchRad, sample.yawRad, 0, 'YXZ');
    group.add(marker);
  }

  return {
    group,
    setWetness(isRain: boolean, isWinter = false): void {
      asphaltMat.color.setHex(isWinter ? 0x94a3b8 : 0x1e2430);
      asphaltMat.roughness = isWinter ? 0.36 : isRain ? 0.22 : 0.78;
      asphaltMat.metalness = isWinter ? 0.25 : isRain ? 0.35 : 0.1;
      sedumGreenMat.color.setHex(isWinter ? 0xcbd5e1 : 0x2d5a3c);
      groundMat.color.setHex(isWinter ? 0xdbeafe : 0x161b24);
      bridgeDeckMat.color.setHex(isWinter ? 0xa5b4fc : 0x3b4252);
      bridgeDeckMat.roughness = isWinter ? 0.38 : isRain ? 0.25 : 0.65;
    },
  };
}
