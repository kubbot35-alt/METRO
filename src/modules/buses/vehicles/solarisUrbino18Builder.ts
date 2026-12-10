import * as THREE from 'three';
import type { IBusSimulationSnapshot } from '../physics/busPhysicsTypes';
import {
  createBusLedMatrixTexture,
  createBusRoundedGeometry,
  createSolarisMzaLiveryTexture,
  registerBusVram,
} from './busVehicleAssets';
import type { ISolarisUrbinoExteriorRig } from './solarisUrbinoExteriorBuilder';

export function createSolarisUrbino18ExteriorRig(maxAnisotropy = 4): ISolarisUrbinoExteriorRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group(); // Front section A
  const bellowsGroup = new THREE.Group(); // Flexible accordion bellows at hitch z = +4.45m
  const trailerPivotGroup = new THREE.Group(); // Articulated trailer section B pivoting at z = +4.45m
  bellowsGroup.position.set(0, 0, 4.45);
  trailerPivotGroup.position.set(0, 0, 4.45);
  root.add(bodyGroup, bellowsGroup, trailerPivotGroup);

  const liveryTex = createSolarisMzaLiveryTexture(
    maxAnisotropy,
    'MZA WARSZAWA · #8832',
    'SOLARIS URBINO 18 DIESEL · EURO 6',
  );
  const redMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xbe1622, roughness: 0.36, metalness: 0.16 }),
    'material',
    'u18-red',
  );
  const yellowMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xe5b312, roughness: 0.34, metalness: 0.14 }),
    'material',
    'u18-yellow',
  );
  const darkWindowMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x0b101b, roughness: 0.14, metalness: 0.55 }),
    'material',
    'u18-win',
  );
  const bellowsMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.1 }),
    'material',
    'u18-bellows',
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
    'u18-glass',
  );
  const led179Mat = registerBusVram(
    new THREE.MeshStandardMaterial({
      map: createBusLedMatrixTexture('179  OS. KABATY'),
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
    }),
    'material',
    'u18-led-179',
  );
  const led175Mat = registerBusVram(
    new THREE.MeshStandardMaterial({
      map: createBusLedMatrixTexture('175  PL. PIŁSUDSKIEGO'),
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
    }),
    'material',
    'u18-led-175',
  );
  const ledN37Mat = registerBusVram(
    new THREE.MeshStandardMaterial({
      map: createBusLedMatrixTexture('N37  DW. CENTRALNY'),
      emissive: 0xfef3c7,
      emissiveIntensity: 1.15,
    }),
    'material',
    'u18-led-n37',
  );
  const plateMat = registerBusVram(
    new THREE.MeshStandardMaterial({ map: liveryTex, roughness: 0.35 }),
    'material',
    'u18-plate',
  );
  const doorMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.25, metalness: 0.35 }),
    'material',
    'u18-door',
  );

  // Section A (Front 10.2m: z from -5.9m to +4.3m, centered at z = -0.8m)
  const frontLower = new THREE.Mesh(createBusRoundedGeometry(2.52, 0.82, 10.2, 0.16, 0.04), redMat);
  frontLower.position.set(0, 0.88, -0.8);
  const frontMid = new THREE.Mesh(createBusRoundedGeometry(2.54, 0.36, 10.24, 0.1, 0.03), yellowMat);
  frontMid.position.set(0, 1.44, -0.8);
  const frontWin = new THREE.Mesh(createBusRoundedGeometry(2.5, 1.02, 10.1, 0.14, 0.03), darkWindowMat);
  frontWin.position.set(0, 2.08, -0.8);
  const frontCrown = new THREE.Mesh(createBusRoundedGeometry(2.46, 0.26, 10.15, 0.1, 0.03), yellowMat);
  frontCrown.position.set(0, 2.71, -0.8);
  bodyGroup.add(frontLower, frontMid, frontWin, frontCrown);

  const sidePlateGeo = registerBusVram(new THREE.PlaneGeometry(3.8, 0.72), 'geometry', 'u18-sideplate');
  for (const side of [-1, 1] as const) {
    const p = new THREE.Mesh(sidePlateGeo, plateMat);
    p.position.set(side * 1.275, 1.02, -0.8);
    p.rotation.y = side === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
    bodyGroup.add(p);
  }

  const windshield = new THREE.Mesh(createBusRoundedGeometry(2.32, 1.28, 0.05, 0.1, 0.01), glassMat);
  windshield.position.set(0, 2.02, -5.92);
  windshield.rotation.x = -0.14;
  const frontLed = new THREE.Mesh(createBusRoundedGeometry(1.62, 0.28, 0.08, 0.04, 0.01), led179Mat);
  frontLed.position.set(0, 2.7, -5.88);
  bodyGroup.add(windshield, frontLed);

  // Flexible Articulation Bellows (Harmonijka przegubu - 6 ribbed accordion rings)
  const bellowRibs: THREE.Mesh[] = [];
  const ribGeo = createBusRoundedGeometry(2.44, 2.25, 0.16, 0.12, 0.02);
  for (let i = 0; i < 6; i += 1) {
    const rib = new THREE.Mesh(ribGeo, bellowsMat);
    rib.position.set(0, 1.66, -0.35 + i * 0.14);
    bellowsGroup.add(rib);
    bellowRibs.push(rib);
  }

  // Section B (Articulated Trailer 7.4m: local z from +0.4m to +7.8m, centered at +4.1m)
  const trLower = new THREE.Mesh(createBusRoundedGeometry(2.52, 0.82, 7.4, 0.16, 0.04), redMat);
  trLower.position.set(0, 0.88, 4.1);
  const trMid = new THREE.Mesh(createBusRoundedGeometry(2.54, 0.36, 7.44, 0.1, 0.03), yellowMat);
  trMid.position.set(0, 1.44, 4.1);
  const trWin = new THREE.Mesh(createBusRoundedGeometry(2.5, 1.02, 7.3, 0.14, 0.03), darkWindowMat);
  trWin.position.set(0, 2.08, 4.1);
  const trCrown = new THREE.Mesh(createBusRoundedGeometry(2.46, 0.26, 7.35, 0.1, 0.03), yellowMat);
  trCrown.position.set(0, 2.71, 4.1);
  trailerPivotGroup.add(trLower, trMid, trWin, trCrown);

  // 4 Doors (D1 & D2 in Section A; D3 & D4 in Trailer Section B)
  const doorGeo = createBusRoundedGeometry(0.08, 2.02, 1.22, 0.03, 0.01);
  const door1Mesh = new THREE.Mesh(doorGeo, doorMat);
  door1Mesh.position.set(1.26, 1.46, -4.25);
  const door2Mesh = new THREE.Mesh(doorGeo, doorMat);
  door2Mesh.position.set(1.26, 1.46, -0.45);
  bodyGroup.add(door1Mesh, door2Mesh);

  const door3Mesh = new THREE.Mesh(doorGeo, doorMat);
  door3Mesh.position.set(1.26, 1.46, 2.15);
  const door4Mesh = new THREE.Mesh(doorGeo, doorMat);
  door4Mesh.position.set(1.26, 1.46, 6.05);
  trailerPivotGroup.add(door3Mesh, door4Mesh);

  // 3 Axles (6 Sculpted Wheels: Front steerable at z=-3.2, Middle at z=+2.8, Trailer drive axle at local z=+4.6)
  const tireMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.82 }),
    'material',
    'u18-tire',
  );
  const wheelGeo = registerBusVram(new THREE.CylinderGeometry(0.48, 0.48, 0.32, 20), 'geometry', 'u18-wheel');
  wheelGeo.rotateZ(Math.PI * 0.5);

  const frontLeftPivot = new THREE.Group();
  frontLeftPivot.position.set(-1.12, 0.48, -3.2);
  const frontRightPivot = new THREE.Group();
  frontRightPivot.position.set(1.12, 0.48, -3.2);
  const flWheel = new THREE.Mesh(wheelGeo, tireMat);
  const frWheel = new THREE.Mesh(wheelGeo, tireMat);
  frontLeftPivot.add(flWheel);
  frontRightPivot.add(frWheel);

  const mlWheel = new THREE.Mesh(wheelGeo, tireMat);
  mlWheel.position.set(-1.12, 0.48, 2.8);
  const mrWheel = new THREE.Mesh(wheelGeo, tireMat);
  mrWheel.position.set(1.12, 0.48, 2.8);
  root.add(frontLeftPivot, frontRightPivot, mlWheel, mrWheel);

  const rlWheel = new THREE.Mesh(wheelGeo, tireMat);
  rlWheel.position.set(-1.12, 0.48, 4.6);
  const rrWheel = new THREE.Mesh(wheelGeo, tireMat);
  rrWheel.position.set(1.12, 0.48, 4.6);
  trailerPivotGroup.add(rlWheel, rrWheel);

  const shadowMat = registerBusVram(
    new THREE.MeshBasicMaterial({ color: 0x05070a, transparent: true, opacity: 0.44, depthWrite: false }),
    'material',
    'u18-contact-shadow-mat',
  );
  const frontShadowGeo = registerBusVram(new THREE.PlaneGeometry(2.85, 10.4), 'geometry', 'u18-shadow-a');
  frontShadowGeo.rotateX(-Math.PI * 0.5);
  const frontShadow = new THREE.Mesh(frontShadowGeo, shadowMat);
  frontShadow.position.set(0, 0.045, -0.8);
  bodyGroup.add(frontShadow);

  const trShadowGeo = registerBusVram(new THREE.PlaneGeometry(2.85, 7.6), 'geometry', 'u18-shadow-b');
  trShadowGeo.rotateX(-Math.PI * 0.5);
  const trShadow = new THREE.Mesh(trShadowGeo, shadowMat);
  trShadow.position.set(0, 0.045, 4.1);
  trailerPivotGroup.add(trShadow);

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj !== windshield && obj !== frontShadow && obj !== trShadow) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return {
    root,
    bodyGroup,
    update(snapshot: IBusSimulationSnapshot, _elapsedSec: number): void {
      root.position.set(snapshot.worldX, snapshot.worldY, snapshot.worldZ);
      root.rotation.set(snapshot.busPitchRad, snapshot.busYawRad, 0, 'YXZ');
      bodyGroup.visible =
        snapshot.phase === 'title' || (snapshot.cameraMode !== 'cab' && snapshot.cameraMode !== 'passenger');
      bodyGroup.rotation.z = -snapshot.busRollRad;

      frontLed.material =
        snapshot.selectedLine === 'N37' ? ledN37Mat : snapshot.selectedLine === '179' ? led179Mat : led175Mat;

      const artRad = -THREE.MathUtils.degToRad(snapshot.articulationAngleDeg);
      trailerPivotGroup.rotation.y = artRad;
      trailerPivotGroup.rotation.z = -snapshot.busRollRad;

      for (let i = 0; i < bellowRibs.length; i += 1) {
        const frac = (i + 1) / (bellowRibs.length + 1);
        bellowRibs[i].rotation.y = artRad * frac;
        bellowRibs[i].position.x = -Math.sin(artRad * frac) * (i * 0.08);
      }

      frontLeftPivot.rotation.y = -snapshot.frontWheelAngleRad;
      frontRightPivot.rotation.y = -snapshot.frontWheelAngleRad;
      for (const w of [flWheel, frWheel, mlWheel, mrWheel, rlWheel, rrWheel]) {
        w.rotation.x = -snapshot.wheelRotationRad;
      }

      door1Mesh.position.x = 1.26 + (snapshot.doors.door1Ratio > 0.05 ? 0.08 : 0);
      door1Mesh.position.z = -4.25 + snapshot.doors.door1Ratio * 0.58;
      door2Mesh.position.x = 1.26 + (snapshot.doors.door2Ratio > 0.05 ? 0.08 : 0);
      door2Mesh.position.z = -0.45 + snapshot.doors.door2Ratio * 0.58;
      door3Mesh.position.x = 1.26 + (snapshot.doors.door3Ratio > 0.05 ? 0.08 : 0);
      door3Mesh.position.z = 2.15 + snapshot.doors.door3Ratio * 0.58;
      door4Mesh.position.x = 1.26 + (snapshot.doors.door4Ratio > 0.05 ? 0.08 : 0);
      door4Mesh.position.z = 6.05 + snapshot.doors.door4Ratio * 0.58;
    },
  };
}
