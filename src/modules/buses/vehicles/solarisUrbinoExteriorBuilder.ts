import * as THREE from 'three';
import type { ISurfaceVehicleLiveryConfig } from '../../../core';
import type { IBusSimulationSnapshot } from '../physics/busPhysicsTypes';
import {
  createBusLedMatrixTexture,
  createBusRoundedGeometry,
  createSolarisMzaLiveryTexture,
  registerBusVram,
} from './busVehicleAssets';

export interface ISolarisUrbinoExteriorRig {
  readonly root: THREE.Group;
  readonly bodyGroup: THREE.Group;
  setLivery?(livery: ISurfaceVehicleLiveryConfig): void;
  update(snapshot: IBusSimulationSnapshot, elapsedSec: number): void;
}

export function createSolarisUrbinoExteriorRig(maxAnisotropy = 4): ISolarisUrbinoExteriorRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const liveryTex = createSolarisMzaLiveryTexture(maxAnisotropy);
  const redMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xbe1622, roughness: 0.36, metalness: 0.16 }),
    'material',
    'solaris-red',
  );
  const yellowMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xe5b312, roughness: 0.34, metalness: 0.14 }),
    'material',
    'solaris-yellow',
  );
  const darkWindowMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x0b101b, roughness: 0.14, metalness: 0.55 }),
    'material',
    'solaris-win',
  );
  const roofMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.25 }),
    'material',
    'solaris-roof',
  );
  const glassMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.1,
      roughness: 0.06,
      envMapIntensity: 0.07,
      depthWrite: false,
    }),
    'material',
    'solaris-glass',
  );
  const ledMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      map: createBusLedMatrixTexture('175  PL. PIŁSUDSKIEGO'),
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
    }),
    'material',
    'solaris-led',
  );
  const led179Mat = registerBusVram(
    new THREE.MeshStandardMaterial({
      map: createBusLedMatrixTexture('179  OS. KABATY'),
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
    }),
    'material',
    'solaris-led-179',
  );
  const ledN37Mat = registerBusVram(
    new THREE.MeshStandardMaterial({
      map: createBusLedMatrixTexture('N37  DW. CENTRALNY'),
      emissive: 0xfef3c7,
      emissiveIntensity: 1.15,
    }),
    'material',
    'solaris-led-n37',
  );
  const plateMat = registerBusVram(
    new THREE.MeshStandardMaterial({ map: liveryTex, roughness: 0.35 }),
    'material',
    'solaris-plate',
  );
  const doorMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.25, metalness: 0.35 }),
    'material',
    'solaris-door',
  );

  // 12.0m Solaris Urbino 12 Electric sculpted carbody
  const lowerRed = new THREE.Mesh(createBusRoundedGeometry(2.52, 0.82, 11.8, 0.16, 0.04), redMat);
  lowerRed.position.set(0, 0.88, 0);
  const midYellow = new THREE.Mesh(createBusRoundedGeometry(2.54, 0.36, 11.84, 0.1, 0.03), yellowMat);
  midYellow.position.set(0, 1.44, 0);
  const windowBand = new THREE.Mesh(createBusRoundedGeometry(2.5, 1.02, 11.7, 0.14, 0.03), darkWindowMat);
  windowBand.position.set(0, 2.08, 0);
  const crownYellow = new THREE.Mesh(createBusRoundedGeometry(2.46, 0.26, 11.75, 0.1, 0.03), yellowMat);
  crownYellow.position.set(0, 2.71, 0);
  const batteryPod = new THREE.Mesh(createBusRoundedGeometry(1.92, 0.34, 7.6, 0.12, 0.04), roofMat);
  batteryPod.position.set(0, 2.98, 0.4);
  bodyGroup.add(lowerRed, midYellow, windowBand, crownYellow, batteryPod);

  const sidePlateGeo = registerBusVram(new THREE.PlaneGeometry(3.8, 0.72), 'geometry', 'solaris-sideplate');
  for (const side of [-1, 1] as const) {
    const p = new THREE.Mesh(sidePlateGeo, plateMat);
    p.position.set(side * 1.275, 1.02, 0);
    p.rotation.y = side === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
    bodyGroup.add(p);
  }

  // Sloping Solaris front windshield & LED display
  const windshield = new THREE.Mesh(createBusRoundedGeometry(2.32, 1.28, 0.05, 0.1, 0.01), glassMat);
  windshield.position.set(0, 2.02, -5.92);
  windshield.rotation.x = -0.14;
  const frontLed = new THREE.Mesh(createBusRoundedGeometry(1.62, 0.28, 0.08, 0.04, 0.01), ledMat);
  frontLed.position.set(0, 2.7, -5.88);
  bodyGroup.add(windshield, frontLed);

  // 3 Passenger Doors on right side (+X = +1.26m) + Wheelchair Ramp at Door 2
  const doorGeo = createBusRoundedGeometry(0.08, 2.02, 1.22, 0.03, 0.01);
  const door1Mesh = new THREE.Mesh(doorGeo, doorMat);
  door1Mesh.position.set(1.26, 1.46, -4.15);
  const door2Mesh = new THREE.Mesh(doorGeo, doorMat);
  door2Mesh.position.set(1.26, 1.46, -0.35);
  const door3Mesh = new THREE.Mesh(doorGeo, doorMat);
  door3Mesh.position.set(1.26, 1.46, 3.85);

  const rampMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xf5c71a, roughness: 0.4, metalness: 0.3 }),
    'material',
    'solaris-ramp',
  );
  const rampMesh = new THREE.Mesh(createBusRoundedGeometry(0.95, 0.04, 1.1, 0.02, 0.005), rampMat);
  rampMesh.position.set(1.25, 0.36, -0.35);
  rampMesh.visible = false;
  bodyGroup.add(door1Mesh, door2Mesh, door3Mesh, rampMesh);

  // Roof charging pantograph
  const pantoGroup = new THREE.Group();
  pantoGroup.position.set(0, 3.12, -2.2);
  const pantoArm = new THREE.Mesh(createBusRoundedGeometry(0.95, 0.1, 0.85, 0.03, 0.01), yellowMat);
  pantoGroup.add(pantoArm);
  bodyGroup.add(pantoGroup);

  // 4 Sculpted Wheels (front steerable at z = -3.15, rear at z = +2.75)
  const tireMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.82 }),
    'material',
    'bus-tire',
  );
  const wheelGeo = registerBusVram(new THREE.CylinderGeometry(0.48, 0.48, 0.32, 20), 'geometry', 'bus-wheel');
  wheelGeo.rotateZ(Math.PI * 0.5);
  const frontLeftPivot = new THREE.Group();
  frontLeftPivot.position.set(-1.12, 0.48, -3.15);
  const frontRightPivot = new THREE.Group();
  frontRightPivot.position.set(1.12, 0.48, -3.15);
  const flWheel = new THREE.Mesh(wheelGeo, tireMat);
  const frWheel = new THREE.Mesh(wheelGeo, tireMat);
  frontLeftPivot.add(flWheel);
  frontRightPivot.add(frWheel);

  const rlWheel = new THREE.Mesh(wheelGeo, tireMat);
  rlWheel.position.set(-1.12, 0.48, 2.75);
  const rrWheel = new THREE.Mesh(wheelGeo, tireMat);
  rrWheel.position.set(1.12, 0.48, 2.75);
  root.add(frontLeftPivot, frontRightPivot, rlWheel, rrWheel);

  // Lighting (Blinkers, Brake STOP lights, Reverse white lights)
  const blinkerLMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0 }), 'material', 'bus-blink-l');
  const blinkerRMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0 }), 'material', 'bus-blink-r');
  const stopLightMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xdc2626, emissiveIntensity: 0.2 }), 'material', 'bus-stop-mat');
  const revLightMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0 }), 'material', 'bus-rev-mat');
  const lampGeo = registerBusVram(new THREE.SphereGeometry(0.09, 10, 10), 'geometry', 'bus-lamp');

  const flBlink = new THREE.Mesh(lampGeo, blinkerLMat);
  flBlink.position.set(-1.12, 0.82, -5.92);
  const frBlink = new THREE.Mesh(lampGeo, blinkerRMat);
  frBlink.position.set(1.12, 0.82, -5.92);
  const rearStopL = new THREE.Mesh(lampGeo, stopLightMat);
  rearStopL.position.set(-1.08, 0.92, 5.92);
  const rearStopR = new THREE.Mesh(lampGeo, stopLightMat);
  rearStopR.position.set(1.08, 0.92, 5.92);
  const rearRev = new THREE.Mesh(lampGeo, revLightMat);
  rearRev.position.set(0.86, 0.76, 5.92);
  bodyGroup.add(flBlink, frBlink, rearStopL, rearStopR, rearRev);

  // Soft grounded under-chassis contact shadow + real sun shadows on exterior body & wheels
  const contactShadowGeo = registerBusVram(new THREE.PlaneGeometry(2.85, 12.1), 'geometry', 'solaris-contact-shadow');
  contactShadowGeo.rotateX(-Math.PI * 0.5);
  const contactShadowMat = registerBusVram(
    new THREE.MeshBasicMaterial({ color: 0x05070a, transparent: true, opacity: 0.44, depthWrite: false }),
    'material',
    'solaris-contact-shadow-mat',
  );
  const contactShadowMesh = new THREE.Mesh(contactShadowGeo, contactShadowMat);
  contactShadowMesh.position.set(0, 0.045, 0);
  bodyGroup.add(contactShadowMesh);

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj !== windshield && obj !== contactShadowMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return {
    root,
    bodyGroup,
    update(snapshot: IBusSimulationSnapshot, elapsedSec: number): void {
      root.position.set(snapshot.worldX, snapshot.worldY, snapshot.worldZ);
      root.rotation.set(snapshot.busPitchRad, snapshot.busYawRad, 0, 'YXZ');
      // Hide exterior shell when inside 3D cab or passenger saloon so views are 100% unobstructed
      bodyGroup.visible =
        snapshot.phase === 'title' || (snapshot.cameraMode !== 'cab' && snapshot.cameraMode !== 'passenger');
      bodyGroup.rotation.z = -snapshot.busRollRad;
      frontLed.material =
        snapshot.selectedLine === 'N37' ? ledN37Mat : snapshot.selectedLine === '179' ? led179Mat : ledMat;

      frontLeftPivot.rotation.y = -snapshot.frontWheelAngleRad;
      frontRightPivot.rotation.y = -snapshot.frontWheelAngleRad;
      for (const w of [flWheel, frWheel, rlWheel, rrWheel]) {
        w.rotation.x = -snapshot.wheelRotationRad;
      }

      door1Mesh.position.x = 1.26 + (snapshot.doors.door1Ratio > 0.05 ? 0.08 : 0);
      door1Mesh.position.z = -4.15 + snapshot.doors.door1Ratio * 0.58;
      door2Mesh.position.x = 1.26 + (snapshot.doors.door2Ratio > 0.05 ? 0.08 : 0);
      door2Mesh.position.z = -0.35 + snapshot.doors.door2Ratio * 0.58;
      door3Mesh.position.x = 1.26 + (snapshot.doors.door3Ratio > 0.05 ? 0.08 : 0);
      door3Mesh.position.z = 3.85 + snapshot.doors.door3Ratio * 0.58;

      rampMesh.visible = snapshot.wheelchairRampOpen;
      rampMesh.position.x = snapshot.wheelchairRampOpen ? 1.68 : 1.25;
      rampMesh.rotation.z = -0.18;

      pantoArm.position.y = snapshot.roofPantographUp ? 0.68 : 0.06;

      const blinkOn = Math.floor(elapsedSec * 3.2) % 2 === 0;
      blinkerLMat.emissiveIntensity =
        (snapshot.turnSignal === 'left' || snapshot.turnSignal === 'hazard') && blinkOn ? 2.4 : 0;
      blinkerRMat.emissiveIntensity =
        (snapshot.turnSignal === 'right' || snapshot.turnSignal === 'hazard') && blinkOn ? 2.4 : 0;
      stopLightMat.emissiveIntensity = snapshot.brakeInput > 0.05 || snapshot.doors.stopBrakeEngaged ? 2.5 : 0.25;
      revLightMat.emissiveIntensity = snapshot.gear === 'R' ? 2.2 : 0;
    },
  };
}
