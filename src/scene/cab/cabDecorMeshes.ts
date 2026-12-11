import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CAB_COFFEE_MUG_ANCHOR } from '../../domain/metro3dGeometryMath';
import {
  createCoffeeMugLabelTexture,
  createCoffeeSteamTexture,
  createDutyNotebookTexture,
  createWtpIdBadgeTexture,
} from './cabDecorTextures';

export interface ICoffeeMugProp {
  readonly group: THREE.Group;
  readonly steamPoints: THREE.Points;
  readonly steamPos: Float32Array;
  readonly steamPhase: Float32Array;
  readonly steamAttr: THREE.BufferAttribute;
}

export interface IMiniTrainProp {
  readonly group: THREE.Group;
  readonly varsoviaGroup: THREE.Group;
  readonly seria81Group: THREE.Group;
}

const STEAM_PARTICLES = 12;

function reg<T extends { dispose(): void }>(list: Array<{ dispose(): void }>, item: T): T {
  list.push(item);
  return item;
}

export function buildCoffeeMugProp(maxAniso: number, disposables: Array<{ dispose(): void }>): ICoffeeMugProp {
  const group = new THREE.Group();
  group.name = 'CabDecorCoffeeMug';
  group.position.set(CAB_COFFEE_MUG_ANCHOR.x, CAB_COFFEE_MUG_ANCHOR.y, CAB_COFFEE_MUG_ANCHOR.z);
  const labelTex = reg(disposables, createCoffeeMugLabelTexture(maxAniso));
  const bodyMat = reg(disposables, new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.32, metalness: 0.45 }));
  const steelMat = reg(disposables, new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 }));
  const lidMat = reg(disposables, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.62, metalness: 0.1 }));
  const mugProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.029, 0.0),
    new THREE.Vector2(0.031, 0.018),
    new THREE.Vector2(0.035, 0.065),
    new THREE.Vector2(0.037, 0.104),
  ];
  const body = new THREE.Mesh(reg(disposables, new THREE.LatheGeometry(mugProfile, 24)), bodyMat);
  body.rotation.y = Math.PI * 0.65;
  const rim = new THREE.Mesh(reg(disposables, new THREE.TorusGeometry(0.037, 0.0038, 10, 24)), steelMat);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.106;
  const lid = new THREE.Mesh(reg(disposables, new THREE.CylinderGeometry(0.039, 0.038, 0.018, 24)), lidMat);
  lid.position.y = 0.118;
  const spout = new THREE.Mesh(reg(disposables, new RoundedBoxGeometry(0.016, 0.008, 0.014, 2, 0.003)), lidMat);
  spout.position.set(0.014, 0.129, 0);
  const handle = new THREE.Mesh(reg(disposables, new THREE.TorusGeometry(0.024, 0.0045, 10, 20, Math.PI)), lidMat);
  handle.position.set(-0.035, 0.058, 0); handle.rotation.z = Math.PI * 0.5;
  group.add(body, rim, lid, spout, handle);
  const steam = buildCoffeeSteamPoints(disposables);
  group.add(steam.steamPoints);
  return { group, ...steam };
}

function buildCoffeeSteamPoints(disposables: Array<{ dispose(): void }>) {
  const steamPos = new Float32Array(STEAM_PARTICLES * 3);
  const steamPhase = new Float32Array(STEAM_PARTICLES);
  for (let i = 0; i < STEAM_PARTICLES; i += 1) {
    steamPhase[i] = i / STEAM_PARTICLES;
    steamPos[i * 3 + 1] = 0.13 + steamPhase[i] * 0.14;
  }
  const geo = reg(disposables, new THREE.BufferGeometry());
  const steamAttr = new THREE.BufferAttribute(steamPos, 3);
  geo.setAttribute('position', steamAttr);
  const tex = reg(disposables, createCoffeeSteamTexture());
  const mat = reg(disposables, new THREE.PointsMaterial({ size: 0.052, map: tex, transparent: true, opacity: 0.42, depthWrite: false, fog: false }));
  const steamPoints = new THREE.Points(geo, mat);
  steamPoints.frustumCulled = false;
  return { steamPoints, steamPos, steamPhase, steamAttr };
}

