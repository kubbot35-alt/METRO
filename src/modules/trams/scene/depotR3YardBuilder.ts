import * as THREE from 'three';
import { createRoundedPanelGeometry, registerTramVram } from '../vehicles/tramVehicleAssets';
import {
  DEPOT_R3_BAY_OFFSETS_X,
  DEPOT_R3_CONTACT_WIRE_Y_M,
  DEPOT_R3_HALF_GAUGE_M,
  DEPOT_R3_MESSENGER_WIRE_Y_M,
  TRAM_STEEL_RAIL_TOP_Y_M,
  sampleDepotTurnoutCurve,
} from './depotR3LayoutSpec';
import { createDepotSignTexture, type IDepotR3MaterialSuite } from './depotR3Materials';

export interface IDepotR3YardRig {
  readonly group: THREE.Group;
  update(exitCleared: boolean, elapsedSec: number): void;
}

function buildCurvedRailRibbon(
  pts: readonly { readonly x: number; readonly z: number }[],
  lateralOffset: number,
  yHeight: number,
  radiusM: number,
  mat: THREE.Material,
  key: string,
): THREE.Mesh {
  const v3 = pts.map((p) => new THREE.Vector3(p.x + lateralOffset, yHeight, p.z));
  const curve = new THREE.CatmullRomCurve3(v3);
  const geo = registerTramVram(new THREE.TubeGeometry(curve, 18, radiusM, 6, false), 'geometry', key);
  return new THREE.Mesh(geo, mat);
}

function buildYardTracksAndTurnouts(mats: IDepotR3MaterialSuite): THREE.Group {
  const g = new THREE.Group();
  // Cobblestone & crushed-ballast yard maneuvering apron from hall gate (z = -25) to street gate (z = -71)
  const apron = new THREE.Mesh(
    registerTramVram(new THREE.PlaneGeometry(19.8, 46), 'geometry', 'r3-yard-apron-geo'),
    mats.yardCobbleMat,
  );
  apron.rotation.x = -Math.PI * 0.5;
  apron.position.set(0, 0.034, -48);
  g.add(apron);

  // Converging curved turnout tracks from Bay 1 (-5.2) and Bay 3 (+5.2) into Bay 2 exit track
  const sleeperGeo = createRoundedPanelGeometry(2.1, 0.035, 0.24, 0.01, 0.005);
  const railTubeY = TRAM_STEEL_RAIL_TOP_Y_M - 0.042;
  for (const bayX of [-5.2, 5.2] as const) {
    const pts = sampleDepotTurnoutCurve(bayX, -25, -46, 14);
    const tag = bayX < 0 ? 'l' : 'r';
    g.add(
      buildCurvedRailRibbon(pts, -DEPOT_R3_HALF_GAUGE_M, railTubeY, 0.042, mats.railSteelMat, `r3-turn-rail-${tag}-a`),
      buildCurvedRailRibbon(pts, DEPOT_R3_HALF_GAUGE_M, railTubeY, 0.042, mats.railSteelMat, `r3-turn-rail-${tag}-b`),
    );
    for (let i = 1; i < pts.length - 1; i += 2) {
      const prev = pts[i - 1];
      const next = pts[i + 1];
      const yaw = Math.atan2(next.x - prev.x, next.z - prev.z);
      const sl = new THREE.Mesh(sleeperGeo, mats.concreteCurbMat);
      sl.position.set(pts[i].x, 0.044, pts[i].z);
      sl.rotation.y = yaw;
      g.add(sl);
    }
  }

  // Switch point motor housing safely outside track clearance envelope
  const box = new THREE.Mesh(createRoundedPanelGeometry(0.55, 0.16, 0.85, 0.02, 0.008), mats.steelDarkMat);
  box.position.set(2.05, 0.1, -43.5);
  g.add(box);
  return g;
}

