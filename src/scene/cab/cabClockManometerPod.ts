import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  computeCabPbrMaterialProfile,
  computeCabTelemetryPodState,
  type ICabTelemetryPodState,
} from '../../domain/cabNextGenProfile';
import type { ISimulationSnapshot, TrainVisualTheme } from '../../domain/types';
import type { IDisposableResource } from '../shared/baseTrainConsist';

export interface ICabClockManometerPod {
  readonly group: THREE.Group;
  update(snapshot: ISimulationSnapshot, dtSec: number): void;
}

const CANVAS_W = 512;
const CANVAS_H = 192;

function paintPodDisplay(ctx: CanvasRenderingContext2D, st: ICabTelemetryPodState, theme: TrainVisualTheme): void {
  ctx.fillStyle = st.powered ? (theme === 'retro' ? '#141714' : '#080e18') : '#05070b';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.strokeStyle = theme === 'retro' ? '#64748b' : '#1e293b';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, CANVAS_W - 8, CANVAS_H - 8);
  if (!st.powered) return;

  // Left section: Warsaw Cab Clock (analog ring + digital HH:MM:SS)
  paintClockHalf(ctx, st, theme);
  // Right section: Dual-needle pneumatic brake manometer (PG + CH)
  paintManometerHalf(ctx, st, theme);
}

function paintClockHalf(ctx: CanvasRenderingContext2D, st: ICabTelemetryPodState, theme: TrainVisualTheme): void {
  const cx = 132;
  const cy = 96;
  ctx.strokeStyle = theme === 'retro' ? '#d97706' : '#38bdf8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 58, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 14px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ZEGAR WTP', cx, 26);

  ctx.fillStyle = theme === 'retro' ? '#fde68a' : '#e0f2fe';
  ctx.font = 'bold 26px "JetBrains Mono", monospace';
  ctx.fillText(st.clockText, cx, cy + 8);

  const badge = st.wipersOn ? 'WYC [X]' : st.highBeamOn ? 'DŁUG [L]' : 'SOP-2 OK';
  ctx.fillStyle = st.emergencyActive ? '#f87171' : st.wipersOn ? '#38bdf8' : '#34d399';
  ctx.font = 'bold 13px "JetBrains Mono", monospace';
  ctx.fillText(badge, cx, 174);
}

function paintManometerHalf(ctx: CanvasRenderingContext2D, st: ICabTelemetryPodState, theme: TrainVisualTheme): void {
  const cx = 376;
  const cy = 104;
  const r = 64;
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 14px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('MANOMETR PG / CH (BAR)', cx, 26);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.25);
  ctx.stroke();

  // Yellow safe band around 5.0 bar
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 1.55, Math.PI * 1.82);
  ctx.stroke();

  drawDialNeedle(ctx, cx, cy, r - 10, st.pipeNeedleRad, '#facc15', 4.2);
  drawDialNeedle(ctx, cx, cy, r - 16, st.cylinderNeedleRad, '#ef4444', 3.4);

  ctx.fillStyle = theme === 'retro' ? '#fef3c7' : '#e2e8f0';
  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = 'bold 15px "JetBrains Mono", monospace';
  ctx.fillStyle = '#facc15';
  ctx.fillText(`PG ${st.brakePipeBar.toFixed(1)}`, cx - 44, 176);
  ctx.fillStyle = '#f87171';
  ctx.fillText(`CH ${st.brakeCylinderBar.toFixed(1)}`, cx + 44, 176);
}

function drawDialNeedle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  len: number,
  angleRad: number,
  color: string,
  width: number,
): void {
  const rad = Math.PI * 0.5 - angleRad;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(rad) * len, cy - Math.sin(rad) * len);
  ctx.stroke();
}

