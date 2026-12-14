import * as THREE from 'three';
import {
  createSharedCockpitVinylPbr,
  createSurfaceCabInterior,
  createWindshieldRainOverlay,
} from '../../../core';
import type { ITramSimulationSnapshot } from '../physics/tramPhysicsTypes';
import { createTramDualScreenConsoleRig } from './tramCabDualScreenBuilder';
import {
  buildTramExteriorMirrorPod,
  syncTramExteriorMirrorCameras,
} from './tramCabMirrorRig';
import {
  createRoundedPanelGeometry,
  registerTramVram,
} from './tramVehicleAssets';

export type TramCabControlId =
  | 'controller_lever'
  | 'tram_bell'
  | 'doors_toggle'
  | 'doors_left'
  | 'doors_right'
  | 'cab_switch'
  | 'doors_permit'
  | 'turn_left'
  | 'turn_right'
  | 'pantograph_toggle'
  | 'sanding_btn'
  | 'ws_breaker_btn'
  | 'turnout_switch'
  | 'wipers_btn'
  | 'hvac_toggle'
  | 'defog_toggle'
  | 'battery_btn'
  | 'czuwak_btn'
  | 'track_brake_mushroom';

export interface ICabInteractiveControl {
  readonly id: TramCabControlId;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly mesh: THREE.Object3D;
}

export interface IPesaSwingCabRig {
  readonly group: THREE.Group;
  readonly gadgetAnchor: THREE.Group;
  readonly interactiveControls: readonly ICabInteractiveControl[];
  readonly leftMirrorTarget: THREE.WebGLRenderTarget;
  readonly rightMirrorTarget: THREE.WebGLRenderTarget;
  readonly leftMirrorCamera: THREE.PerspectiveCamera;
  readonly rightMirrorCamera: THREE.PerspectiveCamera;
  setMirrorResolution(width: number, height: number): void;
  update(snapshot: ITramSimulationSnapshot, elapsedSec: number): void;
}

interface IRailSwitchHandle {
  readonly control: ICabInteractiveControl;
  readonly ledMat: THREE.MeshStandardMaterial;
  readonly root: THREE.Group;
}

/**
 * Low-profile dark-graphite automotive/rail pushbutton switch (`6.5mm` tall, `#14171c` cap)
 * with a crisp `2mm` illuminated LED strip — completely eliminates pastel Lego cylinders.
 */
function makeLowProfileRailSwitch(
  id: TramCabControlId,
  labelPl: string,
  labelEn: string,
  ledHex: number,
  x: number,
  y: number,
  z: number,
  tiltX: number,
  tiltY: number,
  capGeo: THREE.BufferGeometry,
  ledGeo: THREE.BufferGeometry,
  capMat: THREE.MeshStandardMaterial,
  prefix: string,
): IRailSwitchHandle {
  const root = new THREE.Group();
  root.position.set(x, y, z);
  root.rotation.set(tiltX, tiltY, 0, 'YXZ');

  const capMesh = new THREE.Mesh(capGeo, capMat);
  capMesh.userData.tramControlId = id;
  capMesh.receiveShadow = true;

  const ledMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: ledHex,
      emissive: ledHex,
      emissiveIntensity: 0.28,
      roughness: 0.25,
    }),
    'material',
    `${prefix}-sw-led-${id}`,
  );
  const ledMesh = new THREE.Mesh(ledGeo, ledMat);
  ledMesh.position.set(0, 0.0038, -0.0065);
  ledMesh.userData.tramControlId = id;

  root.add(capMesh, ledMesh);
  return {
    control: { id, labelPl, labelEn, mesh: capMesh },
    ledMat,
    root,
  };
}

