import * as THREE from 'three';
import { sampleTramRouteSpline, sampleTramTrackPose, type TramLineId, type TramStartMode } from '../routes';
import { createRoundedPanelGeometry, registerTramVram } from '../vehicles/tramVehicleAssets';
import {
  DEPOT_R3_CONTACT_WIRE_Y_M,
  DEPOT_R3_HALF_GAUGE_M,
  DEPOT_R3_MESSENGER_WIRE_Y_M,
  TRAM_STEEL_RAIL_TOP_Y_M,
} from './depotR3LayoutSpec';
import { createDepotSignTexture } from './depotR3Materials';
import {
  getTramTerminalLoopDescriptors,
  sampleBalloonLoopTrackPoints,
  sampleLoopSidingTrackPoints,
  type ITramLoopArcPoint,
  type ITramTerminalLoopDescriptor,
} from './tramZoneIsolationSpec';

export interface ITramTerminalLoopsRig {
  readonly group: THREE.Group;
  setContext(lineId: TramLineId, startMode: TramStartMode): void;
}

interface ILoopMaterials {
  readonly plazaMat: THREE.Material;
  readonly curbMat: THREE.Material;
  readonly lawnMat: THREE.Material;
  readonly hedgeMat: THREE.Material;
  readonly railMat: THREE.Material;
  readonly wireMat: THREE.Material;
  readonly steelMat: THREE.Material;
  readonly yellowMat: THREE.Material;
  readonly redMat: THREE.Material;
  readonly kioskWallMat: THREE.Material;
  readonly glassMat: THREE.Material;
}

function createLoopPavingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#6c747f';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 32) {
        const shade = ((x * 7 + y * 13) % 19) - 9;
        ctx.fillStyle = `rgb(${108 + shade},${115 + shade},${125 + shade})`;
        ctx.fillRect(x + 1, y + 1, 30, 30);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 14);
  return registerTramVram(tex, 'texture', 'loop-plaza-paving-tex');
}

function createLoopMaterials(): ILoopMaterials {
  const mat = <T extends THREE.Material>(m: T, key: string): T => registerTramVram(m, 'material', key);
  const pavingTex = createLoopPavingTexture();
  return {
    plazaMat: mat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: pavingTex, roughness: 0.88, metalness: 0.04 }), 'loop-plaza'),
    curbMat: mat(new THREE.MeshStandardMaterial({ color: 0x9aa2ac, roughness: 0.84, metalness: 0.06 }), 'loop-curb'),
    lawnMat: mat(new THREE.MeshStandardMaterial({ color: 0x456b3b, roughness: 0.94, metalness: 0.02 }), 'loop-lawn'),
    hedgeMat: mat(new THREE.MeshStandardMaterial({ color: 0x2f532a, roughness: 0.9, metalness: 0.02 }), 'loop-hedge'),
    railMat: mat(new THREE.MeshStandardMaterial({ color: 0xd0dce8, roughness: 0.18, metalness: 0.9 }), 'loop-rail'),
    wireMat: mat(new THREE.MeshStandardMaterial({ color: 0x3b4856, roughness: 0.34, metalness: 0.8 }), 'loop-wire'),
    steelMat: mat(new THREE.MeshStandardMaterial({ color: 0x27313d, roughness: 0.46, metalness: 0.65 }), 'loop-steel'),
    yellowMat: mat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.42, metalness: 0.14 }), 'loop-yellow'),
    redMat: mat(new THREE.MeshStandardMaterial({ color: 0xc81e2b, roughness: 0.42, metalness: 0.16 }), 'loop-red'),
    kioskWallMat: mat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.68, metalness: 0.08 }), 'loop-kiosk'),
    glassMat: mat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.18, metalness: 0.6 }), 'loop-glass'),
  };
}

function addOffsetCurveTube(
  parent: THREE.Group,
  pts: readonly ITramLoopArcPoint[],
  zSign: 1 | -1,
  latOffset: number,
  yHeight: number,
  radius: number,
  mat: THREE.Material,
  key: string,
): void {
  const vecs = pts.map((p) => {
    const nx = Math.cos(p.yawRad);
    const nz = -Math.sin(p.yawRad);
    return new THREE.Vector3(p.x + nx * latOffset, yHeight, (p.z + nz * latOffset) * zSign);
  });
  const curve = new THREE.CatmullRomCurve3(vecs);
  const geo = registerTramVram(new THREE.TubeGeometry(curve, Math.max(18, pts.length * 2), radius, 6, false), 'geometry', key);
  parent.add(new THREE.Mesh(geo, mat));
}