export function buildWtpLanyardProp(maxAniso: number, disposables: Array<{ dispose(): void }>): THREE.Group {
  const pivot = new THREE.Group();
  pivot.name = 'CabDecorWtpLanyardPivot';
  pivot.position.set(-0.56, 0.43, -0.92);
  const hookMat = reg(disposables, new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 }));
  const strapMat = reg(disposables, new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.72, metalness: 0.05 }));
  const accentMat = reg(disposables, new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.72, metalness: 0.05 }));
  const cardTex = reg(disposables, createWtpIdBadgeTexture(maxAniso));
  const holderMat = reg(disposables, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.48, metalness: 0.2 }));
  const cardMat = reg(disposables, new THREE.MeshStandardMaterial({ map: cardTex, roughness: 0.35, metalness: 0.05 }));
  const hook = new THREE.Mesh(reg(disposables, new THREE.TorusGeometry(0.007, 0.0022, 8, 16)), hookMat);
  const strapCurveL = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.003, -0.004, 0), new THREE.Vector3(-0.01, -0.055, 0.003), new THREE.Vector3(-0.002, -0.108, 0)]);
  const strapCurveR = new THREE.CatmullRomCurve3([new THREE.Vector3(0.003, -0.004, 0), new THREE.Vector3(0.01, -0.055, -0.003), new THREE.Vector3(0.002, -0.108, 0)]);
  const strapL = new THREE.Mesh(reg(disposables, new THREE.TubeGeometry(strapCurveL, 12, 0.0032, 8, false)), strapMat);
  const strapR = new THREE.Mesh(reg(disposables, new THREE.TubeGeometry(strapCurveR, 12, 0.0032, 8, false)), accentMat);
  const clip = new THREE.Mesh(reg(disposables, new THREE.CylinderGeometry(0.005, 0.006, 0.016, 12)), hookMat);
  clip.position.set(0, -0.112, 0);
  const holder = new THREE.Mesh(reg(disposables, new RoundedBoxGeometry(0.058, 0.082, 0.005, 2, 0.002)), holderMat);
  holder.position.set(0, -0.158, 0);
  const cardFace = new THREE.Mesh(reg(disposables, new THREE.PlaneGeometry(0.052, 0.075)), cardMat);
  cardFace.position.set(0, -0.158, 0.003);
  pivot.add(hook, strapL, strapR, clip, holder, cardFace);
  return pivot;
}

function buildMiniModelParts(isVarsovia: boolean, disposables: Array<{ dispose(): void }>): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = reg(disposables, new THREE.MeshStandardMaterial({ color: isVarsovia ? 0xe2e8f0 : 0x1d4ed8, roughness: 0.28, metalness: 0.55 }));
  const stripeMat = reg(disposables, new THREE.MeshStandardMaterial({ color: isVarsovia ? 0xdc2626 : 0xfacc15, roughness: 0.35, metalness: 0.2 }));
  const glassMat = reg(disposables, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.85 }));
  const darkMat = reg(disposables, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.35 }));
  const lampMat = reg(disposables, new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfef08a, emissiveIntensity: 0.85 }));
  const body = new THREE.Mesh(reg(disposables, new RoundedBoxGeometry(0.16, 0.036, 0.032, 2, 0.006)), bodyMat);
  body.position.y = 0.025;
  const stripe = new THREE.Mesh(reg(disposables, new RoundedBoxGeometry(0.162, 0.009, 0.033, 1, 0.002)), stripeMat);
  stripe.position.y = isVarsovia ? 0.015 : 0.022;
  const roof = new THREE.Mesh(reg(disposables, new RoundedBoxGeometry(0.145, 0.008, 0.026, 2, 0.003)), darkMat);
  roof.position.y = 0.045;
  const windshield = new THREE.Mesh(reg(disposables, new RoundedBoxGeometry(0.006, 0.018, 0.026, 2, 0.002)), glassMat);
  windshield.position.set(-0.08, 0.03, 0);
  const bogieGeo = reg(disposables, new RoundedBoxGeometry(0.032, 0.009, 0.026, 2, 0.003));
  const bogieA = new THREE.Mesh(bogieGeo, darkMat);
  bogieA.position.set(-0.048, 0.005, 0);
  const bogieB = new THREE.Mesh(bogieGeo, darkMat);
  bogieB.position.set(0.048, 0.005, 0);
  const lampGeo = reg(disposables, new THREE.CylinderGeometry(0.0028, 0.0028, 0.004, 12));
  lampGeo.rotateZ(Math.PI / 2);
  const lampL = new THREE.Mesh(lampGeo, lampMat);
  lampL.position.set(-0.081, 0.015, -0.009);
  const lampR = new THREE.Mesh(lampGeo, lampMat);
  lampR.position.set(-0.081, 0.015, 0.009);
  g.add(body, stripe, roof, windshield, bogieA, bogieB, lampL, lampR);
  return g;
}

