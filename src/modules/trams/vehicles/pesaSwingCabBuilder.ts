import * as THREE from 'three';
import type { ITramSimulationSnapshot } from '../physics/tramPhysicsTypes';
import {
  createRoundedPanelGeometry,
  paintCabTerminalCanvas,
  registerTramVram,
} from './tramVehicleAssets';

export type TramCabControlId =
  | 'controller_lever'
  | 'tram_bell'
  | 'doors_toggle'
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
  | 'track_brake_mushroom'
  | 'doors_left'
  | 'doors_right'
  | 'cab_switch';

export interface ITramCabInteractiveControl {
  readonly id: TramCabControlId;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly mesh: THREE.Object3D;
}

export interface IPesaSwingCabRig {
  readonly group: THREE.Group;
  readonly interactiveControls: readonly ITramCabInteractiveControl[];
  update(snapshot: ITramSimulationSnapshot, elapsedSec: number): void;
}

function createCabControlButton(
  id: TramCabControlId,
  labelPl: string,
  labelEn: string,
  colorHex: number,
  x: number,
  y: number,
  z: number,
  radius = 0.032,
  height = 0.026,
): { readonly control: ITramCabInteractiveControl; readonly mat: THREE.MeshStandardMaterial } {
  const geo = registerTramVram(new THREE.CylinderGeometry(radius, radius * 1.08, height, 16), 'geometry', `btn-${id}`);
  const mat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.25,
      roughness: 0.32,
      metalness: 0.2,
    }),
    'material',
    `btn-mat-${id}`,
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.x = 0.35;
  mesh.userData.tramControlId = id;
  return { control: { id, labelPl, labelEn, mesh }, mat };
}