function buildYardOverheadCatenary(mats: IDepotR3MaterialSuite): THREE.Group {
  const g = new THREE.Group();
  const mastGeo = createRoundedPanelGeometry(0.2, 7.2, 0.2, 0.02, 0.008);
  const crossBeamGeo = createRoundedPanelGeometry(18.6, 0.14, 0.14, 0.02, 0.006);
  const cantileverGeo = createRoundedPanelGeometry(2.6, 0.07, 0.07, 0.01, 0.004);
  const dropperGeo = registerTramVram(new THREE.CylinderGeometry(0.014, 0.014, 0.67, 6), 'geometry', 'r3-yard-drop');
  const insulGeo = registerTramVram(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 8), 'geometry', 'r3-yard-insul');

  // Portal masts spanning the yard at z = -31, -41, -51, -61 all the way to the street gate portal
  for (const mz of [-31, -41, -51, -61] as const) {
    for (const side of [-1, 1] as const) {
      const mast = new THREE.Mesh(mastGeo, mats.steelDarkMat);
      mast.position.set(side * 9.2, 3.6, mz);
      g.add(mast);
    }
    const crossSpan = new THREE.Mesh(crossBeamGeo, mats.steelLightMat);
    crossSpan.position.set(0, DEPOT_R3_MESSENGER_WIRE_Y_M + 0.16, mz);
    g.add(crossSpan);

    for (const bx of DEPOT_R3_BAY_OFFSETS_X) {
      if (mz <= -51 && bx !== 0) continue;
      const drop = new THREE.Mesh(dropperGeo, mats.steelLightMat);
      drop.position.set(bx, DEPOT_R3_CONTACT_WIRE_Y_M + 0.34, mz);
      const ins = new THREE.Mesh(insulGeo, mats.insulatorMat);
      ins.position.set(bx, DEPOT_R3_MESSENGER_WIRE_Y_M + 0.04, mz);
      g.add(drop, ins);
    }
    const arm = new THREE.Mesh(cantileverGeo, mats.steelLightMat);
    arm.position.set(-7.9, DEPOT_R3_CONTACT_WIRE_Y_M + 0.42, mz);
    arm.rotation.z = 0.14;
    g.add(arm);
  }

  // Exact y = 5.35m contact wire & y = 6.02m messenger wire along Bay 2 main exit track to street gate
  const mainContact = registerTramVram(new THREE.CylinderGeometry(0.016, 0.016, 46, 8), 'geometry', 'r3-y-cw-main');
  mainContact.rotateX(Math.PI * 0.5);
  const mainC = new THREE.Mesh(mainContact, mats.wireBronzeMat);
  mainC.position.set(0, DEPOT_R3_CONTACT_WIRE_Y_M, -48);
  const mainM = new THREE.Mesh(mainContact, mats.wireBronzeMat);
  mainM.position.set(0, DEPOT_R3_MESSENGER_WIRE_Y_M, -48);
  g.add(mainC, mainM);

  // Converging 5.35m contact wires above turnout tracks from Bay 1 & Bay 3
  for (const bayX of [-5.2, 5.2] as const) {
    const pts = sampleDepotTurnoutCurve(bayX, -25, -46, 14);
    const tag = bayX < 0 ? 'l' : 'r';
    g.add(
      buildCurvedRailRibbon(pts, 0, DEPOT_R3_CONTACT_WIRE_Y_M, 0.015, mats.wireBronzeMat, `r3-y-cw-${tag}`),
      buildCurvedRailRibbon(pts, 0, DEPOT_R3_MESSENGER_WIRE_Y_M, 0.012, mats.wireBronzeMat, `r3-y-mw-${tag}`),
    );
  }
  return g;
}

function buildDepotSignalsAndSignage(mats: IDepotR3MaterialSuite): {
  readonly group: THREE.Group;
  readonly stopMats: readonly THREE.MeshStandardMaterial[];
  readonly goMats: readonly THREE.MeshStandardMaterial[];
} {
  const group = new THREE.Group();
  const stopMats: THREE.MeshStandardMaterial[] = [];
  const goMats: THREE.MeshStandardMaterial[] = [];

  const poleGeo = registerTramVram(new THREE.CylinderGeometry(0.055, 0.07, 4.1, 10), 'geometry', 'r3-sig-pole');
  const headGeo = createRoundedPanelGeometry(0.42, 0.92, 0.24, 0.04, 0.01);
  const hBarGeo = registerTramVram(new THREE.BoxGeometry(0.26, 0.065, 0.04), 'geometry', 'r3-sig-hbar');
  const vBarGeo = registerTramVram(new THREE.BoxGeometry(0.065, 0.26, 0.04), 'geometry', 'r3-sig-vbar');

  const signalPositions: readonly { readonly x: number; readonly z: number; readonly key: string }[] = [
    { x: 2.55, z: -23.4, key: 'gate' },
    { x: 2.85, z: -41.5, key: 'yard' },
  ];
  for (const sp of signalPositions) {
    const mast = new THREE.Group();
    mast.position.set(sp.x, 0, sp.z);
    const pole = new THREE.Mesh(poleGeo, mats.steelDarkMat);
    pole.position.y = 2.05;
    const head = new THREE.Mesh(headGeo, mats.steelDarkMat);
    head.position.set(0, 3.55, 0);
    const stopMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.8 }), 'material', `r3-sbar-${sp.key}`);
    const goMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe0f2fe, emissiveIntensity: 0.1 }), 'material', `r3-gbar-${sp.key}`);
    const sBar = new THREE.Mesh(hBarGeo, stopMat);
    sBar.position.set(0, 3.74, 0.13);
    const gBar = new THREE.Mesh(vBarGeo, goMat);
    gBar.position.set(0, 3.36, 0.13);
    mast.add(pole, head, sBar, gBar);
    group.add(mast);
    stopMats.push(stopMat);
    goMats.push(goMat);
  }

  // Directional WTP yard signs strictly outside track clearance (x = ±3.3m)
  const dirPostGeo = registerTramVram(new THREE.CylinderGeometry(0.045, 0.055, 2.85, 8), 'geometry', 'r3-dir-post');
  const dirBoardGeo = createRoundedPanelGeometry(1.75, 0.62, 0.08, 0.02, 0.008);
  const dirFaceGeo = registerTramVram(new THREE.PlaneGeometry(1.68, 0.56), 'geometry', 'r3-dir-face');
  const signs: readonly { readonly x: number; readonly z: number; readonly t: string; readonly s: string; readonly k: string }[] = [
    { x: -3.35, z: -31, t: 'WYJAZD → WORONICZA', s: 'LINIA 17 · MAX 10 KM/H', k: 'r3-dir-woronicza' },
    { x: 3.45, z: -47, t: 'ZWROTNICA R-3', s: 'KIERUNEK PROSTO · 600V', k: 'r3-dir-turnout' },
  ];
  for (const sg of signs) {
    const post = new THREE.Mesh(dirPostGeo, mats.steelDarkMat);
    post.position.set(sg.x, 1.42, sg.z);
    const board = new THREE.Mesh(dirBoardGeo, mats.steelDarkMat);
    board.position.set(sg.x, 2.65, sg.z);
    const tex = createDepotSignTexture(sg.t, sg.s, '#f5c71a', sg.k);
    const face = new THREE.Mesh(dirFaceGeo, registerTramVram(new THREE.MeshBasicMaterial({ map: tex }), 'material', `${sg.k}-mat`));
    face.position.set(0, 0, 0.048);
    board.add(face);
    group.add(post, board);
  }
  return { group, stopMats, goMats };
}

