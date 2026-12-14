import * as THREE from 'three';
import { createRoundedPanelGeometry, registerTramVram } from '../vehicles/tramVehicleAssets';
import {
  DEPOT_R3_BAY_OFFSETS_X,
  DEPOT_R3_CONTACT_WIRE_Y_M,
  DEPOT_R3_HALF_GAUGE_M,
  DEPOT_R3_HALL_EAVES_Y_M,
  DEPOT_R3_HALL_WIDTH_M,
  TRAM_STEEL_RAIL_TOP_Y_M,
} from './depotR3LayoutSpec';
import { createDepotSignTexture, type IDepotR3MaterialSuite } from './depotR3Materials';

export interface IDepotR3HallRig {
  readonly group: THREE.Group;
  readonly exitGateLeaf: THREE.Group;
}

function buildSteelRoofTrusses(mats: IDepotR3MaterialSuite): THREE.Group {
  const g = new THREE.Group();
  const spanW = DEPOT_R3_HALL_WIDTH_M - 0.8;
  const topChordGeo = createRoundedPanelGeometry(spanW, 0.16, 0.18, 0.02, 0.008);
  const botChordGeo = createRoundedPanelGeometry(spanW, 0.14, 0.16, 0.02, 0.008);
  const strutGeo = registerTramVram(new THREE.BoxGeometry(0.08, 0.92, 0.08), 'geometry', 'r3-truss-strut');
  const colGeo = createRoundedPanelGeometry(0.24, DEPOT_R3_HALL_EAVES_Y_M, 0.24, 0.02, 0.008);
  const lampHousingGeo = createRoundedPanelGeometry(0.32, 0.09, 2.8, 0.02, 0.008);
  const lampLensGeo = registerTramVram(new THREE.BoxGeometry(0.24, 0.04, 2.65), 'geometry', 'r3-led-lens');

  const zSteps = [-22, -13.2, -4.4, 4.4, 13.2, 22] as const;
  const sxSteps = [-8.0, -6.0, -4.0, -2.0, 0, 2.0, 4.0, 6.0, 8.0] as const;
  const cxSteps = [-9.4, -2.65, 2.65, 9.4] as const;

  const topInst = new THREE.InstancedMesh(topChordGeo, mats.steelDarkMat, zSteps.length);
  const botInst = new THREE.InstancedMesh(botChordGeo, mats.steelLightMat, zSteps.length);
  const strutInst = new THREE.InstancedMesh(strutGeo, mats.steelLightMat, zSteps.length * sxSteps.length);
  const colInst = new THREE.InstancedMesh(colGeo, mats.steelDarkMat, zSteps.length * cxSteps.length);
  const housingInst = new THREE.InstancedMesh(lampHousingGeo, mats.steelDarkMat, zSteps.length * DEPOT_R3_BAY_OFFSETS_X.length);
  const lensInst = new THREE.InstancedMesh(lampLensGeo, mats.lampEmissiveMat, zSteps.length * DEPOT_R3_BAY_OFFSETS_X.length);

  const dummy = new THREE.Object3D();
  let sIdx = 0;
  let cIdx = 0;
  let lIdx = 0;
  for (let zi = 0; zi < zSteps.length; zi += 1) {
    const z = zSteps[zi];
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(0, 6.82, z);
    dummy.updateMatrix();
    topInst.setMatrixAt(zi, dummy.matrix);
    dummy.position.set(0, 6.08, z);
    dummy.updateMatrix();
    botInst.setMatrixAt(zi, dummy.matrix);

    for (let si = 0; si < sxSteps.length; si += 1) {
      dummy.position.set(sxSteps[si], 6.45, z);
      dummy.rotation.set(0, 0, si % 2 === 0 ? 0.48 : -0.48);
      dummy.updateMatrix();
      strutInst.setMatrixAt(sIdx, dummy.matrix);
      sIdx += 1;
    }
    dummy.rotation.set(0, 0, 0);
    for (const cx of cxSteps) {
      dummy.position.set(cx, DEPOT_R3_HALL_EAVES_Y_M * 0.5, z);
      dummy.updateMatrix();
      colInst.setMatrixAt(cIdx, dummy.matrix);
      cIdx += 1;
    }
    for (const lx of DEPOT_R3_BAY_OFFSETS_X) {
      dummy.position.set(lx, 5.96, z);
      dummy.updateMatrix();
      housingInst.setMatrixAt(lIdx, dummy.matrix);
      dummy.position.set(lx, 5.9, z);
      dummy.updateMatrix();
      lensInst.setMatrixAt(lIdx, dummy.matrix);
      lIdx += 1;
    }
  }
  for (const inst of [topInst, botInst, strutInst, colInst, housingInst, lensInst]) {
    inst.frustumCulled = false;
    inst.instanceMatrix.needsUpdate = true;
    g.add(inst);
  }
  return g;
}