function addLoopTrackAndCatenary(
  parent: THREE.Group,
  desc: ITramTerminalLoopDescriptor,
  zSign: 1 | -1,
  mats: ILoopMaterials,
): void {
  const arcPts = sampleBalloonLoopTrackPoints(11.5, 18, -3.2, 24);
  const railTubeY = TRAM_STEEL_RAIL_TOP_Y_M - 0.042;
  addOffsetCurveTube(parent, arcPts, zSign, -DEPOT_R3_HALF_GAUGE_M, railTubeY, 0.042, mats.railMat, `lp-ra-${desc.id}`);
  addOffsetCurveTube(parent, arcPts, zSign, DEPOT_R3_HALF_GAUGE_M, railTubeY, 0.042, mats.railMat, `lp-rb-${desc.id}`);
  addOffsetCurveTube(parent, arcPts, zSign, 0, DEPOT_R3_CONTACT_WIRE_Y_M, 0.015, mats.wireMat, `lp-cw-${desc.id}`);
  addOffsetCurveTube(parent, arcPts, zSign, 0, DEPOT_R3_MESSENGER_WIRE_Y_M, 0.012, mats.wireMat, `lp-mw-${desc.id}`);

  const sidingPts = sampleLoopSidingTrackPoints(-8.6, 4, 24, 12);
  addOffsetCurveTube(parent, sidingPts, zSign, -DEPOT_R3_HALF_GAUGE_M, railTubeY, 0.04, mats.railMat, `lp-sra-${desc.id}`);
  addOffsetCurveTube(parent, sidingPts, zSign, DEPOT_R3_HALF_GAUGE_M, railTubeY, 0.04, mats.railMat, `lp-srb-${desc.id}`);
  addOffsetCurveTube(parent, sidingPts, zSign, 0, DEPOT_R3_CONTACT_WIRE_Y_M, 0.014, mats.wireMat, `lp-scw-${desc.id}`);

  const buffer = new THREE.Mesh(createRoundedPanelGeometry(2.1, 0.72, 0.55, 0.04, 0.01), mats.yellowMat);
  buffer.position.set(-8.6, 0.42, 24.8 * zSign);
  parent.add(buffer);

  // Perimeter catenary masts & radial support arms around the balloon turnaround
  const mastGeo = registerTramVram(new THREE.CylinderGeometry(0.11, 0.15, 7.1, 8), 'geometry', `lp-mast-${desc.id}`);
  const armGeo = createRoundedPanelGeometry(3.4, 0.08, 0.08, 0.015, 0.005);
  for (let i = 4; i < arcPts.length - 3; i += 6) {
    const p = arcPts[i];
    const mast = new THREE.Mesh(mastGeo, mats.steelMat);
    const outX = p.x < -11.5 ? p.x - 2.4 : p.x + 2.4;
    mast.position.set(outX, 3.55, p.z * zSign);
    const arm = new THREE.Mesh(armGeo, mats.steelMat);
    arm.position.set((p.x + outX) * 0.5, 5.72, p.z * zSign);
    parent.add(mast, arm);
  }
}