export function buildMiniTrainProp(disposables: Array<{ dispose(): void }>): IMiniTrainProp {
  const group = new THREE.Group();
  group.name = 'CabDecorMiniTrain';
  group.position.set(0.56, -0.34, -0.82);
  group.rotation.y = -0.45;
  const baseMat = reg(disposables, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.35 }));
  const plinth = new THREE.Mesh(reg(disposables, new RoundedBoxGeometry(0.18, 0.007, 0.048, 2, 0.003)), baseMat);
  plinth.position.y = 0.003;
  const varsoviaGroup = buildMiniModelParts(true, disposables);
  const seria81Group = buildMiniModelParts(false, disposables);
  varsoviaGroup.position.y = 0.006;
  seria81Group.position.y = 0.006;
  group.add(plinth, varsoviaGroup, seria81Group);
  return { group, varsoviaGroup, seria81Group };
}

export function buildSunglassesNotebookProp(maxAniso: number, disposables: Array<{ dispose(): void }>): THREE.Group {
  const group = new THREE.Group();
  group.name = 'CabDecorSunglassesNotebook';
  group.position.set(0.64, -0.39, -0.64);
  group.rotation.y = -0.32;
  const coverMat = reg(disposables, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.68, metalness: 0.1 }));
  const pageTex = reg(disposables, createDutyNotebookTexture(maxAniso));
  const pageMat = reg(disposables, new THREE.MeshStandardMaterial({ map: pageTex, roughness: 0.78 }));
  const metalMat = reg(disposables, new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.22, metalness: 0.9 }));
  const lensMat = reg(disposables, new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.08, metalness: 0.88 }));
  const cover = new THREE.Mesh(reg(disposables, new RoundedBoxGeometry(0.14, 0.008, 0.17, 2, 0.003)), coverMat);
  cover.position.y = 0.004;
  const page = new THREE.Mesh(reg(disposables, new THREE.PlaneGeometry(0.128, 0.156)), pageMat);
  page.rotation.x = -Math.PI * 0.5; page.position.y = 0.009;
  const pen = new THREE.Mesh(reg(disposables, new THREE.CylinderGeometry(0.003, 0.003, 0.12, 12)), metalMat);
  pen.rotation.z = Math.PI * 0.5; pen.rotation.y = 0.25; pen.position.set(0.01, 0.013, 0.045);
  const bridge = new THREE.Mesh(reg(disposables, new THREE.CylinderGeometry(0.0018, 0.0018, 0.095, 10)), metalMat);
  bridge.rotation.z = Math.PI / 2; bridge.position.set(-0.015, 0.022, -0.045);
  const lensGeo = reg(disposables, new THREE.CylinderGeometry(0.015, 0.015, 0.0035, 18));
  lensGeo.rotateX(Math.PI / 2);
  lensGeo.scale(1.2, 0.78, 1);
  const lensL = new THREE.Mesh(lensGeo, lensMat); lensL.position.set(-0.04, 0.017, -0.045);
  const lensR = new THREE.Mesh(lensGeo, lensMat); lensR.position.set(0.01, 0.017, -0.045);
  const armCurveL = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.06, 0.018, -0.045), new THREE.Vector3(-0.062, 0.019, -0.005), new THREE.Vector3(-0.058, 0.012, 0.026)]);
  const armCurveR = new THREE.CatmullRomCurve3([new THREE.Vector3(0.03, 0.018, -0.045), new THREE.Vector3(0.032, 0.019, -0.005), new THREE.Vector3(0.028, 0.012, 0.026)]);
  const armL = new THREE.Mesh(reg(disposables, new THREE.TubeGeometry(armCurveL, 10, 0.0018, 8, false)), metalMat);
  const armR = new THREE.Mesh(reg(disposables, new THREE.TubeGeometry(armCurveR, 10, 0.0018, 8, false)), metalMat);
  group.add(cover, page, pen, bridge, lensL, lensR, armL, armR);
  return group;
}