function buildHallTracksAndInspectionPits(mats: IDepotR3MaterialSuite): THREE.Group {
  const g = new THREE.Group();
  const railGeo = createRoundedPanelGeometry(0.08, 0.06, 50, 0.01, 0.005);
  const curbGeo = createRoundedPanelGeometry(0.22, 0.05, 44, 0.01, 0.004);
  const pitGeo = registerTramVram(new THREE.PlaneGeometry(1.18, 38), 'geometry', 'r3-pit-plane');
  pitGeo.rotateX(-Math.PI * 0.5);
  const stripeGeo = registerTramVram(new THREE.PlaneGeometry(0.1, 44), 'geometry', 'r3-safety-stripe');
  stripeGeo.rotateX(-Math.PI * 0.5);
  const pitLedGeo = registerTramVram(new THREE.BoxGeometry(0.05, 0.04, 1.8), 'geometry', 'r3-pit-led');
  const pitLedInst = new THREE.InstancedMesh(pitLedGeo, mats.pitLampMat, 20);
  const dummy = new THREE.Object3D();
  let ledIdx = 0;

  for (const bayX of DEPOT_R3_BAY_OFFSETS_X) {
    for (const side of [-1, 1] as const) {
      const rail = new THREE.Mesh(railGeo, mats.railSteelMat);
      rail.position.set(bayX + side * DEPOT_R3_HALF_GAUGE_M, TRAM_STEEL_RAIL_TOP_Y_M - 0.03, 0);
      g.add(rail);

      const stripe = new THREE.Mesh(stripeGeo, mats.safetyYellowMat);
      stripe.position.set(bayX + side * 1.42, 0.038, 0);
      g.add(stripe);
    }
    if (bayX >= 0) {
      const pit = new THREE.Mesh(pitGeo, mats.pitDarkMat);
      pit.position.set(bayX, 0.044, 1.5);
      g.add(pit);
      for (const side of [-1, 1] as const) {
        const curb = new THREE.Mesh(curbGeo, mats.concreteCurbMat);
        curb.position.set(bayX + side * 0.88, 0.048, 1.5);
        g.add(curb);
        for (const pz of [-14, -6.5, 1, 8.5, 16] as const) {
          dummy.position.set(bayX + side * 0.54, 0.056, pz);
          dummy.updateMatrix();
          pitLedInst.setMatrixAt(ledIdx, dummy.matrix);
          ledIdx += 1;
        }
      }
    }
  }
  pitLedInst.count = ledIdx;
  pitLedInst.frustumCulled = false;
  pitLedInst.instanceMatrix.needsUpdate = true;
  g.add(pitLedInst);
  return g;
}

function buildDetailedStabledTram(bayX: number, centerZ: number, mats: IDepotR3MaterialSuite): THREE.Group {
  const car = new THREE.Group();
  car.position.set(bayX, 0, centerZ);
  const yellowMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0xd9a71c, roughness: 0.42, metalness: 0.12 }), 'material', 'r3-stabled-y');
  const redMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0xa61f28, roughness: 0.44, metalness: 0.12 }), 'material', 'r3-stabled-r');
  const whiteMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0xdde3ea, roughness: 0.45, metalness: 0.08 }), 'material', 'r3-stabled-w');
  const glassMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.18, metalness: 0.55 }), 'material', 'r3-stabled-gl');
  const headlightMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.9 }), 'material', 'r3-stabled-hl');

  const bogieGeo = createRoundedPanelGeometry(1.9, 0.44, 2.3, 0.04, 0.01);
  for (const bz of [-4.2, 4.2] as const) {
    const bogie = new THREE.Mesh(bogieGeo, mats.steelDarkMat);
    bogie.position.set(0, 0.34, bz);
    car.add(bogie);
  }
  const lowerRed = new THREE.Mesh(createRoundedPanelGeometry(2.32, 0.58, 13.8, 0.08, 0.02), redMat);
  lowerRed.position.y = 0.86;
  const midWhite = new THREE.Mesh(createRoundedPanelGeometry(2.34, 0.18, 13.8, 0.04, 0.01), whiteMat);
  midWhite.position.y = 1.24;
  const upperYellow = new THREE.Mesh(createRoundedPanelGeometry(2.3, 1.32, 13.7, 0.08, 0.02), yellowMat);
  upperYellow.position.y = 1.98;
  const sideGlass = new THREE.Mesh(createRoundedPanelGeometry(2.35, 0.98, 12.1, 0.04, 0.01), glassMat);
  sideGlass.position.y = 2.02;
  const windshield = new THREE.Mesh(createRoundedPanelGeometry(2.04, 1.18, 0.12, 0.06, 0.01), glassMat);
  windshield.position.set(0, 2.04, -6.84);
  windshield.rotation.x = -0.1;
  const roofPod = new THREE.Mesh(createRoundedPanelGeometry(1.72, 0.28, 9.6, 0.06, 0.015), mats.steelLightMat);
  roofPod.position.y = 2.78;
  const foldedPanto = new THREE.Mesh(createRoundedPanelGeometry(1.25, 0.12, 1.4, 0.02, 0.008), mats.steelDarkMat);
  foldedPanto.position.set(0, 2.98, -2.2);
  for (const hx of [-0.72, 0.72] as const) {
    const lamp = new THREE.Mesh(registerTramVram(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 10), 'geometry', 'r3-hl-geo'), headlightMat);
    lamp.rotation.x = Math.PI * 0.5;
    lamp.position.set(hx, 0.92, -6.92);
    car.add(lamp);
  }
  car.add(lowerRed, midWhite, upperYellow, sideGlass, windshield, roofPod, foldedPanto);
  return car;
}

