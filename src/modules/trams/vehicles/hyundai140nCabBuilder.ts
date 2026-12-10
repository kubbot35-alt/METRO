import * as THREE from 'three';
import type { ITramSimulationSnapshot } from '../physics/tramPhysicsTypes';
import type { ITramCabInteractiveControl, TramCabControlId } from './pesaSwingCabBuilder';
import { createRoundedPanelGeometry, registerTramVram } from './tramVehicleAssets';

export interface IHyundai140nCabRig {
  readonly group: THREE.Group;
  readonly interactiveControls: readonly ITramCabInteractiveControl[];
  update(snapshot: ITramSimulationSnapshot, elapsedSec: number): void;
}

function paintWarsolinoCenterLcd(ctx: CanvasRenderingContext2D, snap: ITramSimulationSnapshot): void {
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 248);

  const cabLabel = snap.activeCab ?? 'A';
  ctx.fillStyle = cabLabel === 'B' ? '#f59e0b' : '#10b981';
  ctx.fillRect(18, 16, 128, 42);
  ctx.fillStyle = '#090d16';
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`KABINA ${cabLabel}`, 82, 45);

  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'left';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(`LINIA ${snap.selectedLine} · WARSOLINO 140N`, 164, 43);

  // Speed + Radar Collision Assist indicator
  ctx.fillStyle = snap.collisionAssistWarning ? '#dc2626' : '#0f172a';
  ctx.fillRect(18, 72, 232, 92);
  ctx.strokeStyle = snap.collisionAssistWarning ? '#fca5a5' : '#334155';
  ctx.strokeRect(18, 72, 232, 92);
  ctx.fillStyle = snap.collisionAssistWarning ? '#ffffff' : '#38bdf8';
  ctx.font = 'bold 46px monospace';
  ctx.fillText(`${Math.round(snap.speedKmh)} km/h`, 32, 126);
  ctx.font = 'bold 14px monospace';
  ctx.fillStyle = snap.collisionAssistWarning ? '#fef08a' : '#94a3b8';
  ctx.fillText(
    snap.collisionAssistWarning ? '⚠ RADAR FCA: PRZESZKODA!' : `FCA RADAR: AKTYWNY · ${snap.lineVoltageV}V`,
    28,
    152,
  );

  // Left & Right Door Matrix
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(264, 72, 230, 92);
  ctx.strokeStyle = '#334155';
  ctx.strokeRect(264, 72, 230, 92);
  ctx.font = 'bold 18px monospace';
  ctx.fillStyle = snap.leftDoorsOpen ? '#34d399' : '#94a3b8';
  ctx.fillText(`DRZWI L: ${snap.leftDoorsOpen ? 'OTWARTE' : 'ZAMK.'}`, 278, 108);
  ctx.fillStyle = snap.rightDoorsOpen ? '#34d399' : '#94a3b8';
  ctx.fillText(`DRZWI P: ${snap.rightDoorsOpen ? 'OTWARTE' : 'ZAMK.'}`, 278, 144);

  // Bottom 5-section articulated consist schematic
  for (let i = 0; i < 5; i += 1) {
    const bx = 28 + i * 92;
    ctx.fillStyle = i === 0 ? '#f5c71a' : '#1e293b';
    ctx.fillRect(bx, 184, 80, 44);
    ctx.strokeStyle = '#64748b';
    ctx.strokeRect(bx, 184, 80, 44);
    ctx.fillStyle = i === 0 ? '#090d16' : '#cbd5e1';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`C${i + 1}`, bx + 40, 212);
  }
}

function paintWarsolinoNavLcd(ctx: CanvasRenderingContext2D, snap: ITramSimulationSnapshot): void {
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#f5c71a';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 248);

  ctx.fillStyle = '#f5c71a';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('WARSOLINO SI-C · NAWIGACJA', 24, 38);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(snap.nextStop.namePl.slice(0, 28), 24, 90);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(`DYSTANS: ${Math.max(0, Math.round(snap.distanceToNextStopM))} m`, 24, 130);

  ctx.fillStyle = '#10b981';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`REKUPERACJA: +${snap.ecoRegenKwh.toFixed(2)} kWh · ${snap.tractionCurrentA} A`, 24, 174);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 16px monospace';
  ctx.fillText(
    `KLIMA: ${snap.cabinEnv.cabinTempC.toFixed(1)}°C · KOMFORT: ${Math.round(snap.cabinEnv.passengerComfortPct)}%`,
    24,
    214,
  );
}

