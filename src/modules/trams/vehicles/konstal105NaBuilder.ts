import * as THREE from 'three';
import {
  createSharedCockpitVinylPbr,
  createSurfaceCabInterior,
  createWindshieldRainOverlay,
} from '../../../core';
import type { ITramSimulationSnapshot } from '../physics/tramPhysicsTypes';
import type { ICabInteractiveControl, IPesaSwingCabRig, TramCabControlId } from './pesaSwingCabBuilder';
import {
  createLedDestinationTexture,
  createRoundedPanelGeometry,
  createSparkSpriteTexture,
  registerTramVram,
} from './tramVehicleAssets';

export interface IKonstal105NaExteriorRig {
  readonly root: THREE.Group;
  update(snapshot: ITramSimulationSnapshot, elapsedSec: number): void;
}

export type IKonstal105NaCabRig = IPesaSwingCabRig;

function createKonstalAnalogPanelTexture(): {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D | null;
  readonly tex: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const tex = registerTramVram(new THREE.CanvasTexture(canvas), 'texture', 'konstal-analog-tex');
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, tex };
}

function paintKonstalAnalogCluster(ctx: CanvasRenderingContext2D, snap: ITramSimulationSnapshot): void {
  ctx.fillStyle = '#14171c';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 248);

  const drawDial = (cx: number, cy: number, r: number, val01: number, label: string, unit: string) => {
    ctx.fillStyle = '#0c0f14';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.strokeStyle = '#d1d5db';
    ctx.lineWidth = 1.8;
    for (let i = 0; i <= 8; i += 1) {
      const a = Math.PI * 0.78 + (i / 8) * Math.PI * 1.44;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12));
      ctx.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
      ctx.stroke();
    }

    const ang = Math.PI * 0.78 + Math.max(0, Math.min(1, val01)) * Math.PI * 1.44;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * (r - 12), cy + Math.sin(ang) * (r - 12));
    ctx.stroke();

    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + 28);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px monospace';
    ctx.fillText(unit, cx, cy + 44);
  };

  drawDial(104, 128, 72, snap.speedKmh / 70, `${Math.round(snap.speedKmh)}`, 'KM/H');
  drawDial(266, 128, 72, snap.lineVoltageV / 750, `${Math.round(snap.lineVoltageV)}V`, 'SIEĆ 600V');
  drawDial(418, 92, 50, Math.abs(snap.tractionCurrentA) / 400, `${Math.round(snap.tractionCurrentA)}A`, 'ROZRUCH');

  // Classic indicator warning lamps
  const lamps = [
    { txt: 'BAT', on: snap.batteryConverterOn, col: '#22c55e' },
    { txt: 'WS', on: snap.wsBreakerTripped, col: '#ef4444' },
    { txt: 'DRZ', on: snap.doorState !== 'closed', col: '#22c55e' },
    { txt: 'PIAS', on: snap.sandingActive || snap.wheelSlipActive, col: '#f59e0b' },
    { txt: 'SZYN', on: snap.trackBrakeActive || snap.czuwakAlertActive, col: '#ef4444' },
  ];
  lamps.forEach((l, idx) => {
    const lx = 342 + idx * 32;
    ctx.fillStyle = l.on ? l.col : '#1f2937';
    ctx.fillRect(lx, 174, 28, 22);
    ctx.fillStyle = l.on ? '#090d16' : '#64748b';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(l.txt, lx + 14, 189);
  });

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`ROZRUSZNIK: ${snap.contactorNotchStep} · LINIA ${snap.selectedLine} · ${snap.wheelSlipActive ? 'POŚLIZG!' : 'OK'}`, 22, 238);
}

