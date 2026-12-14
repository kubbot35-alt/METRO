import * as THREE from 'three';
import { computeTramMirrorCameraPose, type ITramLeadPose } from './tramMirrorOpticsMath';
import { createRoundedPanelGeometry, registerTramVram } from './tramVehicleAssets';

function createOpticallyFlippedMirrorPlane(width: number, height: number, key: string): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(width, height);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) {
    uv.setX(i, 1 - uv.getX(i));
  }
  uv.needsUpdate = true;
  return registerTramVram(geo, 'geometry', key);
}

/**
 * Builds an exterior tram side mirror pod mounted on curved twin support arms with
 * optically true horizontal reflection (tram flank appears on the inner edge of each mirror).
 */
export function buildTramExteriorMirrorPod(
  side: -1 | 1,
  targetTex: THREE.Texture,
  shellMat: THREE.MeshStandardMaterial,
  armMat: THREE.MeshStandardMaterial,
  prefix: string,
): THREE.Group {
  const g = new THREE.Group();
  const px = side * 1.06;
  const mx = side * 0.85;
  const my = 1.97;
  const mz = -2.42;

  const upperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(px, my + 0.13, -2.42),
    new THREE.Vector3(px - side * 0.08, my + 0.14, -2.44),
    new THREE.Vector3(mx, my + 0.11, mz - 0.02),
  ]);
  const lowerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(px, my - 0.11, -2.40),
    new THREE.Vector3(px - side * 0.08, my - 0.12, -2.42),
    new THREE.Vector3(mx, my - 0.10, mz - 0.02),
  ]);
  g.add(
    new THREE.Mesh(
      registerTramVram(new THREE.TubeGeometry(upperCurve, 8, 0.01, 8, false), 'geometry', `${prefix}-mir-u-${side}`),
      armMat,
    ),
    new THREE.Mesh(
      registerTramVram(new THREE.TubeGeometry(lowerCurve, 8, 0.01, 8, false), 'geometry', `${prefix}-mir-l-${side}`),
      armMat,
    ),
  );

  const pod = new THREE.Group();
  pod.position.set(mx, my + 0.01, mz + 0.02);
  pod.rotation.y = side === -1 ? 0.34 : -0.34;

  const shell = new THREE.Mesh(createRoundedPanelGeometry(0.236, 0.365, 0.052, 0.032, 0.01), shellMat);
  shell.position.z = -0.02;

  const glass = new THREE.Mesh(
    createOpticallyFlippedMirrorPlane(0.208, 0.33, `${prefix}-mir-gl-${side}`),
    registerTramVram(new THREE.MeshBasicMaterial({ map: targetTex }), 'material', `${prefix}-mir-mat-${side}`),
  );
  glass.position.z = 0.013;

  pod.add(shell, glass);
  g.add(pod);
  return g;
}

/**
 * Aims left and right exterior mirror cameras cleanly backward along the tram flanks and
 * boarding platform/trackbed using exact world-space look-at geometry.
 */
export function syncTramExteriorMirrorCameras(
  leftMirrorCamera: THREE.PerspectiveCamera,
  rightMirrorCamera: THREE.PerspectiveCamera,
  lead: ITramLeadPose,
): void {
  const leftPose = computeTramMirrorCameraPose(lead, -1);
  leftMirrorCamera.position.set(leftPose.posX, leftPose.posY, leftPose.posZ);
  leftMirrorCamera.up.set(0, 1, 0);
  leftMirrorCamera.lookAt(leftPose.targetX, leftPose.targetY, leftPose.targetZ);

  const rightPose = computeTramMirrorCameraPose(lead, 1);
  rightMirrorCamera.position.set(rightPose.posX, rightPose.posY, rightPose.posZ);
  rightMirrorCamera.up.set(0, 1, 0);
  rightMirrorCamera.lookAt(rightPose.targetX, rightPose.targetY, rightPose.targetZ);
}
