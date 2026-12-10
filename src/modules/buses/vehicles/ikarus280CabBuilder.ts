import * as THREE from 'three';
import {
  createSurfaceCabInterior,
  createWindshieldRainOverlay,
} from '../../../core';
import type { IBusSimulationSnapshot } from '../physics/busPhysicsTypes';
import { createCockpitVinylPbrTextures } from '../scene/warsawRoadAndTerrainTextures';
import {
  createBusRoundedGeometry,
  registerBusVram,
} from './busVehicleAssets';
import type { BusCabControlId, IBusCabInteractiveControl, ISolarisUrbinoCabRig } from './solarisUrbinoCabBuilder';

function paintIkarusAnalogCluster(
  ctx: CanvasRenderingContext2D,
  snap: IBusSimulationSnapshot,
  isNight: boolean,
): void {
  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#4b5563';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 248);

  const drawDial = (cx: number, cy: number, r: number, val01: number, label: string, maxText: string) => {
    ctx.fillStyle = isNight ? '#2a1c0c' : '#0f131a';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.strokeStyle = isNight ? '#fbbf24' : '#e5e7eb';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 10; i += 1) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12));
      ctx.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
      ctx.stroke();
    }

    ctx.fillStyle = isNight ? '#fcd34d' : '#cbd5e1';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + 28);
    ctx.font = 'bold 11px monospace';
    ctx.fillText(maxText, cx, cy + 44);

    const jitter = snap.engineRunning ? Math.sin(snap.elapsedSec * 28 + cx) * 0.015 : 0;
    const needleAng = Math.PI * 0.75 + Math.max(0, Math.min(1, val01)) * Math.PI * 1.5 + jitter;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(needleAng) * (r - 14), cy + Math.sin(needleAng) * (r - 14));
    ctx.stroke();

    ctx.fillStyle = '#d1d5db';
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
  };

  const spd01 = Math.abs(snap.speedKmh) / 80;
  const rpm01 = snap.engineRpm / 2500;
  const air01 = snap.airPressureBar / 12;

  drawDial(98, 124, 74, spd01, `${Math.abs(Math.round(snap.speedKmh))} km/h`, '0–80');
  drawDial(266, 124, 74, rpm01, `${Math.round(snap.engineRpm)} RPM`, `BIEG ${snap.ikarusGear ?? 1}`);
  drawDial(424, 90, 52, air01, `${snap.airPressureBar.toFixed(1)} BAR`, 'POWIETRZE');

  const lamps = [
    { label: 'ŁAD', on: !snap.engineRunning, col: '#ef4444' },
    { label: 'CIŚN', on: snap.airPressureBar < 8.4, col: '#ef4444' },
    { label: 'DRZWI', on: snap.doors.door1Open || snap.doors.door2Open || snap.doors.door3Open || snap.doors.door4Open, col: '#22c55e' },
    { label: 'KIER', on: snap.turnSignal !== 'off', col: '#f59e0b' },
  ];
  lamps.forEach((l, idx) => {
    const lx = 368 + idx * 34;
    ctx.fillStyle = l.on ? l.col : '#1f2937';
    ctx.fillRect(lx, 174, 28, 22);
    ctx.fillStyle = l.on ? '#090d16' : '#6b7280';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(l.label, lx + 14, 189);
  });
}

