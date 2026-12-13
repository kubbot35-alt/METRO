import * as THREE from 'three';
import {
  createLedDestinationTexture,
  createRoundedPanelGeometry,
  registerTramVram,
} from '../vehicles/tramVehicleAssets';

export interface IDepotR3YardPropsRig {
  readonly group: THREE.Group;
  update(exitCleared: boolean, elapsedSec: number): void;
}

function buildHallTrussesAndPit(steelMat: THREE.Material, lightMat: THREE.Material, pitMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const beamGeo = createRoundedPanelGeometry(16.6, 0.26, 0.32, 0.03, 0.01);
  const lampGeo = registerTramVram(new THREE.BoxGeometry(0.16, 0.08, 4.2), 'geometry', 'r3-hall-lamp');
  for (let z = -22; z <= 22; z += 8.8) {
    const beam = new THREE.Mesh(beamGeo, steelMat);
    beam.position.set(0, 5.92, z);
    g.add(beam);
    for (const x of [-3.2, 3.2] as const) {
      const lamp = new THREE.Mesh(lampGeo, lightMat);
      lamp.position.set(x, 5.72, z);
      g.add(lamp);
    }
  }
  const pit = new THREE.Mesh(registerTramVram(new THREE.BoxGeometry(1.18, 0.14, 34), 'geometry', 'r3-pit'), pitMat);
  pit.position.set(0, 0.02, 0);
  g.add(pit);
  return g;
}

function buildOverheadCatenaryRun(wireMat: THREE.Material, insulatorMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const wireGeo = registerTramVram(new THREE.CylinderGeometry(0.018, 0.018, 96, 8), 'geometry', 'r3-cat-wire');
  wireGeo.rotateX(Math.PI * 0.5);
  for (const x of [-4.8, 0, 4.8] as const) {
    const wire = new THREE.Mesh(wireGeo, wireMat);
    wire.position.set(x, 5.35, -18);
    g.add(wire);
  }
  const hangerGeo = registerTramVram(new THREE.CylinderGeometry(0.02, 0.02, 0.58, 6), 'geometry', 'r3-cat-hanger');
  for (let z = -24; z <= 24; z += 12) {
    const hanger = new THREE.Mesh(hangerGeo, insulatorMat);
    hanger.position.set(0, 5.64, z);
    g.add(hanger);
  }
  return g;
}

function buildTramWashBay(
  steelMat: THREE.Material,
  brushMat: THREE.Material,
): { readonly group: THREE.Group; readonly brushes: readonly THREE.Mesh[] } {
  const group = new THREE.Group();
  group.position.set(11.8, 0, -36);

  const frameMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4, metalness: 0.45 }),
    'material',
    'r3-wash-frame',
  );
  const portalGeo = createRoundedPanelGeometry(0.32, 4.4, 0.32, 0.04, 0.01);
  for (const x of [-2.1, 2.1] as const) {
    for (const z of [-4.2, 4.2] as const) {
      const post = new THREE.Mesh(portalGeo, frameMat);
      post.position.set(x, 2.2, z);
      group.add(post);
    }
  }
  const roof = new THREE.Mesh(createRoundedPanelGeometry(4.8, 0.24, 9.2, 0.05, 0.01), steelMat);
  roof.position.set(0, 4.45, 0);
  const sign = new THREE.Mesh(
    createRoundedPanelGeometry(3.8, 0.56, 0.16, 0.03, 0.01),
    registerTramVram(
      new THREE.MeshBasicMaterial({ map: createLedDestinationTexture('MYJNIA TW · R-3') }),
      'material',
      'r3-wash-sign',
    ),
  );
  sign.position.set(0, 4.92, 4.5);
  group.add(roof, sign);

  const brushGeo = registerTramVram(new THREE.CylinderGeometry(0.46, 0.46, 3.1, 12), 'geometry', 'r3-wash-brush');
  const brushes: THREE.Mesh[] = [];
  for (const x of [-1.45, 1.45] as const) {
    for (const z of [-1.6, 1.6] as const) {
      const brush = new THREE.Mesh(brushGeo, brushMat);
      brush.position.set(x, 1.85, z);
      group.add(brush);
      brushes.push(brush);
    }
  }
  return { group, brushes };
}

