import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createArchedRoofGeometry, safeMergeGeometries } from './shared/sculptedGeometryUtils';

export interface IAlstomCarGeometries {
  readonly bodyShell: THREE.BufferGeometry;
  readonly roofArch: THREE.BufferGeometry;
  readonly noseShell: THREE.BufferGeometry;
  readonly darkMaskBand: THREE.BufferGeometry;
  readonly noseWindshield: THREE.BufferGeometry;
  readonly redStripeBand: THREE.BufferGeometry;
  readonly yellowStripeBand: THREE.BufferGeometry;
  readonly windowBand: THREE.BufferGeometry;
  readonly roofHvacMerged: THREE.BufferGeometry;
  readonly underframeMerged: THREE.BufferGeometry;
  readonly headlightLens: THREE.BufferGeometry;
  readonly headlightRing: THREE.BufferGeometry;
  readonly doorLeafFrame: THREE.BufferGeometry;
  readonly doorLeafGlass: THREE.BufferGeometry;
}

/**
 * Sculpted cross-section profile of Alstom Metropolis 98B:
 * softly canted lower skirt, slightly curved side walls, rounded upper shoulder cant.
 */
function createAlstomBodyCrossSection(halfW: number, height: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-halfW + 0.14, 0.36);
  s.lineTo(halfW - 0.14, 0.36);
  s.quadraticCurveTo(halfW, 0.42, halfW, 0.68);
  s.lineTo(halfW, height - 0.56);
  s.quadraticCurveTo(halfW - 0.04, height - 0.12, halfW - 0.34, height);
  s.lineTo(-halfW + 0.34, height);
  s.quadraticCurveTo(-halfW + 0.04, height - 0.12, -halfW, height - 0.56);
  s.lineTo(-halfW, 0.68);
  s.quadraticCurveTo(-halfW, 0.42, -halfW + 0.14, 0.36);
  s.closePath();
  return s;
}

/**
 * Iconic rounded aerodynamic fiberglass nose of Alstom Metropolis 98B:
 * swept Bezier side profile extruded across car width with smooth bevels.
 */