function buildRetroMirrorPod(
  side: -1 | 1,
  targetTex: THREE.Texture,
  shellMat: THREE.MeshStandardMaterial,
  armMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();
  const px = side * 1.10;
  const mx = side * (side === -1 ? 1.26 : 1.23);
  const my = side === -1 ? 1.98 : 2.0;
  const mz = side === -1 ? -5.34 : -5.30;

  const upperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(px, my + 0.14, -5.48),
    new THREE.Vector3(px + side * 0.11, my + 0.16, -5.42),
    new THREE.Vector3(mx, my + 0.13, mz - 0.02),
  ]);
  const lowerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(px, my - 0.12, -5.46),
    new THREE.Vector3(px + side * 0.10, my - 0.14, -5.40),
    new THREE.Vector3(mx, my - 0.12, mz - 0.02),
  ]);
  g.add(
    new THREE.Mesh(registerBusVram(new THREE.TubeGeometry(upperCurve, 8, 0.01, 8, false), 'geometry', `ik-arm-u-${side}`), armMat),
    new THREE.Mesh(registerBusVram(new THREE.TubeGeometry(lowerCurve, 8, 0.01, 8, false), 'geometry', `ik-arm-l-${side}`), armMat),
  );

  const pod = new THREE.Group();
  pod.position.set(mx, my, mz);
  pod.rotation.y = side === -1 ? 0.30 : -0.40;
  const shell = new THREE.Mesh(createBusRoundedGeometry(0.24, 0.36, 0.055, 0.032, 0.01), shellMat);
  shell.position.z = -0.02;
  const glass = new THREE.Mesh(
    registerBusVram(new THREE.PlaneGeometry(0.20, 0.32), 'geometry', `ik-mirror-face-${side}`),
    registerBusVram(new THREE.MeshBasicMaterial({ map: targetTex }), 'material', `ik-mirror-mat-${side}`),
  );
  glass.position.z = 0.012;
  pod.add(shell, glass);
  g.add(pod);
  return g;
}

/**
 * Builds the classic 1980s Ikarus 280 clickable 3D cab with wide flat bakelite steering wheel,
 * unobstructed analog round gauges with warm amber night glow, tall floor gear lever,
 * horizontally-parked wipers, sculpted retro side mirrors, and low-profile rocker/metal door switches.
 */