function buildYardTurnoutAndParkedTrams(steelMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const railGeo = registerTramVram(new THREE.BoxGeometry(0.12, 0.08, 22), 'geometry', 'r3-turnout-rail');
  for (const x of [-0.72, 0.72] as const) {
    const r = new THREE.Mesh(railGeo, steelMat);
    r.position.set(-2.4 + x, 0.05, -36);
    r.rotation.y = 0.22;
    g.add(r);
  }
  // Yellow/black Warsaw turnout lantern box
  const lanternMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.75 }),
    'material',
    'r3-point-lantern',
  );
  const post = new THREE.Mesh(registerTramVram(new THREE.CylinderGeometry(0.05, 0.06, 1.2, 8), 'geometry', 'r3-pt-post'), steelMat);
  post.position.set(1.85, 0.6, -29);
  const box = new THREE.Mesh(createRoundedPanelGeometry(0.32, 0.34, 0.32, 0.03, 0.01), lanternMat);
  box.position.set(1.85, 1.32, -29);
  g.add(post, box);

  // Parked Warsaw tram silhouettes on left adjacent storage track
  const yellowMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0xf5c71a, roughness: 0.42 }), 'material', 'r3-park-y');
  const redMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.44 }), 'material', 'r3-park-r');
  const darkMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 }), 'material', 'r3-park-d');
  for (const zOff of [-6, 11] as const) {
    const car = new THREE.Group();
    car.position.set(-4.8, 0, zOff);
    const low = new THREE.Mesh(createRoundedPanelGeometry(2.3, 0.9, 12.6, 0.08, 0.02), redMat);
    low.position.y = 0.95;
    const mid = new THREE.Mesh(createRoundedPanelGeometry(2.28, 1.15, 12.5, 0.08, 0.02), yellowMat);
    mid.position.y = 1.98;
    const win = new THREE.Mesh(createRoundedPanelGeometry(2.34, 0.85, 11.4, 0.05, 0.01), darkMat);
    win.position.y = 2.02;
    car.add(low, mid, win);
    g.add(car);
  }
  return g;
}

function buildExitSbSignalMast(steelMat: THREE.Material): {
  readonly group: THREE.Group;
  readonly stopBarMat: THREE.MeshStandardMaterial;
  readonly goBarMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  group.position.set(7.55, 0, -25.0);

  const pole = new THREE.Mesh(registerTramVram(new THREE.CylinderGeometry(0.07, 0.09, 4.2, 10), 'geometry', 'r3-sb-pole'), steelMat);
  pole.position.y = 2.1;
  const housing = new THREE.Mesh(createRoundedPanelGeometry(0.46, 0.96, 0.26, 0.04, 0.01), steelMat);
  housing.position.set(0, 3.65, 0);

  const stopBarMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 2.2 }),
    'material',
    'r3-sb-stop',
  );
  const goBarMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe0f2fe, emissiveIntensity: 0.1 }),
    'material',
    'r3-sb-go',
  );
  const stopBar = new THREE.Mesh(registerTramVram(new THREE.BoxGeometry(0.28, 0.07, 0.04), 'geometry', 'r3-sb-hbar'), stopBarMat);
  stopBar.position.set(0, 3.85, 0.14);
  const goBar = new THREE.Mesh(registerTramVram(new THREE.BoxGeometry(0.07, 0.28, 0.04), 'geometry', 'r3-sb-vbar'), goBarMat);
  goBar.position.set(0, 3.45, 0.14);
  group.add(pole, housing, stopBar, goBar);

  return { group, stopBarMat, goBarMat };
}

/**
 * Builds detailed Zajezdnia Tramwajowa R-3 Mokotów (ul. Woronicza) infrastructure:
 * hall steel trusses, inspection pit, 600V overhead catenary, MYJNIA TW wash bay,
 * exit turnout + point lantern, parked trams, and animated R-3 SB exit signal.
 */
export function createDepotR3YardPropsRig(): IDepotR3YardPropsRig {
  const group = new THREE.Group();
  const steelMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 }), 'material', 'r3-props-steel');
  const wireMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 }), 'material', 'r3-props-wire');
  const lightMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 1.6 }), 'material', 'r3-props-light');
  const pitMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0x0b0f17, roughness: 0.92 }), 'material', 'r3-props-pit');
  const brushMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.78, metalness: 0.08 }), 'material', 'r3-props-brush');

  const trusses = buildHallTrussesAndPit(steelMat, lightMat, pitMat);
  const catenary = buildOverheadCatenaryRun(wireMat, steelMat);
  const washBay = buildTramWashBay(steelMat, brushMat);
  const turnoutAndCars = buildYardTurnoutAndParkedTrams(steelMat);
  const exitSignal = buildExitSbSignalMast(steelMat);
  group.add(trusses, catenary, washBay.group, turnoutAndCars, exitSignal.group);

  return {
    group,
    update(exitCleared: boolean, elapsedSec: number): void {
      for (let i = 0; i < washBay.brushes.length; i += 1) {
        const dir = i % 2 === 0 ? 1 : -1;
        washBay.brushes[i].rotation.y = elapsedSec * 2.4 * dir;
      }
      exitSignal.stopBarMat.emissiveIntensity = exitCleared ? 0.08 : 2.3;
      exitSignal.goBarMat.emissiveIntensity = exitCleared ? 2.4 : 0.08;
    },
  };
}