function buildExitFacadePortal(mats: IDepotR3MaterialSuite): {
  readonly facadeGroup: THREE.Group;
  readonly exitGateLeaf: THREE.Group;
} {
  const facadeGroup = new THREE.Group();
  facadeGroup.position.set(0, 0, -25);
  const pierGeo = createRoundedPanelGeometry(1.1, DEPOT_R3_HALL_EAVES_Y_M, 0.55, 0.04, 0.01);
  for (const px of [-9.25, -2.65, 2.65, 9.25] as const) {
    const pier = new THREE.Mesh(pierGeo, mats.brickWallMat);
    pier.position.set(px, DEPOT_R3_HALL_EAVES_Y_M * 0.5, 0);
    facadeGroup.add(pier);
  }
  const upperFrieze = new THREE.Mesh(createRoundedPanelGeometry(DEPOT_R3_HALL_WIDTH_M, 1.48, 0.56, 0.04, 0.01), mats.steelDarkMat);
  upperFrieze.position.set(0, 6.36, 0);
  facadeGroup.add(upperFrieze);

  const baySigns: readonly { readonly x: number; readonly title: string; readonly sub: string; readonly key: string }[] = [
    { x: -5.2, title: 'TOR 1 · POSTÓJ', sub: 'HALA R-3 MOKOTÓW', key: 'r3-bay-sign-1' },
    { x: 0, title: 'TOR 2 · WYJAZD', sub: '→ UL. WORONICZA · LINIA 17', key: 'r3-bay-sign-2' },
    { x: 5.2, title: 'TOR 3 · PRZEGLĄD', sub: 'KANAŁ / MYJNIA TW', key: 'r3-bay-sign-3' },
  ];
  const bayBackGeo = createRoundedPanelGeometry(3.48, 0.86, 0.08, 0.02, 0.008);
  const baySignGeo = registerTramVram(new THREE.PlaneGeometry(3.36, 0.78), 'geometry', 'r3-bay-sign-geo');
  for (const bs of baySigns) {
    const backing = new THREE.Mesh(bayBackGeo, mats.steelDarkMat);
    backing.position.set(bs.x, 5.42, 0.31);
    const tex = createDepotSignTexture(bs.title, bs.sub, '#f5c71a', bs.key);
    const mat = registerTramVram(new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), 'material', `${bs.key}-mat`);
    const mesh = new THREE.Mesh(baySignGeo, mat);
    mesh.position.set(0, 0, 0.046);
    backing.add(mesh);
    facadeGroup.add(backing);
  }
  // Exterior fascia header visible from yard & exterior cameras
  const extBack = new THREE.Mesh(createRoundedPanelGeometry(9.4, 1.24, 0.1, 0.02, 0.008), mats.steelDarkMat);
  extBack.position.set(0, 6.42, -0.34);
  const extTex = createDepotSignTexture('ZAJEZDNIA R-3 MOKOTÓW', 'TRAMWAJE WARSZAWSKIE · UL. WORONICZA', '#f5c71a', 'r3-ext-fascia');
  const extSign = new THREE.Mesh(
    registerTramVram(new THREE.PlaneGeometry(9.2, 1.14), 'geometry', 'r3-ext-sign-geo'),
    registerTramVram(new THREE.MeshBasicMaterial({ map: extTex }), 'material', 'r3-ext-fascia-mat'),
  );
  extSign.position.set(0, 0, -0.056);
  extSign.rotation.y = Math.PI;
  extBack.add(extSign);
  facadeGroup.add(extBack);

  // Translucent glazed sectional gate on Bay 2 tucked cleanly overhead so the exit sightline is clear
  const exitGateLeaf = new THREE.Group();
  const glass = new THREE.Mesh(registerTramVram(new THREE.PlaneGeometry(4.45, 1.1), 'geometry', 'r3-gate-leaf-gl'), mats.gateGlassMat);
  glass.position.set(0, 0.55, 0);
  const botBar = new THREE.Mesh(createRoundedPanelGeometry(4.5, 0.14, 0.14, 0.02, 0.005), mats.steelLightMat);
  botBar.position.set(0, 0.06, 0);
  const topBar = new THREE.Mesh(createRoundedPanelGeometry(4.5, 0.14, 0.14, 0.02, 0.005), mats.steelDarkMat);
  topBar.position.set(0, 1.08, 0);
  exitGateLeaf.add(glass, botBar, topBar);
  exitGateLeaf.position.set(0, 4.45, 0);
  facadeGroup.add(exitGateLeaf);

  return { facadeGroup, exitGateLeaf };
}

