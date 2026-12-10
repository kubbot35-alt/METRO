import * as THREE from 'three';
import {
  DW_CENTRALNY_ZLOT_CENTER_S,
  sampleBusRouteSpline,
  type INightGatheringState,
} from '../routes';
import {
  createBusLedMatrixTexture,
  createBusRoundedGeometry,
  registerBusVram,
} from '../vehicles/busVehicleAssets';

export interface INightCentralGatheringRig {
  readonly group: THREE.Group;
  update(gathering: INightGatheringState, elapsedSec: number): void;
  dispose(): void;
}

interface IAiNightBusMeshHandle {
  readonly root: THREE.Group;
  readonly basePos: THREE.Vector3;
  readonly baseYaw: number;
  readonly leftBlinkerMat: THREE.MeshStandardMaterial;
  readonly doorLeafL: THREE.Mesh;
  readonly doorLeafR: THREE.Mesh;
}

/**
 * Builds the iconic Warsaw Night Gathering Hub ("Pętla Zlotowa — Dworzec Centralny") for Line N37:
 * - 4 parallel illuminated night bus bays with sculpted glass shelters & emissive route totems (N31/N34/N35/N37/N42/N88)
 * - Iconic night skyline: illuminated PKiN (Palace of Culture & Science) with glowing clock spire, Złote Tarasy glass dome,
 *   and Śródmieście glass skyscrapers using pure emissive PBR (ZERO extra shadow-casting PointLights!)
 * - 5 sculpted AI night buses (N31, N34, N35, N42, N88) with night LED boards, headlights, animated doors, & blinking left turn signals
 * - InstancedMesh (`frustumCulled = false`) transferring night passengers walking between bays before :15 / :45 departure.
 */
