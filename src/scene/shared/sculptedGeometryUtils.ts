import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  buildArchedRoofProfile,
  buildFlangedWheelLatheProfile,
  type IPoint2D,
} from '../../domain/sculptedProfiles';

/**
 * Safely normalizes attributes (non-indexed, position + normal + uv only) and merges
 * multiple BufferGeometries into a single draw call, disposing intermediate inputs.
 */
export function safeMergeGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized: THREE.BufferGeometry[] = [];
  for (let i = 0; i < geometries.length; i += 1) {
    const raw = geometries[i];
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    if (!g.getAttribute('uv')) {
      const count = g.getAttribute('position').count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        g.deleteAttribute(key);
      }
    }
    normalized.push(g);
    raw.dispose();
  }
  const merged = mergeGeometries(normalized, false);
  normalized.forEach((g) => g.dispose());
  if (!merged) return new THREE.BufferGeometry();
  merged.computeBoundingSphere();
  return merged;
}

export function createExtrudedProfileGeometry(
  points: readonly IPoint2D[],
  depth: number,
  bevelSize = 0.014,
  bevelSegments = 2,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) {
    shape.lineTo(points[i].x, points[i].y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments,
    curveSegments: 8,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

export function createArchedRoofGeometry(
  width: number,
  length: number,
  crownRise = 0.22,
  thickness = 0.14,
): THREE.BufferGeometry {
  const pts = buildArchedRoofProfile(width * 0.5, thickness, crownRise, 16);
  return createExtrudedProfileGeometry(pts, length, 0.015, 2);
}

/**
 * Turned flanged steel wheelset (24 radial segments) with inner flanges, brake discs, and tapered axle.
 */
export function createFlangedWheelsetGeometry(wheelRadius = 0.425): THREE.BufferGeometry {
  const lathePts = buildFlangedWheelLatheProfile(wheelRadius).map((p) => new THREE.Vector2(p.x, p.y));
  const wheelL = new THREE.LatheGeometry(lathePts, 24);
  wheelL.rotateZ(-Math.PI / 2);
  wheelL.translate(-0.735, 0, 0);

  const wheelR = new THREE.LatheGeometry(lathePts, 24);
  wheelR.rotateZ(Math.PI / 2);
  wheelR.translate(0.735, 0, 0);

  const axle = new THREE.CylinderGeometry(0.075, 0.075, 1.62, 16);
  axle.rotateZ(Math.PI / 2);

  const discL = new THREE.CylinderGeometry(0.28, 0.28, 0.036, 20);
  discL.rotateZ(Math.PI / 2);
  discL.translate(-0.46, 0, 0);

  const discR = new THREE.CylinderGeometry(0.28, 0.28, 0.036, 20);
  discR.rotateZ(Math.PI / 2);
  discR.translate(0.46, 0, 0);

  return safeMergeGeometries([wheelL, wheelR, axle, discL, discR]);
}

/**
 * Sculpted metro bogie frame with profiled H-side beams, bolster, primary coil springs,
 * secondary air-suspension bellows, and 3rd-rail collector shoe beam.
 */
export function createSculptedBogieFrameGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1] as const) {
    const beam = new RoundedBoxGeometry(0.18, 0.24, 2.48, 2, 0.035);
    beam.translate(s * 0.94, 0.08, 0);
    parts.push(beam);
    for (const az of [-0.88, 0.88]) {
      const axleBox = new THREE.CylinderGeometry(0.135, 0.145, 0.22, 14);
      axleBox.rotateZ(Math.PI / 2);
      axleBox.translate(s * 0.96, -0.02, az);
      parts.push(axleBox);
      const coil = new THREE.TorusGeometry(0.085, 0.022, 8, 16);
      coil.rotateX(Math.PI / 2);
      coil.translate(s * 0.94, 0.17, az * 0.72);
      parts.push(coil);
    }
    const airSpring = new THREE.CylinderGeometry(0.22, 0.24, 0.19, 18);
    airSpring.translate(s * 0.84, 0.24, 0);
    parts.push(airSpring);
  }
  const bolster = new RoundedBoxGeometry(1.76, 0.22, 0.44, 2, 0.04);
  bolster.translate(0, 0.1, 0);
  parts.push(bolster);
  for (const ez of [-1.05, 1.05]) {
    const transom = new THREE.CylinderGeometry(0.065, 0.065, 1.88, 12);
    transom.rotateZ(Math.PI / 2);
    transom.translate(0, 0.06, ez);
    parts.push(transom);
  }
  // 3rd rail collector shoe bracket on left side
  const shoeBeam = new RoundedBoxGeometry(0.26, 0.075, 0.56, 1, 0.015);
  shoeBeam.translate(-1.18, -0.14, 0);
  parts.push(shoeBeam);
  return safeMergeGeometries(parts);
}