export function buildCabClockManometerPod(
  maxAnisotropy: number,
  disposables: IDisposableResource[],
): ICabClockManometerPod {
  const group = new THREE.Group();
  group.name = 'CabClockManometerPod';
  group.position.set(-0.60, 0.08, -0.83);
  group.rotation.set(-0.06, 0.42, 0);

  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);

  const armGeo = new THREE.CylinderGeometry(0.011, 0.013, 0.24, 8);
  armGeo.rotateZ(Math.PI / 2);
  const bodyGeo = new RoundedBoxGeometry(0.275, 0.112, 0.032, 3, 0.008);
  const rimGeo = new RoundedBoxGeometry(0.286, 0.122, 0.012, 2, 0.005);
  const screenGeo = new THREE.PlaneGeometry(0.258, 0.098);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.44, metalness: 0.58 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xb8c4d4, roughness: 0.22, metalness: 0.88 });
  const screenMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: 0xffffff,
    emissiveIntensity: 0.68,
    roughness: 0.34,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.09,
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    depthWrite: false,
  });

  const arm = new THREE.Mesh(armGeo, bodyMat);
  arm.position.set(-0.15, 0, -0.02);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.position.z = 0.008;
  const screen = new THREE.Mesh(screenGeo, screenMat);
  screen.position.z = 0.019;
  const glass = new THREE.Mesh(screenGeo, glassMat);
  glass.position.z = 0.025;
  group.add(arm, body, rim, screen, glass);
  disposables.push(tex, armGeo, bodyGeo, rimGeo, screenGeo, bodyMat, rimMat, screenMat, glassMat);

  let smoothedPipe = 5.0;
  let smoothedCyl = 0;
  let accumSec = 0.3;
  let lastSig = '';

  return {
    group,
    update(snapshot: ISimulationSnapshot, dtSec: number): void {
      const safeDt = Math.max(0.008, Math.min(dtSec, 0.1));
      const paxBrake = snapshot.emergencyProcedure?.passengerBrakeActive === true;
      const pneu = snapshot.pneumatics;
      const targetPipe = paxBrake
        ? snapshot.emergencyProcedure.brakePipeBar
        : (pneu?.brakePipeBar ?? Math.max(2.6, 5.0 - snapshot.kinematics.serviceBrake * 1.65));
      const targetCyl = pneu
        ? pneu.brakeCylinderBar
        : (snapshot.kinematics.emergencyBrake || paxBrake ? 3.8 : snapshot.kinematics.serviceBrake * 3.4);

      smoothedPipe = THREE.MathUtils.damp(smoothedPipe, targetPipe, 7.5, safeDt);
      smoothedCyl = THREE.MathUtils.damp(smoothedCyl, targetCyl, 8.2, safeDt);
      const profile = computeCabPbrMaterialProfile(snapshot.trainModel.visual.theme);
      rimMat.color.setHex(profile.metalTrimColorHex);

      accumSec += safeDt;
      if (accumSec < 0.16) return;
      accumSec = 0;
      const powered = !snapshot.coldDark.enabled || snapshot.coldDark.batteryOn;
      const st = computeCabTelemetryPodState({
        clockSec: snapshot.schedule.currentClockSec,
        brakePipeBar: smoothedPipe,
        brakeCylinderBar: smoothedCyl,
        wipersOn: snapshot.weather.wipersOn,
        highBeamOn: snapshot.headlightMode === 'high',
        emergencyActive: snapshot.kinematics.emergencyBrake || paxBrake,
        powered,
      });
      const sig = `${snapshot.trainModel.visual.theme}|${st.clockText}|${st.brakePipeBar.toFixed(1)}|${st.brakeCylinderBar.toFixed(1)}|${st.wipersOn ? 1 : 0}|${st.highBeamOn ? 1 : 0}|${st.emergencyActive ? 1 : 0}|${st.powered ? 1 : 0}`;
      if (sig === lastSig) return;
      lastSig = sig;
      paintPodDisplay(ctx, st, snapshot.trainModel.visual.theme);
      tex.needsUpdate = true;
    },
  };
}
