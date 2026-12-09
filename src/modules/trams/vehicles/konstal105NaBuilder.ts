import * as THREE from 'three';
import type { ITramSimulationSnapshot } from '../physics/tramPhysicsTypes';
import type { ITramCabInteractiveControl, TramCabControlId } from './pesaSwingCabBuilder';
import {
  createLedDestinationTexture,
  createRoundedPanelGeometry,
  registerTramVram,
} from './tramVehicleAssets';

function createKonstal105NaLiveryTexture(maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f5c71a';
    ctx.fillRect(0, 0, 1024, 580);
    ctx.fillStyle = '#d61f2c';
    ctx.fillRect(0, 580, 1024, 360);
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 940, 1024, 84);
    // Large panoramic "aquarium" windows with thin cream/alu frames
    ctx.fillStyle = '#090e17';
    for (let x = 44; x < 960; x += 184) {
      ctx.beginPath();
      ctx.roundRect(x, 120, 152, 410, 10);
      ctx.fill();
    }
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 42px "JetBrains Mono", monospace';
    ctx.fillText('TW · R-3 MOKOTÓW · #1252+1251', 48, 665);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px "Chakra Petch", sans-serif';
    ctx.fillText('KONSTAL 105Na „STOPIĄTKA”', 540, 665);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return registerTramVram(tex, 'texture', 'konstal-105na-livery');
}

