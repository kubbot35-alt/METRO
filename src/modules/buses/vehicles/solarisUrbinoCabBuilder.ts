import * as THREE from 'three';
import {
  createSurfaceCabInterior,
  createWindshieldRainOverlay,
} from '../../../core';
import type { IBusSimulationSnapshot } from '../physics/busPhysicsTypes';
import { createCockpitVinylPbrTextures } from '../scene/warsawRoadAndTerrainTextures';
import {
  createBusRoundedGeometry,
  paintSolarisClusterCanvas,
  paintSolarisENavCanvas,
  registerBusVram,
} from './busVehicleAssets';

export type BusCabControlId =
  | 'steering_wheel'
  | 'horn_btn'
  | 'engine_start_btn'
  | 'gear_d'
  | 'gear_n'
  | 'gear_r'
  | 'door_1'
  | 'door_2'
  | 'door_3'
  | 'door_4'
  | 'door_permit'
  | 'kneeling_btn'
  | 'ramp_btn'
  | 'stop_brake_btn'
  | 'panto_charge_btn'
  | 'turn_left'
  | 'turn_right'
  | 'hazard_btn'
  | 'wipers_btn'
  | 'hvac_toggle'
  | 'defog_toggle'
  | 'gear_up'
  | 'gear_down';

export interface IBusCabInteractiveControl {
  readonly id: BusCabControlId;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly mesh: THREE.Object3D;
}

export interface ISolarisUrbinoCabRig {
  readonly group: THREE.Group;
  readonly gadgetAnchor: THREE.Group;
  readonly interactiveControls: readonly IBusCabInteractiveControl[];
  readonly leftMirrorTarget: THREE.WebGLRenderTarget;
  readonly rightMirrorTarget: THREE.WebGLRenderTarget;
  readonly leftMirrorCamera: THREE.PerspectiveCamera;
  readonly rightMirrorCamera: THREE.PerspectiveCamera;
  setMirrorResolution(width: number, height: number): void;
  update(snapshot: IBusSimulationSnapshot, elapsedSec: number): void;
}

interface IAutomotiveSwitchHandle {
  readonly control: IBusCabInteractiveControl;
  readonly ledMat: THREE.MeshStandardMaterial;
  readonly root: THREE.Group;
}

/**
 * Builds a realistic low-profile Solaris automotive rocker switch (6.5mm tall, beveled dark-graphite cap
 * `#181b20` with a thin 2mm illuminated LED indicator strip; muted crimson body only for Hazard).
 */
function makeAutomotiveSwitch(
  id: BusCabControlId,
  labelPl: string,
  labelEn: string,
  ledHex: number,
  x: number,
  y: number,
  z: number,
  tiltX: number,
  tiltY: number,
  sharedCapGeo: THREE.BufferGeometry,
  sharedLedGeo: THREE.BufferGeometry,
  capMat: THREE.MeshStandardMaterial,
): IAutomotiveSwitchHandle {
  const root = new THREE.Group();
  root.position.set(x, y, z);
  root.rotation.set(tiltX, tiltY, 0, 'YXZ');

  const capMesh = new THREE.Mesh(sharedCapGeo, capMat);
  capMesh.userData.busControlId = id;
  capMesh.castShadow = false;
  capMesh.receiveShadow = true;

  const ledMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: ledHex,
      emissive: ledHex,
      emissiveIntensity: 0.25,
      roughness: 0.25,
    }),
    'material',
    `solaris-sw-led-${id}`,
  );
  const ledMesh = new THREE.Mesh(sharedLedGeo, ledMat);
  ledMesh.position.set(0, 0.0038, -0.0065);
  ledMesh.userData.busControlId = id;

  root.add(capMesh, ledMesh);
  return {
    control: { id, labelPl, labelEn, mesh: capMesh },
    ledMat,
    root,
  };
}

