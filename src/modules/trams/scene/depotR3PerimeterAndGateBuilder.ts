import * as THREE from 'three';
import { sampleTramRouteSpline } from '../routes';
import { createRoundedPanelGeometry, registerTramVram } from '../vehicles/tramVehicleAssets';
import {
  DEPOT_R3_CONTACT_WIRE_Y_M,
  DEPOT_R3_HALL_GATE_S_M,
  DEPOT_R3_HALL_START_S_M,
  DEPOT_R3_HALF_GAUGE_M,
  DEPOT_R3_MESSENGER_WIRE_Y_M,
  TRAM_STEEL_RAIL_TOP_Y_M,
} from './depotR3LayoutSpec';
import { createDepotSignTexture, type IDepotR3MaterialSuite } from './depotR3Materials';
import { R3_DEPOT_GATE_PORTAL_S_M } from './tramZoneIsolationSpec';

interface IDepotLocalOrigin {
  readonly originX: number;
  readonly originZ: number;
  readonly gateLocalX: number;
  readonly gateLocalZ: number;
  readonly gateYawRad: number;
}

function computeDepotLocalGatePose(): IDepotLocalOrigin {
  const back = sampleTramRouteSpline(DEPOT_R3_HALL_START_S_M, '17');
  const gateHall = sampleTramRouteSpline(DEPOT_R3_HALL_GATE_S_M, '17');
  const originX = (back.x + gateHall.x) * 0.5;
  const originZ = (back.z + gateHall.z) * 0.5;
  const streetGate = sampleTramRouteSpline(R3_DEPOT_GATE_PORTAL_S_M, '17');
  return {
    originX,
    originZ,
    gateLocalX: streetGate.x - originX,
    gateLocalZ: streetGate.z - originZ,
    gateYawRad: streetGate.yawRad,
  };
}

function addFenceSpan(
  parent: THREE.Group,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  mats: IDepotR3MaterialSuite,
  fenceMat: THREE.Material,
): void {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len < 1.2) return;
  const yaw = Math.atan2(dx, dz);
  const cx = (x1 + x2) * 0.5;
  const cz = (z1 + z2) * 0.5;

  const base = new THREE.Mesh(createRoundedPanelGeometry(0.26, 0.72, len, 0.02, 0.008), mats.concreteCurbMat);
  base.position.set(cx, 0.36, cz);
  base.rotation.y = yaw;
  const railTop = new THREE.Mesh(createRoundedPanelGeometry(0.1, 0.08, len, 0.01, 0.004), fenceMat);
  railTop.position.set(cx, 2.38, cz);
  railTop.rotation.y = yaw;
  const railMid = new THREE.Mesh(createRoundedPanelGeometry(0.08, 0.06, len, 0.01, 0.004), fenceMat);
  railMid.position.set(cx, 1.52, cz);
  railMid.rotation.y = yaw;
  const meshPanel = new THREE.Mesh(createRoundedPanelGeometry(0.04, 1.62, len, 0.005, 0.002), fenceMat);
  meshPanel.position.set(cx, 1.54, cz);
  meshPanel.rotation.y = yaw;
  parent.add(base, railTop, railMid, meshPanel);

  const posts = Math.max(2, Math.floor(len / 5.5));
  const postGeo = createRoundedPanelGeometry(0.14, 2.48, 0.14, 0.015, 0.006);
  for (let i = 0; i <= posts; i += 1) {
    const t = i / posts;
    const p = new THREE.Mesh(postGeo, mats.steelDarkMat);
    p.position.set(x1 + dx * t, 1.24, z1 + dz * t);
    parent.add(p);
  }
}