function buildKonstalMirrorPod(
  side: -1 | 1,
  targetTex: THREE.Texture,
  shellMat: THREE.MeshStandardMaterial,
  armMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();
  const px = side * 1.07;
  const mx = side * 0.94;
  const my = 1.98;
  const mz = -2.38;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(px, my + 0.10, -2.40),
    new THREE.Vector3(px - side * 0.04, my + 0.11, -2.40),
    new THREE.Vector3(mx, my + 0.08, mz - 0.02),
  ]);
  const curveLow = new THREE.CatmullRomCurve3([
    new THREE.Vector3(px, my - 0.12, -2.38),
    new THREE.Vector3(px - side * 0.04, my - 0.13, -2.38),
    new THREE.Vector3(mx, my - 0.10, mz - 0.02),
  ]);
  g.add(
    new THREE.Mesh(registerTramVram(new THREE.TubeGeometry(curve, 8, 0.01, 8, false), 'geometry', `k105-marm-u-${side}`), armMat),
    new THREE.Mesh(registerTramVram(new THREE.TubeGeometry(curveLow, 8, 0.01, 8, false), 'geometry', `k105-marm-l-${side}`), armMat),
  );
  const pod = new THREE.Group();
  pod.position.set(mx, my, mz);
  pod.rotation.y = side === -1 ? 0.34 : -0.34;
  const shell = new THREE.Mesh(createRoundedPanelGeometry(0.22, 0.34, 0.055, 0.032, 0.01), shellMat);
  shell.position.z = -0.02;
  const glass = new THREE.Mesh(
    registerTramVram(new THREE.PlaneGeometry(0.185, 0.30), 'geometry', `k105-mgl-${side}`),
    registerTramVram(new THREE.MeshBasicMaterial({ map: targetTex }), 'material', `k105-mmat-${side}`),
  );
  glass.position.z = 0.012;
  pod.add(shell, glass);
  g.add(pod);
  return g;
}

/**
 * Builds the 2-car Warsaw Konstal 105Na ("Stopiątka") exterior consist with shadows
 * and grounded under-chassis contact shadows.
 */