export function createIkarus280CabRig(): ISolarisUrbinoCabRig {
  const group = new THREE.Group();
  const interactiveControls: IBusCabInteractiveControl[] = [];

  const vinylPbr = createCockpitVinylPbrTextures('ikarus-cab', 4);
  const vinylDashMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: vinylPbr.albedo,
      roughnessMap: vinylPbr.roughnessMap,
      bumpMap: vinylPbr.bumpMap,
      bumpScale: 0.007,
      roughness: 0.9,
      metalness: 0.1,
    }),
    'material',
    'ikarus-cab-dash',
  );
  const bakeliteMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x111419, roughness: 0.42, metalness: 0.28 }),
    'material',
    'ikarus-bakelite',
  );
  const chromeMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.28, metalness: 0.82 }),
    'material',
    'ikarus-cab-chrome',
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
    'ikarus-cab-windshield',
  );

  // Retro curved dashboard + slim vertical windshield pillars & top header rail
  const deskMesh = new THREE.Mesh(createBusRoundedGeometry(2.14, 0.28, 0.68, 0.10, 0.025), vinylDashMat);
  deskMesh.position.set(0, 1.35, -5.22);
  deskMesh.rotation.x = 0.16;
  group.add(deskMesh);

  const pillarGeo = registerBusVram(new THREE.CylinderGeometry(0.04, 0.046, 1.46, 12), 'geometry', 'ikarus-cab-pil');
  for (const px of [-1.1, 0, 1.1] as const) {
    const pil = new THREE.Mesh(pillarGeo, bakeliteMat);
    pil.position.set(px, 2.04, -5.5);
    group.add(pil);
  }
  const topHeaderRail = new THREE.Mesh(createBusRoundedGeometry(2.24, 0.07, 0.08, 0.02, 0.006), bakeliteMat);
  topHeaderRail.position.set(0, 2.68, -5.54);
  group.add(topHeaderRail);

  const windshield = new THREE.Mesh(createBusRoundedGeometry(2.24, 1.24, 0.016, 0.05, 0.004), clearWindshieldMat);
  windshield.position.set(0, 2.06, -5.53);
  windshield.rotation.x = -0.05;
  windshield.renderOrder = 5;
  group.add(windshield);

  // Classic bottom-mounted wipers parked FLAT horizontally along lower gasket when off
  const wiperGeo = createBusRoundedGeometry(0.014, 0.56, 0.012, 0.003, 0.002);
  const wiperL = new THREE.Group();
  wiperL.position.set(-0.62, 1.48, -5.50);
  const bladeL = new THREE.Mesh(wiperGeo, bakeliteMat);
  bladeL.position.y = 0.27;
  wiperL.add(bladeL);
  const wiperR = new THREE.Group();
  wiperR.position.set(0.62, 1.48, -5.50);
  const bladeR = new THREE.Mesh(wiperGeo, bakeliteMat);
  bladeR.position.y = 0.27;
  wiperR.add(bladeR);
  group.add(wiperL, wiperR);

  // Iconic wide, nearly-horizontal Ikarus steering wheel lowered so analog dials are 100% unobstructed
  const steeringPivot = new THREE.Group();
  steeringPivot.position.set(-0.52, 1.38, -4.84);
  steeringPivot.rotation.x = -1.04;
  const rimGeo = registerBusVram(new THREE.TorusGeometry(0.235, 0.020, 12, 32), 'geometry', 'ikarus-steer-rim');
  const rimMesh = new THREE.Mesh(rimGeo, bakeliteMat);
  rimMesh.userData.busControlId = 'steering_wheel';
  const hubGeo = registerBusVram(new THREE.CylinderGeometry(0.056, 0.058, 0.032, 16), 'geometry', 'ikarus-steer-hub');
  hubGeo.rotateX(Math.PI * 0.5);
  const hubMesh = new THREE.Mesh(hubGeo, bakeliteMat);
  hubMesh.userData.busControlId = 'horn_btn';
  const spokeGeo = createBusRoundedGeometry(0.42, 0.024, 0.016, 0.006, 0.002);
  const spokeMesh = new THREE.Mesh(spokeGeo, bakeliteMat);
  steeringPivot.add(rimMesh, hubMesh, spokeMesh);
  group.add(steeringPivot);
  interactiveControls.push(
    { id: 'steering_wheel', labelPl: 'Kierownica Ikarusa 280 [A/D]', labelEn: 'Ikarus 280 Steering Wheel [A/D]', mesh: rimMesh },
    { id: 'horn_btn', labelPl: 'Klakson Ikarusa [Spacja / B]', labelEn: 'Ikarus Horn [Space / B]', mesh: hubMesh },
  );

  // Tall Floor-Mounted Gearshift Lever beside driver seat
  const shifterPivot = new THREE.Group();
  shifterPivot.position.set(-0.18, 1.12, -4.85);
  const rodGeo = registerBusVram(new THREE.CylinderGeometry(0.012, 0.014, 0.44, 10), 'geometry', 'ikarus-shift-rod');
  const rodMesh = new THREE.Mesh(rodGeo, chromeMat);
  rodMesh.position.y = 0.22;
  const knobGeo = registerBusVram(new THREE.SphereGeometry(0.034, 12, 10), 'geometry', 'ikarus-shift-knob');
  const knobMesh = new THREE.Mesh(knobGeo, bakeliteMat);
  knobMesh.position.y = 0.45;
  knobMesh.userData.busControlId = 'gear_up';
  shifterPivot.add(rodMesh, knobMesh);
  group.add(shifterPivot);
  interactiveControls.push({
    id: 'gear_up',
    labelPl: 'Dźwignia biegów 1–5 [Shift / Ctrl]',
    labelEn: '5-Speed Floor Shifter [Shift / Ctrl]',
    mesh: knobMesh,
  });

  // Analog Round Instrument Panel inside sculpted binnacle
  const clusterHood = new THREE.Mesh(createBusRoundedGeometry(0.52, 0.27, 0.14, 0.03, 0.01), vinylDashMat);
  clusterHood.position.set(-0.52, 1.62, -5.30);
  clusterHood.rotation.x = -0.2;
  group.add(clusterHood);

  const clusterCanvas = document.createElement('canvas');
  clusterCanvas.width = 512;
  clusterCanvas.height = 256;
  const clusterCtx = clusterCanvas.getContext('2d');
  const clusterTex = registerBusVram(new THREE.CanvasTexture(clusterCanvas), 'texture', 'ikarus-cluster-tex');
  clusterTex.colorSpace = THREE.SRGBColorSpace;
  const clusterScreen = new THREE.Mesh(
    registerBusVram(new THREE.PlaneGeometry(0.46, 0.23), 'geometry', 'ikarus-cluster-plane'),
    registerBusVram(new THREE.MeshBasicMaterial({ map: clusterTex }), 'material', 'ikarus-cluster-mat'),
  );
  clusterScreen.position.set(-0.52, 1.62, -5.22);
  clusterScreen.rotation.x = -0.20;
  group.add(clusterScreen);

  // Live mirrors inside sculpted retro black housings on curved steel arms
  const leftMirrorTarget = registerBusVram(new THREE.WebGLRenderTarget(192, 128), 'renderTarget', 'ikarus-rt-l');
  const rightMirrorTarget = registerBusVram(new THREE.WebGLRenderTarget(192, 128), 'renderTarget', 'ikarus-rt-r');
  const leftMirrorCamera = new THREE.PerspectiveCamera(42, 192 / 128, 0.3, 260);
  const rightMirrorCamera = new THREE.PerspectiveCamera(46, 192 / 128, 0.3, 260);

  group.add(
    buildRetroMirrorPod(-1, leftMirrorTarget.texture, bakeliteMat, chromeMat),
    buildRetroMirrorPod(1, rightMirrorTarget.texture, bakeliteMat, chromeMat),
  );

  // Low-profile Retro Rocker & Door Switches (dark graphite with thin LED indicators)
  const capGeo = createBusRoundedGeometry(0.025, 0.007, 0.028, 0.003, 0.0012);
  const ledGeo = createBusRoundedGeometry(0.014, 0.0018, 0.003, 0.0005, 0.0002);
  const swCapMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.52, metalness: 0.25 }), 'material', 'ik-sw-cap');
  const doorCapMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.42, metalness: 0.65 }), 'material', 'ik-door-cap');
  const hazardMat = registerBusVram(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.48, metalness: 0.15 }), 'material', 'ik-haz-cap');

  const makeRetroSwitch = (
    id: BusCabControlId,
    labelPl: string,
    labelEn: string,
    ledHex: number,
    x: number,
    y: number,
    z: number,
    capM: THREE.MeshStandardMaterial = swCapMat,
  ) => {
    const swGroup = new THREE.Group();
    swGroup.position.set(x, y, z);
    swGroup.rotation.x = 0.3;
    const cap = new THREE.Mesh(capGeo, capM);
    cap.userData.busControlId = id;
    const led = new THREE.Mesh(
      ledGeo,
      registerBusVram(new THREE.MeshStandardMaterial({ color: ledHex, emissive: ledHex, emissiveIntensity: 0.35 }), 'material', `ik-led-${id}`),
    );
    led.position.set(0, 0.004, -0.007);
    led.userData.busControlId = id;
    swGroup.add(cap, led);
    group.add(swGroup);
    interactiveControls.push({ id, labelPl, labelEn, mesh: cap });
  };

  makeRetroSwitch('engine_start_btn', 'Rozrusznik Rába-MAN [G]', 'Rába-MAN Starter [G]', 0x16a34a, -0.88, 1.48, -5.12);
  makeRetroSwitch('door_1', 'Drzwi 1 Harmonijkowe', 'Door 1 Folding', 0x34d399, 0.14, 1.48, -5.1, doorCapMat);
  makeRetroSwitch('door_2', 'Drzwi 2 Harmonijkowe', 'Door 2 Folding', 0x34d399, 0.21, 1.48, -5.1, doorCapMat);
  makeRetroSwitch('door_3', 'Drzwi 3 Harmonijkowe', 'Door 3 Folding', 0x34d399, 0.28, 1.48, -5.1, doorCapMat);
  makeRetroSwitch('door_4', 'Drzwi 4 Harmonijkowe', 'Door 4 Folding', 0x34d399, 0.35, 1.48, -5.1, doorCapMat);
  makeRetroSwitch('wipers_btn', 'Wycieraczki [V]', 'Wipers [V]', 0x94a3b8, -0.24, 1.49, -5.14);
  makeRetroSwitch('defog_toggle', 'Nadmuch na szybę [F]', 'Defogger Blower [F]', 0x38bdf8, -0.32, 1.49, -5.14);
  makeRetroSwitch('turn_left', 'Kierunkowskaz L [Q]', 'Left Turn [Q]', 0xf59e0b, -0.82, 1.50, -5.16);
  makeRetroSwitch('turn_right', 'Kierunkowskaz P [E]', 'Right Turn [E]', 0xf59e0b, -0.76, 1.50, -5.16);
  makeRetroSwitch('hazard_btn', 'Światła awaryjne', 'Hazard Lights', 0xef4444, -0.70, 1.50, -5.16, hazardMat);

  // Retro 1980s Warsaw Ikarus passenger saloon behind driver
  const interior = createSurfaceCabInterior({
    moduleTag: 'buses',
    labelPrefix: 'ikarus',
    widthM: 2.34,
    floorY: 0.56,
    partitionZ: -3.55,
    saloonDepthM: 5.8,
    seatRows: 4,
    isRetro: true,
  });
  group.add(interior.group);

  // Subtle windshield raindrop/streak overlay
  const rainOverlay = createWindshieldRainOverlay('buses', 'ikarus-cab', 2.16, 1.18);
  rainOverlay.mesh.position.set(0, 2.06, -5.505);
  rainOverlay.mesh.rotation.x = -0.05;
  group.add(rainOverlay.mesh);

  // Dashboard `.GLB` Gadget Anchor
  const gadgetAnchor = new THREE.Group();
  gadgetAnchor.name = 'ikarus-cab-gadget-anchor';
  gadgetAnchor.position.set(0.32, 1.50, -5.34);
  group.add(gadgetAnchor);

  let lastPaintBucket = -1;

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

      const g = snapshot.ikarusGear ?? 1;
      const leverPitch = g % 2 === 1 ? -0.18 : 0.18;
      const leverRoll = g <= 2 ? -0.14 : g <= 4 ? 0 : 0.14;
      shifterPivot.rotation.set(leverPitch, 0, leverRoll);

      if (snapshot.wipersOn) {
        const phase = (Math.sin(elapsedSec * 4.0) + 1) * 0.5;
        wiperL.rotation.z = -Math.PI * 0.48 + phase * 1.4;
        wiperR.rotation.z = Math.PI * 0.48 - phase * 1.4;
      } else {
        wiperL.rotation.z = -Math.PI * 0.485;
        wiperR.rotation.z = Math.PI * 0.485;
      }

      const cosY = Math.cos(snapshot.busYawRad);
      const sinY = Math.sin(snapshot.busYawRad);
      leftMirrorCamera.position.set(
        snapshot.worldX + cosY * -1.36 + sinY * -5.2,
        snapshot.worldY + 2.04,
        snapshot.worldZ - sinY * -1.36 + cosY * -5.2,
      );
      leftMirrorCamera.rotation.set(-0.07, snapshot.busYawRad + Math.PI - 0.14, 0, 'YXZ');
      rightMirrorCamera.position.set(
        snapshot.worldX + cosY * 1.42 + sinY * -5.1,
        snapshot.worldY + 2.04,
        snapshot.worldZ - sinY * 1.42 + cosY * -5.1,
      );
      rightMirrorCamera.rotation.set(-0.10, snapshot.busYawRad + Math.PI + 0.14, 0, 'YXZ');

      const bucket = Math.floor(elapsedSec * 8);
      if (bucket !== lastPaintBucket && clusterCtx) {
        lastPaintBucket = bucket;
        paintIkarusAnalogCluster(clusterCtx, snapshot, snapshot.timeOfDay === 'night');
        clusterTex.needsUpdate = true;
      }
    },
  };
}
