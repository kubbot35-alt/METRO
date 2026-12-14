import * as THREE from 'three';
import {
  R3_DEPOT_MERGE_END_S_M,
  R3_DEPOT_MERGE_START_S_M,
} from '../routes/line9SplineMath';
import {
  sampleTramTrackPose,
  TRAM_LEFT_TRACK_OFFSET_M,
  TRAM_RIGHT_TRACK_OFFSET_M,
} from '../routes/tramTrackOffsetMath';
import { createRoundedPanelGeometry, registerTramVram } from '../vehicles/tramVehicleAssets';
import {
  DEPOT_R3_CONTACT_WIRE_Y_M,
  DEPOT_R3_HALF_GAUGE_M,
  DEPOT_R3_MESSENGER_WIRE_Y_M,
  TRAM_STEEL_RAIL_TOP_Y_M,
} from './depotR3LayoutSpec';
import type { IDepotR3MaterialSuite } from './depotR3Materials';

function addMainlineWoroniczaApproach(parent: THREE.Group, mats: IDepotR3MaterialSuite): void {
  const asphaltMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x353b45, roughness: 0.88, metalness: 0.06 }),
    'material',
    'r3-wor-asphalt',
  );
  const ballastMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x625d55, roughness: 0.94, metalness: 0.04 }),
    'material',
    'r3-wor-ballast',
  );

  // Straight ul. Woronicza street corridor running cleanly EAST of the enclosed R-3 depot compound
  const streetLen = 196;
  const centerZ = -114;
  for (const laneX of [-7.8, 7.8] as const) {
    const road = new THREE.Mesh(
      registerTramVram(new THREE.PlaneGeometry(7.6, streetLen).rotateX(-Math.PI * 0.5), 'geometry', `r3-wor-rd-${laneX}`),
      asphaltMat,
    );
    road.position.set(laneX, 0.012, centerZ);
    parent.add(road);
  }
  const bed = new THREE.Mesh(
    registerTramVram(new THREE.PlaneGeometry(6.2, streetLen).rotateX(-Math.PI * 0.5), 'geometry', 'r3-wor-bed'),
    ballastMat,
  );
  bed.position.set(0, 0.028, centerZ);
  parent.add(bed);

  // Straight through-rails on ul. Woronicza (right-hand player +1.60m & left-hand oncoming -1.60m) + 5.35m catenary wire
  const railGeo = createRoundedPanelGeometry(0.088, 0.06, streetLen, 0.01, 0.005);
  for (const trackX of [TRAM_RIGHT_TRACK_OFFSET_M, TRAM_LEFT_TRACK_OFFSET_M] as const) {
    for (const side of [-1, 1] as const) {
      const rail = new THREE.Mesh(railGeo, mats.railSteelMat);
      rail.position.set(trackX + side * DEPOT_R3_HALF_GAUGE_M, TRAM_STEEL_RAIL_TOP_Y_M - 0.015, centerZ);
      parent.add(rail);
    }
    const wireGeo = registerTramVram(
      new THREE.CylinderGeometry(0.015, 0.015, streetLen, 6).rotateX(Math.PI * 0.5),
      'geometry',
      `r3-wor-cw-${trackX}`,
    );
    const cw = new THREE.Mesh(wireGeo, mats.wireBronzeMat);
    cw.position.set(trackX, DEPOT_R3_CONTACT_WIRE_Y_M, centerZ);
    const mw = new THREE.Mesh(wireGeo, mats.wireBronzeMat);
    mw.position.set(trackX, DEPOT_R3_MESSENGER_WIRE_Y_M, centerZ);
    parent.add(cw, mw);
  }

  // Concrete sleepers along ul. Woronicza mainline approach
  const sleeperGeo = createRoundedPanelGeometry(2.15, 0.036, 0.24, 0.01, 0.004);
  for (let z = -22; z >= -206; z -= 2.4) {
    for (const trackX of [TRAM_RIGHT_TRACK_OFFSET_M, TRAM_LEFT_TRACK_OFFSET_M] as const) {
      const sl = new THREE.Mesh(sleeperGeo, mats.concreteCurbMat);
      sl.position.set(trackX, 0.044, z);
      parent.add(sl);
    }
  }
}

