import * as THREE from 'three';
import type { IBusSimulationSnapshot } from '../physics/busPhysicsTypes';
import {
  LINE_179_STOPS,
  R1_WORONICZA_BARRIER_GATE_M,
  R1_WORONICZA_DIESEL_STATION,
  sampleBusRouteSpline,
} from '../routes';
import { createBusRoundedGeometry, registerBusVram } from '../vehicles/busVehicleAssets';

export interface IDepotR1AndLine179Rig {
  readonly group: THREE.Group;
  update(snapshot: IBusSimulationSnapshot): void;
}

export function createDepotR1AndLine179Rig(): IDepotR1AndLine179Rig {
  const group = new THREE.Group();
  const r1DepotGroup = new THREE.Group();
  const line179WorldGroup = new THREE.Group();
  group.add(r1DepotGroup, line179WorldGroup);

  const steelMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x2a323d, roughness: 0.44, metalness: 0.68 }),
    'material',
    'r1-canopy-mat',
  );
  const mutedYellowMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xd4a71c, roughness: 0.42, metalness: 0.2 }),
    'material',
    'r1-yellow-mat',
  );
  const mutedRedMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.18 }),
    'material',
    'r1-red-mat',
  );
  const metroTrimBlueMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x1d4e89, roughness: 0.36, metalness: 0.45 }),
    'material',
    'm1-pavilion-mat',
  );
  const metroGlassMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0x9fc2de,
      transparent: true,
      opacity: 0.28,
      roughness: 0.1,
      metalness: 0.2,
      depthWrite: false,
    }),
    'material',
    'm1-glass-mat',
  );
  const greenIslandMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x456338, roughness: 0.9 }),
    'material',
    'ursynow-roundabout-mat',
  );
  const curbIslandMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.82 }),
    'material',
    'ursynow-round-curb',
  );

  // Zajezdnia MZA R-1 Woronicza (ONLY visible when starting in 'depot_r1_cold_dark' mode!)
  // High open steel truss roof (y + 6.4m) so zero low black slab hangs over the windshield!
  const smpStart = sampleBusRouteSpline(34, '179');
  const canopyRoof = new THREE.Mesh(
    createBusRoundedGeometry(16.0, 0.28, 32.0, 0.1, 0.03),
    steelMat,
  );
  canopyRoof.position.set(smpStart.x + 2.0, smpStart.y + 6.45, smpStart.z);
  canopyRoof.castShadow = true;
  r1DepotGroup.add(canopyRoof);

  const pillarGeo = registerBusVram(new THREE.CylinderGeometry(0.14, 0.16, 6.4, 10), 'geometry', 'r1-pillar');
  for (const dz of [-14, 0, 14] as const) {
    for (const dx of [-5.8, 9.6] as const) {
      const pil = new THREE.Mesh(pillarGeo, steelMat);
      pil.position.set(smpStart.x + dx, smpStart.y + 3.2, smpStart.z + dz);
      pil.castShadow = true;
      pil.receiveShadow = true;
      r1DepotGroup.add(pil);
    }
  }

  // Human-scaled ON Diesel Fuel Dispenser on concrete island (charcoal steel body + subtle MZA stripe, well clear of bus!)
  const pumpSmp = sampleBusRouteSpline(R1_WORONICZA_DIESEL_STATION.centerS, '179');
  const pumpIsland = new THREE.Mesh(createBusRoundedGeometry(1.1, 0.18, 2.8, 0.06, 0.02), curbIslandMat);
  pumpIsland.position.set(pumpSmp.x + 6.8, pumpSmp.y + 0.09, pumpSmp.z);
  pumpIsland.receiveShadow = true;

  const pumpBody = new THREE.Mesh(createBusRoundedGeometry(0.52, 1.56, 0.68, 0.04, 0.015), steelMat);
  pumpBody.position.set(pumpSmp.x + 6.8, pumpSmp.y + 0.96, pumpSmp.z);
  pumpBody.castShadow = true;
  pumpBody.receiveShadow = true;

  const pumpHeader = new THREE.Mesh(createBusRoundedGeometry(0.54, 0.18, 0.70, 0.03, 0.01), mutedRedMat);
  pumpHeader.position.set(pumpSmp.x + 6.8, pumpSmp.y + 1.82, pumpSmp.z);
  pumpHeader.castShadow = true;
  r1DepotGroup.add(pumpIsland, pumpBody, pumpHeader);

  // Animated R-1 Woronicza Exit Barrier Gate (Szlaban wyjazdowy at s = 58m)
  const gateSmp = sampleBusRouteSpline(R1_WORONICZA_BARRIER_GATE_M, '179');
  const gatePost = new THREE.Mesh(createBusRoundedGeometry(0.32, 1.12, 0.32, 0.04, 0.012), steelMat);
  gatePost.position.set(gateSmp.x + 6.6, gateSmp.y + 0.56, gateSmp.z);
  gatePost.castShadow = true;
  const barrierPivot = new THREE.Group();
  barrierPivot.position.set(gateSmp.x + 6.45, gateSmp.y + 1.0, gateSmp.z);
  const barrierArm = new THREE.Mesh(createBusRoundedGeometry(5.8, 0.09, 0.09, 0.02, 0.006), mutedRedMat);
  barrierArm.position.set(-2.9, 0, 0);
  barrierArm.castShadow = true;
  barrierPivot.add(barrierArm);
  r1DepotGroup.add(gatePost, barrierPivot);

  // Line 179 Ursynów Landscaped Roundabout Islands (s = 1400m and s = 2300m)
  const roundIslandGeo = registerBusVram(new THREE.CylinderGeometry(8.0, 8.4, 0.36, 28), 'geometry', 'ursynow-round-geo');
  const roundCurbGeo = registerBusVram(new THREE.TorusGeometry(8.3, 0.16, 8, 28), 'geometry', 'ursynow-round-curb');
  roundCurbGeo.rotateX(Math.PI * 0.5);
  for (const rS of [1400, 2300] as const) {
    const rSmp = sampleBusRouteSpline(rS, '179');
    const island = new THREE.Mesh(roundIslandGeo, greenIslandMat);
    island.position.set(rSmp.x - 10.5, rSmp.y + 0.18, rSmp.z);
    island.receiveShadow = true;
    const curb = new THREE.Mesh(roundCurbGeo, curbIslandMat);
    curb.position.set(rSmp.x - 10.5, rSmp.y + 0.16, rSmp.z);
    curb.receiveShadow = true;
    line179WorldGroup.add(island, curb);
  }

  // Sleek Architectural Glass-and-Steel Metro M1 Entrance Canopies along Al. KEN (set back cleanly at x + 12.6m!)
  const m1StopIds = new Set(['metro_ursynow', 'metro_stoklosy', 'metro_imielin', 'metro_natolin', 'os_kabaty']);
  const m1RoofGeo = createBusRoundedGeometry(3.8, 0.14, 7.6, 0.06, 0.015);
  const m1GlassWallGeo = createBusRoundedGeometry(0.05, 2.55, 7.2, 0.02, 0.005);
  const m1ColGeo = registerBusVram(new THREE.CylinderGeometry(0.06, 0.065, 2.7, 10), 'geometry', 'm1-col');
  const m1SignBandGeo = createBusRoundedGeometry(3.88, 0.24, 0.14, 0.02, 0.005);
  const m1TotemPoleGeo = createBusRoundedGeometry(0.26, 3.25, 0.10, 0.03, 0.008);
  const m1BadgeGeo = createBusRoundedGeometry(0.38, 0.38, 0.12, 0.04, 0.01);

  for (const st of LINE_179_STOPS) {
    if (!m1StopIds.has(st.id)) continue;
    const stSmp = sampleBusRouteSpline(st.distanceM, '179');
    const cosY = Math.cos(stSmp.yawRad);
    const sinY = Math.sin(stSmp.yawRad);

    const pavGroup = new THREE.Group();
    const px = stSmp.x + cosY * 13.0;
    const pz = stSmp.z - sinY * 13.0;
    pavGroup.position.set(px, stSmp.y + 0.14, pz);
    pavGroup.rotation.y = stSmp.yawRad;

    const roof = new THREE.Mesh(m1RoofGeo, steelMat);
    roof.position.y = 2.74;
    roof.castShadow = true;
    roof.receiveShadow = true;

    const blueBand = new THREE.Mesh(m1SignBandGeo, metroTrimBlueMat);
    blueBand.position.set(0, 2.74, -3.82);

    const gLeft = new THREE.Mesh(m1GlassWallGeo, metroGlassMat);
    gLeft.position.set(-1.78, 1.32, 0);
    const gRight = new THREE.Mesh(m1GlassWallGeo, metroGlassMat);
    gRight.position.set(1.78, 1.32, 0);

    for (const cx of [-1.75, 1.75] as const) {
      for (const cz of [-3.5, 0, 3.5] as const) {
        const col = new THREE.Mesh(m1ColGeo, steelMat);
        col.position.set(cx, 1.35, cz);
        col.castShadow = true;
        pavGroup.add(col);
      }
    }

    // Slender Metro M-pylon beside entrance (NO giant 1m yellow monolith!)
    const totemPole = new THREE.Mesh(m1TotemPoleGeo, steelMat);
    totemPole.position.set(-2.3, 1.62, -4.4);
    totemPole.castShadow = true;
    const mBadge = new THREE.Mesh(m1BadgeGeo, mutedYellowMat);
    mBadge.position.set(-2.3, 3.12, -4.4);
    mBadge.castShadow = true;

    pavGroup.add(roof, blueBand, gLeft, gRight, totemPole, mBadge);
    line179WorldGroup.add(pavGroup);
  }

  return {
    group,
    update(snapshot: IBusSimulationSnapshot): void {
      // ONLY show R-1 Depot canopy & fuel island when explicitly starting inside R-1 Woronicza Depot!
      r1DepotGroup.visible = snapshot.startMode === 'depot_r1_cold_dark';
      line179WorldGroup.visible = snapshot.selectedLine === '179';
      barrierPivot.rotation.z = -snapshot.depotBarrierOpenRatio * 1.42;
      greenIslandMat.color.setHex(snapshot.weather === 'winter_ice' ? 0xdbeafe : 0x456338);
    },
  };
}