function buildOutdoorStablingSidings(mats: IDepotR3MaterialSuite, wtpRedMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const railGeo = createRoundedPanelGeometry(0.085, 0.06, 40, 0.01, 0.005);
  const sleeperGeo = createRoundedPanelGeometry(2.15, 0.04, 0.24, 0.01, 0.005);
  const wireGeo = registerTramVram(new THREE.CylinderGeometry(0.014, 0.014, 40, 6), 'geometry', 'r3-stab-wire');
  wireGeo.rotateX(Math.PI * 0.5);
  const bufferGeo = createRoundedPanelGeometry(2.1, 0.72, 0.55, 0.04, 0.01);

  for (const sx of [-12.2, 9.6] as const) {
    for (const side of [-1, 1] as const) {
      const rail = new THREE.Mesh(railGeo, mats.railSteelMat);
      rail.position.set(sx + side * DEPOT_R3_HALF_GAUGE_M, TRAM_STEEL_RAIL_TOP_Y_M - 0.03, -45);
      g.add(rail);
    }
    for (let z = -26; z >= -64; z -= 1.6) {
      const sl = new THREE.Mesh(sleeperGeo, mats.concreteCurbMat);
      sl.position.set(sx, 0.04, z);
      g.add(sl);
    }
    const buf = new THREE.Mesh(bufferGeo, mats.safetyYellowMat);
    buf.position.set(sx, 0.42, -65.2);
    const cw = new THREE.Mesh(wireGeo, mats.wireBronzeMat);
    cw.position.set(sx, DEPOT_R3_CONTACT_WIRE_Y_M, -45);
    const mw = new THREE.Mesh(wireGeo, mats.wireBronzeMat);
    mw.position.set(sx, DEPOT_R3_MESSENGER_WIRE_Y_M, -45);
    g.add(buf, cw, mw);
  }

  // Parked reserve tram silhouette on outer Tor odstawczy 4 (x = -12.2, far outside active exit track)
  const carBody = new THREE.Mesh(createRoundedPanelGeometry(2.36, 2.75, 16.5, 0.16, 0.04), mats.safetyYellowMat);
  carBody.position.set(-12.2, 1.56, -46);
  const redSkirt = new THREE.Mesh(createRoundedPanelGeometry(2.38, 0.62, 16.54, 0.06, 0.02), wtpRedMat);
  redSkirt.position.set(-12.2, 0.64, -46);
  const glassBand = new THREE.Mesh(createRoundedPanelGeometry(2.4, 0.96, 15.8, 0.05, 0.015), mats.steelDarkMat);
  glassBand.position.set(-12.2, 2.02, -46);
  g.add(carBody, redSkirt, glassBand);
  return g;
}

function buildMainStreetGatePortal(
  pose: IDepotLocalOrigin,
  mats: IDepotR3MaterialSuite,
  wtpRedMat: THREE.Material,
): THREE.Group {
  const portal = new THREE.Group();
  portal.position.set(pose.gateLocalX, 0, pose.gateLocalZ);
  portal.rotation.y = pose.gateYawRad;

  const pierGeo = createRoundedPanelGeometry(0.9, 6.8, 0.9, 0.04, 0.015);
  for (const px of [-5.2, 5.2] as const) {
    const pier = new THREE.Mesh(pierGeo, mats.concreteCurbMat);
    pier.position.set(px, 3.4, 0);
    const stripe = new THREE.Mesh(createRoundedPanelGeometry(0.94, 0.55, 0.94, 0.02, 0.008), mats.safetyYellowMat);
    stripe.position.set(px, 1.15, 0);
    portal.add(pier, stripe);
  }

  // Overhead WTP main depot gate header beam safely above 600V catenary
  const lintel = new THREE.Mesh(createRoundedPanelGeometry(11.6, 1.08, 0.65, 0.05, 0.015), mats.steelDarkMat);
  lintel.position.set(0, 6.65, 0);
  const signTex = createDepotSignTexture(
    'ZAJEZDNIA R-3 MOKOTÓW',
    'BRAMA WYJAZDOWA · UL. WORONICZA · MAX 10 KM/H',
    '#f5c71a',
    'r3-street-gate-header',
  );
  const signMat = registerTramVram(new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }), 'material', 'r3-sgate-smat');
  const signPlaneGeo = registerTramVram(new THREE.PlaneGeometry(10.8, 0.9), 'geometry', 'r3-sgate-sgeo');
  const signIn = new THREE.Mesh(signPlaneGeo, signMat);
  signIn.position.set(0, 6.65, 0.35);
  const signOut = new THREE.Mesh(signPlaneGeo, signMat);
  signOut.position.set(0, 6.65, -0.35);
  signOut.rotation.y = Math.PI;
  portal.add(lintel, signIn, signOut);

  // Portiernia (security gatehouse) with muted architectural concrete facade & wrap-around observation glazing
  const boothWallMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.82, metalness: 0.08 }),
    'material',
    'r3-booth-wall',
  );
  const boothWinMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x162231, roughness: 0.16, metalness: 0.55 }),
    'material',
    'r3-booth-win',
  );
  const booth = new THREE.Mesh(createRoundedPanelGeometry(3.4, 3.1, 4.4, 0.08, 0.02), boothWallMat);
  booth.position.set(-7.6, 1.55, 0.6);
  const boothRoof = new THREE.Mesh(createRoundedPanelGeometry(4.0, 0.28, 5.0, 0.04, 0.01), mats.steelDarkMat);
  boothRoof.position.set(-7.6, 3.22, 0.6);
  const boothGlassFront = new THREE.Mesh(createRoundedPanelGeometry(2.6, 1.15, 4.48, 0.02, 0.006), boothWinMat);
  boothGlassFront.position.set(-7.6, 1.98, 0.6);
  const boothGlassSide = new THREE.Mesh(createRoundedPanelGeometry(3.48, 1.15, 3.2, 0.02, 0.006), boothWinMat);
  boothGlassSide.position.set(-7.6, 1.98, 0.6);
  const yellowBand = new THREE.Mesh(createRoundedPanelGeometry(3.52, 0.2, 4.5, 0.02, 0.006), mats.safetyYellowMat);
  yellowBand.position.set(-7.6, 2.94, 0.6);
  const redBand = new THREE.Mesh(createRoundedPanelGeometry(3.52, 0.14, 4.5, 0.02, 0.006), wtpRedMat);
  redBand.position.set(-7.6, 2.75, 0.6);
  portal.add(booth, boothRoof, boothGlassFront, boothGlassSide, yellowBand, redBand);
  return portal;
}