function paintAnalog105NaDialCanvas(ctx: CanvasRenderingContext2D, snap: ITramSimulationSnapshot): void {
  ctx.fillStyle = '#0c0a07';
  ctx.fillRect(0, 0, 512, 320);
  // Warm amber incandescent night backlight ring
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(160, 160, 122, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  for (let v = 0; v <= 80; v += 10) {
    const a = Math.PI * 0.78 + (v / 80) * Math.PI * 1.44;
    ctx.fillText(String(v), 160 + Math.cos(a) * 94, 166 + Math.sin(a) * 94);
  }
  const needleAngle = Math.PI * 0.78 + (Math.min(80, snap.speedKmh) / 80) * Math.PI * 1.44;
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(160, 160);
  ctx.lineTo(160 + Math.cos(needleAngle) * 102, 160 + Math.sin(needleAngle) * 102);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillText(`KONSTAL 105Na · LINIA ${snap.selectedLine}`, 300, 44);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 17px "JetBrains Mono", monospace';
  ctx.fillText(`STYCZNIK: ${snap.contactorNotchStep > 0 ? `+${snap.contactorNotchStep}` : snap.contactorNotchStep} / 7`, 300, 84);
  ctx.fillText(`NAPIĘCIE: ${snap.lineVoltageV} V DC`, 300, 116);
  ctx.fillText(`PRĄD: ${snap.tractionCurrentA} A`, 300, 148);
  ctx.fillStyle = snap.doorState === 'closed' ? '#34d399' : '#f87171';
  ctx.fillText(`HARMONIJKI: ${snap.doorState.toUpperCase()}`, 300, 184);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '15px "JetBrains Mono", monospace';
  ctx.fillText(`PRZYST.: ${snap.nextStop.namePl.slice(0, 16)}`, 300, 218);
  ctx.fillText(`DYSTANS: ${Math.max(0, Math.round(snap.distanceToNextStopM))} m`, 300, 244);
  ctx.fillStyle = snap.cabinEnv.cabinTempC >= 18 ? '#34d399' : '#fbbf24';
  ctx.fillText(`OGRZ.: ${snap.cabinEnv.cabinTempC.toFixed(1)}°C · SZYBA: ${snap.cabinEnv.defoggerOn ? 'ON' : 'OFF'}`, 300, 276);
}

export function createKonstal105NaExteriorRig(maxAnisotropy = 4) {
  const root = new THREE.Group();
  const liveryMat = registerTramVram(
    new THREE.MeshStandardMaterial({ map: createKonstal105NaLiveryTexture(maxAnisotropy), roughness: 0.36, metalness: 0.16 }),
    'material',
    '105na-body',
  );
  const darkMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55, metalness: 0.45 }),
    'material',
    '105na-trim',
  );
  const yellowDoorMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xf5c71a, roughness: 0.4, metalness: 0.18 }),
    'material',
    '105na-door',
  );
  const dest9Mat = registerTramVram(new THREE.MeshBasicMaterial({ map: createLedDestinationTexture('9  WIATRACZNA') }), 'material', '105-d9');
  const dest17Mat = registerTramVram(new THREE.MeshBasicMaterial({ map: createLedDestinationTexture('17 RONDO ONZ') }), 'material', '105-d17');

  const carGroups: THREE.Group[] = [];
  const accordionLeafPivots: THREE.Group[] = [];
  const boardMeshes: THREE.Mesh[] = [];
  const carHullGeo = createRoundedPanelGeometry(2.38, 2.72, 13.1, 0.16, 0.04);
  const roofBoxGeo = createRoundedPanelGeometry(1.75, 0.24, 11.4, 0.08, 0.02);
  const leafGeo = createRoundedPanelGeometry(0.05, 2.12, 0.34, 0.015, 0.005);

  for (let c = 0; c < 2; c += 1) {
    const carGrp = new THREE.Group();
    const hull = new THREE.Mesh(carHullGeo, liveryMat);
    hull.position.y = 1.68;
    const roofResistor = new THREE.Mesh(roofBoxGeo, darkMat);
    roofResistor.position.y = 3.12;
    const board = new THREE.Mesh(createRoundedPanelGeometry(1.25, 0.28, 0.06, 0.03, 0.01), dest9Mat);
    board.position.set(0, 2.74, -6.54);
    board.rotation.y = Math.PI;
    boardMeshes.push(board);
    carGrp.add(hull, roofResistor, board);

    // 4-leaf folding accordion doors (3 doorways along right side of each 105Na car)
    for (const dz of [-4.2, 0, 4.2]) {
      for (const side of [-1, 1] as const) {
        const pivot = new THREE.Group();
        pivot.position.set(1.20, 1.48, dz + side * 0.36);
        const leaf1 = new THREE.Mesh(leafGeo, yellowDoorMat);
        leaf1.position.z = -side * 0.16;
        pivot.add(leaf1);
        carGrp.add(pivot);
        accordionLeafPivots.push(pivot);
      }
    }
    root.add(carGrp);
    carGroups.push(carGrp);
  }

  // Inter-car coupler bar & HV jumper cables attached to back of Car 1
  const couplerBar = new THREE.Mesh(
    registerTramVram(new THREE.CylinderGeometry(0.07, 0.07, 1.4, 10), 'geometry', '105na-coupler'),
    darkMat,
  );
  couplerBar.rotation.x = Math.PI * 0.5;
  couplerBar.position.set(0, 0.58, 6.9);
  carGroups[0].add(couplerBar);

  // Classic diamond pantograph on Car 1 roof
  const pantoGroup = new THREE.Group();
  pantoGroup.position.set(0, 3.22, -2.4);
  const pantoFrame = new THREE.Mesh(createRoundedPanelGeometry(1.3, 1.15, 1.3, 0.05, 0.015), darkMat);
  pantoFrame.position.y = 0.6;
  pantoGroup.add(pantoFrame);
  carGroups[0].add(pantoGroup);

  return {
    root,
    update(snapshot: ITramSimulationSnapshot): void {
      const poses = snapshot.articulatedSections;
      for (let c = 0; c < 2; c += 1) {
        const pose = poses[Math.min(c, poses.length - 1)];
        carGroups[c].position.set(pose.x, pose.y, pose.z);
        carGroups[c].rotation.set(pose.pitchRad, pose.yawRad, 0, 'YXZ');
        boardMeshes[c].material = snapshot.selectedLine === '17' ? dest17Mat : dest9Mat;
      }
      // Hide Car 1 exterior body when inside 105Na cab camera
      carGroups[0].visible = snapshot.phase === 'title' || snapshot.cameraMode !== 'cab';
      pantoGroup.scale.y = Math.max(0.25, (snapshot.pantographHeightM - 3.2) / 2.15);
      for (let i = 0; i < accordionLeafPivots.length; i += 1) {
        const dir = i % 2 === 0 ? 1 : -1;
        accordionLeafPivots[i].rotation.y = dir * snapshot.doorOpenRatio * 1.38;
      }
    },
  };
}