/**
 * Detailed Scharfenberg automatic metro coupler: drawbar, round head, centering cone,
 * electrical contact head, and curved pneumatic brake hoses via TubeGeometry.
 */
export function createScharfenbergCouplerGeometry(dir: 1 | -1 = 1): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const shank = new THREE.CylinderGeometry(0.085, 0.095, 0.62, 16);
  shank.rotateX(Math.PI / 2);
  shank.translate(0, 0, dir * 0.24);
  parts.push(shank);

  const head = new THREE.CylinderGeometry(0.175, 0.175, 0.18, 20);
  head.rotateX(Math.PI / 2);
  head.translate(0, 0, dir * 0.6);
  parts.push(head);

  const cone = new THREE.ConeGeometry(0.065, 0.14, 14);
  cone.rotateX(dir > 0 ? Math.PI / 2 : -Math.PI / 2);
  cone.translate(-0.075 * dir, 0, dir * 0.72);
  parts.push(cone);

  const contactBox = new RoundedBoxGeometry(0.26, 0.12, 0.14, 2, 0.02);
  contactBox.translate(0, 0.18, dir * 0.56);
  parts.push(contactBox);

  for (const s of [-1, 1] as const) {
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.14, -0.04, dir * 0.05),
      new THREE.Vector3(s * 0.19, -0.17, dir * 0.28),
      new THREE.Vector3(s * 0.13, -0.14, dir * 0.52),
    ]);
    parts.push(new THREE.TubeGeometry(hoseCurve, 12, 0.022, 8, false));
  }
  return safeMergeGeometries(parts);
}

/**
 * Multi-ribbed rounded rubber inter-car gangway bellows (5 sculpted arch ribs merged).
 */
export function createMultiRibGangwayGeometry(
  width = 2.28,
  height = 2.48,
  depth = 0.74,
): THREE.BufferGeometry {
  const halfW = width * 0.5;
  const halfH = height * 0.5;
  const wallT = 0.12;
  const ribCount = 5;
  const parts: THREE.BufferGeometry[] = [];
  const outerShape = new THREE.Shape();
  outerShape.moveTo(-halfW, -halfH);
  outerShape.lineTo(halfW, -halfH);
  outerShape.lineTo(halfW, halfH - 0.28);
  outerShape.quadraticCurveTo(halfW, halfH, halfW - 0.34, halfH);
  outerShape.lineTo(-halfW + 0.34, halfH);
  outerShape.quadraticCurveTo(-halfW, halfH, -halfW, halfH - 0.28);
  outerShape.closePath();

  const innerHole = new THREE.Path();
  innerHole.moveTo(-halfW + wallT, -halfH + wallT);
  innerHole.lineTo(halfW - wallT, -halfH + wallT);
  innerHole.lineTo(halfW - wallT, halfH - 0.28);
  innerHole.quadraticCurveTo(halfW - wallT, halfH - wallT, halfW - 0.34, halfH - wallT);
  innerHole.lineTo(-halfW + 0.34, halfH - wallT);
  innerHole.quadraticCurveTo(-halfW + wallT, halfH - wallT, -halfW + wallT, halfH - 0.28);
  innerHole.closePath();
  outerShape.holes.push(innerHole);

  for (let i = 0; i < ribCount; i += 1) {
    const zPos = -depth * 0.42 + (i / (ribCount - 1)) * depth * 0.84;
    const rib = new THREE.ExtrudeGeometry(outerShape, {
      depth: 0.075,
      bevelEnabled: true,
      bevelThickness: 0.028,
      bevelSize: 0.026,
      bevelSegments: 2,
      curveSegments: 8,
    });
    rib.translate(0, 0, zPos - 0.0375);
    parts.push(rib);
  }
  return safeMergeGeometries(parts);
}
