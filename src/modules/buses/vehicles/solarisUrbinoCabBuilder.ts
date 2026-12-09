import * as THREE from 'three';
import type { IBusSimulationSnapshot } from '../physics/busPhysicsTypes';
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
  | 'defog_toggle';

export interface IBusCabInteractiveControl {
  readonly id: BusCabControlId;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly mesh: THREE.Object3D;
}

export interface ISolarisUrbinoCabRig {
  readonly group: THREE.Group;
  readonly interactiveControls: readonly IBusCabInteractiveControl[];
  readonly leftMirrorTarget: THREE.WebGLRenderTarget;
  readonly rightMirrorTarget: THREE.WebGLRenderTarget;
  readonly leftMirrorCamera: THREE.PerspectiveCamera;
  readonly rightMirrorCamera: THREE.PerspectiveCamera;
  update(snapshot: IBusSimulationSnapshot, elapsedSec: number): void;
}

function makeCabBtn(
  id: BusCabControlId,
  labelPl: string,
  labelEn: string,
  colorHex: number,
  x: number,
  y: number,
  z: number,
  r = 0.026,
): { readonly control: IBusCabInteractiveControl; readonly mat: THREE.MeshStandardMaterial } {
  const geo = registerBusVram(new THREE.CylinderGeometry(r, r * 1.06, 0.024, 14), 'geometry', `bus-btn-${id}`);
  const mat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.3, roughness: 0.35 }),
    'material',
    `bus-btn-mat-${id}`,
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.x = 0.38;
  mesh.userData.busControlId = id;
  return { control: { id, labelPl, labelEn, mesh }, mat };
}