function addLoopPlatformsAndDispatchKiosk(
  parent: THREE.Group,
  desc: ITramTerminalLoopDescriptor,
  zSign: 1 | -1,
  mats: ILoopMaterials,
): void {
  // Arrival platform (Peron dla wysiadających) flanking the incoming track at x = -5.8
  const arrPlat = new THREE.Mesh(createRoundedPanelGeometry(2.5, 0.28, 24, 0.05, 0.015), mats.curbMat);
  arrPlat.position.set(-5.7, 0.14, 4 * zSign);
  const arrTactile = new THREE.Mesh(createRoundedPanelGeometry(0.22, 0.3, 23.4, 0.02, 0.006), mats.yellowMat);
  arrTactile.position.set(-4.58, 0.15, 4 * zSign);
  parent.add(arrPlat, arrTactile);

  // Ekspedycja Tramwajów Warszawskich dispatch pavilion inside the loop hub
  const kiosk = new THREE.Group();
  kiosk.position.set(-11.5, 0, 16.5 * zSign);
  const body = new THREE.Mesh(createRoundedPanelGeometry(4.6, 3.1, 6.2, 0.1, 0.025), mats.kioskWallMat);
  body.position.y = 1.55;
  const roof = new THREE.Mesh(createRoundedPanelGeometry(5.2, 0.28, 6.8, 0.05, 0.012), mats.steelMat);
  roof.position.y = 3.22;
  const fasciaY = new THREE.Mesh(createRoundedPanelGeometry(5.26, 0.26, 6.86, 0.02, 0.008), mats.yellowMat);
  fasciaY.position.y = 3.0;
  const fasciaR = new THREE.Mesh(createRoundedPanelGeometry(5.26, 0.14, 6.86, 0.02, 0.006), mats.redMat);
  fasciaR.position.y = 2.82;
  const win = new THREE.Mesh(createRoundedPanelGeometry(4.68, 1.25, 4.4, 0.02, 0.008), mats.glassMat);
  win.position.y = 1.82;
  const signTex = createDepotSignTexture(desc.namePl, desc.subtitlePl, '#f5c71a', `lp-sign-${desc.id}`);
  const signMat = registerTramVram(new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }), 'material', `lp-smat-${desc.id}`);
  const signPlane = new THREE.Mesh(registerTramVram(new THREE.PlaneGeometry(4.8, 0.78), 'geometry', `lp-sgeo-${desc.id}`), signMat);
  signPlane.position.set(0, 3.72, -3.3 * zSign);
  if (zSign === 1) signPlane.rotation.y = Math.PI;
  kiosk.add(body, roof, fasciaY, fasciaR, win, signPlane);
  parent.add(kiosk);

  // Stabled reserve tram on layover siding (x = -8.6, z = 14 * zSign)
  const stabled = new THREE.Group();
  stabled.position.set(-8.6, 0, 15.5 * zSign);
  const car = new THREE.Mesh(createRoundedPanelGeometry(2.34, 2.7, 13.5, 0.15, 0.03), mats.yellowMat);
  car.position.y = 1.52;
  const skirt = new THREE.Mesh(createRoundedPanelGeometry(2.36, 0.58, 13.54, 0.06, 0.02), mats.redMat);
  skirt.position.y = 0.62;
  const glass = new THREE.Mesh(createRoundedPanelGeometry(2.38, 0.94, 12.8, 0.04, 0.015), mats.glassMat);
  glass.position.y = 1.98;
  stabled.add(car, skirt, glass);
  parent.add(stabled);
}

