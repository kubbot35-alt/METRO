import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { computeTurnoutBladeEaseCurve, stepTurnoutBladeSmooth } from '../../domain/metroAnimationsMath';
import type { TrackAlignment } from '../../domain/trackAlignment';
import type { ITurnoutChamberSpec } from '../../domain/turnoutChamberCatalog';
import type { ITurnoutSwitchState } from '../../domain/turnoutSwitchSystem';

export interface IAnimatedTurnoutEntry {
  readonly id: string;
  readonly frogM: number;
  readonly branchSign: number;
  readonly leftBladePivot: THREE.Group;
  readonly rightBladePivot: THREE.Group;
  readonly tieBar: THREE.Mesh;
  readonly lanternFaceMat: THREE.MeshBasicMaterial;
  readonly straightTex: THREE.CanvasTexture;
  readonly divergingTex: THREE.CanvasTexture;
  smoothedProgress: number;
  approachLocked: boolean;
  lastDiverging: boolean | null;
}

export interface IAnimatedTurnoutRig {
  sync(switches: readonly ITurnoutSwitchState[], dtSec?: number, playerPosM?: number): void;
}

function drawSwitchLanternCanvas(
  label: string,
  diverging: boolean,
  branchSide: 'left' | 'right',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 256, 192);
    ctx.strokeStyle = diverging ? '#f59e0b' : '#38bdf8';
    ctx.lineWidth = 7;
    ctx.strokeRect(5, 5, 246, 182);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(14, 14, 228, 118);
    drawArrowGlyph(ctx, diverging, branchSide);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 30px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 160);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

function drawArrowGlyph(ctx: CanvasRenderingContext2D, diverging: boolean, branchSide: 'left' | 'right'): void {
  ctx.save();
  ctx.translate(128, 72);
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (!diverging) {
    ctx.beginPath();
    ctx.moveTo(0, 42);
    ctx.lineTo(0, -34);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.lineTo(-22, -16);
    ctx.lineTo(22, -16);
    ctx.closePath();
    ctx.fill();
  } else {
    const dir = branchSide === 'left' ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(-dir * 24, 40);
    ctx.quadraticCurveTo(-dir * 16, 0, dir * 24, -28);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(dir * 38, -38);
    ctx.lineTo(dir * 6, -34);
    ctx.lineTo(dir * 24, -6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function appendAnimatedSwitchMechanism(
  chamberGroup: THREE.Group,
  chamber: ITurnoutChamberSpec,
  alignment: TrackAlignment,
  railMat: THREE.Material,
  steelMat: THREE.Material,
  maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>,
): IAnimatedTurnoutEntry {
  const branchSign = chamber.branchSide === 'left' ? -1 : 1;
  const bladeLen = 6.4;
  const dStart = chamber.frogM - 8.5;
  const sample = alignment.sample(dStart);
  const basePt = alignment.toWorldPoint(dStart, 0, 0.17, false);
  const mechRoot = new THREE.Group();
  mechRoot.position.set(basePt.x, basePt.y, basePt.z);
  mechRoot.rotation.set(sample.pitch, sample.yaw, 0);

  const bladeGeo = new THREE.BoxGeometry(0.075, 0.13, bladeLen);
  bladeGeo.translate(0, 0, -bladeLen * 0.5);
  const tieGeo = new THREE.BoxGeometry(1.72, 0.055, 0.11);
  const lanternBoxGeo = new RoundedBoxGeometry(0.74, 0.56, 0.34, 2, 0.03);
  const lanternFaceGeo = new THREE.PlaneGeometry(0.68, 0.5);
  const postGeo = new THREE.CylinderGeometry(0.055, 0.065, 1.38, 10);
  const straightTex = drawSwitchLanternCanvas(chamber.lanternLabel, false, chamber.branchSide, maxAnisotropy);
  const divergingTex = drawSwitchLanternCanvas(chamber.lanternLabel, true, chamber.branchSide, maxAnisotropy);
  const lanternFaceMat = new THREE.MeshBasicMaterial({ map: straightTex, side: THREE.DoubleSide });
  disposables.push(bladeGeo, tieGeo, lanternBoxGeo, lanternFaceGeo, postGeo, straightTex, divergingTex, lanternFaceMat);

  const leftBladePivot = new THREE.Group();
  leftBladePivot.position.set(-0.62, 0, 0);
  leftBladePivot.add(new THREE.Mesh(bladeGeo, railMat));
  const rightBladePivot = new THREE.Group();
  rightBladePivot.position.set(0.62, 0, 0);
  rightBladePivot.add(new THREE.Mesh(bladeGeo, railMat));
  const tieBar = new THREE.Mesh(tieGeo, steelMat);
  tieBar.position.set(0, -0.05, -bladeLen * 0.72);

  const postX = branchSign * 2.15;
  const post = new THREE.Mesh(postGeo, steelMat);
  post.position.set(postX, 0.65, -2.5);
  const box = new THREE.Mesh(lanternBoxGeo, steelMat);
  box.position.set(postX, 1.48, -2.5);
  const frontFace = new THREE.Mesh(lanternFaceGeo, lanternFaceMat);
  frontFace.position.set(postX, 1.48, -2.31);
  const backFace = new THREE.Mesh(lanternFaceGeo, lanternFaceMat);
  backFace.position.set(postX, 1.48, -2.69);
  backFace.rotation.y = Math.PI;

  mechRoot.add(leftBladePivot, rightBladePivot, tieBar, post, box, frontFace, backFace);
  chamberGroup.add(mechRoot);
  return {
    id: chamber.id,
    frogM: chamber.frogM,
    branchSign,
    leftBladePivot,
    rightBladePivot,
    tieBar,
    lanternFaceMat,
    straightTex,
    divergingTex,
    smoothedProgress: 0,
    approachLocked: false,
    lastDiverging: null,
  };
}

export function createAnimatedTurnoutRig(entries: readonly IAnimatedTurnoutEntry[]): IAnimatedTurnoutRig {
  const byId = new Map<string, IAnimatedTurnoutEntry>();
  entries.forEach((e) => byId.set(e.id, e));
  return {
    sync(switches: readonly ITurnoutSwitchState[], dtSec = 0.016, playerPosM?: number): void {
      for (let i = 0; i < switches.length; i += 1) {
        const sw = switches[i];
        const entry = byId.get(sw.id);
        if (!entry) continue;
        const targetP = Math.max(0, Math.min(1, sw.bladeProgress));
        entry.approachLocked =
          playerPosM !== undefined &&
          playerPosM >= entry.frogM - 42 &&
          playerPosM <= entry.frogM + 18;
        if (!entry.approachLocked) {
          entry.smoothedProgress = stepTurnoutBladeSmooth(entry.smoothedProgress, targetP, dtSec);
        }
        const p = computeTurnoutBladeEaseCurve(entry.smoothedProgress);
        const yawAngle = -entry.branchSign * p * 0.055;
        entry.leftBladePivot.rotation.y = yawAngle;
        entry.rightBladePivot.rotation.y = yawAngle;
        entry.tieBar.position.x = entry.branchSign * (p - 0.5) * 0.16;
        const isDiv = p > 0.5;
        if (entry.lastDiverging !== isDiv) {
          entry.lastDiverging = isDiv;
          entry.lanternFaceMat.map = isDiv ? entry.divergingTex : entry.straightTex;
          entry.lanternFaceMat.needsUpdate = true;
        }
      }
    },
  };
}