export function createKonstal105NaExteriorRig(): IKonstal105NaExteriorRig {
  const root = new THREE.Group();

  const redMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.18 }),
    'material',
    '105na-red',
  );
  const creamYellowMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.44, metalness: 0.14 }),
    'material',
    '105na-yellow',
  );
  const roofGrayMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.2 }),
    'material',
    '105na-roof',
  );
  const darkMetalMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.7 }),
    'material',
    '105na-metal',
  );
  const glassMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.10,
      roughness: 0.08,
      envMapIntensity: 0.06,
      depthWrite: false,
    }),
    'material',
    '105na-glass',
  );
  const windowBandMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.18, metalness: 0.5 }),
    'material',
    '105na-winband',
  );
  const routeBoardMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      map: createLedDestinationTexture('17  RONDO ONZ'),
      emissive: 0xf59e0b,
      emissiveIntensity: 0.55,
    }),
    'material',
    '105na-board',
  );
  const headLampMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfde047, emissiveIntensity: 1.5 }),
    'material',
    '105na-lamp',
  );
  const contactShadowMat = registerTramVram(
    new THREE.MeshBasicMaterial({
      color: 0x05070b,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
    'material',
    '105na-contact-shadow',
  );

  const carGroups: THREE.Group[] = [];
  const allFoldingDoorLeaves: THREE.Mesh[] = [];
  const wheelGeo = registerTramVram(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 14), 'geometry', '105na-wheel');
  wheelGeo.rotateZ(Math.PI * 0.5);
  const lampGeo = registerTramVram(new THREE.CylinderGeometry(0.11, 0.12, 0.08, 16), 'geometry', '105na-lamp-geo');
  lampGeo.rotateX(Math.PI * 0.5);
  const shadowPlaneGeo = registerTramVram(new THREE.PlaneGeometry(2.75, 13.4), 'geometry', '105na-cshadow-geo');
  shadowPlaneGeo.rotateX(-Math.PI * 0.5);

  let pantoLower!: THREE.Mesh;
  let pantoUpper!: THREE.Mesh;
  let pantoHead!: THREE.Mesh;
  let arcSprite!: THREE.Sprite;

  for (let carIdx = 0; carIdx < 2; carIdx += 1) {
    const car = new THREE.Group();
    const len = 13.1;

    const cShadow = new THREE.Mesh(shadowPlaneGeo, contactShadowMat);
    cShadow.position.y = 0.04;
    car.add(cShadow);

    const redBody = new THREE.Mesh(createRoundedPanelGeometry(2.38, 0.96, len, 0.08, 0.025), redMat);
    redBody.position.y = 1.04;
    const yellowWindowBelt = new THREE.Mesh(createRoundedPanelGeometry(2.36, 1.08, len - 0.06, 0.08, 0.02), creamYellowMat);
    yellowWindowBelt.position.y = 2.04;
    const sideGlass = new THREE.Mesh(createRoundedPanelGeometry(2.4, 0.88, len - 1.2, 0.05, 0.015), windowBandMat);
    sideGlass.position.y = 2.04;
    const roof = new THREE.Mesh(createRoundedPanelGeometry(2.26, 0.34, len - 0.14, 0.14, 0.03), roofGrayMat);
    roof.position.y = 2.74;

    const frontGlass = new THREE.Mesh(createRoundedPanelGeometry(2.04, 1.02, 0.04, 0.06, 0.01), glassMat);
    frontGlass.position.set(0, 2.06, -len * 0.5 - 0.04);
    const routeBox = new THREE.Mesh(createRoundedPanelGeometry(1.1, 0.24, 0.14, 0.03, 0.01), routeBoardMat);
    routeBox.position.set(0, 2.74, -len * 0.5 - 0.08);
    car.add(redBody, yellowWindowBelt, sideGlass, roof, frontGlass, routeBox);

    if (carIdx === 0) {
      for (const lx of [-0.72, 0.72] as const) {
        const lamp = new THREE.Mesh(lampGeo, headLampMat);
        lamp.position.set(lx, 0.92, -len * 0.5 - 0.04);
        car.add(lamp);
      }
      const pantoGroup = new THREE.Group();
      pantoGroup.position.set(0, 2.94, -3.2);
      const base = new THREE.Mesh(createRoundedPanelGeometry(1.05, 0.14, 1.2, 0.04, 0.01), redMat);
      const armGeo = registerTramVram(new THREE.CylinderGeometry(0.03, 0.034, 1.45, 10), 'geometry', '105-panto-arm');
      pantoLower = new THREE.Mesh(armGeo, redMat);
      pantoLower.position.set(0, 0.5, -0.15);
      pantoUpper = new THREE.Mesh(armGeo, darkMetalMat);
      pantoUpper.position.set(0, 1.05, 0.05);
      pantoHead = new THREE.Mesh(createRoundedPanelGeometry(1.48, 0.06, 0.24, 0.02, 0.01), darkMetalMat);
      pantoHead.position.set(0, 1.55, 0);
      const sparkMat = registerTramVram(
        new THREE.SpriteMaterial({
          map: createSparkSpriteTexture(),
          color: 0x93c5fd,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
        'material',
        '105-spark-mat',
      );
      arcSprite = new THREE.Sprite(sparkMat);
      arcSprite.scale.set(1.3, 1.3, 1);
      arcSprite.position.set(0, 1.62, 0);
      pantoGroup.add(base, pantoLower, pantoUpper, pantoHead, arcSprite);
      car.add(pantoGroup);
    }

    const leafGeo = createRoundedPanelGeometry(0.06, 1.98, 0.34, 0.02, 0.008);
    for (const dz of [-4.6, -1.5, 1.5, 4.6]) {
      for (const leafOff of [-0.18, 0.18]) {
        const leaf = new THREE.Mesh(leafGeo, creamYellowMat);
        leaf.position.set(1.2, 1.48, dz + leafOff);
        leaf.userData.baseZ = dz + leafOff;
        leaf.userData.leafSign = Math.sign(leafOff);
        car.add(leaf);
        allFoldingDoorLeaves.push(leaf);
      }
    }

    for (const bz of [-3.6, 3.6]) {
      for (const wz of [-0.9, 0.9]) {
        for (const wx of [-0.72, 0.72]) {
          const w = new THREE.Mesh(wheelGeo, darkMetalMat);
          w.position.set(wx, 0.34, bz + wz);
          car.add(w);
        }
      }
    }

    car.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o !== cShadow) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });

    root.add(car);
    carGroups.push(car);
  }

  return {
    root,
    update(snapshot: ITramSimulationSnapshot): void {
      const poses = snapshot.articulatedSections;
      if (poses.length < 4) return;
      carGroups[0].visible =
        snapshot.phase === 'title' || (snapshot.cameraMode !== 'cab' && snapshot.cameraMode !== 'passenger');

      const p0 = poses[0];
      const p1 = poses[1];
      carGroups[0].position.set((p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5, (p0.z + p1.z) * 0.5);
      carGroups[0].rotation.set(p0.pitchRad, p0.yawRad, 0, 'YXZ');

      const p2 = poses[2];
      const p3 = poses[3];
      carGroups[1].position.set((p2.x + p3.x) * 0.5, (p2.y + p3.y) * 0.5, (p2.z + p3.z) * 0.5);
      carGroups[1].rotation.set(p2.pitchRad, p2.yawRad, 0, 'YXZ');

      for (const leaf of allFoldingDoorLeaves) {
        const sign = leaf.userData.leafSign as number;
        leaf.rotation.y = sign * snapshot.doorOpenRatio * 1.15;
        leaf.position.x = 1.2 + snapshot.doorOpenRatio * 0.14;
      }

      const lift = Math.max(0, Math.min(1, (snapshot.pantographHeightM - 3.68) / 1.72));
      pantoLower.rotation.x = 1.2 - lift * 0.6;
      pantoUpper.rotation.x = -1.15 + lift * 0.58;
      pantoHead.position.y = 0.58 + lift * 1.16;
      (arcSprite.material as THREE.SpriteMaterial).opacity = snapshot.arcFlashIntensity;
    },
  };
}