function buildSingleTerminalLoop(desc: ITramTerminalLoopDescriptor, mats: ILoopMaterials): THREE.Group {
  const root = new THREE.Group();
  root.name = `tram-terminal-loop-${desc.lineId}-${desc.id}`;
  const smp = sampleTramTrackPose(desc.stopDistanceM, desc.lineId, 'player');
  root.position.set(smp.x, smp.y, smp.z);
  root.rotation.set(0, smp.yawRad, 0);
  const zSign: 1 | -1 = desc.isStartTerminus ? 1 : -1;

  // Dedicated off-street paved loop plaza (zero car lanes!) + central green loop island
  const plaza = new THREE.Mesh(registerTramVram(new THREE.PlaneGeometry(36, 66), 'geometry', `lp-pad-${desc.id}`), mats.plazaMat);
  plaza.rotation.x = -Math.PI * 0.5;
  plaza.position.set(-9.5, 0.024, 12 * zSign);
  plaza.receiveShadow = true;

  const lawn = new THREE.Mesh(registerTramVram(new THREE.CircleGeometry(7.2, 24), 'geometry', `lp-lawn-${desc.id}`), mats.lawnMat);
  lawn.rotation.x = -Math.PI * 0.5;
  lawn.position.set(-11.5, 0.04, 18.5 * zSign);
  lawn.receiveShadow = true;

  // Perimeter granite border & green hedge enclosing the off-street loop plaza
  const sideCurbGeo = createRoundedPanelGeometry(0.45, 0.32, 66, 0.04, 0.01);
  const rearCurbGeo = createRoundedPanelGeometry(36, 0.32, 0.45, 0.04, 0.01);
  const hedgeSideGeo = createRoundedPanelGeometry(0.95, 1.15, 64, 0.25, 0.06);
  const hedgeRearGeo = createRoundedPanelGeometry(35, 1.15, 0.95, 0.25, 0.06);

  const curbL = new THREE.Mesh(sideCurbGeo, mats.curbMat);
  curbL.position.set(-27.4, 0.16, 12 * zSign);
  const curbR = new THREE.Mesh(sideCurbGeo, mats.curbMat);
  curbR.position.set(8.4, 0.16, 12 * zSign);
  const curbRear = new THREE.Mesh(rearCurbGeo, mats.curbMat);
  curbRear.position.set(-9.5, 0.16, 44.8 * zSign);
  const hedgeL = new THREE.Mesh(hedgeSideGeo, mats.hedgeMat);
  hedgeL.position.set(-28.1, 0.58, 12 * zSign);
  const hedgeR = new THREE.Mesh(hedgeSideGeo, mats.hedgeMat);
  hedgeR.position.set(9.1, 0.58, 12 * zSign);
  const hedgeRear = new THREE.Mesh(hedgeRearGeo, mats.hedgeMat);
  hedgeRear.position.set(-9.5, 0.58, 45.5 * zSign);

  root.add(plaza, lawn, curbL, curbR, curbRear, hedgeL, hedgeR, hedgeRear);
  addLoopTrackAndCatenary(root, desc, zSign, mats);
  addLoopPlatformsAndDispatchKiosk(root, desc, zSign, mats);

  // Continuous spline-following paved throat ribbon seamlessly linking loop exit/entry to main street corridor
  const throatMin = Math.min(desc.stopDistanceM, desc.throatEndM);
  const throatMax = Math.max(desc.stopDistanceM, desc.throatEndM);
  const cos0 = Math.cos(smp.yawRad);
  const sin0 = Math.sin(smp.yawRad);
  const toLocal = (wx: number, wz: number): { readonly lx: number; readonly lz: number } => ({
    lx: (wx - smp.x) * cos0 - (wz - smp.z) * sin0,
    lz: (wx - smp.x) * sin0 + (wz - smp.z) * cos0,
  });

  const tPos: number[] = [];
  const tNorm: number[] = [];
  const tUv: number[] = [];
  const tIdx: number[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i += 1) {
    const s = throatMin + ((throatMax - throatMin) * i) / steps;
    const p = sampleTramRouteSpline(s, desc.lineId);
    const cY = Math.cos(p.yawRad);
    const sY = Math.sin(p.yawRad);
    const lPt = toLocal(p.x + cY * -7.2, p.z - sY * -7.2);
    const rPt = toLocal(p.x + cY * 4.4, p.z - sY * 4.4);
    tPos.push(lPt.lx, 0.018, lPt.lz, rPt.lx, 0.018, rPt.lz);
    tNorm.push(0, 1, 0, 0, 1, 0);
    tUv.push(0, i / 4, 1, i / 4);
    if (i < steps) {
      const a = i * 2;
      tIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const throatGeo = registerTramVram(new THREE.BufferGeometry(), 'geometry', `lp-throat-${desc.id}`);
  throatGeo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
  throatGeo.setAttribute('normal', new THREE.Float32BufferAttribute(tNorm, 3));
  throatGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tUv, 2));
  throatGeo.setIndex(tIdx);
  const throatMesh = new THREE.Mesh(throatGeo, mats.plazaMat);
  throatMesh.receiveShadow = true;
  root.add(throatMesh);
  return root;
}

/**
 * Builds dedicated off-street Warsaw tram terminal loop hubs for Lines 9 and 17
 * (Pl. Narutowicza, Wiatraczna, PKP Służewiec, Rondo ONZ) isolated from car lanes.
 */
export function createTramTerminalLoopsRig(): ITramTerminalLoopsRig {
  const group = new THREE.Group();
  group.name = 'tram-offstreet-terminal-loops';
  const mats = createLoopMaterials();

  const entries: { readonly desc: ITramTerminalLoopDescriptor; readonly node: THREE.Group }[] = [];
  for (const lineId of ['9', '17'] as const) {
    for (const desc of getTramTerminalLoopDescriptors(lineId)) {
      const node = buildSingleTerminalLoop(desc, mats);
      node.visible = lineId === '9';
      group.add(node);
      entries.push({ desc, node });
    }
  }

  return {
    group,
    setContext(lineId: TramLineId, startMode: TramStartMode): void {
      const isColdDark = startMode === 'depot_r3_cold_dark';
      for (const e of entries) {
        e.node.visible = e.desc.lineId === lineId && !(isColdDark && e.desc.hideInColdDarkDepot);
      }
    },
  };
}