function addCurvedDepotBranchTrackAndWire(parent: THREE.Group, mats: IDepotR3MaterialSuite): void {
  const sleeperGeo = createRoundedPanelGeometry(2.25, 0.038, 0.24, 0.01, 0.004);
  const ballastPadGeo = createRoundedPanelGeometry(3.8, 0.04, 4.4, 0.02, 0.008);
  const mastGeo = registerTramVram(new THREE.CylinderGeometry(0.11, 0.15, 7.1, 8), 'geometry', 'r3-merge-mast');
  const armGeo = createRoundedPanelGeometry(3.4, 0.08, 0.08, 0.015, 0.005);

  for (let s = R3_DEPOT_MERGE_START_S_M + 2; s <= R3_DEPOT_MERGE_END_S_M - 4; s += 3.2) {
    const smp = sampleTramTrackPose(s, '17', 'player');
    const pad = new THREE.Mesh(ballastPadGeo, mats.yardCobbleMat);
    pad.position.set(smp.x, 0.022, smp.z);
    pad.rotation.y = smp.yawRad;
    const sl = new THREE.Mesh(sleeperGeo, mats.concreteCurbMat);
    sl.position.set(smp.x, 0.046, smp.z);
    sl.rotation.y = smp.yawRad;
    parent.add(pad, sl);
  }

  // Catenary support masts with cantilevers flanking the curved depot exit branch
  for (const s of [124, 150, 176, 198] as const) {
    const smp = sampleTramTrackPose(s, '17', 'player');
    const cosY = Math.cos(smp.yawRad);
    const sinY = Math.sin(smp.yawRad);
    const side = s < 170 ? -1 : 1;
    const mast = new THREE.Mesh(mastGeo, mats.steelDarkMat);
    mast.position.set(smp.x + cosY * side * 3.1, 3.55, smp.z - sinY * side * 3.1);
    const arm = new THREE.Mesh(armGeo, mats.steelLightMat);
    arm.position.set(smp.x + cosY * side * 1.45, 5.68, smp.z - sinY * side * 1.45);
    arm.rotation.y = smp.yawRad;
    parent.add(mast, arm);
  }
}

