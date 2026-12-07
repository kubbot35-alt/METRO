import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildErgonomicConsoleProfile, buildErgonomicSeatProfile } from '../../domain/sculptedProfiles';
import { createExtrudedProfileGeometry, safeMergeGeometries } from './sculptedGeometryUtils';

/**
 * Curved S-profile passenger seat bench (ExtrudeGeometry with beveled edges).
 * Oriented along Z (lengthM), facing -X when placed on +X wall (rotate Y = Math.PI for opposite wall).
 */
export function createErgonomicPassengerSeatGeometry(lengthM: number): THREE.BufferGeometry {
  const geo = createExtrudedProfileGeometry(buildErgonomicSeatProfile(), lengthM, 0.018, 2);
  return geo;
}

/**
 * Sculpted driver desk console shell extruded along X width with curved side profile.
 */
export function createErgonomicCabDeskGeometry(widthM: number): THREE.BufferGeometry {
  const geo = createExtrudedProfileGeometry(buildErgonomicConsoleProfile(), widthM, 0.022, 3);
  geo.rotateY(Math.PI / 2);
  return geo;
}

/**
 * Curved wooden station bench slats with smooth ergonomic profile, merged into 1 draw call.
 */
export function createCurvedStationBenchWoodGeometry(lengthM = 2.5): THREE.BufferGeometry {
  const slats: THREE.BufferGeometry[] = [];
  const slatOffsets: ReadonlyArray<readonly [number, number, number]> = [
    [0.2, -0.02, 0.14],
    [0.06, -0.04, 0.04],
    [-0.08, -0.03, -0.08],
    [-0.2, 0.04, -0.45],
    [-0.26, 0.17, -1.18],
    [-0.31, 0.31, -1.32],
    [-0.35, 0.44, -1.38],
  ];
  for (const [x, y, rotZ] of slatOffsets) {
    const slat = new RoundedBoxGeometry(0.11, 0.028, lengthM, 2, 0.008);
    slat.rotateZ(rotZ);
    slat.translate(x, y, 0);
    slats.push(slat);
  }
  return safeMergeGeometries(slats);
}

/**
 * Bent tubular steel leg support for station platform benches (TubeGeometry).
 */
export function createCurvedBenchLegGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.24, -0.22, 0),
    new THREE.Vector3(0.21, -0.02, 0),
    new THREE.Vector3(0.0, -0.04, 0),
    new THREE.Vector3(-0.22, 0.02, 0),
    new THREE.Vector3(-0.34, 0.44, 0),
  ]);
  const arch = new THREE.TubeGeometry(curve, 16, 0.026, 10, false);
  const foot = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.24, -0.22, 0),
    new THREE.Vector3(-0.22, -0.03, 0),
  ]);
  const rearLeg = new THREE.TubeGeometry(foot, 8, 0.024, 10, false);
  return safeMergeGeometries([arch, rearLeg]);
}

function colorizeForSilhouette(geo: THREE.BufferGeometry, r: number, g: number, b: number): THREE.BufferGeometry {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo.clone();
  geo.dispose();
  if (!nonIndexed.getAttribute('normal')) nonIndexed.computeVertexNormals();
  const count = nonIndexed.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  for (const key of Object.keys(nonIndexed.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'color') {
      nonIndexed.deleteAttribute(key);
    }
  }
  return nonIndexed;
}

/**
 * Organic seated human passenger silhouette (CapsuleGeometry limbs + torso + 16-seg SphereGeometry head).
 * Zero BoxGeometry!
 */
export function createOrganicSeatedPassengerGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1] as const) {
    const thigh = colorizeForSilhouette(new THREE.CapsuleGeometry(0.068, 0.24, 5, 10), 0.16, 0.2, 0.28);
    thigh.rotateX(Math.PI / 2);
    thigh.translate(s * 0.095, 0.41, 0.11);
    const calf = colorizeForSilhouette(new THREE.CapsuleGeometry(0.056, 0.3, 5, 10), 0.16, 0.2, 0.28);
    calf.translate(s * 0.095, 0.21, 0.23);
    const shoe = colorizeForSilhouette(new THREE.CapsuleGeometry(0.044, 0.11, 4, 8), 0.08, 0.09, 0.12);
    shoe.rotateX(Math.PI / 2);
    shoe.translate(s * 0.095, 0.048, 0.27);
    const arm = colorizeForSilhouette(new THREE.CapsuleGeometry(0.048, 0.34, 4, 8), 0.92, 0.92, 0.95);
    arm.rotateX(0.45);
    arm.translate(s * 0.21, 0.72, 0.08);
    parts.push(thigh, calf, shoe, arm);
  }
  const torso = colorizeForSilhouette(new THREE.CapsuleGeometry(0.175, 0.36, 6, 12), 1.0, 1.0, 1.0);
  torso.scale(1.04, 1.0, 0.78);
  torso.translate(0, 0.73, 0);
  const neck = colorizeForSilhouette(new THREE.CylinderGeometry(0.052, 0.06, 0.09, 10), 0.88, 0.74, 0.62);
  neck.translate(0, 1.01, 0.01);
  const head = colorizeForSilhouette(new THREE.SphereGeometry(0.122, 16, 12), 0.9, 0.76, 0.64);
  head.translate(0, 1.13, 0.015);
  const hair = colorizeForSilhouette(new THREE.SphereGeometry(0.128, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), 0.16, 0.13, 0.1);
  hair.translate(0, 1.145, 0.005);
  parts.push(torso, neck, head, hair);
  const merged = mergeGeometries(parts, false) ?? torso;
  parts.forEach((p) => p.dispose());
  return merged;
}

/**
 * Organic standing human passenger silhouette (CapsuleGeometry limbs + torso + 16-seg SphereGeometry head).
 * Zero BoxGeometry!
 */
export function createOrganicStandingPassengerGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1] as const) {
    const leg = colorizeForSilhouette(new THREE.CapsuleGeometry(0.064, 0.58, 5, 10), 0.16, 0.2, 0.28);
    leg.translate(s * 0.095, 0.38, 0);
    const shoe = colorizeForSilhouette(new THREE.CapsuleGeometry(0.044, 0.11, 4, 8), 0.08, 0.09, 0.12);
    shoe.rotateX(Math.PI / 2);
    shoe.translate(s * 0.095, 0.045, 0.04);
    const arm = colorizeForSilhouette(new THREE.CapsuleGeometry(0.048, 0.42, 4, 8), 0.94, 0.94, 0.96);
    arm.rotateZ(s * 0.09);
    arm.translate(s * 0.225, 1.04, 0.02);
    parts.push(leg, shoe, arm);
  }
  const torso = colorizeForSilhouette(new THREE.CapsuleGeometry(0.18, 0.42, 6, 12), 1.0, 1.0, 1.0);
  torso.scale(1.05, 1.0, 0.78);
  torso.translate(0, 1.08, 0);
  const neck = colorizeForSilhouette(new THREE.CylinderGeometry(0.052, 0.06, 0.09, 10), 0.88, 0.74, 0.62);
  neck.translate(0, 1.4, 0);
  const head = colorizeForSilhouette(new THREE.SphereGeometry(0.124, 16, 12), 0.9, 0.76, 0.64);
  head.translate(0, 1.54, 0);
  const hair = colorizeForSilhouette(new THREE.SphereGeometry(0.13, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), 0.18, 0.14, 0.11);
  hair.translate(0, 1.555, -0.01);
  parts.push(torso, neck, head, hair);
  const merged = mergeGeometries(parts, false) ?? torso;
  parts.forEach((p) => p.dispose());
  return merged;
}