export function createPesaSwingCabRig(): IPesaSwingCabRig {
  const group = new THREE.Group();
  const interactiveControls: ITramCabInteractiveControl[] = [];

  const deskMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x161d2a, roughness: 0.62, metalness: 0.22 }),
    'material',
    'cab-desk',
  );
  const trimMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x0b0f17, roughness: 0.4, metalness: 0.45 }),
    'material',
    'cab-trim',
  );
  const glassMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.08,
      roughness: 0.06,
      metalness: 0.02,
      envMapIntensity: 0.06,
      depthWrite: false,
    }),
    'material',
    'cab-windshield-clear',
  );

  const deskGeo = createRoundedPanelGeometry(1.88, 0.32, 0.72, 0.14, 0.04);
  const deskMesh = new THREE.Mesh(deskGeo, deskMat);
  deskMesh.position.set(0, 1.38, -2.55);
  deskMesh.rotation.x = 0.22;
  group.add(deskMesh);

  const pillarGeo = registerTramVram(new THREE.CylinderGeometry(0.055, 0.065, 1.48, 12), 'geometry', 'cab-pillar');
  for (const side of [-1, 1] as const) {
    const pillar = new THREE.Mesh(pillarGeo, trimMat);
    pillar.position.set(side * 0.98, 2.08, -2.78);
    pillar.rotation.x = 0.22;
    group.add(pillar);
  }

  const windshieldGeo = createRoundedPanelGeometry(1.92, 1.24, 0.02, 0.08, 0.005);
  const windshield = new THREE.Mesh(windshieldGeo, glassMat);
  windshield.position.set(0, 2.1, -2.86);
  windshield.rotation.x = -0.18;
  windshield.renderOrder = 5;
  group.add(windshield);

  const wiperGeo = createRoundedPanelGeometry(0.022, 0.68, 0.022, 0.006, 0.003);
  const wiperLeft = new THREE.Group();
  wiperLeft.position.set(-0.38, 1.56, -2.82);
  const bladeL = new THREE.Mesh(wiperGeo, trimMat);
  bladeL.position.set(0, 0.32, 0);
  wiperLeft.add(bladeL);

  const wiperRight = new THREE.Group();
  wiperRight.position.set(0.38, 1.56, -2.82);
  const bladeR = new THREE.Mesh(wiperGeo, trimMat);
  bladeR.position.set(0, 0.32, 0);
  wiperRight.add(bladeR);
  group.add(wiperLeft, wiperRight);

  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 512;
  screenCanvas.height = 320;
  const screenCtx = screenCanvas.getContext('2d');
  const screenTex = registerTramVram(new THREE.CanvasTexture(screenCanvas), 'texture', 'cab-tcms-tex');
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const screenMat = registerTramVram(
    new THREE.MeshBasicMaterial({ map: screenTex }),
    'material',
    'cab-tcms-mat',
  );
  const screenBezelGeo = createRoundedPanelGeometry(0.46, 0.30, 0.05, 0.03, 0.01);
  const screenBezel = new THREE.Mesh(screenBezelGeo, trimMat);
  screenBezel.position.set(0.08, 1.62, -2.54);
  screenBezel.rotation.x = -0.35;
  const screenFaceGeo = registerTramVram(new THREE.PlaneGeometry(0.41, 0.255), 'geometry', 'cab-tcms-plane');
  const screenFace = new THREE.Mesh(screenFaceGeo, screenMat);
  screenFace.position.set(0, 0, 0.028);
  screenBezel.add(screenFace);
  group.add(screenBezel);

  const leverPivot = new THREE.Group();
  leverPivot.position.set(-0.46, 1.54, -2.42);
  const shaftGeo = registerTramVram(new THREE.CylinderGeometry(0.018, 0.022, 0.22, 14), 'geometry', 'joy-shaft');
  const shaftMesh = new THREE.Mesh(shaftGeo, trimMat);
  shaftMesh.position.set(0, 0.1, 0);
  const gripGeo = createRoundedPanelGeometry(0.085, 0.065, 0.11, 0.025, 0.01);
  const gripMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xf5c71a, roughness: 0.35, metalness: 0.2 }),
    'material',
    'joy-grip',
  );
  const gripMesh = new THREE.Mesh(gripGeo, gripMat);
  gripMesh.position.set(0, 0.21, 0);
  gripMesh.userData.tramControlId = 'controller_lever';
  shaftMesh.userData.tramControlId = 'controller_lever';
  leverPivot.add(shaftMesh, gripMesh);
  group.add(leverPivot);
  interactiveControls.push({
    id: 'controller_lever',
    labelPl: 'Zadajnik jazdy / hamowania (W/S lub przeciągnij myszką)',
    labelEn: 'Traction / Brake Joystick (W/S or mouse drag)',
    mesh: gripMesh,
  });

  const bellBtn = createCabControlButton('tram_bell', 'Dzwonek Tramwajowy [Spacja / B]', 'Tram Warning Bell [Space / B]', 0xf5c71a, -0.24, 1.54, -2.38, 0.038);
  const doorsBtn = createCabControlButton('doors_toggle', 'Otwórz / Zamknij drzwi [D]', 'Open / Close Doors [D]', 0x10b981, 0.42, 1.53, -2.38);
  const permitBtn = createCabControlButton('doors_permit', 'Ciepły guzik pasażerów', 'Passenger Door Permit', 0x38bdf8, 0.52, 1.53, -2.38);
  const turnLBtn = createCabControlButton('turn_left', 'Kierunkowskaz lewy [Q]', 'Left Turn Signal [Q]', 0xf59e0b, -0.64, 1.52, -2.42, 0.026);
  const turnRBtn = createCabControlButton('turn_right', 'Kierunkowskaz prawy [E]', 'Right Turn Signal [E]', 0xf59e0b, -0.56, 1.52, -2.42, 0.026);
  const pantoBtn = createCabControlButton('pantograph_toggle', 'Pantograf 600V [P]', '600V Pantograph [P]', 0x60a5fa, 0.42, 1.57, -2.50, 0.028);
  const sandBtn = createCabControlButton('sanding_btn', 'Piasecznica [X]', 'Sanding [X]', 0xfbbf24, -0.35, 1.56, -2.48, 0.028);
  const wsBtn = createCabControlButton('ws_breaker_btn', 'Załącz Wyłącznik Szybki 600V [G]', 'Reset 600V Fast Breaker [G]', 0x34d399, 0.52, 1.57, -2.50, 0.028);
  const turnoutBtn = createCabControlButton('turnout_switch', 'Przestaw zwrotnicę zdalnie [Z]', 'Remote Turnout Switch [Z]', 0xa78bfa, -0.27, 1.56, -2.48, 0.028);
  const wipersBtn = createCabControlButton('wipers_btn', 'Wycieraczki szyby [V]', 'Windshield Wipers [V]', 0x94a3b8, -0.19, 1.56, -2.48, 0.028);
  const hvacBtn = createCabControlButton('hvac_toggle', 'Klimatyzacja / Ogrzewanie [O]', 'Cabin HVAC / Heating [O]', 0xf97316, 0.30, 1.57, -2.50, 0.026);
  const defogBtn = createCabControlButton('defog_toggle', 'Odparowywanie szyb [F]', 'Windshield Defogger [F]', 0x0ea5e9, 0.36, 1.57, -2.50, 0.026);
  const mushroomBtn = createCabControlButton('track_brake_mushroom', 'GRZYBEK HAMULCA SZYNOWEGO (NAGŁY)', 'MAGNETIC TRACK BRAKE MUSHROOM', 0xd61f2c, 0.66, 1.56, -2.40, 0.052, 0.044);

  const buttons = [bellBtn, doorsBtn, permitBtn, turnLBtn, turnRBtn, pantoBtn, sandBtn, wsBtn, turnoutBtn, wipersBtn, hvacBtn, defogBtn, mushroomBtn];
  for (const b of buttons) {
    group.add(b.control.mesh);
    interactiveControls.push(b.control);
  }

  let lastPaintedBucket = -1;

  return {
    group,
    interactiveControls,
    update(snapshot: ITramSimulationSnapshot, elapsedSec: number): void {
      const frontPose = snapshot.articulatedSections[0];
      group.position.set(frontPose.x, frontPose.y, frontPose.z);
      group.rotation.set(frontPose.pitchRad, frontPose.yawRad, 0, 'YXZ');

      leverPivot.rotation.x = -snapshot.controllerNotch * 0.48;

      if (snapshot.wipersOn) {
        const sweep = Math.sin(elapsedSec * 4.5) * 0.58;
        wiperLeft.rotation.z = sweep;
        wiperRight.rotation.z = sweep;
      } else {
        wiperLeft.rotation.z = -0.52;
        wiperRight.rotation.z = -0.52;
      }

      bellBtn.mat.emissiveIntensity = snapshot.bellActive ? 1.8 : 0.25;
      doorsBtn.mat.emissiveIntensity = snapshot.doorState !== 'closed' ? 1.5 : 0.25;
      hvacBtn.mat.emissiveIntensity = snapshot.cabinEnv.hvacOn ? 1.6 : 0.2;
      defogBtn.mat.emissiveIntensity = snapshot.cabinEnv.defoggerOn ? 1.7 : 0.2;
      mushroomBtn.mat.emissiveIntensity = snapshot.trackBrakeActive ? 2.2 : 0.35;
      wsBtn.mat.emissiveIntensity = snapshot.wsBreakerTripped ? (Math.floor(elapsedSec * 4) % 2 === 0 ? 2.0 : 0.2) : 0.3;

      const bucket = Math.floor(elapsedSec * 4);
      if (bucket !== lastPaintedBucket && screenCtx) {
        lastPaintedBucket = bucket;
        paintCabTerminalCanvas(screenCtx, snapshot);
        screenTex.needsUpdate = true;
      }
    },
  };
}