function addRealisticTurnoutSwitchHardware(parent: THREE.Group, mats: IDepotR3MaterialSuite): void {
  // Positioned right at the merge throat where depot branch joins right-hand ul. Woronicza mainline (+1.60m, z = -195)
  const frogGroup = new THREE.Group();
  frogGroup.position.set(TRAM_RIGHT_TRACK_OFFSET_M, 0, -195);

  // Wide switch ties (podrozjazdnice) spanning the diverging turnout frog & blade zone
  for (let dz = -11; dz <= 11; dz += 1.4) {
    const spanW = 2.6 + Math.max(0, (dz + 11) / 22) * 2.2;
    const tie = new THREE.Mesh(
      createRoundedPanelGeometry(spanW, 0.038, 0.24, 0.01, 0.004),
      mats.concreteCurbMat,
    );
    tie.position.set(-(spanW - 2.4) * 0.42, 0.048, dz);
    frogGroup.add(tie);
  }

  // Tapered movable switch blades (iglice), wing rails (szyny skrzydłowe), check rails (opornice) & frog (krzyżownica)
  const bladeGeo = createRoundedPanelGeometry(0.055, 0.062, 7.6, 0.008, 0.003);
  const leftBlade = new THREE.Mesh(bladeGeo, mats.railSteelMat);
  leftBlade.position.set(-DEPOT_R3_HALF_GAUGE_M - 0.14, TRAM_STEEL_RAIL_TOP_Y_M - 0.012, -3.5);
  leftBlade.rotation.y = -0.075;
  const rightBlade = new THREE.Mesh(bladeGeo, mats.railSteelMat);
  rightBlade.position.set(DEPOT_R3_HALF_GAUGE_M - 0.14, TRAM_STEEL_RAIL_TOP_Y_M - 0.012, -3.5);
  rightBlade.rotation.y = -0.06;

  const wingGeo = createRoundedPanelGeometry(0.065, 0.062, 4.6, 0.008, 0.003);
  const wingL = new THREE.Mesh(wingGeo, mats.railSteelMat);
  wingL.position.set(-DEPOT_R3_HALF_GAUGE_M - 0.16, TRAM_STEEL_RAIL_TOP_Y_M - 0.012, 4.2);
  wingL.rotation.y = -0.14;
  const wingR = new THREE.Mesh(wingGeo, mats.railSteelMat);
  wingR.position.set(-DEPOT_R3_HALF_GAUGE_M + 0.12, TRAM_STEEL_RAIL_TOP_Y_M - 0.012, 4.2);
  wingR.rotation.y = 0.02;

  const checkGeo = createRoundedPanelGeometry(0.055, 0.062, 5.2, 0.008, 0.003);
  const checkRail = new THREE.Mesh(checkGeo, mats.railSteelMat);
  checkRail.position.set(DEPOT_R3_HALF_GAUGE_M - 0.12, TRAM_STEEL_RAIL_TOP_Y_M - 0.012, 4.0);

  // Cast manganese frog core (krzyżownica)
  const frogCore = new THREE.Mesh(
    createRoundedPanelGeometry(0.28, 0.056, 2.2, 0.015, 0.005),
    mats.steelLightMat,
  );
  frogCore.position.set(-DEPOT_R3_HALF_GAUGE_M - 0.02, TRAM_STEEL_RAIL_TOP_Y_M - 0.016, 4.2);

  // Trackside electric point motor housing (napęd zwrotnicowy) & tie rod safely outside clearance (x = +2.35m)
  const pointMotor = new THREE.Mesh(
    createRoundedPanelGeometry(0.62, 0.24, 1.05, 0.025, 0.008),
    mats.steelDarkMat,
  );
  pointMotor.position.set(2.35, 0.14, -4.2);
  const pointCover = new THREE.Mesh(
    createRoundedPanelGeometry(0.56, 0.04, 0.96, 0.015, 0.005),
    mats.safetyYellowMat,
  );
  pointCover.position.set(2.35, 0.27, -4.2);
  const driveRod = new THREE.Mesh(
    createRoundedPanelGeometry(1.55, 0.03, 0.05, 0.005, 0.002),
    mats.steelLightMat,
  );
  driveRod.position.set(1.52, 0.055, -4.2);

  // Overhead 600V catenary frog plate joining branch wire to mainline wire at y = 5.35m
  const catFrog = new THREE.Mesh(
    createRoundedPanelGeometry(0.52, 0.05, 1.65, 0.015, 0.005),
    mats.wireBronzeMat,
  );
  catFrog.position.set(-0.22, DEPOT_R3_CONTACT_WIRE_Y_M + 0.02, 2.0);
  catFrog.rotation.y = -0.1;

  frogGroup.add(leftBlade, rightBlade, wingL, wingR, checkRail, frogCore, pointMotor, pointCover, driveRod, catFrog);
  parent.add(frogGroup);
}

/**
 * Builds the world-space ul. Woronicza straight street mainline flanking Zajezdnia R-3 Mokotów
 * plus the smooth curved depot exit branch and realistic 3D railroad turnout assembly
 * (switch blades, wing rails, check rail, frog, point motor, and 600V catenary frog).
 */
export function createDepotR3WoroniczaTurnoutGroup(mats: IDepotR3MaterialSuite): THREE.Group {
  const group = new THREE.Group();
  group.name = 'depot-r3-woronicza-merge-turnout';
  addMainlineWoroniczaApproach(group, mats);
  addCurvedDepotBranchTrackAndWire(group, mats);
  addRealisticTurnoutSwitchHardware(group, mats);
  return group;
}