/**
 * Remastered 2026 classic Konstal 105Na ("Stopiątka") 3D cab with textured dark steel/vinyl desk,
 * authentic analog gauges, low-profile industrial metal toggle switches, sculpted pedal/controller
 * indicators, horizontally-parked wipers, live retro mirrors, passenger saloon behind driver,
 * and dashboard `.GLB` gadget anchor.
 */
export function createKonstal105NaCabRig(): IKonstal105NaCabRig {
  const group = new THREE.Group();
  const interactiveControls: ICabInteractiveControl[] = [];

  const vinylPbr = createSharedCockpitVinylPbr('trams', 'k105-cab', 4);
  const deskMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0xb0b8c2,
      map: vinylPbr.albedo,
      roughnessMap: vinylPbr.roughnessMap,
      bumpMap: vinylPbr.bumpMap,
      bumpScale: 0.007,
      roughness: 0.88,
      metalness: 0.22,
    }),
    'material',
    '105-desk-pbr',
  );
  const bezelMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x12151a, roughness: 0.56, metalness: 0.28 }),
    'material',
    '105-bezel',
  );
  const switchCapMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.52, metalness: 0.22 }),
    'material',
    '105-sw-cap',
  );
  const chromeMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.84 }),
    'material',
    '105-chrome',
  );
  const redMushroomMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.38, metalness: 0.16 }),
    'material',
    '105-mush-red',
  );
  const yellowRingMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.48, metalness: 0.2 }),
    'material',
    '105-mush-ring',
  );
  const clearGlassMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.07,
      roughness: 0.05,
      envMapIntensity: 0.06,
      depthWrite: false,
    }),
    'material',
    '105-cab-glass',
  );
  const sunvisorMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0x0b0f14,
      transparent: true,
      opacity: 0.34,
      roughness: 0.26,
      depthWrite: false,
    }),
    'material',
    '105-sunvisor',
  );

  // 1. Classic Angled Konstal Steel Console + Recessed Switch Plate
  const mainDesk = new THREE.Mesh(createRoundedPanelGeometry(2.06, 0.28, 0.68, 0.06, 0.02), deskMat);
  mainDesk.position.set(0, 1.33, -2.14);
  mainDesk.rotation.x = 0.15;
  mainDesk.receiveShadow = true;
  group.add(mainDesk);

  const rightPlate = new THREE.Mesh(createRoundedPanelGeometry(0.42, 0.018, 0.34, 0.015, 0.005), bezelMat);
  rightPlate.position.set(0.56, 1.49, -2.02);
  rightPlate.rotation.set(0.15, -0.18, 0, 'YXZ');
  group.add(rightPlate);

  // 2. Classic Vertical A-Pillars + Upper Header + Narrow High Sunvisor + Crystal-Clear Glass
  const pillarGeo = registerTramVram(new THREE.CylinderGeometry(0.038, 0.044, 1.34, 12), 'geometry', '105-cab-pil');
  for (const side of [-1, 1] as const) {
    const pil = new THREE.Mesh(pillarGeo, bezelMat);
    pil.position.set(side * 1.07, 2.02, -2.38);
    group.add(pil);
  }
  const upperHeader = new THREE.Mesh(createRoundedPanelGeometry(2.18, 0.075, 0.09, 0.02, 0.006), bezelMat);
  upperHeader.position.set(0, 2.66, -2.44);
  group.add(upperHeader);

  const sunvisor = new THREE.Mesh(createRoundedPanelGeometry(0.84, 0.09, 0.012, 0.012, 0.003), sunvisorMat);
  sunvisor.position.set(0, 2.57, -2.41);
  sunvisor.rotation.x = 0.24;
  group.add(sunvisor);

  const windshield = new THREE.Mesh(createRoundedPanelGeometry(2.12, 1.24, 0.016, 0.04, 0.004), clearGlassMat);
  windshield.position.set(0, 2.04, -2.45);
  windshield.rotation.x = -0.06;
  windshield.renderOrder = 5;
  group.add(windshield);

  const rainOverlay = createWindshieldRainOverlay('trams', 'k105-cab', 2.06, 1.18);
  rainOverlay.mesh.position.set(0, 2.04, -2.435);
  rainOverlay.mesh.rotation.x = -0.06;
  group.add(rainOverlay.mesh);

  // Horizontally-parked twin retro wipers along lower gasket when off
  const wiperGeo = createRoundedPanelGeometry(0.014, 0.54, 0.012, 0.003, 0.002);
  const wiperL = new THREE.Group();
  wiperL.position.set(-0.54, 1.48, -2.42);
  const bladeL = new THREE.Mesh(wiperGeo, bezelMat);
  bladeL.position.y = 0.26;
  wiperL.add(bladeL);
  const wiperR = new THREE.Group();
  wiperR.position.set(0.54, 1.48, -2.42);
  const bladeR = new THREE.Mesh(wiperGeo, bezelMat);
  bladeR.position.y = 0.26;
  wiperR.add(bladeR);
  group.add(wiperL, wiperR);

  // 3. Sculpted Analog Instrument Hood & Round Gauges (Speed, 600V, Traction Amps, Contactor Notch)
  const analogHood = new THREE.Mesh(createRoundedPanelGeometry(0.60, 0.29, 0.10, 0.025, 0.008), deskMat);
  analogHood.position.set(0, 1.585, -2.23);
  analogHood.rotation.x = -0.22;
  group.add(analogHood);

  const analog = createKonstalAnalogPanelTexture();
  const analogMesh = new THREE.Mesh(
    registerTramVram(new THREE.PlaneGeometry(0.54, 0.245), 'geometry', '105-analog-geo'),
    registerTramVram(new THREE.MeshBasicMaterial({ map: analog.tex }), 'material', '105-analog-mat'),
  );
  analogMesh.position.set(0, 0, 0.062);
  analogHood.add(analogMesh);

  // 4. Classic Left-Side Reverser / Auxiliary Controller Lever (clickable/draggable)
  const leverPivot = new THREE.Group();
  leverPivot.position.set(-0.62, 1.48, -1.96);
  const leverBase = new THREE.Mesh(createRoundedPanelGeometry(0.11, 0.025, 0.24, 0.02, 0.006), bezelMat);
  const leverRod = new THREE.Mesh(
    registerTramVram(new THREE.CylinderGeometry(0.013, 0.016, 0.22, 10), 'geometry', '105-lever-rod'),
    chromeMat,
  );
  leverRod.position.y = 0.11;
  const leverKnob = new THREE.Mesh(
    registerTramVram(new THREE.SphereGeometry(0.032, 12, 10), 'geometry', '105-lever-knob'),
    switchCapMat,
  );
  leverKnob.position.y = 0.23;
  leverKnob.userData.tramControlId = 'controller_lever';
  leverPivot.add(leverBase, leverRod, leverKnob);
  group.add(leverPivot);
  interactiveControls.push({
    id: 'controller_lever',
    labelPl: 'Nastawnik / Pedały Rozrusznika 105Na [W/S]',
    labelEn: '105Na Contactor Controller [W/S]',
    mesh: leverKnob,
  });

  // 5. Low-Profile Classic Industrial Rocker & Toggle Switch Matrix (zero chunky cylinders!)
  const capGeo = createRoundedPanelGeometry(0.034, 0.008, 0.026, 0.004, 0.0015);
  const ledGeo = createRoundedPanelGeometry(0.020, 0.0022, 0.0042, 0.001, 0.0005);
  const ledMap: Record<string, THREE.MeshStandardMaterial> = {};

  const addSw = (
    id: TramCabControlId,
    labelPl: string,
    labelEn: string,
    ledHex: number,
    x: number,
    y: number,
    z: number,
  ) => {
    const root = new THREE.Group();
    root.position.set(x, y, z);
    root.rotation.set(0.15, -0.18, 0, 'YXZ');
    const cap = new THREE.Mesh(capGeo, switchCapMat);
    cap.userData.tramControlId = id;
    const ledMat = registerTramVram(
      new THREE.MeshStandardMaterial({ color: ledHex, emissive: ledHex, emissiveIntensity: 0.25, roughness: 0.3 }),
      'material',
      `105-led-${id}`,
    );
    const led = new THREE.Mesh(ledGeo, ledMat);
    led.position.set(0, 0.0042, -0.0065);
    led.userData.tramControlId = id;
    root.add(cap, led);
    group.add(root);
    ledMap[id] = ledMat;
    interactiveControls.push({ id, labelPl, labelEn, mesh: cap });
  };

  addSw('doors_toggle', 'Drzwi harmonijkowe [D]', 'Folding Doors [D]', 0x22c55e, 0.43, 1.505, -2.06);
  addSw('pantograph_toggle', 'Pantograf 600V [P]', 'Pantograph [P]', 0x38bdf8, 0.51, 1.505, -2.04);
  addSw('ws_breaker_btn', 'Wyłącznik Szybki WS [G]', 'WS Breaker [G]', 0xef4444, 0.59, 1.505, -2.02);
  addSw('turnout_switch', 'Zwrotnica [Z]', 'Turnout [Z]', 0xf59e0b, 0.67, 1.505, -2.00);

  addSw('tram_bell', 'Dzwonek 105Na [H/B]', '105Na Bell [H/B]', 0xfef08a, 0.43, 1.498, -1.96);
  addSw('sanding_btn', 'Piasecznica [X]', 'Sanding [X]', 0xfbbf24, 0.51, 1.498, -1.94);
  addSw('wipers_btn', 'Wycieraczki [V]', 'Wipers [V]', 0x38bdf8, 0.59, 1.498, -1.92);
  addSw('defog_toggle', 'Nadmuch szyby [F]', 'Defogger [F]', 0x60a5fa, 0.67, 1.498, -1.90);

  // Left classic toggle switches for 24V Battery/Converter & Czuwak
  addSw('battery_btn', 'Bateria / Przetwornica [U]', '24V Battery / Converter [U]', 0x22c55e, -0.44, 1.498, -2.02);
  addSw('czuwak_btn', 'Czuwak [Y]', 'Vigilance Czuwak [Y]', 0xf59e0b, -0.44, 1.492, -1.93);

  // Classic Konstal 105Na 3-Pedal Floor Assembly (Czuwak / Hamulec / Jazda)
  const pedalBox = new THREE.Mesh(createRoundedPanelGeometry(0.68, 0.08, 0.34, 0.02, 0.006), bezelMat);
  pedalBox.position.set(0, 0.56, -2.08);
  group.add(pedalBox);
  const pedalGeo = createRoundedPanelGeometry(0.11, 0.024, 0.24, 0.012, 0.004);
  const pedalCzuwak = new THREE.Mesh(pedalGeo, chromeMat);
  pedalCzuwak.position.set(-0.21, 0.62, -2.06);
  pedalCzuwak.rotation.x = 0.28;
  const pedalBrake = new THREE.Mesh(pedalGeo, redMushroomMat);
  pedalBrake.position.set(0.0, 0.62, -2.06);
  pedalBrake.rotation.x = 0.28;
  const pedalTraction = new THREE.Mesh(pedalGeo, switchCapMat);
  pedalTraction.position.set(0.21, 0.62, -2.06);
  pedalTraction.rotation.x = 0.28;
  group.add(pedalCzuwak, pedalBrake, pedalTraction);

  // Red Emergency Track Brake Mushroom
  const mushGroup = new THREE.Group();
  mushGroup.position.set(0.34, 1.505, -1.92);
  const mushCollar = new THREE.Mesh(
    registerTramVram(new THREE.CylinderGeometry(0.036, 0.04, 0.014, 16), 'geometry', '105-mush-collar'),
    yellowRingMat,
  );
  const mushHead = new THREE.Mesh(
    registerTramVram(new THREE.CylinderGeometry(0.028, 0.024, 0.022, 16), 'geometry', '105-mush-head'),
    redMushroomMat,
  );
  mushHead.position.y = 0.018;
  mushHead.userData.tramControlId = 'track_brake_mushroom';
  mushGroup.add(mushCollar, mushHead);
  group.add(mushGroup);
  interactiveControls.push({
    id: 'track_brake_mushroom',
    labelPl: 'Grzybek Hamulca Szynowego (AWARYJNY)',
    labelEn: 'Emergency Track Brake',
    mesh: mushHead,
  });

  // 6. Live Retro Exterior Side Mirrors on Physical Curved Arms
  const leftMirrorTarget = registerTramVram(new THREE.WebGLRenderTarget(192, 128), 'renderTarget', 'k105-rt-l');
  const rightMirrorTarget = registerTramVram(new THREE.WebGLRenderTarget(192, 128), 'renderTarget', 'k105-rt-r');
  const leftMirrorCamera = new THREE.PerspectiveCamera(48, 1.45, 0.25, 220);
  const rightMirrorCamera = new THREE.PerspectiveCamera(48, 1.45, 0.25, 220);
  group.add(
    buildKonstalMirrorPod(-1, leftMirrorTarget.texture, bezelMat, chromeMat),
    buildKonstalMirrorPod(1, rightMirrorTarget.texture, bezelMat, chromeMat),
  );

  // 7. Retro Warsaw 105Na Passenger Saloon Behind Driver
  const interior = createSurfaceCabInterior({
    moduleTag: 'trams',
    labelPrefix: 'k105',
    widthM: 2.2,
    floorY: 0.48,
    partitionZ: -0.78,
    saloonDepthM: 5.4,
    seatRows: 4,
    isRetro: true,
  });
  group.add(interior.group);

  // 8. Dashboard `.GLB` Gadget Anchor
  const gadgetAnchor = new THREE.Group();
  gadgetAnchor.name = 'konstal-cab-gadget-anchor';
  gadgetAnchor.position.set(0.45, 1.50, -2.26);
  group.add(gadgetAnchor);

  let lastPaintSec = -1;
  let lastLine = '';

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

      leverPivot.rotation.x = -snapshot.controllerNotch * 0.52;
      pedalTraction.rotation.x = 0.28 - Math.max(0, snapshot.controllerNotch) * 0.24;
      pedalBrake.rotation.x = 0.28 - Math.max(0, -snapshot.controllerNotch) * 0.24;
      pedalCzuwak.rotation.x = snapshot.czuwakAlertActive ? 0.34 : 0.14;

      const isWet = snapshot.weather === 'rain' || snapshot.weather === 'winter_ice';
      if (snapshot.wipersOn) {
        const sweep = 0.5 + 0.5 * Math.sin(elapsedSec * 4.9);
        wiperL.rotation.z = -1.44 + sweep * 1.55;
        wiperR.rotation.z = 1.44 - sweep * 1.55;
      } else {
        wiperL.rotation.z = -1.46;
        wiperR.rotation.z = 1.46;
      }
      rainOverlay.update(isWet, snapshot.wipersOn, elapsedSec);
      interior.setNightMode(snapshot.timeOfDay === 'night' || snapshot.timeOfDay === 'sunset');
      interior.setTicketValidated(snapshot.passengerMode.ticketValidated);
      interior.setStopRequested(snapshot.passengerMode.stopButtonPressed);

      const blink = Math.floor(elapsedSec * 3.4) % 2 === 0;
      ledMap.doors_toggle.emissiveIntensity = snapshot.doorState !== 'closed' ? 1.8 : 0.2;
      ledMap.pantograph_toggle.emissiveIntensity = snapshot.pantographUp ? 1.8 : 0.2;
      ledMap.ws_breaker_btn.emissiveIntensity = snapshot.wsBreakerTripped ? 2.2 : 0.2;
      ledMap.sanding_btn.emissiveIntensity = snapshot.sandingActive ? 2.0 : 0.2;
      ledMap.wipers_btn.emissiveIntensity = snapshot.wipersOn ? 1.8 : 0.2;
      ledMap.defog_toggle.emissiveIntensity = snapshot.cabinEnv.defoggerOn ? 1.8 : 0.2;
      ledMap.battery_btn.emissiveIntensity = snapshot.batteryConverterOn ? 1.9 : 0.15;
      ledMap.czuwak_btn.emissiveIntensity = snapshot.czuwakAlertActive && blink ? 2.4 : 0.22;

      const cosY = Math.cos(lead.yawRad);
      const sinY = Math.sin(lead.yawRad);
      const setMirCam = (cam: THREE.PerspectiveCamera, lx: number, lz: number, yawBias: number) => {
        cam.position.set(
          lead.x + cosY * lx + sinY * lz,
          lead.y + 2.04,
          lead.z - sinY * lx + cosY * lz,
        );
        cam.rotation.set(-0.04, lead.yawRad + Math.PI + yawBias, 0, 'YXZ');
      };
      setMirCam(leftMirrorCamera, -1.28, -2.35, -0.06);
      setMirCam(rightMirrorCamera, 1.28, -2.35, 0.06);

      if (analog.ctx && (snapshot.selectedLine !== lastLine || elapsedSec - lastPaintSec >= 0.12)) {
        lastPaintSec = elapsedSec;
        lastLine = snapshot.selectedLine;
        paintKonstalAnalogCluster(analog.ctx, snapshot);
        analog.tex.needsUpdate = true;
      }
    },
  };
}