export function createSolarisUrbinoCabRig(): ISolarisUrbinoCabRig {
  const group = new THREE.Group();
  const interactiveControls: IBusCabInteractiveControl[] = [];

  const deskMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x151c28, roughness: 0.62, metalness: 0.22 }),
    'material',
    'solaris-desk',
  );
  const trimMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x0b0f17, roughness: 0.38, metalness: 0.45 }),
    'material',
    'solaris-trim',
  );
  const clearWindshieldMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.08,
      roughness: 0.05,
      envMapIntensity: 0.06,
      depthWrite: false,
    }),
    'material',
    'solaris-cab-windshield',
  );

  const deskMesh = new THREE.Mesh(createBusRoundedGeometry(2.18, 0.34, 0.74, 0.14, 0.04), deskMat);
  deskMesh.position.set(0, 1.32, -5.22);
  deskMesh.rotation.x = 0.2;
  group.add(deskMesh);

  const pillarGeo = registerBusVram(new THREE.CylinderGeometry(0.055, 0.065, 1.52, 12), 'geometry', 'solaris-pillar');
  for (const side of [-1, 1] as const) {
    const pil = new THREE.Mesh(pillarGeo, trimMat);
    pil.position.set(side * 1.12, 2.02, -5.48);
    pil.rotation.x = 0.18;
    group.add(pil);
  }

  const windshield = new THREE.Mesh(createBusRoundedGeometry(2.26, 1.32, 0.02, 0.08, 0.005), clearWindshieldMat);
  windshield.position.set(0, 2.04, -5.56);
  windshield.rotation.x = -0.14;
  windshield.renderOrder = 5;
  group.add(windshield);

  const wiperGeo = createBusRoundedGeometry(0.022, 0.72, 0.022, 0.005, 0.003);
  const wiperL = new THREE.Group();
  wiperL.position.set(-0.46, 1.48, -5.51);
  const bladeL = new THREE.Mesh(wiperGeo, trimMat);
  bladeL.position.y = 0.34;
  wiperL.add(bladeL);
  const wiperR = new THREE.Group();
  wiperR.position.set(0.42, 1.48, -5.51);
  const bladeR = new THREE.Mesh(wiperGeo, trimMat);
  bladeR.position.y = 0.34;
  wiperR.add(bladeR);
  group.add(wiperL, wiperR);

  const steeringPivot = new THREE.Group();
  steeringPivot.position.set(-0.52, 1.47, -4.94);
  steeringPivot.rotation.x = -0.55;
  const rimGeo = registerBusVram(new THREE.TorusGeometry(0.21, 0.024, 12, 28), 'geometry', 'steer-rim');
  const rimMesh = new THREE.Mesh(rimGeo, trimMat);
  rimMesh.userData.busControlId = 'steering_wheel';
  const hubGeo = registerBusVram(new THREE.CylinderGeometry(0.068, 0.068, 0.04, 16), 'geometry', 'steer-hub');
  hubGeo.rotateX(Math.PI * 0.5);
  const hornMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0xf5c71a, roughness: 0.35 }), 'material', 'horn-pad');
  const hubMesh = new THREE.Mesh(hubGeo, hornMat);
  hubMesh.userData.busControlId = 'horn_btn';
  steeringPivot.add(rimMesh, hubMesh);
  group.add(steeringPivot);
  interactiveControls.push(
    { id: 'steering_wheel', labelPl: 'Kierownica 3D Solarisa [A/D]', labelEn: 'Solaris 3D Steering Wheel [A/D]', mesh: rimMesh },
    { id: 'horn_btn', labelPl: 'Klakson miejski [Spacja / B]', labelEn: 'City Bus Horn [Space / B]', mesh: hubMesh },
  );

  const clusterCanvas = document.createElement('canvas');
  clusterCanvas.width = 512;
  clusterCanvas.height = 280;
  const clusterCtx = clusterCanvas.getContext('2d');
  const clusterTex = registerBusVram(new THREE.CanvasTexture(clusterCanvas), 'texture', 'solaris-cluster-tex');
  clusterTex.colorSpace = THREE.SRGBColorSpace;
  const clusterScreen = new THREE.Mesh(
    registerBusVram(new THREE.PlaneGeometry(0.42, 0.23), 'geometry', 'cluster-plane'),
    registerBusVram(new THREE.MeshBasicMaterial({ map: clusterTex }), 'material', 'cluster-mat'),
  );
  clusterScreen.position.set(-0.52, 1.56, -5.22);
  clusterScreen.rotation.x = -0.32;

  const navCanvas = document.createElement('canvas');
  navCanvas.width = 384;
  navCanvas.height = 256;
  const navCtx = navCanvas.getContext('2d');
  const navTex = registerBusVram(new THREE.CanvasTexture(navCanvas), 'texture', 'solaris-nav-tex');
  navTex.colorSpace = THREE.SRGBColorSpace;
  const navScreen = new THREE.Mesh(
    registerBusVram(new THREE.PlaneGeometry(0.32, 0.21), 'geometry', 'nav-plane'),
    registerBusVram(new THREE.MeshBasicMaterial({ map: navTex }), 'material', 'nav-mat'),
  );
  navScreen.position.set(-0.02, 1.58, -5.20);
  navScreen.rotation.set(-0.3, -0.18, 0, 'YXZ');
  group.add(clusterScreen, navScreen);

  const leftMirrorTarget = registerBusVram(new THREE.WebGLRenderTarget(192, 128), 'renderTarget', 'mirror-rt-l');
  const rightMirrorTarget = registerBusVram(new THREE.WebGLRenderTarget(192, 128), 'renderTarget', 'mirror-rt-r');
  const leftMirrorCamera = new THREE.PerspectiveCamera(42, 192 / 128, 0.3, 260);
  const rightMirrorCamera = new THREE.PerspectiveCamera(46, 192 / 128, 0.3, 260);

  const mirrorGeo = registerBusVram(new THREE.PlaneGeometry(0.22, 0.34), 'geometry', 'mirror-face');
  const leftMirrorMesh = new THREE.Mesh(
    mirrorGeo,
    registerBusVram(new THREE.MeshBasicMaterial({ map: leftMirrorTarget.texture }), 'material', 'mirror-mat-l'),
  );
  leftMirrorMesh.position.set(-1.14, 1.96, -5.32);
  leftMirrorMesh.rotation.y = 0.35;

  const rightMirrorMesh = new THREE.Mesh(
    mirrorGeo,
    registerBusVram(new THREE.MeshBasicMaterial({ map: rightMirrorTarget.texture }), 'material', 'mirror-mat-r'),
  );
  rightMirrorMesh.position.set(1.08, 1.98, -5.28);
  rightMirrorMesh.rotation.y = -0.45;
  group.add(leftMirrorMesh, rightMirrorMesh);

  const hvacBtn = makeCabBtn('hvac_toggle', 'Klimatyzacja / Grzanie kabiny [O]', 'Cabin Heating / HVAC [O]', 0xf97316, -0.28, 1.50, -5.14, 0.022);
  const defogBtn = makeCabBtn('defog_toggle', 'Odparowywanie szyby [F]', 'Windshield Defogger [F]', 0x38bdf8, -0.34, 1.50, -5.14, 0.022);

  const btns = [
    makeCabBtn('engine_start_btn', 'Rozrusznik / Zasilanie 24V [G]', 'Starter / 24V Power [G]', 0x22c55e, -0.90, 1.48, -5.12, 0.024),
    makeCabBtn('gear_d', 'Bieg D (Jazda)', 'Drive Gear D', 0x10b981, -0.84, 1.48, -5.12, 0.024),
    makeCabBtn('gear_n', 'Bieg N (Neutralny)', 'Neutral Gear N', 0xf59e0b, -0.78, 1.48, -5.12, 0.024),
    makeCabBtn('gear_r', 'Bieg R (Wsteczny)', 'Reverse Gear R', 0xef4444, -0.72, 1.48, -5.12, 0.024),
    makeCabBtn('door_1', 'Drzwi 1 (Przednie) [D]', 'Door 1 (Front)', 0x34d399, 0.19, 1.48, -5.08, 0.024),
    makeCabBtn('door_2', 'Drzwi 2 (Środkowe + Rampa)', 'Door 2 (Middle + Ramp)', 0x34d399, 0.25, 1.48, -5.08, 0.024),
    makeCabBtn('door_3', 'Drzwi 3 (Człon A/B)', 'Door 3', 0x34d399, 0.31, 1.48, -5.08, 0.024),
    makeCabBtn('door_4', 'Drzwi 4 (Tylne w członie B)', 'Door 4 (Trailer Rear)', 0x34d399, 0.37, 1.48, -5.08, 0.024),
    makeCabBtn('door_permit', 'Ciepły guzik pasażerów', 'Passenger Door Permit', 0x38bdf8, 0.43, 1.48, -5.08, 0.024),
    makeCabBtn('kneeling_btn', 'Przyklęk ECAS (-8 cm) [K]', 'ECAS Kneeling (-8 cm) [K]', 0xf5c71a, 0.22, 1.53, -5.16, 0.026),
    makeCabBtn('ramp_btn', 'Rampa dla wózka [U]', 'Wheelchair Ramp [U]', 0x60a5fa, 0.29, 1.53, -5.16, 0.026),
    makeCabBtn('stop_brake_btn', 'Hamulec przystankowy', 'Bus Stop Brake', 0xf87171, 0.36, 1.53, -5.16, 0.026),
    makeCabBtn('panto_charge_btn', 'Pantograf 450 kW / Tankowanie ON [P]', '450 kW Pantograph / ON Refuel [P]', 0xa78bfa, 0.43, 1.53, -5.16, 0.026),
    makeCabBtn('turn_left', 'Kierunkowskaz lewy [Q]', 'Left Turn Signal [Q]', 0xf59e0b, -0.84, 1.53, -5.18, 0.022),
    makeCabBtn('turn_right', 'Kierunkowskaz prawy [E]', 'Right Turn Signal [E]', 0xf59e0b, -0.78, 1.53, -5.18, 0.022),
    makeCabBtn('hazard_btn', 'Światła awaryjne', 'Hazard Warning Lights', 0xdc2626, -0.72, 1.53, -5.18, 0.022),
    makeCabBtn('wipers_btn', 'Wycieraczki [V]', 'Wipers [V]', 0x94a3b8, -0.22, 1.50, -5.14, 0.022),
    hvacBtn,
    defogBtn,
  ];
  for (const b of btns) {
    group.add(b.control.mesh);
    interactiveControls.push(b.control);
  }

  let lastPaintBucket = -1;

  return {
    group,
    interactiveControls,
    leftMirrorTarget,
    rightMirrorTarget,
    leftMirrorCamera,
    rightMirrorCamera,
    update(snapshot: IBusSimulationSnapshot, elapsedSec: number): void {
      group.position.set(snapshot.worldX, snapshot.worldY, snapshot.worldZ);
      group.rotation.set(snapshot.busPitchRad, snapshot.busYawRad, -snapshot.busRollRad, 'YXZ');

      steeringPivot.rotation.z = -THREE.MathUtils.degToRad(snapshot.steeringWheelDeg);
      hvacBtn.mat.emissiveIntensity = snapshot.cabinEnv.hvacOn ? 1.8 : 0.15;
      defogBtn.mat.emissiveIntensity = snapshot.cabinEnv.defoggerOn ? 1.8 : 0.15;

      if (snapshot.wipersOn) {
        const sweep = Math.sin(elapsedSec * 4.6) * 0.56;
        wiperL.rotation.z = sweep;
        wiperR.rotation.z = sweep;
      } else {
        wiperL.rotation.z = -0.5;
        wiperR.rotation.z = -0.5;
      }

      const cosY = Math.cos(snapshot.busYawRad);
      const sinY = Math.sin(snapshot.busYawRad);
      const lLx = -1.36;
      const lLz = -5.2;
      leftMirrorCamera.position.set(
        snapshot.worldX + cosY * lLx + sinY * lLz,
        snapshot.worldY + 2.05,
        snapshot.worldZ - sinY * lLx + cosY * lLz,
      );
      leftMirrorCamera.rotation.set(-0.08, snapshot.busYawRad + Math.PI - 0.14, 0, 'YXZ');

      const rLx = 1.42;
      const rLz = -5.1;
      rightMirrorCamera.position.set(
        snapshot.worldX + cosY * rLx + sinY * rLz,
        snapshot.worldY + 2.05,
        snapshot.worldZ - sinY * rLx + cosY * rLz,
      );
      rightMirrorCamera.rotation.set(-0.11, snapshot.busYawRad + Math.PI + 0.14, 0, 'YXZ');

      const bucket = Math.floor(elapsedSec * 4);
      if (bucket !== lastPaintBucket && clusterCtx && navCtx) {
        lastPaintBucket = bucket;
        paintSolarisClusterCanvas(clusterCtx, snapshot);
        clusterTex.needsUpdate = true;
        paintSolarisENavCanvas(navCtx, snapshot);
        navTex.needsUpdate = true;
      }
    },
  };
}
