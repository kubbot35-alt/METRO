import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BaseLedDisplay, type ILedDestinationDisplay } from '../scene/shared/ledMatrixPainter';
import {
  createArchedRoofGeometry,
  createFlangedWheelsetGeometry,
  createMultiRibGangwayGeometry,
} from '../scene/shared/sculptedGeometryUtils';
import { createErgonomicPassengerSeatGeometry } from '../scene/shared/sculptedInteriorAndHumanGeo';
import {
  VARSOVIA_DIMENSIONS,
  type ISkodaVarsoviaGeometries,
  type ISkodaVarsoviaMaterials,
} from './skodaVarsoviaTypes';

export class SkodaLedDisplay extends BaseLedDisplay {
  public constructor(maxAnisotropy = 4, initialDest = 'KABATY') {
    super(
      {
        width: 512,
        height: 128,
        backgroundHex: '#070707',
        borderHex: null,
        textColorHex: '#ff9814',
        textGlowHex: '#ff6a00',
        gridDotColor: '#141414',
        gridLineColor: 'rgba(0, 0, 0, 0.42)',
        resolveBadgeColors: () => ({ bg: '#161616', fg: '#ff9814' }),
      },
      maxAnisotropy,
      initialDest,
    );
  }
}

export function createSkodaLedDisplay(maxAnisotropy = 4): ILedDestinationDisplay {
  return new SkodaLedDisplay(maxAnisotropy);
}

function makeStandardMat(color: number, roughness: number, metalness: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function makeCarPaintMat(color: number, roughness: number, metalness: number): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16,
    envMapIntensity: 0.65,
  });
}

function createSkodaLightAndGlassMaterials(ledTexture: THREE.CanvasTexture, lcdTexture?: THREE.Texture) {
  return {
    windowGlass: new THREE.MeshPhysicalMaterial({
      color: 0x0b1118, roughness: 0.1, metalness: 0.06, clearcoat: 0.1, clearcoatRoughness: 0.1,
      envMapIntensity: 0.12, transparent: true, opacity: 0.18, side: THREE.DoubleSide,
    }),
    windshieldGlass: new THREE.MeshPhysicalMaterial({
      color: 0x0a1017, roughness: 0.1, metalness: 0.04, clearcoat: 0.08, clearcoatRoughness: 0.1,
      envMapIntensity: 0.08, transparent: true, opacity: 0.12,
    }),
    ceilingLed: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e5, emissiveIntensity: 0.52, roughness: 0.2 }),
    ledBoard: new THREE.MeshStandardMaterial({ map: ledTexture, emissiveMap: ledTexture, emissive: 0xffffff, emissiveIntensity: 0.58, roughness: 0.2, metalness: 0.1 }),
    lcdScreen: new THREE.MeshStandardMaterial({ map: lcdTexture ?? null, emissiveMap: lcdTexture ?? null, color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.52, roughness: 0.2 }),
    frontHeadlight: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.5, roughness: 0.1 }),
    frontMarker: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.1 }),
    rearHeadlight: new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff1111, emissiveIntensity: 1.4, roughness: 0.1 }),
    rearMarker: new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0x000000, emissiveIntensity: 0.0, roughness: 0.2 }),
    lightBeam: new THREE.MeshBasicMaterial({ color: 0xe6f2ff, transparent: true, opacity: 0.06, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  };
}

export function createSkodaMaterials(ledTexture: THREE.CanvasTexture, lcdTexture?: THREE.Texture): ISkodaVarsoviaMaterials {
  return {
    whiteBody: makeCarPaintMat(0xf2f4f7, 0.2, 0.16),
    roofSilver: makeCarPaintMat(0xb5bcc4, 0.28, 0.55),
    blackBand: makeCarPaintMat(0x121417, 0.12, 0.35),
    warsawYellow: makeCarPaintMat(0xf5c71a, 0.22, 0.14),
    warsawRed: makeCarPaintMat(0xd61f2c, 0.2, 0.16),
    underframe: makeStandardMat(0x1d2024, 0.68, 0.45),
    steelWheel: makeStandardMat(0x747e8a, 0.2, 0.94),
    gangwayRubber: makeStandardMat(0x181a1e, 0.88, 0.08),
    interiorFloor: makeStandardMat(0x555960, 0.78, 0.08),
    interiorWall: makeStandardMat(0xe3e7ec, 0.5, 0.08),
    seatRed: makeStandardMat(0xc81e2b, 0.72, 0.04),
    handrailYellow: makeStandardMat(0xf5c71a, 0.18, 0.55),
    ...createSkodaLightAndGlassMaterials(ledTexture, lcdTexture),
  };
}

