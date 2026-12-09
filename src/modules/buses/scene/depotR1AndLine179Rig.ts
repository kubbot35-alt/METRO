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

  const canopyMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.45 }),
    'material',
    'r1-canopy-mat',
  );
  const yellowMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xf5c71a, roughness: 0.35, metalness: 0.2 }),
    'material',
    'r1-yellow-mat',
  );
  const redMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xd61f2c, roughness: 0.35, metalness: 0.2 }),
    'material',
    'r1-red-mat',
  );
  const metroBlueMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3, metalness: 0.4 }),
    'material',
    'm1-pavilion-mat',
  );
  const greenIslandMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 }),
    'material',
    'ursynow-roundabout-mat',
  );

  // Zajezdnia MZA R-1 Woronicza: Service Canopy, Parking Bays & ON Diesel Fuel Dispenser (s = 10..62m)
  const smpStart = sampleBusRouteSpline(34, '179');
  const canopyRoof = new THREE.Mesh(
    createBusRoundedGeometry(16.0, 0.45, 36.0, 0.14, 0.04),
    canopyMat,
  );
  canopyRoof.position.set(smpStart.x + 1.5, smpStart.y + 4.85, smpStart.z);
  r1DepotGroup.add(canopyRoof);

  const pillarGeo = registerBusVram(new THREE.CylinderGeometry(0.18, 0.22, 4.8, 12), 'geometry', 'r1-pillar');
  for (const dz of [-14, 0, 14] as const) {
    for (const dx of [-5.8, 8.8] as const) {
      const pil = new THREE.Mesh(pillarGeo, canopyMat);
      pil.position.set(smpStart.x + dx, smpStart.y + 2.4, smpStart.z + dz);
      r1DepotGroup.add(pil);
    }
  }

  // ON Diesel Fuel Dispenser Island at R1_WORONICZA_DIESEL_STATION (s = 34m, right side)
  const pumpSmp = sampleBusRouteSpline(R1_WORONICZA_DIESEL_STATION.centerS, '179');
  const pumpBody = new THREE.Mesh(
    createBusRoundedGeometry(0.85, 2.1, 1.4, 0.1, 0.03),
    yellowMat,
  );
  pumpBody.position.set(pumpSmp.x + 5.1, pumpSmp.y + 1.05, pumpSmp.z);
  const pumpHeader = new THREE.Mesh(
    createBusRoundedGeometry(0.92, 0.42, 1.48, 0.08, 0.02),
    redMat,
  );
  pumpHeader.position.set(pumpSmp.x + 5.1, pumpSmp.y + 2.25, pumpSmp.z);
  r1DepotGroup.add(pumpBody, pumpHeader);

  // Animated R-1 Woronicza Exit Barrier Gate (Szlaban wyjazdowy at s = 58m)
  const gateSmp = sampleBusRouteSpline(R1_WORONICZA_BARRIER_GATE_M, '179');
  const gatePost = new THREE.Mesh(
    createBusRoundedGeometry(0.42, 1.25, 0.42, 0.06, 0.02),
    yellowMat,
  );
  gatePost.position.set(gateSmp.x + 5.2, gateSmp.y + 0.62, gateSmp.z);
  const barrierPivot = new THREE.Group();
  barrierPivot.position.set(gateSmp.x + 5.0, gateSmp.y + 1.1, gateSmp.z);
  const barrierArm = new THREE.Mesh(
    createBusRoundedGeometry(5.6, 0.14, 0.14, 0.03, 0.01),
    redMat,
  );
  barrierArm.position.set(-2.7, 0, 0);
  barrierPivot.add(barrierArm);
  r1DepotGroup.add(gatePost, barrierPivot);

  // Line 179 Ursynów Roundabout Islands (s = 1400m and s = 2300m)
  const roundIslandGeo = registerBusVram(new THREE.CylinderGeometry(8.2, 8.8, 0.45, 24), 'geometry', 'ursynow-round-geo');
  for (const rS of [1400, 2300] as const) {
    const rSmp = sampleBusRouteSpline(rS, '179');
    const island = new THREE.Mesh(roundIslandGeo, greenIslandMat);
    island.position.set(rSmp.x - 10.5, rSmp.y + 0.22, rSmp.z);
    line179WorldGroup.add(island);
  }

  // Metro M1 Station Entrance Pavilions along Al. KEN (Metro Ursynów, Stokłosy, Imielin, Natolin, Kabaty)
  const m1StopIds = new Set(['metro_ursynow', 'metro_stoklosy', 'metro_imielin', 'metro_natolin', 'os_kabaty']);
  for (const st of LINE_179_STOPS) {
    if (!m1StopIds.has(st.id)) continue;
    const stSmp = sampleBusRouteSpline(st.distanceM, '179');
    const pavilion = new THREE.Mesh(
      createBusRoundedGeometry(4.8, 3.1, 8.4, 0.22, 0.05),
      metroBlueMat,
    );
    pavilion.position.set(stSmp.x + 8.6, stSmp.y + 1.55, stSmp.z - 4);
    const mTotem = new THREE.Mesh(
      createBusRoundedGeometry(0.95, 4.2, 0.95, 0.12, 0.03),
      yellowMat,
    );
    mTotem.position.set(stSmp.x + 6.1, stSmp.y + 2.1, stSmp.z + 2);
    line179WorldGroup.add(pavilion, mTotem);
  }

  return {
    group,
    update(snapshot: IBusSimulationSnapshot): void {
      const showR1 = snapshot.startMode === 'depot_r1_cold_dark' || snapshot.selectedLine === '179';
      r1DepotGroup.visible = showR1;
      line179WorldGroup.visible = snapshot.selectedLine === '179';
      // Rotate exit barrier arm from 0 rad (horizontal closed) to -1.42 rad (vertical open)
      barrierPivot.rotation.z = -snapshot.depotBarrierOpenRatio * 1.42;
      greenIslandMat.color.setHex(snapshot.weather === 'winter_ice' ? 0xdbeafe : 0x15803d);
    },
  };
}