/**
 * Builds an aerodynamic matte-black exterior side mirror shell mounted on twin curved steel arms
 * anchored directly to the A-pillar, with recessed live render-target glass inside.
 */
function buildSculptedMirrorAssembly(
  side: -1 | 1,
  targetTex: THREE.Texture,
  housingMat: THREE.MeshStandardMaterial,
  armMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const mirrorGroup = new THREE.Group();

  // Anchor points on A-pillar (local cab coordinates)
  const pillarX = side * 1.11;
  const mirrorX = side * (side === -1 ? 1.27 : 1.24);
  const mirrorY = side === -1 ? 1.98 : 2.0;
  const mirrorZ = side === -1 ? -5.35 : -5.30;

  // Twin curved tubular steel mounting arms connecting A-pillar to mirror shell
  const upperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(pillarX, mirrorY + 0.14, -5.47),
    new THREE.Vector3(pillarX + side * 0.11, mirrorY + 0.17, -5.42),
    new THREE.Vector3(mirrorX, mirrorY + 0.14, mirrorZ - 0.02),
  ]);
  const lowerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(pillarX, mirrorY - 0.12, -5.45),
    new THREE.Vector3(pillarX + side * 0.10, mirrorY - 0.15, -5.40),
    new THREE.Vector3(mirrorX, mirrorY - 0.12, mirrorZ - 0.02),
  ]);
  const armUpperGeo = registerBusVram(
    new THREE.TubeGeometry(upperCurve, 10, 0.011, 8, false),
    'geometry',
    `solaris-mirror-arm-u-${side}`,
  );
  const armLowerGeo = registerBusVram(
    new THREE.TubeGeometry(lowerCurve, 10, 0.011, 8, false),
    'geometry',
    `solaris-mirror-arm-l-${side}`,
  );
  mirrorGroup.add(new THREE.Mesh(armUpperGeo, armMat), new THREE.Mesh(armLowerGeo, armMat));

  // Aerodynamic black mirror pod shell
  const podPivot = new THREE.Group();
  podPivot.position.set(mirrorX, mirrorY, mirrorZ);
  podPivot.rotation.y = side === -1 ? 0.30 : -0.40;

  const shellGeo = createBusRoundedGeometry(0.24, 0.38, 0.068, 0.045, 0.014);
  const shellMesh = new THREE.Mesh(shellGeo, housingMat);
  shellMesh.position.z = -0.022;
  shellMesh.castShadow = true;

  const glassGeo = registerBusVram(new THREE.PlaneGeometry(0.20, 0.335), 'geometry', `solaris-mirror-glass-${side}`);
  const glassMat = registerBusVram(
    new THREE.MeshBasicMaterial({ map: targetTex }),
    'material',
    `solaris-mirror-mat-${side}`,
  );
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.position.z = 0.014;

  podPivot.add(shellMesh, glassMesh);
  mirrorGroup.add(podPivot);
  return mirrorGroup;
}