/**
 * Builds the modern minimalist 3D cockpit of the Hyundai Rotem 140N "Warsolino"
 * with panoramic windshield, 3 crisp LCD displays, FCA collision-assist readout,
 * bidirectional Cab A/B switch, and independent Left/Right door buttons.
 *
 * @returns Clickable 3D Warsolino cab rig.
 */
export function createHyundai140nCabRig(): IHyundai140nCabRig {
  const group = new THREE.Group();
  const interactiveControls: ITramCabInteractiveControl[] = [];

  const deskMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.48, metalness: 0.35 }),
    'material',
    'warsolino-desk-mat',
  );
  const trimMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.55 }),
    'material',
    'warsolino-trim-mat',
  );
  const glassMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.07,
      roughness: 0.05,
      envMapIntensity: 0.06,
      depthWrite: false,
    }),
    'material',
    'warsolino-cab-glass',
  );

  // Minimalist curved dashboard
  const deskMesh = new THREE.Mesh(
    createRoundedPanelGeometry(1.94, 0.28, 0.74, 0.14, 0.04),
    deskMat,
  );
  deskMesh.position.set(0, 1.38, -2.54);
  deskMesh.rotation.x = 0.24;
  group.add(deskMesh);

  // Slim A-pillars & panoramic low-reflection windshield
  const pillarGeo = registerTramVram(new THREE.CylinderGeometry(0.036, 0.044, 1.44, 12), 'geometry', 'warsolino-pillar');
  for (const px of [-0.94, 0.94] as const) {
    const p = new THREE.Mesh(pillarGeo, trimMat);
    p.position.set(px, 2.02, -2.86);
    p.rotation.x = 0.22;
    group.add(p);
  }
  const windshield = new THREE.Mesh(
    createRoundedPanelGeometry(1.98, 1.34, 0.02, 0.1, 0.008),
    glassMat,
  );
  windshield.position.set(0, 2.04, -2.88);
  windshield.rotation.x = 0.22;
  windshield.renderOrder = 5;
  group.add(windshield);

  // Wipers
  const wiperGeo = createRoundedPanelGeometry(0.02, 0.66, 0.02, 0.005, 0.002);
  const wiperPivot = new THREE.Group();
  wiperPivot.position.set(0, 1.48, -2.84);
  const wiperBlade = new THREE.Mesh(wiperGeo, trimMat);
  wiperBlade.position.y = 0.34;
  wiperPivot.add(wiperBlade);
  group.add(wiperPivot);

  // Dual crisp LCD monitors
  const cCanvas = document.createElement('canvas');
  cCanvas.width = 512;
  cCanvas.height = 256;
  const cCtx = cCanvas.getContext('2d');
  const cTex = registerTramVram(new THREE.CanvasTexture(cCanvas), 'texture', 'warsolino-lcd-c');
  cTex.colorSpace = THREE.SRGBColorSpace;
  const centerLcd = new THREE.Mesh(
    registerTramVram(new THREE.PlaneGeometry(0.42, 0.21), 'geometry', 'warsolino-lcd-geo'),
    registerTramVram(new THREE.MeshBasicMaterial({ map: cTex }), 'material', 'warsolino-lcd-cmat'),
  );
  centerLcd.position.set(-0.18, 1.59, -2.54);
  centerLcd.rotation.x = -0.4;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = 512;
  rCanvas.height = 256;
  const rCtx = rCanvas.getContext('2d');
  const rTex = registerTramVram(new THREE.CanvasTexture(rCanvas), 'texture', 'warsolino-lcd-r');
  rTex.colorSpace = THREE.SRGBColorSpace;
  const rightLcd = new THREE.Mesh(
    registerTramVram(new THREE.PlaneGeometry(0.36, 0.18), 'geometry', 'warsolino-lcd-geo-r'),
    registerTramVram(new THREE.MeshBasicMaterial({ map: rTex }), 'material', 'warsolino-lcd-rmat'),
  );
  rightLcd.position.set(0.32, 1.59, -2.52);
  rightLcd.rotation.set(-0.4, -0.18, 0, 'YXZ');
  group.add(centerLcd, rightLcd);

  // Sleek left-hand traction joystick
  const leverPivot = new THREE.Group();
  leverPivot.position.set(-0.58, 1.48, -2.42);
  const leverShaft = new THREE.Mesh(
    registerTramVram(new THREE.CylinderGeometry(0.018, 0.022, 0.18, 12), 'geometry', 'warsolino-lever-shaft'),
    trimMat,
  );
  leverShaft.position.y = 0.09;
  const leverHandle = new THREE.Mesh(
    createRoundedPanelGeometry(0.085, 0.042, 0.09, 0.015, 0.005),
    registerTramVram(
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3, metalness: 0.35 }),
      'material',
      'warsolino-lever-handle',
    ),
  );
  leverHandle.position.y = 0.19;
  leverHandle.userData.tramControlId = 'controller_lever';
  leverPivot.add(leverShaft, leverHandle);
  group.add(leverPivot);
  interactiveControls.push({
    id: 'controller_lever',
    labelPl: 'Zadajnik jazdy Warsolino [W / S]',
    labelEn: 'Warsolino Traction Controller [W / S]',
    mesh: leverHandle,
  });

  const makeBtn = (
    id: TramCabControlId,
    labelPl: string,
    labelEn: string,
    colorHex: number,
    x: number,
    y: number,
    z: number,
  ) => {
    const mesh = new THREE.Mesh(
      registerTramVram(new THREE.CylinderGeometry(0.026, 0.03, 0.022, 14), 'geometry', `warsolino-btn-${id}`),
      registerTramVram(
        new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.32 }),
        'material',
        `warsolino-btnmat-${id}`,
      ),
    );
    mesh.position.set(x, y, z);
    mesh.rotation.x = 0.35;
    mesh.userData.tramControlId = id;
    group.add(mesh);
    interactiveControls.push({ id, labelPl, labelEn, mesh });
  };

  makeBtn('doors_left', 'Drzwi Lewe [[ ]', 'Left Doors [[ ]', 0x38bdf8, 0.44, 1.49, -2.38);
  makeBtn('doors_right', 'Drzwi Prawe [] ]', 'Right Doors [] ]', 0x10b981, 0.52, 1.49, -2.38);
  makeBtn('cab_switch', 'Zmień Kabinę A↔B [K]', 'Switch Cab A↔B [K]', 0xf59e0b, 0.62, 1.5, -2.42);
  makeBtn('tram_bell', 'Dzwonek [Spacja]', 'Tram Bell [Space]', 0xfbbf24, -0.42, 1.49, -2.36);
  makeBtn('pantograph_toggle', 'Pantograf 600V [P]', '600V Pantograph [P]', 0x0ea5e9, -0.78, 1.52, -2.42);
  makeBtn('turnout_switch', 'Zwrotnica [Z]', 'Turnout [Z]', 0xa855f7, -0.7, 1.52, -2.42);
  makeBtn('track_brake_mushroom', 'Hamulec Szynowy!', 'Emergency Track Brake!', 0xef4444, 0.72, 1.5, -2.36);

  let lastBucket = -1;

  return {
    group,
    interactiveControls,
    update(snapshot: ITramSimulationSnapshot, elapsedSec: number): void {
      const front = snapshot.articulatedSections[0];
      group.position.set(front.x, front.y, front.z);
      group.rotation.set(front.pitchRad, front.yawRad, 0, 'YXZ');

      leverPivot.rotation.x = -snapshot.controllerNotch * 0.52;
      wiperPivot.rotation.z = snapshot.wipersOn ? Math.sin(elapsedSec * 4.5) * 0.55 : -0.42;

      const bucket = Math.floor(elapsedSec * 8);
      if (bucket !== lastBucket) {
        lastBucket = bucket;
        if (cCtx) {
          paintWarsolinoCenterLcd(cCtx, snapshot);
          cTex.needsUpdate = true;
        }
        if (rCtx) {
          paintWarsolinoNavLcd(rCtx, snapshot);
          rTex.needsUpdate = true;
        }
      }
    },
  };
}