/**
 * Builds the 3-bay Zajezdnia R-3 Mokotów maintenance & stabling hall with steel roof trusses,
 * clerestory glazing, recessed inspection pits, bay signage, overhead 5.35m catenary wire,
 * and a detailed stabled tram tucked cleanly on Bay 1 (zero obstacles on active track x = 0).
 */
export function createDepotR3HallRig(mats: IDepotR3MaterialSuite): IDepotR3HallRig {
  const group = new THREE.Group();

  const floor = new THREE.Mesh(registerTramVram(new THREE.PlaneGeometry(DEPOT_R3_HALL_WIDTH_M, 52), 'geometry', 'r3-v2-floor-geo'), mats.hallFloorMat);
  floor.rotation.x = -Math.PI * 0.5;
  floor.position.set(0, 0.032, 0);
  group.add(floor);

  // Side walls with upper clerestory daylight glazing strips (x = ±9.6m sits cleanly inside streetscape bollards)
  const sideWallGeo = createRoundedPanelGeometry(0.48, 4.6, 50.4, 0.04, 0.01);
  const clerestoryGeo = registerTramVram(new THREE.BoxGeometry(0.18, 1.9, 48.6), 'geometry', 'r3-clerestory-geo');
  for (const side of [-1, 1] as const) {
    const wall = new THREE.Mesh(sideWallGeo, mats.brickWallMat);
    wall.position.set(side * 9.6, 2.3, 0);
    const glazing = new THREE.Mesh(clerestoryGeo, mats.clerestoryGlassMat);
    glazing.position.set(side * 9.6, 5.55, 0);
    group.add(wall, glazing);
  }
  const backWall = new THREE.Mesh(createRoundedPanelGeometry(DEPOT_R3_HALL_WIDTH_M, DEPOT_R3_HALL_EAVES_Y_M, 0.5, 0.04, 0.01), mats.brickWallMat);
  backWall.position.set(0, DEPOT_R3_HALL_EAVES_Y_M * 0.5, 25.2);
  const roofLeft = new THREE.Mesh(createRoundedPanelGeometry(7.6, 0.28, 51, 0.04, 0.01), mats.steelDarkMat);
  roofLeft.position.set(-6.0, 7.12, 0);
  const roofRight = new THREE.Mesh(createRoundedPanelGeometry(7.6, 0.28, 51, 0.04, 0.01), mats.steelDarkMat);
  roofRight.position.set(6.0, 7.12, 0);
  const skylight = new THREE.Mesh(registerTramVram(new THREE.BoxGeometry(4.4, 0.14, 48), 'geometry', 'r3-skylight-geo'), mats.clerestoryGlassMat);
  skylight.position.set(0, 7.22, 0);
  group.add(backWall, roofLeft, roofRight, skylight);

  // Hall interior 600V overhead contact wires at exact y = 5.35m + insulated truss droppers
  const hallWireGeo = registerTramVram(new THREE.CylinderGeometry(0.016, 0.016, 51, 8), 'geometry', 'r3-hall-wire');
  hallWireGeo.rotateX(Math.PI * 0.5);
  const dropperGeo = registerTramVram(new THREE.CylinderGeometry(0.018, 0.018, 0.68, 6), 'geometry', 'r3-hall-dropper');
  for (const bx of DEPOT_R3_BAY_OFFSETS_X) {
    const wire = new THREE.Mesh(hallWireGeo, mats.wireBronzeMat);
    wire.position.set(bx, DEPOT_R3_CONTACT_WIRE_Y_M, 0);
    group.add(wire);
    for (let z = -22; z <= 22; z += 8.8) {
      const dropper = new THREE.Mesh(dropperGeo, mats.insulatorMat);
      dropper.position.set(bx, DEPOT_R3_CONTACT_WIRE_Y_M + 0.36, z);
      group.add(dropper);
    }
  }

  const { facadeGroup, exitGateLeaf } = buildExitFacadePortal(mats);
  group.add(
    buildSteelRoofTrusses(mats),
    buildHallTracksAndInspectionPits(mats),
    buildDetailedStabledTram(-5.2, 7.5, mats),
    facadeGroup,
  );

  return { group, exitGateLeaf };
}