function createAlstomNoseGeometry(width: number): THREE.BufferGeometry {
  const profile = new THREE.Shape();
  profile.moveTo(0, 0.38);
  profile.lineTo(0.86, 0.4);
  profile.bezierCurveTo(1.1, 0.46, 1.14, 0.86, 1.08, 1.32);
  profile.bezierCurveTo(1.0, 1.88, 0.82, 2.52, 0.54, 2.96);
  profile.bezierCurveTo(0.36, 3.22, 0.14, 3.34, 0, 3.36);
  profile.closePath();
  const geo = new THREE.ExtrudeGeometry(profile, {
    depth: width - 0.12,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.055,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geo.translate(0, 0, -(width - 0.12) * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Flush-mounted dark Alstom front fascia: lower headlamp housing, anti-climber skirt,
 * and black panoramic mask framing the sloped windshield and LED display.
 */
function createAlstomHeadlampMaskBand(): THREE.BufferGeometry {
  const band = new RoundedBoxGeometry(2.38, 0.36, 0.14, 4, 0.05);
  band.translate(0, 0.98, 1.14);
  const brow = new RoundedBoxGeometry(2.34, 1.32, 0.14, 4, 0.06);
  brow.rotateX(-0.27);
  brow.translate(0, 2.18, 0.88);
  const skirt = new RoundedBoxGeometry(2.22, 0.28, 0.18, 3, 0.05);
  skirt.translate(0, 0.52, 1.06);
  return safeMergeGeometries([band, brow, skirt]);
}

function createAlstomNoseWindshield(): THREE.BufferGeometry {
  const glass = new RoundedBoxGeometry(2.14, 0.92, 0.08, 4, 0.04);
  glass.rotateX(-0.27);
  glass.translate(0, 2.06, 0.96);
  return glass;
}

function createAlstomRoofHvacMerged(carLen: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const zOff of [-5.2, 0, 5.2]) {
    const unit = new RoundedBoxGeometry(1.78, 0.22, 2.65, 3, 0.07);
    unit.translate(0, 3.52, zOff);
    parts.push(unit);
  }
  const railL = new THREE.CylinderGeometry(0.032, 0.032, carLen - 1.4, 10);
  railL.rotateX(Math.PI / 2);
  railL.translate(-0.98, 3.44, 0);
  const railR = railL.clone();
  railR.translate(1.96, 0, 0);
  parts.push(railL, railR);
  return safeMergeGeometries(parts);
}

function createAlstomUnderframeMerged(carLen: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const spine = new RoundedBoxGeometry(1.92, 0.3, carLen - 1.2, 2, 0.05);
  spine.translate(0, 0.28, 0);
  parts.push(spine);
  for (const zOff of [-3.1, 0, 3.1]) {
    const eqBox = new RoundedBoxGeometry(2.28, 0.34, 2.1, 2, 0.05);
    eqBox.translate(0, 0.24, zOff);
    parts.push(eqBox);
  }
  const tank = new THREE.CylinderGeometry(0.14, 0.14, 1.85, 14);
  tank.rotateX(Math.PI / 2);
  tank.translate(0.74, 0.18, 1.55);
  parts.push(tank);
  return safeMergeGeometries(parts);
}

export function createAlstomCarGeometries(carLength = 18.6): IAlstomCarGeometries {
  const bodyShape = createAlstomBodyCrossSection(1.36, 3.32);
  const bodyShell = new THREE.ExtrudeGeometry(bodyShape, {
    depth: carLength,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
    curveSegments: 10,
  });
  bodyShell.translate(0, 0, -carLength * 0.5);
  bodyShell.computeVertexNormals();

  const roofArch = createArchedRoofGeometry(2.58, carLength + 0.12, 0.26, 0.13);
  roofArch.translate(0, 3.3, 0);

  const noseShell = createAlstomNoseGeometry(2.7);
  const darkMaskBand = createAlstomHeadlampMaskBand();

  const redL = new RoundedBoxGeometry(0.05, 0.22, carLength - 0.18, 2, 0.015);
  redL.translate(-1.365, 1.1, 0);
  const redR = redL.clone();
  redR.translate(2.73, 0, 0);
  const redStripeBand = safeMergeGeometries([redL, redR]);

  const yelL = new RoundedBoxGeometry(0.05, 0.14, carLength - 0.18, 2, 0.012);
  yelL.translate(-1.368, 0.89, 0);
  const yelR = yelL.clone();
  yelR.translate(2.736, 0, 0);
  const yellowStripeBand = safeMergeGeometries([yelL, yelR]);

  const winL = new RoundedBoxGeometry(0.045, 0.96, carLength - 0.55, 2, 0.015);
  winL.translate(-1.352, 2.15, 0);
  const winR = winL.clone();
  winR.translate(2.704, 0, 0);
  const windowBand = safeMergeGeometries([winL, winR]);

  const headlightLens = new THREE.CylinderGeometry(0.095, 0.095, 0.05, 20);
  headlightLens.rotateX(Math.PI / 2);
  const headlightRing = new THREE.TorusGeometry(0.104, 0.016, 10, 22);

  const doorLeafFrame = new RoundedBoxGeometry(0.06, 2.02, 0.64, 2, 0.015);
  const doorLeafGlass = new RoundedBoxGeometry(0.068, 0.92, 0.44, 2, 0.012);
  doorLeafGlass.translate(0, 0.32, 0);

  return {
    bodyShell,
    roofArch,
    noseShell,
    darkMaskBand,
    noseWindshield: createAlstomNoseWindshield(),
    redStripeBand,
    yellowStripeBand,
    windowBand,
    roofHvacMerged: createAlstomRoofHvacMerged(carLength),
    underframeMerged: createAlstomUnderframeMerged(carLength),
    headlightLens,
    headlightRing,
    doorLeafFrame,
    doorLeafGlass,
  };
}