export function createSolarisUrbinoCabRig(): ISolarisUrbinoCabRig {
  const group = new THREE.Group();
  const interactiveControls: IBusCabInteractiveControl[] = [];

  // Automotive dark matte vinyl/leather PBR texture suite
  const vinylPbr = createCockpitVinylPbrTextures('solaris-cab', 4);

  const deskMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: vinylPbr.albedo,
      roughnessMap: vinylPbr.roughnessMap,
      bumpMap: vinylPbr.bumpMap,
      bumpScale: 0.006,
      roughness: 0.92,
      metalness: 0.08,
    }),
    'material',
    'solaris-desk-pbr',
  );
  const bezelMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x0f1217, roughness: 0.65, metalness: 0.15 }),
    'material',
    'solaris-bezel',
  );
  const switchCapMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.56, metalness: 0.14 }),
    'material',
    'solaris-sw-cap',
  );
  const hazardCapMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.48, metalness: 0.1 }),
    'material',
    'solaris-sw-hazard',
  );
  const leatherWheelMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0x8a919e,
      map: vinylPbr.albedo,
      roughnessMap: vinylPbr.roughnessMap,
      bumpMap: vinylPbr.bumpMap,
      bumpScale: 0.008,
      roughness: 0.86,
      metalness: 0.06,
    }),
    'material',
    'solaris-leather-wheel',
  );
  const darkMetalMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x1d222b, roughness: 0.36, metalness: 0.72 }),
    'material',
    'solaris-dark-metal',
  );
  const satinAccentMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x525c6b, roughness: 0.3, metalness: 0.8 }),
    'material',
    'solaris-satin-accent',
  );
  const clearWindshieldMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.07,
      roughness: 0.05,
      envMapIntensity: 0.06,
      depthWrite: false,
    }),
    'material',
    'solaris-cab-windshield',
  );
  const sunvisorMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0x0b0f14,
      transparent: true,
      opacity: 0.34,
      roughness: 0.25,
      depthWrite: false,
    }),
    'material',
    'solaris-sunvisor',
  );

  // 1. Multi-tier Sculpted Solaris Dashboard (dark matte vinyl PBR, ergonomic wing consoles)
  const mainDash = new THREE.Mesh(createBusRoundedGeometry(2.18, 0.28, 0.72, 0.11, 0.03), deskMat);
  mainDash.position.set(0, 1.33, -5.24);
  mainDash.rotation.x = 0.14;
  mainDash.receiveShadow = true;
  group.add(mainDash);

  // Sculpted anti-glare gauge binnacle hood framing the digital cluster cleanly
  const gaugeBinnacleBack = new THREE.Mesh(createBusRoundedGeometry(0.54, 0.27, 0.16, 0.04, 0.015), deskMat);
  gaugeBinnacleBack.position.set(-0.52, 1.64, -5.31);
  gaugeBinnacleBack.rotation.x = -0.16;
  const gaugeHoodTop = new THREE.Mesh(createBusRoundedGeometry(0.56, 0.03, 0.24, 0.012, 0.008), deskMat);
  gaugeHoodTop.position.set(-0.52, 1.775, -5.24);
  gaugeHoodTop.rotation.x = 0.06;
  group.add(gaugeBinnacleBack, gaugeHoodTop);

  // Left & right angled modular switch console pads (recessed dark bezels)
  const leftConsoleBezel = new THREE.Mesh(createBusRoundedGeometry(0.26, 0.022, 0.16, 0.012, 0.004), bezelMat);
  leftConsoleBezel.position.set(-0.82, 1.47, -5.12);
  leftConsoleBezel.rotation.set(0.32, 0.16, 0, 'YXZ');

  const centerConsoleBezel = new THREE.Mesh(createBusRoundedGeometry(0.20, 0.022, 0.11, 0.01, 0.004), bezelMat);
  centerConsoleBezel.position.set(-0.27, 1.48, -5.14);
  centerConsoleBezel.rotation.set(0.32, 0.0, 0, 'YXZ');

  const rightConsoleBezel = new THREE.Mesh(createBusRoundedGeometry(0.34, 0.022, 0.18, 0.012, 0.004), bezelMat);
  rightConsoleBezel.position.set(0.30, 1.48, -5.10);
  rightConsoleBezel.rotation.set(0.32, -0.22, 0, 'YXZ');
  group.add(leftConsoleBezel, centerConsoleBezel, rightConsoleBezel);

  // 2. Slim A-Pillars, Top Header Rail, Subtle Narrow Sunvisor & Crystal-Clear Windshield
  const pillarGeo = registerBusVram(new THREE.CylinderGeometry(0.036, 0.042, 1.46, 12), 'geometry', 'solaris-pillar');
  for (const side of [-1, 1] as const) {
    const pil = new THREE.Mesh(pillarGeo, bezelMat);
    pil.position.set(side * 1.12, 2.02, -5.48);
    pil.rotation.x = 0.15;
    group.add(pil);
  }
  const topHeaderRail = new THREE.Mesh(createBusRoundedGeometry(2.26, 0.075, 0.09, 0.02, 0.008), bezelMat);
  topHeaderRail.position.set(0, 2.68, -5.56);
  const sunvisor = new THREE.Mesh(createBusRoundedGeometry(0.82, 0.10, 0.008, 0.01, 0.002), sunvisorMat);
  sunvisor.position.set(-0.46, 2.58, -5.48);
  sunvisor.rotation.x = 0.16;
  group.add(topHeaderRail, sunvisor);

  const windshield = new THREE.Mesh(createBusRoundedGeometry(2.24, 1.28, 0.016, 0.06, 0.004), clearWindshieldMat);
  windshield.position.set(0, 2.04, -5.56);
  windshield.rotation.x = -0.14;
  windshield.renderOrder = 5;
  group.add(windshield);

  // 3. Bottom-Parked Realistic Wipers (lie FLAT horizontally along lower windshield gasket when off!)
  const wiperArmGeo = createBusRoundedGeometry(0.014, 0.58, 0.012, 0.003, 0.002);
  const wiperL = new THREE.Group();
  wiperL.position.set(-0.62, 1.46, -5.53);
  const bladeL = new THREE.Mesh(wiperArmGeo, bezelMat);
  bladeL.position.y = 0.28;
  wiperL.add(bladeL);

  const wiperR = new THREE.Group();
  wiperR.position.set(0.62, 1.46, -5.53);
  const bladeR = new THREE.Mesh(wiperArmGeo, bezelMat);
  bladeR.position.y = 0.28;
  wiperR.add(bladeR);
  group.add(wiperL, wiperR);

  // 4. Sculpted Dark Matte-Leather 3-Spoke Steering Wheel (visible above bottom HUD, below unobstructed gauges!)
  const steeringColumn = new THREE.Mesh(
    registerBusVram(new THREE.CylinderGeometry(0.04, 0.048, 0.42, 12), 'geometry', 'steer-col'),
    bezelMat,
  );
  steeringColumn.position.set(-0.52, 1.32, -5.04);
  steeringColumn.rotation.x = Math.PI * 0.5 - 0.68;
  group.add(steeringColumn);

  const steeringPivot = new THREE.Group();
  steeringPivot.position.set(-0.52, 1.425, -4.86);
  steeringPivot.rotation.x = -0.68;

  const rimGeo = registerBusVram(new THREE.TorusGeometry(0.175, 0.019, 14, 36), 'geometry', 'steer-rim');
  const rimMesh = new THREE.Mesh(rimGeo, leatherWheelMat);
  rimMesh.userData.busControlId = 'steering_wheel';

  // Compact dark matte-black airbag center pad (NO giant yellow circle!)
  const airbagGeo = createBusRoundedGeometry(0.115, 0.095, 0.036, 0.035, 0.01);
  const hubMesh = new THREE.Mesh(airbagGeo, leatherWheelMat);
  hubMesh.userData.busControlId = 'horn_btn';

  // Tiny recessed brushed-metal emblem pill on airbag center
  const emblemMesh = new THREE.Mesh(createBusRoundedGeometry(0.034, 0.012, 0.004, 0.004, 0.001), satinAccentMat);
  emblemMesh.position.set(0, 0.002, 0.02);
  emblemMesh.userData.busControlId = 'horn_btn';

  // 3 sculpted dark metallic spokes (left, right, lower center)
  const spokeHGeo = createBusRoundedGeometry(0.135, 0.024, 0.016, 0.006, 0.003);
  const spokeL = new THREE.Mesh(spokeHGeo, darkMetalMat);
  spokeL.position.set(-0.11, -0.015, -0.004);
  spokeL.rotation.z = 0.16;
  const spokeR = new THREE.Mesh(spokeHGeo, darkMetalMat);
  spokeR.position.set(0.11, -0.015, -0.004);
  spokeR.rotation.z = -0.16;
  const spokeBGeo = createBusRoundedGeometry(0.032, 0.135, 0.016, 0.006, 0.003);
  const spokeB = new THREE.Mesh(spokeBGeo, darkMetalMat);
  spokeB.position.set(0, -0.11, -0.004);

  const spokeTrimB = new THREE.Mesh(createBusRoundedGeometry(0.016, 0.09, 0.005, 0.003, 0.001), satinAccentMat);
  spokeTrimB.position.set(0, -0.105, 0.007);

  steeringPivot.add(rimMesh, hubMesh, emblemMesh, spokeL, spokeR, spokeB, spokeTrimB);
  group.add(steeringPivot);
  interactiveControls.push(
    { id: 'steering_wheel', labelPl: 'Kierownica 3D Solarisa [A/D]', labelEn: 'Solaris 3D Steering Wheel [A/D]', mesh: rimMesh },
    { id: 'horn_btn', labelPl: 'Klakson miejski [Spacja / B]', labelEn: 'City Bus Horn [Space / B]', mesh: hubMesh },
  );

  // 5. Crisp Digital Instrument Cluster & E-Nav Display (100% unobstructed above steering rim!)
  const clusterCanvas = document.createElement('canvas');
  clusterCanvas.width = 512;
  clusterCanvas.height = 280;
  const clusterCtx = clusterCanvas.getContext('2d');
  const clusterTex = registerBusVram(new THREE.CanvasTexture(clusterCanvas), 'texture', 'solaris-cluster-tex');
  clusterTex.colorSpace = THREE.SRGBColorSpace;
  const clusterScreen = new THREE.Mesh(
    registerBusVram(new THREE.PlaneGeometry(0.45, 0.24), 'geometry', 'cluster-plane'),
    registerBusVram(new THREE.MeshBasicMaterial({ map: clusterTex }), 'material', 'cluster-mat'),
  );
  clusterScreen.position.set(-0.52, 1.65, -5.225);
  clusterScreen.rotation.x = -0.16;

  const navBezel = new THREE.Mesh(createBusRoundedGeometry(0.34, 0.23, 0.025, 0.018, 0.006), bezelMat);
  navBezel.position.set(-0.02, 1.60, -5.215);
  navBezel.rotation.set(-0.22, -0.22, 0, 'YXZ');

  const navCanvas = document.createElement('canvas');
  navCanvas.width = 384;
  navCanvas.height = 256;
  const navCtx = navCanvas.getContext('2d');
  const navTex = registerBusVram(new THREE.CanvasTexture(navCanvas), 'texture', 'solaris-nav-tex');
  navTex.colorSpace = THREE.SRGBColorSpace;
  const navScreen = new THREE.Mesh(
    registerBusVram(new THREE.PlaneGeometry(0.31, 0.20), 'geometry', 'nav-plane'),
    registerBusVram(new THREE.MeshBasicMaterial({ map: navTex }), 'material', 'nav-mat'),
  );
  navScreen.position.set(-0.016, 1.60, -5.20);
  navScreen.rotation.set(-0.22, -0.22, 0, 'YXZ');
  group.add(clusterScreen, navBezel, navScreen);

  // 6. Sculpted Aerodynamic Exterior Side Mirrors on Twin Curved A-Pillar Arms
  const leftMirrorTarget = registerBusVram(new THREE.WebGLRenderTarget(192, 128), 'renderTarget', 'mirror-rt-l');
  const rightMirrorTarget = registerBusVram(new THREE.WebGLRenderTarget(192, 128), 'renderTarget', 'mirror-rt-r');
  const leftMirrorCamera = new THREE.PerspectiveCamera(42, 192 / 128, 0.3, 260);
  const rightMirrorCamera = new THREE.PerspectiveCamera(46, 192 / 128, 0.3, 260);

  group.add(
    buildSculptedMirrorAssembly(-1, leftMirrorTarget.texture, bezelMat, darkMetalMat),
    buildSculptedMirrorAssembly(1, rightMirrorTarget.texture, bezelMat, darkMetalMat),
  );

  // 7. Low-Profile Matte-Graphite Automotive Rocker Switches (height 6.5mm, beveled edges, thin 2mm LED strip!)
  const sharedCapGeo = createBusRoundedGeometry(0.024, 0.0065, 0.028, 0.003, 0.0012);
  const sharedLedGeo = createBusRoundedGeometry(0.014, 0.0018, 0.003, 0.0005, 0.0002);

  const swMap = new Map<BusCabControlId, IAutomotiveSwitchHandle>();
  const addSwitch = (
    id: BusCabControlId,
    labelPl: string,
    labelEn: string,
    ledHex: number,
    x: number,
    y: number,
    z: number,
    tiltY: number,
    isHazard = false,
  ): void => {
    const sw = makeAutomotiveSwitch(
      id,
      labelPl,
      labelEn,
      ledHex,
      x,
      y,
      z,
      0.32,
      tiltY,
      sharedCapGeo,
      sharedLedGeo,
      isHazard ? hazardCapMat : switchCapMat,
    );
    group.add(sw.root);
    interactiveControls.push(sw.control);
    swMap.set(id, sw);
  };

  // Left Wing Module (Power / ZF Gear Selector + Turn Signals / Hazard)
  addSwitch('engine_start_btn', 'Rozrusznik / Zasilanie 24V [G]', 'Starter / 24V Power [G]', 0x22c55e, -0.90, 1.472, -5.08, 0.16);
  addSwitch('gear_d', 'Bieg D (Jazda)', 'Drive Gear D', 0x10b981, -0.84, 1.474, -5.09, 0.16);
  addSwitch('gear_n', 'Bieg N (Neutralny)', 'Neutral Gear N', 0xf59e0b, -0.78, 1.476, -5.10, 0.16);
  addSwitch('gear_r', 'Bieg R (Wsteczny)', 'Reverse Gear R', 0xef4444, -0.72, 1.478, -5.11, 0.16);

  addSwitch('turn_left', 'Kierunkowskaz lewy [Q]', 'Left Turn Signal [Q]', 0xf59e0b, -0.85, 1.495, -5.145, 0.16);
  addSwitch('turn_right', 'Kierunkowskaz prawy [E]', 'Right Turn Signal [E]', 0xf59e0b, -0.79, 1.497, -5.155, 0.16);
  addSwitch('hazard_btn', 'Światła awaryjne', 'Hazard Warning Lights', 0xef4444, -0.73, 1.499, -5.165, 0.16, true);

  // Center Climate & Wipers Module
  addSwitch('defog_toggle', 'Odparowywanie szyby [F]', 'Windshield Defogger [F]', 0x38bdf8, -0.33, 1.494, -5.14, 0.0);
  addSwitch('hvac_toggle', 'Klimatyzacja / Grzanie kabiny [O]', 'Cabin Heating / HVAC [O]', 0xf97316, -0.27, 1.494, -5.14, 0.0);
  addSwitch('wipers_btn', 'Wycieraczki [V]', 'Wipers [V]', 0x94a3b8, -0.21, 1.494, -5.14, 0.0);

  // Right Wing Module (Doors 1–4 + Permit, ECAS Kneeling, Ramp, Stop Brake, Pantograph)
  addSwitch('door_1', 'Drzwi 1 (Przednie) [D]', 'Door 1 (Front)', 0x34d399, 0.18, 1.478, -5.06, -0.22);
  addSwitch('door_2', 'Drzwi 2 (Środkowe + Rampa)', 'Door 2 (Middle + Ramp)', 0x34d399, 0.24, 1.476, -5.072, -0.22);
  addSwitch('door_3', 'Drzwi 3 (Człon A/B)', 'Door 3', 0x34d399, 0.30, 1.474, -5.084, -0.22);
  addSwitch('door_4', 'Drzwi 4 (Tylne w członie B)', 'Door 4 (Trailer Rear)', 0x34d399, 0.36, 1.472, -5.096, -0.22);
  addSwitch('door_permit', 'Ciepły guzik pasażerów', 'Passenger Door Permit', 0x38bdf8, 0.42, 1.470, -5.108, -0.22);

  addSwitch('kneeling_btn', 'Przyklęk ECAS (-8 cm) [K]', 'ECAS Kneeling (-8 cm) [K]', 0xf5c71a, 0.21, 1.502, -5.125, -0.22);
  addSwitch('ramp_btn', 'Rampa dla wózka [U]', 'Wheelchair Ramp [U]', 0x60a5fa, 0.28, 1.500, -5.138, -0.22);
  addSwitch('stop_brake_btn', 'Hamulec przystankowy', 'Bus Stop Brake', 0xf87171, 0.35, 1.498, -5.151, -0.22);
  addSwitch('panto_charge_btn', 'Pantograf 450 kW / Tankowanie ON [P]', '450 kW Pantograph / ON Refuel [P]', 0xa78bfa, 0.42, 1.496, -5.164, -0.22);

  // Passenger saloon interior behind driver (visible on shoulder-check / look-around)
  const interior = createSurfaceCabInterior({
    moduleTag: 'buses',
    labelPrefix: 'solaris',
    widthM: 2.34,
    floorY: 0.42,
    partitionZ: -3.45,
    saloonDepthM: 5.8,
    seatRows: 4,
    isRetro: false,
  });
  group.add(interior.group);

  // Subtle windshield raindrop/streak overlay (invisible when dry!)
  const rainOverlay = createWindshieldRainOverlay('buses', 'solaris-cab', 2.16, 1.18);
  rainOverlay.mesh.position.set(0, 2.04, -5.505);
  rainOverlay.mesh.rotation.x = -0.09;
  group.add(rainOverlay.mesh);

  // Dashboard `.GLB` Gadget Anchor (mug / mascot / plaque sits on center-right dash)
  const gadgetAnchor = new THREE.Group();
  gadgetAnchor.name = 'solaris-cab-gadget-anchor';
  gadgetAnchor.position.set(0.32, 1.50, -5.36);
  group.add(gadgetAnchor);

  let lastPaintKey = '';

  const setLed = (id: BusCabControlId, active: boolean): void => {
    const sw = swMap.get(id);
    if (sw) sw.ledMat.emissiveIntensity = active ? 1.45 : 0.22;
  };

  return {
    group,
    gadgetAnchor,
    interactiveControls,
    leftMirrorTarget,
    rightMirrorTarget,
    leftMirrorCamera,
    rightMirrorCamera,
    setMirrorResolution(width: number, height: number): void {
      const w = Math.max(64, Math.min(384, Math.round(width)));
      const h = Math.max(64, Math.min(256, Math.round(height)));
      if (leftMirrorTarget.width !== w || leftMirrorTarget.height !== h) {
        leftMirrorTarget.setSize(w, h);
        rightMirrorTarget.setSize(w, h);
      }
    },
    update(snapshot: IBusSimulationSnapshot, elapsedSec: number): void {
      group.position.set(snapshot.worldX, snapshot.worldY, snapshot.worldZ);
      group.rotation.set(snapshot.busPitchRad, snapshot.busYawRad, -snapshot.busRollRad, 'YXZ');

      steeringPivot.rotation.z = -THREE.MathUtils.degToRad(snapshot.steeringWheelDeg);
      const isWet = snapshot.weather === 'rain' || snapshot.weather === 'winter_ice';
      rainOverlay.update(isWet, snapshot.wipersOn, elapsedSec);
      interior.setNightMode(snapshot.timeOfDay === 'night' || snapshot.timeOfDay === 'sunset');
      interior.setTicketValidated(snapshot.passengerMode.ticketValidated);
      interior.setStopRequested(snapshot.passengerMode.stopButtonPressed);

      // Subtle automotive LED indicator status on switches
      setLed('engine_start_btn', snapshot.engineRunning);
      setLed('gear_d', snapshot.gear === 'D');
      setLed('gear_n', snapshot.gear === 'N');
      setLed('gear_r', snapshot.gear === 'R');
      setLed('hvac_toggle', snapshot.cabinEnv.hvacOn);
      setLed('defog_toggle', snapshot.cabinEnv.defoggerOn);
      setLed('wipers_btn', snapshot.wipersOn);
      setLed('door_1', snapshot.doors.door1Open);
      setLed('door_2', snapshot.doors.door2Open);
      setLed('door_3', snapshot.doors.door3Open);
      setLed('door_4', snapshot.doors.door4Open);
      setLed('door_permit', snapshot.doors.passengerPermit);
      setLed('kneeling_btn', snapshot.kneelingActive);
      setLed('ramp_btn', snapshot.wheelchairRampOpen);
      setLed('stop_brake_btn', snapshot.doors.stopBrakeEngaged);
      setLed('panto_charge_btn', snapshot.fastChargingActive || snapshot.dieselRefuelingActive);
      const blink = Math.floor(elapsedSec * 2.5) % 2 === 0;
      setLed('turn_left', (snapshot.turnSignal === 'left' || snapshot.turnSignal === 'hazard') && blink);
      setLed('turn_right', (snapshot.turnSignal === 'right' || snapshot.turnSignal === 'hazard') && blink);
      setLed('hazard_btn', snapshot.turnSignal === 'hazard' && blink);

      // Wipers: parked FLAT HORIZONTALLY along lower windshield edge when off!
      if (snapshot.wipersOn) {
        const phase = (Math.sin(elapsedSec * 4.4) + 1) * 0.5; // 0..1
        wiperL.rotation.z = -Math.PI * 0.48 + phase * 1.45;
        wiperR.rotation.z = Math.PI * 0.48 - phase * 1.45;
      } else {
        wiperL.rotation.z = -Math.PI * 0.485;
        wiperR.rotation.z = Math.PI * 0.485;
      }

      const cosY = Math.cos(snapshot.busYawRad);
      const sinY = Math.sin(snapshot.busYawRad);
      const lLx = -1.36;
      const lLz = -5.2;
      leftMirrorCamera.position.set(
        snapshot.worldX + cosY * lLx + sinY * lLz,
        snapshot.worldY + 2.02,
        snapshot.worldZ - sinY * lLx + cosY * lLz,
      );
      leftMirrorCamera.rotation.set(-0.07, snapshot.busYawRad + Math.PI - 0.14, 0, 'YXZ');

      const rLx = 1.42;
      const rLz = -5.1;
      rightMirrorCamera.position.set(
        snapshot.worldX + cosY * rLx + sinY * rLz,
        snapshot.worldY + 2.02,
        snapshot.worldZ - sinY * rLx + cosY * rLz,
      );
      rightMirrorCamera.rotation.set(-0.10, snapshot.busYawRad + Math.PI + 0.14, 0, 'YXZ');

      const bucket = Math.floor(elapsedSec * 4);
      const paintKey = `${bucket}|${snapshot.selectedLine}|${snapshot.selectedVehicle}|${snapshot.nextStop.id}|${Math.round(snapshot.speedKmh)}`;
      if (paintKey !== lastPaintKey && clusterCtx && navCtx) {
        lastPaintKey = paintKey;
        paintSolarisClusterCanvas(clusterCtx, snapshot);
        clusterTex.needsUpdate = true;
        paintSolarisENavCanvas(navCtx, snapshot);
        navTex.needsUpdate = true;
      }
    },
  };
}