export function createKonstal105NaCabRig() {
  const group = new THREE.Group();
  const interactiveControls: ITramCabInteractiveControl[] = [];
  const deskMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0x1c222d, roughness: 0.65 }), 'material', '105-desk');
  const toggleMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 }), 'material', '105-toggle');
  const glassMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.08, roughness: 0.05, envMapIntensity: 0.06, depthWrite: false }),
    'material',
    '105-glass',
  );

  const desk = new THREE.Mesh(createRoundedPanelGeometry(2.12, 0.36, 0.68, 0.1, 0.03), deskMat);
  desk.position.set(0, 1.34, -2.46);
  desk.rotation.x = 0.22;
  const glass = new THREE.Mesh(createRoundedPanelGeometry(2.18, 1.28, 0.02, 0.06, 0.005), glassMat);
  glass.position.set(0, 2.02, -2.84);
  glass.rotation.x = -0.1;
  group.add(desk, glass);

  const dialCanvas = document.createElement('canvas');
  dialCanvas.width = 512;
  dialCanvas.height = 320;
  const dialCtx = dialCanvas.getContext('2d');
  const dialTex = registerTramVram(new THREE.CanvasTexture(dialCanvas), 'texture', '105-dial-tex');
  dialTex.colorSpace = THREE.SRGBColorSpace;
  const dialMesh = new THREE.Mesh(
    registerTramVram(new THREE.PlaneGeometry(0.48, 0.30), 'geometry', '105-dial-plane'),
    registerTramVram(new THREE.MeshBasicMaterial({ map: dialTex }), 'material', '105-dial-mat'),
  );
  dialMesh.position.set(-0.08, 1.56, -2.52);
  dialMesh.rotation.x = -0.35;
  group.add(dialMesh);

  const toggleSpecs: readonly [TramCabControlId, number, number][] = [
    ['controller_lever', -0.52, -2.35],
    ['tram_bell', -0.34, -2.38],
    ['doors_toggle', 0.28, -2.42],
    ['doors_permit', 0.36, -2.42],
    ['pantograph_toggle', 0.44, -2.42],
    ['ws_breaker_btn', 0.52, -2.42],
    ['turnout_switch', -0.24, -2.42],
    ['sanding_btn', -0.16, -2.42],
    ['hvac_toggle', 0.20, -2.42],
    ['defog_toggle', 0.59, -2.42],
    ['track_brake_mushroom', 0.12, -2.36],
  ];
  const swGeo = registerTramVram(new THREE.CylinderGeometry(0.022, 0.026, 0.07, 12), 'geometry', '105-hebel');
  for (const [id, x, z] of toggleSpecs) {
    const m = new THREE.Mesh(swGeo, toggleMat);
    m.position.set(x, 1.48, z);
    m.rotation.x = 0.35;
    m.userData.tramControlId = id;
    group.add(m);
    interactiveControls.push({ id, mesh: m, labelPl: id, labelEn: id });
  }

  let lastBucket = -1;
  return {
    group,
    interactiveControls,
    update(snapshot: ITramSimulationSnapshot, elapsedSec: number): void {
      const front = snapshot.articulatedSections[0];
      group.position.set(front.x, front.y, front.z);
      group.rotation.set(front.pitchRad, front.yawRad, 0, 'YXZ');
      const bucket = Math.floor(elapsedSec * 5);
      if (bucket !== lastBucket && dialCtx) {
        lastBucket = bucket;
        paintAnalog105NaDialCanvas(dialCtx, snapshot);
        dialTex.needsUpdate = true;
      }
    },
  };
}