/**
 * Encloses Zajezdnia Tramwajowa R-3 Mokotów as a standalone walled & fenced depot complex
 * laterally separated off ul. Woronicza (x = -24m), with outdoor stabling tracks, perimeter
 * fencing, security gatehouse (portiernia), and overhead WTP gate gantry strictly at s = 108m.
 */
export function createDepotR3PerimeterAndGateGroup(mats: IDepotR3MaterialSuite): THREE.Group {
  const group = new THREE.Group();
  group.name = 'depot-r3-enclosed-compound';
  const pose = computeDepotLocalGatePose();

  const fenceMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x263140, roughness: 0.56, metalness: 0.64 }),
    'material',
    'r3-perimeter-fence-mat',
  );

  // Enclosed concrete/cobblestone compound ground pad cleanly west of ul. Woronicza curb
  const leftX = -15.8;
  const rightX = 12.2;
  const rearZ = 28.5;
  const frontZ = pose.gateLocalZ;
  const padW = rightX - leftX;
  const padL = rearZ - frontZ;
  const compoundPad = new THREE.Mesh(
    registerTramVram(new THREE.PlaneGeometry(padW, padL), 'geometry', 'r3-compound-pad-geo'),
    mats.yardCobbleMat,
  );
  compoundPad.rotation.x = -Math.PI * 0.5;
  compoundPad.position.set((leftX + rightX) * 0.5, 0.022, (rearZ + frontZ) * 0.5);
  group.add(compoundPad);

  // Enclosed perimeter walls & fencing around all 4 sides, leaving open ONLY the main Woronicza exit gate
  addFenceSpan(group, leftX, rearZ, rightX, rearZ, mats, fenceMat);
  addFenceSpan(group, leftX, rearZ, leftX, frontZ, mats, fenceMat);
  addFenceSpan(group, rightX, rearZ, rightX, frontZ, mats, fenceMat);
  addFenceSpan(group, leftX, frontZ, pose.gateLocalX - 5.4, frontZ, mats, fenceMat);
  addFenceSpan(group, pose.gateLocalX + 5.4, frontZ, rightX, frontZ, mats, fenceMat);

  const wtpRedMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xc81e2b, roughness: 0.42, metalness: 0.16 }),
    'material',
    'r3-wtp-red-accent',
  );
  group.add(
    buildOutdoorStablingSidings(mats, wtpRedMat),
    buildMainStreetGatePortal(pose, mats, wtpRedMat),
  );
  return group;
}
