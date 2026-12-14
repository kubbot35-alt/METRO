import * as THREE from 'three';
import { getGraphicsQualityPreset } from '../../domain/settingsService';
import type { TrackAlignment } from '../../domain/trackAlignment';
import type { GraphicsQualityId, ISimulationSnapshot } from '../../domain/types';

export interface IHeadlightConeEffect {
  update(snapshot: ISimulationSnapshot, alignment: TrackAlignment, quality: GraphicsQualityId): void;
  dispose(scene: THREE.Scene): void;
}

export function createHeadlightConeEffect(scene: THREE.Scene): IHeadlightConeEffect {
  const beamGroup = new THREE.Group();
  beamGroup.name = 'VolumetricHeadlightCones';
  beamGroup.rotation.order = 'YXZ';
  scene.add(beamGroup);
  const beamTex = createBeamConeTexture();
  const beamGeo = new THREE.CylinderGeometry(0.18, 2.35, 1, 18, 1, true);
  beamGeo.translate(0, -0.5, 0);
  beamGeo.rotateX(Math.PI / 2);
  const beamMat = createConeMaterial(beamTex, 0xeef6ff, 0.15);
  const coreMat = createConeMaterial(beamTex, 0xffffff, 0.11);
  const leftCone = createHeadlightBeamMesh(beamGeo, beamMat, -0.78);
  const rightCone = createHeadlightBeamMesh(beamGeo, beamMat, 0.78);
  const centerCoreCone = createHeadlightBeamMesh(beamGeo, coreMat, 0);
  beamGroup.add(leftCone, rightCone, centerCoreCone);

  return {
    update: (snapshot, alignment, quality) => updateCones(beamGroup, beamMat, coreMat, leftCone, rightCone, centerCoreCone, snapshot, alignment, quality),
    dispose: (targetScene) => { targetScene.remove(beamGroup); beamTex.dispose(); beamGeo.dispose(); beamMat.dispose(); coreMat.dispose(); },
  };
}

function createConeMaterial(beamTex: THREE.CanvasTexture, color: number, opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ map: beamTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
}

function createHeadlightBeamMesh(geo: THREE.CylinderGeometry, mat: THREE.MeshBasicMaterial, offsetX: number): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(offsetX, 1.38, -1.65);
  mesh.renderOrder = 3;
  return mesh;
}

function updateCones(
  beamGroup: THREE.Group, beamMat: THREE.MeshBasicMaterial, coreMat: THREE.MeshBasicMaterial,
  leftCone: THREE.Mesh, rightCone: THREE.Mesh, centerCoreCone: THREE.Mesh,
  snapshot: ISimulationSnapshot, alignment: TrackAlignment, quality: GraphicsQualityId,
): void {
  const preset = getGraphicsQualityPreset(quality);
  const mode = snapshot.headlightMode;
  if (mode === 'off' || !preset.enableVolumetricLights) { beamGroup.visible = false; return; }
  const frame = alignment.sample(snapshot.kinematics.positionM);
  const outdoor = snapshot.trackProfile.outdoorBlend;
  const atm = Math.max(1 - outdoor, snapshot.weather.mode === 'rain' ? 0.74 : snapshot.timeOfDay.id !== 'rush' ? 0.7 : 0.14);
  const isHigh = mode === 'high';
  const lengthM = isHigh ? 82 : 44;
  const widthScale = isHigh ? 1.48 : 0.98;
  const qualityScale = quality === 'ultra' ? 1.22 : quality === 'medium' ? 0.74 : 1.06;
  const baseOpacity = (isHigh ? 0.34 : 0.21) * atm * qualityScale;
  beamMat.color.setHex(snapshot.trainModel.id === 'seria81' ? 0xffe49e : snapshot.trainModel.id === 'varsovia' ? 0xe0f8ff : 0xf0f7ff);
  beamMat.opacity = Math.min(0.44, baseOpacity);
  coreMat.opacity = Math.min(0.34, baseOpacity * (isHigh ? 0.8 : 0.55));
  positionBeamGroup(beamGroup, leftCone, rightCone, centerCoreCone, frame, baseOpacity, widthScale, lengthM, isHigh, snapshot.cameraMode === 'cab');
}

function positionBeamGroup(
  beamGroup: THREE.Group, leftCone: THREE.Mesh, rightCone: THREE.Mesh, centerCoreCone: THREE.Mesh,
  frame: ReturnType<TrackAlignment['sample']>, baseOpacity: number, widthScale: number,
  lengthM: number, isHigh: boolean, isCab: boolean,
): void {
  const shift = isCab ? -1.4 : 0;
  beamGroup.visible = baseOpacity > 0.015;
  beamGroup.position.set(frame.x, frame.y, frame.z);
  beamGroup.rotation.set(frame.pitch - (isHigh ? 0.014 : 0.026), frame.yaw, 0);
  leftCone.visible = true;
  rightCone.visible = true;
  centerCoreCone.visible = true;
  leftCone.position.set(-0.78, 1.38, -1.65 + shift);
  rightCone.position.set(0.78, 1.38, -1.65 + shift);
  centerCoreCone.position.set(0, 1.34, -1.65 + shift);
  leftCone.scale.set(widthScale, widthScale * 0.82, lengthM);
  rightCone.scale.set(widthScale, widthScale * 0.82, lengthM);
  centerCoreCone.scale.set(widthScale * 0.72, widthScale * 0.58, lengthM * (isHigh ? 1.08 : 0.96));
}

function createBeamConeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    grad.addColorStop(0.07, 'rgba(255,255,255,0.84)');
    grad.addColorStop(0.28, 'rgba(235,246,255,0.46)');
    grad.addColorStop(0.68, 'rgba(210,235,255,0.12)');
    grad.addColorStop(1.0, 'rgba(200,225,255,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 256);
    ctx.globalCompositeOperation = 'destination-in';
    const edge = ctx.createLinearGradient(0, 0, 128, 0);
    edge.addColorStop(0.0, 'rgba(255,255,255,0.35)');
    edge.addColorStop(0.5, 'rgba(255,255,255,1.0)');
    edge.addColorStop(1.0, 'rgba(255,255,255,0.35)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, 128, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