export function createPesaSwingCabRig(): IPesaSwingCabRig {
  const group = new THREE.Group();
  const interactiveControls: ICabInteractiveControl[] = [];

  const vinylPbr = createSharedCockpitVinylPbr('trams', 'pesa-cab', 4);
  const deskMat = registerTramVram(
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
    'cab-desk-pbr',
  );
  const bezelMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x0e1116, roughness: 0.62, metalness: 0.18 }),
    'material',
    'cab-bezel',
  );
  const switchCapMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.56, metalness: 0.14 }),
    'material',
    'cab-sw-cap',
  );
  const darkMetalMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x1e242e, roughness: 0.34, metalness: 0.72 }),
    'material',
    'cab-metal',
  );
  const redMushroomMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.38, metalness: 0.16 }),
    'material',
    'cab-mush-red',
  );
  const yellowRingMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.48, metalness: 0.2 }),
    'material',
    'cab-mush-ring',
  );
  const clearGlassMat = registerTramVram(
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.08,
      roughness: 0.06,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      reflectivity: 0.7,
      envMapIntensity: 0.32,
      depthWrite: false,
    }),
    'material',
    'cab-windshield-glass',
  );
  const sunvisorMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0x0b0f14,
      transparent: true,
      opacity: 0.32,
      roughness: 0.28,
      depthWrite: false,
    }),
    'material',
    'cab-sunvisor',
  );

  // 1. Sculpted Matte Pesa Swing Multi-Tiered Dark Vinyl Dashboard + Recessed Modular Switch Bezels
  const lowerKneeCowl = new THREE.Mesh(createRoundedPanelGeometry(2.04, 0.36, 0.56, 0.06, 0.02), bezelMat);
  lowerKneeCowl.position.set(0, 1.05, -2.02);
  const mainDesk = new THREE.Mesh(createRoundedPanelGeometry(2.12, 0.26, 0.74, 0.10, 0.028), deskMat);
  mainDesk.position.set(0, 1.33, -2.14);
  mainDesk.rotation.x = 0.14;
  mainDesk.receiveShadow = true;
  const frontLipTrim = new THREE.Mesh(createRoundedPanelGeometry(2.06, 0.022, 0.04, 0.008, 0.004), darkMetalMat);
  frontLipTrim.position.set(0, 1.46, -1.78);
  group.add(lowerKneeCowl, mainDesk, frontLipTrim);

  const leftWing = new THREE.Mesh(createRoundedPanelGeometry(0.52, 0.22, 0.64, 0.08, 0.02), deskMat);
  leftWing.position.set(-0.78, 1.38, -1.96);
  leftWing.rotation.set(0.14, 0.32, 0, 'YXZ');
  const rightWing = new THREE.Mesh(createRoundedPanelGeometry(0.52, 0.22, 0.64, 0.08, 0.02), deskMat);
  rightWing.position.set(0.78, 1.38, -1.96);
  rightWing.rotation.set(0.14, -0.32, 0, 'YXZ');
  group.add(leftWing, rightWing);

  // Recessed console bezels for crisp switch alignment
  const leftBezel = new THREE.Mesh(createRoundedPanelGeometry(0.28, 0.018, 0.34, 0.018, 0.005), bezelMat);
  leftBezel.position.set(-0.62, 1.49, -1.98);
  leftBezel.rotation.set(0.14, 0.26, 0, 'YXZ');
  const rightBezel = new THREE.Mesh(createRoundedPanelGeometry(0.32, 0.018, 0.36, 0.018, 0.005), bezelMat);
  rightBezel.position.set(0.56, 1.49, -2.01);
  rightBezel.rotation.set(0.14, -0.22, 0, 'YXZ');
  group.add(leftBezel, rightBezel);

  // 2. Slim Contoured A-Pillars + Upper Header Rail + Narrow High Sunvisor (NO hanging ceiling!)
  const pillarGeo = registerTramVram(new THREE.CylinderGeometry(0.036, 0.046, 1.34, 12), 'geometry', 'cab-pillar');
  for (const side of [-1, 1] as const) {
    const pillar = new THREE.Mesh(pillarGeo, bezelMat);
    pillar.position.set(side * 1.07, 2.02, -2.38);
    pillar.rotation.set(-0.14, 0, side * 0.06);
    group.add(pillar);
  }
  const upperHeader = new THREE.Mesh(createRoundedPanelGeometry(2.18, 0.075, 0.09, 0.022, 0.006), bezelMat);
  upperHeader.position.set(0, 2.66, -2.44);
  group.add(upperHeader);

  const sunvisor = new THREE.Mesh(createRoundedPanelGeometry(0.84, 0.09, 0.012, 0.012, 0.003), sunvisorMat);
  sunvisor.position.set(0, 2.57, -2.41);
  sunvisor.rotation.x = 0.24;
  group.add(sunvisor);

  // Crystal-clear front windshield + dynamic rain-streak layer
  const windshield = new THREE.Mesh(createRoundedPanelGeometry(2.12, 1.24, 0.016, 0.06, 0.004), clearGlassMat);
  windshield.position.set(0, 2.04, -2.45);
  windshield.rotation.x = -0.14;
  windshield.renderOrder = 5;
  group.add(windshield);

  const rainOverlay = createWindshieldRainOverlay('trams', 'pesa-cab', 2.06, 1.18);
  rainOverlay.mesh.position.set(0, 2.04, -2.435);
  rainOverlay.mesh.rotation.x = -0.14;
  group.add(rainOverlay.mesh);

  // 3. Horizontally-Parked Wiper Blades (clearly visible along lower windshield edge above glare hood)
  const wiperArmGeo = createRoundedPanelGeometry(0.015, 0.56, 0.012, 0.003, 0.002);
  const wiperRubberGeo = createRoundedPanelGeometry(0.012, 0.48, 0.014, 0.002, 0.002);
  const wiperLeft = new THREE.Group();
  wiperLeft.position.set(-0.62, 1.67, -2.41);
  const bladeL = new THREE.Mesh(wiperArmGeo, darkMetalMat);
  bladeL.position.y = 0.27;
  const rubberL = new THREE.Mesh(wiperRubberGeo, bezelMat);
  rubberL.position.set(0.012, 0.30, -0.006);
  wiperLeft.add(bladeL, rubberL);

  const wiperRight = new THREE.Group();
  wiperRight.position.set(0.62, 1.67, -2.41);
  const bladeR = new THREE.Mesh(wiperArmGeo, darkMetalMat);
  bladeR.position.y = 0.27;
  const rubberR = new THREE.Mesh(wiperRubberGeo, bezelMat);
  rubberR.position.set(-0.012, 0.30, -0.006);
  wiperRight.add(bladeR, rubberR);
  group.add(wiperLeft, wiperRight);

  // 4. Sculpted Traction/Brake Master Controller Joystick on Left Console
  const leverPivot = new THREE.Group();
  leverPivot.position.set(-0.58, 1.47, -1.96);
  const leverGate = new THREE.Mesh(createRoundedPanelGeometry(0.11, 0.025, 0.26, 0.02, 0.006), bezelMat);
  leverGate.position.y = 0.01;
  const leverStem = new THREE.Mesh(
    registerTramVram(new THREE.CylinderGeometry(0.015, 0.019, 0.22, 12), 'geometry', 'cab-lever-stem'),
    darkMetalMat,
  );
  leverStem.position.y = 0.11;
  const leverGrip = new THREE.Mesh(createRoundedPanelGeometry(0.135, 0.044, 0.048, 0.016, 0.006), switchCapMat);
  leverGrip.position.y = 0.22;
  leverGrip.userData.tramControlId = 'controller_lever';
  const deadmanBand = new THREE.Mesh(createRoundedPanelGeometry(0.055, 0.012, 0.052, 0.004, 0.002), yellowRingMat);
  deadmanBand.position.y = 0.224;
  deadmanBand.userData.tramControlId = 'controller_lever';
  leverPivot.add(leverGate, leverStem, leverGrip, deadmanBand);
  group.add(leverPivot);
  interactiveControls.push({
    id: 'controller_lever',
    labelPl: 'Zadajnik jazdy/hamowania [W/S lub przeciągnij]',
    labelEn: 'Master Controller [W/S or drag]',
    mesh: leverGrip,
  });

  // 5. Exterior Side Mirrors (created before dual-screen console so CCTV inset reuses live targets)
  const leftMirrorTarget = registerTramVram(new THREE.WebGLRenderTarget(160, 250), 'renderTarget', 'pesa-rt-l');
  const rightMirrorTarget = registerTramVram(new THREE.WebGLRenderTarget(160, 250), 'renderTarget', 'pesa-rt-r');
  const leftMirrorCamera = new THREE.PerspectiveCamera(50, 0.64, 0.25, 240);
  const rightMirrorCamera = new THREE.PerspectiveCamera(50, 0.64, 0.25, 240);
  group.add(
    buildTramExteriorMirrorPod(-1, leftMirrorTarget.texture, bezelMat, darkMetalMat, 'pesa'),
    buildTramExteriorMirrorPod(1, rightMirrorTarget.texture, bezelMat, darkMetalMat, 'pesa'),
  );

  // Two Cohesive Non-Duplicating Diagnostic Screens inside Sculpted Matte Glare Hood
  const dualScreens = createTramDualScreenConsoleRig({
    prefix: 'pesa',
    vehicleTitle: () => 'PESA 120Na #3148 · NAPĘD',
    deskMat,
    bezelMat,
    trimMat: darkMetalMat,
    leftMirrorTex: leftMirrorTarget.texture,
    rightMirrorTex: rightMirrorTarget.texture,
  });
  group.add(dualScreens.group);

  // 6. Low-Profile Dark-Graphite Automotive/Rail Pushbutton Matrix (6.5mm tall + 2mm LED strip!)
  const sharedCapGeo = createRoundedPanelGeometry(0.034, 0.007, 0.026, 0.004, 0.0015);
  const sharedLedGeo = createRoundedPanelGeometry(0.022, 0.0022, 0.0042, 0.001, 0.0005);

  const switches: Record<string, IRailSwitchHandle> = {};
  const addSw = (
    id: TramCabControlId,
    pl: string,
    en: string,
    ledHex: number,
    x: number,
    y: number,
    z: number,
    tiltY: number,
  ) => {
    const sw = makeLowProfileRailSwitch(id, pl, en, ledHex, x, y, z, 0.14, tiltY, sharedCapGeo, sharedLedGeo, switchCapMat, 'pesa');
    group.add(sw.root);
    interactiveControls.push(sw.control);
    switches[id] = sw;
  };

  // Right console matrix (doors, indicators, turnout, pantograph, sand, climate)
  addSw('doors_toggle', 'Drzwi [D]', 'Doors [D]', 0x22c55e, 0.46, 1.505, -2.06, -0.22);
  addSw('doors_permit', 'Ciepły guzik', 'Passenger Permit', 0xfacc15, 0.54, 1.505, -2.04, -0.22);
  addSw('turn_left', 'Kierunkowskaz L [Q]', 'Left Turn [Q]', 0xf59e0b, 0.62, 1.505, -2.02, -0.22);
  addSw('turn_right', 'Kierunkowskaz P [E]', 'Right Turn [E]', 0xf59e0b, 0.70, 1.505, -2.00, -0.22);

  addSw('pantograph_toggle', 'Pantograf 600V [P]', 'Pantograph 600V [P]', 0x38bdf8, 0.46, 1.50, -1.97, -0.22);
  addSw('ws_breaker_btn', 'Wyłącznik Szybki [G]', 'WS Breaker [G]', 0xef4444, 0.54, 1.50, -1.95, -0.22);
  addSw('turnout_switch', 'Zwrotnica [Z]', 'Switch Turnout [Z]', 0x818cf8, 0.62, 1.50, -1.93, -0.22);
  addSw('sanding_btn', 'Piasecznica [X]', 'Sanding [X]', 0xfbbf24, 0.70, 1.50, -1.91, -0.22);

  addSw('tram_bell', 'Dzwonek [B]', 'Tram Bell [B]', 0xfef08a, 0.46, 1.494, -1.88, -0.22);
  addSw('wipers_btn', 'Wycieraczki [V]', 'Wipers [V]', 0x38bdf8, 0.54, 1.494, -1.86, -0.22);
  addSw('hvac_toggle', 'Klimatyzacja [O]', 'HVAC [O]', 0x10b981, 0.62, 1.494, -1.84, -0.22);
  addSw('defog_toggle', 'Odparowanie [F]', 'Defogger [F]', 0x60a5fa, 0.70, 1.494, -1.82, -0.22);

  // Left console Battery/Converter & Czuwak (Vigilance) rail switches
  addSw('battery_btn', 'Bateria / Przetwornica [U]', 'Battery / Converter [U]', 0x22c55e, -0.45, 1.498, -2.04, 0.24);
  addSw('czuwak_btn', 'Czuwak Aktywny [Y]', 'Vigilance Czuwak [Y]', 0xf59e0b, -0.45, 1.492, -1.95, 0.24);

  // Single sculpted Red Emergency Magnetic Track Brake Mushroom ("Grzybek hamulca szynowego")
  const mushGroup = new THREE.Group();
  mushGroup.position.set(0.35, 1.505, -1.92);
  const mushCollar = new THREE.Mesh(
    registerTramVram(new THREE.CylinderGeometry(0.036, 0.04, 0.014, 16), 'geometry', 'pesa-mush-collar'),
    yellowRingMat,
  );
  const mushHead = new THREE.Mesh(
    registerTramVram(new THREE.CylinderGeometry(0.028, 0.024, 0.022, 16), 'geometry', 'pesa-mush-head'),
    redMushroomMat,
  );
  mushHead.position.y = 0.018;
  mushHead.userData.tramControlId = 'track_brake_mushroom';
  mushGroup.add(mushCollar, mushHead);
  group.add(mushGroup);
  interactiveControls.push({
    id: 'track_brake_mushroom',
    labelPl: 'Grzybek Hamulca Szynowego (AWARYJNY)',
    labelEn: 'Emergency Magnetic Track Brake',
    mesh: mushHead,
  });

  // 7. Passenger Saloon Interior Behind Driver (glazed partition, yellow-red poles, ZTM kasownik, seats)
  const interior = createSurfaceCabInterior({
    moduleTag: 'trams',
    labelPrefix: 'pesa',
    widthM: 2.2,
    floorY: 0.42,
    partitionZ: -0.78,
    saloonDepthM: 5.4,
    seatRows: 4,
    isRetro: false,
  });
  group.add(interior.group);

  // 8. Dashboard `.GLB` Gadget Anchor (mug / mascot / plaque sits neatly on top-right dash)
  const gadgetAnchor = new THREE.Group();
  gadgetAnchor.name = 'pesa-cab-gadget-anchor';
  gadgetAnchor.position.set(0.62, 1.50, -2.26);
  group.add(gadgetAnchor);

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
    update(snapshot: ITramSimulationSnapshot, elapsedSec: number): void {
      const lead = snapshot.articulatedSections[0];
      if (!lead) return;
      group.position.set(lead.x, lead.y, lead.z);
      group.rotation.set(lead.pitchRad, lead.yawRad, 0, 'YXZ');

      const smoothNotch = snapshot.appliedControllerNotch ?? snapshot.controllerNotch;
      leverPivot.rotation.x = -smoothNotch * 0.56;

      // Wipers park FLAT horizontally along lower windshield gasket when off!
      const isWet = snapshot.weather === 'rain' || snapshot.weather === 'winter_ice';
      if (snapshot.wipersOn) {
        const sweep = 0.5 + 0.5 * Math.sin(elapsedSec * 5.2);
        wiperLeft.rotation.z = -1.44 + sweep * 1.65;
        wiperRight.rotation.z = 1.44 - sweep * 1.65;
      } else {
        wiperLeft.rotation.z = -1.46;
        wiperRight.rotation.z = 1.46;
      }
      rainOverlay.update(isWet, snapshot.wipersOn, elapsedSec);
      interior.setNightMode(snapshot.timeOfDay === 'night' || snapshot.timeOfDay === 'sunset');
      interior.setTicketValidated(snapshot.passengerMode.ticketValidated);
      interior.setStopRequested(snapshot.passengerMode.stopButtonPressed);

      // Sync subtle 2mm LED strip intensities
      const blink = Math.floor(elapsedSec * 3.4) % 2 === 0;
      switches.doors_toggle.ledMat.emissiveIntensity = snapshot.doorState !== 'closed' ? 1.8 : 0.22;
      switches.doors_permit.ledMat.emissiveIntensity = snapshot.passengerDoorPermit ? 1.8 : 0.22;
      switches.turn_left.ledMat.emissiveIntensity =
        (snapshot.turnSignal === 'left' || snapshot.turnSignal === 'hazard') && blink ? 2.0 : 0.16;
      switches.turn_right.ledMat.emissiveIntensity =
        (snapshot.turnSignal === 'right' || snapshot.turnSignal === 'hazard') && blink ? 2.0 : 0.16;
      switches.pantograph_toggle.ledMat.emissiveIntensity = snapshot.pantographUp ? 1.7 : 0.18;
      switches.ws_breaker_btn.ledMat.emissiveIntensity = snapshot.wsBreakerTripped ? 2.2 : 0.18;
      switches.sanding_btn.ledMat.emissiveIntensity = snapshot.sandingActive ? 2.0 : 0.18;
      switches.wipers_btn.ledMat.emissiveIntensity = snapshot.wipersOn ? 1.8 : 0.18;
      switches.hvac_toggle.ledMat.emissiveIntensity = snapshot.cabinEnv.hvacOn ? 1.7 : 0.18;
      switches.defog_toggle.ledMat.emissiveIntensity = snapshot.cabinEnv.defoggerOn ? 1.8 : 0.18;
      switches.battery_btn.ledMat.emissiveIntensity = snapshot.batteryConverterOn ? 1.9 : 0.15;
      switches.czuwak_btn.ledMat.emissiveIntensity = snapshot.czuwakAlertActive && blink ? 2.4 : 0.22;

      // Sync exterior rear-view mirror cameras along tram flanks & boarding platforms
      syncTramExteriorMirrorCameras(leftMirrorCamera, rightMirrorCamera, lead);
      dualScreens.update(snapshot, elapsedSec);
    },
  };
}