function createDoorFrameGeometry(): THREE.ExtrudeGeometry {
  const [doorW, doorH, winW, winH, winY] = [0.65, 2.04, 0.44, 1.24, 0.2];
  const shape = new THREE.Shape();
  shape.moveTo(-doorW / 2, -doorH / 2);
  shape.lineTo(doorW / 2, -doorH / 2);
  shape.lineTo(doorW / 2, doorH / 2);
  shape.lineTo(-doorW / 2, doorH / 2);
  shape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-winW / 2, winY - winH / 2);
  hole.lineTo(winW / 2, winY - winH / 2);
  hole.lineTo(winW / 2, winY + winH / 2);
  hole.lineTo(-winW / 2, winY + winH / 2);
  hole.closePath();
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.042, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 2,
  });
  geo.translate(0, 0, -0.021);
  geo.rotateY(Math.PI / 2);
  return geo;
}

function createExteriorPierGeometries(d: typeof VARSOVIA_DIMENSIONS) {
  return {
    pierWhiteSkirt: new THREE.BoxGeometry(0.07, 0.14, 3.48),
    pierRed: new THREE.BoxGeometry(0.07, 0.5, 3.48),
    pierYellow: new THREE.BoxGeometry(0.07, 0.22, 3.48),
    pierBlackSill: new THREE.BoxGeometry(0.07, 0.1, 3.48),
    pierPillar: new THREE.BoxGeometry(0.07, 1.06, 0.44),
    pierGlass: new THREE.BoxGeometry(0.02, 1.04, 2.62),
    endWhiteSkirt: new THREE.BoxGeometry(0.07, 0.14, 1.74),
    endRed: new THREE.BoxGeometry(0.07, 0.5, 1.74),
    endYellow: new THREE.BoxGeometry(0.07, 0.22, 1.74),
    endBlackSill: new THREE.BoxGeometry(0.07, 0.1, 1.74),
    endBlackUpper: new THREE.BoxGeometry(0.07, 1.06, 1.74),
    upperBlackHeader: new THREE.BoxGeometry(0.07, 0.18, d.carLength),
    cantrailWhite: new RoundedBoxGeometry(0.12, 0.3, d.carLength, 2, 0.03),
  };
}

function createStreamlinedHvacFairing(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.84, 0);
  shape.lineTo(0.84, 0);
  shape.quadraticCurveTo(0.82, 0.16, 0.62, 0.21);
  shape.lineTo(-0.62, 0.21);
  shape.quadraticCurveTo(-0.82, 0.16, -0.84, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 3.1, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.08, bevelSegments: 3, curveSegments: 8,
  });
  geo.translate(0, -0.09, -1.55);
  geo.computeVertexNormals();
  return geo;
}

function createStructuralAndGangwayGeometries(d: typeof VARSOVIA_DIMENSIONS) {
  return {
    seatBase: createErgonomicPassengerSeatGeometry(3.06),
    seatBack: new RoundedBoxGeometry(0.08, 0.44, 3.06, 2, 0.025),
    floorSlab: new THREE.BoxGeometry(d.carWidth - 0.08, 0.14, d.carLength),
    underSkirt: new RoundedBoxGeometry(d.carWidth - 0.16, 0.2, d.carLength - 0.2, 2, 0.04),
    roofCenter: createArchedRoofGeometry(2.38, d.carLength, 0.16, 0.12),
    hvacUnit: createStreamlinedHvacFairing(),
    ceilingSlab: new THREE.BoxGeometry(2.2, 0.05, d.carLength),
    ceilingLedStrip: new RoundedBoxGeometry(0.12, 0.03, d.carLength - 0.6, 1, 0.01),
    endFrameSide: new RoundedBoxGeometry(0.46, 2.4, 0.14, 2, 0.03),
    endFrameTop: new RoundedBoxGeometry(d.carWidth - 0.1, 0.42, 0.14, 2, 0.03),
    gangwaySide: createMultiRibGangwayGeometry(2.22, 2.44, d.gangwayGap + 0.14),
    gangwayTop: new RoundedBoxGeometry(2.1, 0.12, d.gangwayGap + 0.14, 2, 0.03),
    gangwayFloor: new THREE.BoxGeometry(2.1, 0.12, d.gangwayGap + 0.16),
  };
}

export function createSkodaGeometries(): ISkodaVarsoviaGeometries {
  const d = VARSOVIA_DIMENSIONS;
  const doorGlass = new THREE.BoxGeometry(0.015, 1.26, 0.46);
  doorGlass.translate(0, 0.2, 0);
  const wheel = createFlangedWheelsetGeometry(0.425);
  const axle = new THREE.CylinderGeometry(0.075, 0.075, 1.56, 12);
  axle.rotateZ(Math.PI / 2);
  const horizRail = new THREE.CylinderGeometry(0.018, 0.018, 17.8, 12);
  horizRail.rotateX(Math.PI / 2);
  return {
    ...createExteriorPierGeometries(d),
    ...createStructuralAndGangwayGeometries(d),
    doorFrame: createDoorFrameGeometry(),
    doorGlass, wheel, axle, horizRail,
    verticalPole: new THREE.CylinderGeometry(0.02, 0.02, 2.28, 12),
    lcdCasing: new RoundedBoxGeometry(0.68, 0.24, 0.06, 2, 0.014),
    lcdScreenPlane: new THREE.PlaneGeometry(0.62, 0.2),
  };
}