export function createNightCentralGatheringRig(): INightCentralGatheringRig {
  const group = new THREE.Group();
  group.name = 'dw-centralny-night-zlot-hub';

  const anchor = sampleBusRouteSpline(DW_CENTRALNY_ZLOT_CENTER_S, 'N37');
  group.position.set(anchor.x, anchor.y, anchor.z);
  group.rotation.y = anchor.yawRad;

  // 1. Wide Wet-Sheen Gathering Plaza Apron (zero BoxGeometry — beveled slab)
  const plazaMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0x1d232d,
      roughness: 0.44,
      metalness: 0.18,
    }),
    'material',
    'zlot-plaza-mat',
  );
  const plazaSlab = new THREE.Mesh(
    createBusRoundedGeometry(42, 0.12, 92, 0.35, 0.04),
    plazaMat,
  );
  plazaSlab.position.set(-10, -0.02, -4);
  plazaSlab.receiveShadow = true;
  group.add(plazaSlab);

  // 2. Four Parallel Bay Islands, Sculpted Glass Shelters & Warm Emissive Bay Totems
  const islandMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78, metalness: 0.1 }),
    'material',
    'zlot-island-mat',
  );
  const shelterFrameMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x181e27, roughness: 0.4, metalness: 0.65 }),
    'material',
    'zlot-shelter-frame',
  );
  const shelterGlassMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0xbfe0ff,
      transparent: true,
      opacity: 0.24,
      roughness: 0.12,
      metalness: 0.1,
      depthWrite: false,
    }),
    'material',
    'zlot-shelter-glass',
  );
  const warmCanopyGlowMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 1.85,
      roughness: 0.3,
    }),
    'material',
    'zlot-canopy-glow',
  );

  const islandGeo = createBusRoundedGeometry(2.6, 0.18, 28, 0.14, 0.02);
  const postGeo = registerBusVram(new THREE.CylinderGeometry(0.055, 0.06, 2.75, 10), 'geometry', 'zlot-post');
  const canopyGeo = createBusRoundedGeometry(2.4, 0.12, 14, 0.08, 0.02);
  const lightStripGeo = createBusRoundedGeometry(0.28, 0.04, 12.6, 0.02, 0.008);
  const glassBackGeo = registerBusVram(new THREE.PlaneGeometry(13.2, 2.25), 'geometry', 'zlot-glass-back');

  const bayXOffsets = [-2.5, -10.5, -18.5, -26.5] as const;
  const bayLabels = ['N37 / N31', 'N34 / N35', 'N42 / N88', 'ZLOT :15 / :45'] as const;

  bayXOffsets.forEach((bx, idx) => {
    const island = new THREE.Mesh(islandGeo, islandMat);
    island.position.set(bx, 0.1, -2);
    island.receiveShadow = true;
    group.add(island);

    for (const pz of [-8.2, -2, 4.2] as const) {
      const post = new THREE.Mesh(postGeo, shelterFrameMat);
      post.position.set(bx, 1.48, pz);
      group.add(post);
    }

    const canopy = new THREE.Mesh(canopyGeo, shelterFrameMat);
    canopy.position.set(bx, 2.86, -2);
    group.add(canopy);

    const glow = new THREE.Mesh(lightStripGeo, warmCanopyGlowMat);
    glow.position.set(bx, 2.77, -2);
    group.add(glow);

    const backGlass = new THREE.Mesh(glassBackGeo, shelterGlassMat);
    backGlass.rotation.y = Math.PI * 0.5;
    backGlass.position.set(bx - 0.85, 1.48, -2);
    group.add(backGlass);

    // High-contrast Night Totem Sign
    const totemTex = createBusLedMatrixTexture(bayLabels[idx]);
    const totemMat = registerBusVram(
      new THREE.MeshBasicMaterial({ map: totemTex }),
      'material',
      `zlot-totem-${idx}`,
    );
    const totemBox = new THREE.Mesh(
      createBusRoundedGeometry(0.18, 0.65, 2.4, 0.04, 0.01),
      shelterFrameMat,
    );
    totemBox.position.set(bx, 3.32, 4.2);
    const totemFace = new THREE.Mesh(
      registerBusVram(new THREE.PlaneGeometry(2.2, 0.52), 'geometry', `zlot-totem-face-${idx}`),
      totemMat,
    );
    totemFace.rotation.y = Math.PI * 0.5;
    totemFace.position.set(bx + 0.11, 3.32, 4.2);
    group.add(totemBox, totemFace);
  });

  // 3. Illuminated Warsaw Night Skyline: Sculpted PKiN + Złote Tarasy Wave Dome + Śródmieście Towers
  const pkinGroup = new THREE.Group();
  pkinGroup.position.set(42, 0, -48);
  const pkinStoneMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      emissive: 0x3b2f24,
      emissiveIntensity: 0.65,
      roughness: 0.72,
      metalness: 0.12,
    }),
    'material',
    'zlot-pkin-stone',
  );
  const pkinGoldAccentMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.7,
      roughness: 0.25,
    }),
    'material',
    'zlot-pkin-gold',
  );

  // Stepped Palace of Culture silhouette (zero BoxGeometry)
  const pkinTiers: readonly [number, number, number, number][] = [
    [34, 18, 34, 9],
    [22, 34, 22, 35],
    [14, 26, 14, 65],
    [8.5, 16, 8.5, 86],
  ];
  for (const [w, h, d, cy] of pkinTiers) {
    const tier = new THREE.Mesh(createBusRoundedGeometry(w, h, d, 0.4, 0.1), pkinStoneMat);
    tier.position.y = cy;
    pkinGroup.add(tier);
  }
  const spire = new THREE.Mesh(
    registerBusVram(new THREE.ConeGeometry(2.6, 26, 8), 'geometry', 'zlot-pkin-spire'),
    pkinGoldAccentMat,
  );
  spire.position.y = 107;
  // Illuminated Millennium Clock faces
  const clockGeo = registerBusVram(new THREE.CylinderGeometry(2.3, 2.3, 0.4, 20), 'geometry', 'zlot-pkin-clock');
  clockGeo.rotateX(Math.PI * 0.5);
  const clockFront = new THREE.Mesh(clockGeo, pkinGoldAccentMat);
  clockFront.position.set(0, 86, 4.4);
  const clockSide = new THREE.Mesh(clockGeo, pkinGoldAccentMat);
  clockSide.rotation.y = Math.PI * 0.5;
  clockSide.position.set(-4.4, 86, 0);
  pkinGroup.add(spire, clockFront, clockSide);
  group.add(pkinGroup);

  // Złote Tarasy Sculpted Glass Wave Dome on West side (-X)
  const zloteMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.85,
      roughness: 0.18,
      metalness: 0.55,
      wireframe: false,
    }),
    'material',
    'zlot-zlote-tarasy-mat',
  );
  const zloteDome = new THREE.Mesh(
    registerBusVram(new THREE.SphereGeometry(22, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.46), 'geometry', 'zlot-zlote-dome'),
    zloteMat,
  );
  zloteDome.scale.set(1.2, 0.62, 1.55);
  zloteDome.position.set(-54, 0, -28);
  group.add(zloteDome);

  // Warm illuminated Śródmieście skyscraper crown bands (Varso / Rondo 1 / Skyliner silhouette)
  const towerGlassMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.42,
      roughness: 0.22,
      metalness: 0.72,
    }),
    'material',
    'zlot-tower-glass',
  );
  const towerSpecs: readonly [number, number, number, number, number][] = [
    [-48, -86, 18, 128, 18],
    [12, -96, 20, 92, 16],
    [68, -74, 16, 84, 16],
  ];
  for (const [tx, tz, tw, th, td] of towerSpecs) {
    const tower = new THREE.Mesh(createBusRoundedGeometry(tw, th, td, 0.4, 0.08), towerGlassMat);
    tower.position.set(tx, th * 0.5, tz);
    group.add(tower);
  }

  // 4. Five Sculpted AI Night Buses (N31, N34, N35, N42, N88) parked in parallel bays
  const busBodyMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xd61f2c, roughness: 0.36, metalness: 0.2 }),
    'material',
    'zlot-ai-red',
  );
  const busYellowMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xf5c71a, roughness: 0.34, metalness: 0.16 }),
    'material',
    'zlot-ai-yellow',
  );
  const busGlassMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0xfef3c7,
      emissiveIntensity: 0.32,
      roughness: 0.14,
      metalness: 0.4,
    }),
    'material',
    'zlot-ai-glass',
  );
  const wheelMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.85, metalness: 0.1 }),
    'material',
    'zlot-ai-wheel',
  );
  const headlightMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff8dc,
      emissiveIntensity: 2.2,
    }),
    'material',
    'zlot-ai-headlight',
  );

  const lowerBodyGeo = createBusRoundedGeometry(2.55, 1.32, 11.8, 0.14, 0.03);
  const upperBandGeo = createBusRoundedGeometry(2.52, 0.52, 11.7, 0.1, 0.02);
  const cabinWindowGeo = createBusRoundedGeometry(2.48, 1.05, 11.1, 0.08, 0.02);
  const wheelGeo = registerBusVram(new THREE.CylinderGeometry(0.46, 0.46, 0.32, 14), 'geometry', 'zlot-ai-wheel-geo');
  wheelGeo.rotateZ(Math.PI * 0.5);
  const doorGeo = createBusRoundedGeometry(0.08, 1.92, 0.62, 0.02, 0.008);
  const blinkerGeo = registerBusVram(new THREE.SphereGeometry(0.09, 8, 8), 'geometry', 'zlot-ai-blinker-geo');
  const headGeo = registerBusVram(new THREE.SphereGeometry(0.11, 8, 8), 'geometry', 'zlot-ai-head-geo');
  const ledGeo = registerBusVram(new THREE.PlaneGeometry(1.78, 0.36), 'geometry', 'zlot-ai-led-geo');

  const aiSpecs: readonly { code: string; dest: string; x: number; z: number }[] = [
    { code: 'N31', dest: 'SADYBA', x: -6.5, z: -2 },
    { code: 'N34', dest: 'OS. KABATY', x: -14.5, z: -2 },
    { code: 'N35', dest: 'URSUS', x: -22.5, z: -2 },
    { code: 'N42', dest: 'GÓRCZEWSKA', x: -6.5, z: -18 },
    { code: 'N88', dest: 'JANKI', x: -14.5, z: -18 },
  ];

  const aiHandles: IAiNightBusMeshHandle[] = aiSpecs.map((spec, idx) => {
    const root = new THREE.Group();
    root.position.set(spec.x, 0, spec.z);

    const lower = new THREE.Mesh(lowerBodyGeo, busBodyMat);
    lower.position.y = 1.02;
    const upper = new THREE.Mesh(upperBandGeo, busYellowMat);
    upper.position.y = 2.86;
    const glass = new THREE.Mesh(cabinWindowGeo, busGlassMat);
    glass.position.y = 2.1;

    const ledTex = createBusLedMatrixTexture(`${spec.code}  ${spec.dest}`);
    const ledMat = registerBusVram(
      new THREE.MeshBasicMaterial({ map: ledTex }),
      'material',
      `zlot-ai-led-mat-${idx}`,
    );
    const frontLed = new THREE.Mesh(ledGeo, ledMat);
    frontLed.position.set(0, 2.85, -5.92);
    frontLed.rotation.y = Math.PI;

    for (const wz of [-3.4, 3.2] as const) {
      for (const wx of [-1.22, 1.22] as const) {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.position.set(wx, 0.46, wz);
        root.add(wheel);
      }
    }

    for (const hx of [-0.92, 0.92] as const) {
      const hl = new THREE.Mesh(headGeo, headlightMat);
      hl.position.set(hx, 0.85, -5.92);
      root.add(hl);
    }

    const leftBlinkerMat = registerBusVram(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.15,
      }),
      'material',
      `zlot-ai-blinker-${idx}`,
    );
    const blinkerFront = new THREE.Mesh(blinkerGeo, leftBlinkerMat);
    blinkerFront.position.set(-1.18, 0.92, -5.9);
    const blinkerRear = new THREE.Mesh(blinkerGeo, leftBlinkerMat);
    blinkerRear.position.set(-1.18, 0.92, 5.9);

    const doorLeafL = new THREE.Mesh(doorGeo, busYellowMat);
    doorLeafL.position.set(1.28, 1.32, -2.4);
    const doorLeafR = new THREE.Mesh(doorGeo, busYellowMat);
    doorLeafR.position.set(1.28, 1.32, -1.65);

    root.add(lower, upper, glass, frontLed, blinkerFront, blinkerRear, doorLeafL, doorLeafR);
    group.add(root);

    return {
      root,
      basePos: new THREE.Vector3(spec.x, 0, spec.z),
      baseYaw: 0,
      leftBlinkerMat,
      doorLeafL,
      doorLeafR,
    };
  });

  // 5. InstancedMesh Transferring Night Passengers walking between bays (frustumCulled = false)
  const paxCount = 26;
  const paxBodyGeo = registerBusVram(
    new THREE.CapsuleGeometry(0.18, 0.92, 4, 8),
    'geometry',
    'zlot-pax-capsule',
  );
  const paxMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.05 }),
    'material',
    'zlot-pax-mat',
  );
  const paxInst = new THREE.InstancedMesh(paxBodyGeo, paxMat, paxCount);
  paxInst.frustumCulled = false;

  const paxColors = [0x38bdf8, 0xfbbf24, 0xe2e8f0, 0xf87171, 0x34d399, 0xa78bfa];
  const paxSeeds = Array.from({ length: paxCount }, (_, i) => ({
    laneX: bayXOffsets[i % bayXOffsets.length] + ((i % 3) - 1) * 0.55,
    baseZ: -12 + ((i * 7) % 20),
    speed: 0.75 + (i % 5) * 0.22,
    phase: i * 0.9,
  }));
  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();
  paxSeeds.forEach((_, idx) => {
    colorTmp.setHex(paxColors[idx % paxColors.length]);
    paxInst.setColorAt(idx, colorTmp);
  });
  if (paxInst.instanceColor) paxInst.instanceColor.needsUpdate = true;
  group.add(paxInst);

  return {
    group,
    update(gathering: INightGatheringState, elapsedSec: number): void {
      group.visible = gathering.active;
      if (!gathering.active) return;

      const blinkPulse = Math.sin(elapsedSec * 9.5) > 0 ? 3.0 : 0.1;

      gathering.aiBuses.forEach((busState, idx) => {
        const handle = aiHandles[idx];
        if (!handle) return;

        // Smooth pull-out along -Z with gentle left curve out of the bay
        const prog = busState.departureProgressM;
        const steerOutX = Math.min(4.2, prog * 0.12);
        handle.root.position.set(
          handle.basePos.x - steerOutX,
          handle.basePos.y,
          handle.basePos.z - prog,
        );
        handle.root.rotation.y = prog > 0.2 && prog < 22 ? 0.12 : 0;

        handle.leftBlinkerMat.emissiveIntensity = busState.leftBlinkerOn ? blinkPulse : 0.1;
        const doorSlide = busState.doorsOpen ? 0.42 : 0;
        handle.doorLeafL.position.z = -2.4 - doorSlide;
        handle.doorLeafR.position.z = -1.65 + doorSlide;
        handle.doorLeafL.position.x = busState.doorsOpen ? 1.38 : 1.28;
        handle.doorLeafR.position.x = busState.doorsOpen ? 1.38 : 1.28;
      });

      // Animate transferring passengers walking between bays during boarding, hiding once convoy departs
      const departing = gathering.phase === 'departing_convoy';
      for (let i = 0; i < paxCount; i += 1) {
        const seed = paxSeeds[i];
        if (departing) {
          dummy.position.set(seed.laneX, -10, seed.baseZ);
          dummy.scale.set(0.01, 0.01, 0.01);
        } else {
          const walkOffset = Math.sin(elapsedSec * seed.speed + seed.phase) * 4.5;
          const bob = Math.abs(Math.sin(elapsedSec * seed.speed * 4.2 + seed.phase)) * 0.06;
          dummy.position.set(seed.laneX, 0.82 + bob, seed.baseZ + walkOffset);
          dummy.rotation.set(0, walkOffset >= 0 ? 0 : Math.PI, 0);
          dummy.scale.set(1, 1, 1);
        }
        dummy.updateMatrix();
        paxInst.setMatrixAt(i, dummy.matrix);
      }
      paxInst.instanceMatrix.needsUpdate = true;
    },
    dispose(): void {
      while (group.children.length > 0) {
        group.remove(group.children[0]);
      }
    },
  };
}