function buildWashBay(mats: IDepotR3MaterialSuite): { readonly group: THREE.Group; readonly brushes: readonly THREE.Mesh[] } {
  const group = new THREE.Group();
  group.position.set(5.2, 0, -34);
  const frameMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.44, metalness: 0.42 }), 'material', 'r3-v2-wash-f');
  const brushMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.78, metalness: 0.08 }), 'material', 'r3-v2-wash-b');
  const postGeo = createRoundedPanelGeometry(0.24, 4.4, 0.24, 0.03, 0.01);
  for (const x of [-1.95, 1.95] as const) {
    for (const z of [-3.6, 3.6] as const) {
      const p = new THREE.Mesh(postGeo, frameMat);
      p.position.set(x, 2.2, z);
      group.add(p);
    }
  }
  const canopy = new THREE.Mesh(createRoundedPanelGeometry(4.3, 0.22, 8.0, 0.04, 0.01), mats.steelDarkMat);
  canopy.position.y = 4.45;
  const signTex = createDepotSignTexture('MYJNIA TW · R-3', 'STANOWISKO TOR 3', '#38bdf8', 'r3-v2-wash-sign');
  const sign = new THREE.Mesh(
    registerTramVram(new THREE.PlaneGeometry(3.4, 0.72), 'geometry', 'r3-v2-wash-sgeo'),
    registerTramVram(new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }), 'material', 'r3-v2-wash-smat'),
  );
  sign.position.set(0, 4.92, 3.9);
  group.add(canopy, sign);

  const brushGeo = registerTramVram(new THREE.CylinderGeometry(0.38, 0.38, 2.9, 12), 'geometry', 'r3-v2-brush-geo');
  const brushes: THREE.Mesh[] = [];
  for (const x of [-1.35, 1.35] as const) {
    for (const z of [-1.4, 1.4] as const) {
      const b = new THREE.Mesh(brushGeo, brushMat);
      b.position.set(x, 1.75, z);
      group.add(b);
      brushes.push(b);
    }
  }
  return { group, brushes };
}

/**
 * Builds the outdoor Zajezdnia R-3 Mokotów maneuvering yard: cobblestone/ballast apron,
 * 3-track converging turnout fan, overhead 5.35m catenary masts & cantilevers, depot SB
 * shunting signals, directional WTP signage, and the Bay 3 MYJNIA TW wash bay.
 */
export function createDepotR3YardRig(mats: IDepotR3MaterialSuite): IDepotR3YardRig {
  const group = new THREE.Group();
  const tracks = buildYardTracksAndTurnouts(mats);
  const catenary = buildYardOverheadCatenary(mats);
  const signals = buildDepotSignalsAndSignage(mats);
  const washBay = buildWashBay(mats);
  group.add(tracks, catenary, signals.group, washBay.group);

  return {
    group,
    update(exitCleared: boolean, elapsedSec: number): void {
      for (let i = 0; i < washBay.brushes.length; i += 1) {
        washBay.brushes[i].rotation.y = elapsedSec * 2.2 * (i % 2 === 0 ? 1 : -1);
      }
      for (const sm of signals.stopMats) sm.emissiveIntensity = exitCleared ? 0.08 : 2.0;
      for (const gm of signals.goMats) gm.emissiveIntensity = exitCleared ? 2.2 : 0.08;
    },
  };
}
