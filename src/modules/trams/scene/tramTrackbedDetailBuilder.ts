import * as THREE from 'three';
import {
  sampleTramRouteSpline,
  sampleTramTrackPose,
  TRAM_LEFT_TRACK_OFFSET_M,
  TRAM_RIGHT_TRACK_OFFSET_M,
  type ITramStopSpec,
  type TramLineId,
} from '../routes';
import { createRoundedPanelGeometry, registerTramVram } from '../vehicles/tramVehicleAssets';
import { getTramStreetCorridorBounds, isInIsolatedTramZone } from './tramZoneIsolationSpec';

export const TRAM_CROSSING_SLAB_TOP_Y_M = 0.042;
export const TRAM_ZEBRA_STRIPE_Y_M = 0.052;

export interface ITramTrackbedDetailOptions {
  readonly lineId: TramLineId;
  readonly totalLengthM: number;
  readonly stops: readonly ITramStopSpec[];
  readonly maxAnisotropy: number;
}

function createBallastSleeperTextures(maxAniso: number): {
  readonly albedo: THREE.CanvasTexture;
  readonly bump: THREE.CanvasTexture;
} {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const bc = document.createElement('canvas');
  bc.width = 512;
  bc.height = 512;
  const bctx = bc.getContext('2d');
  if (ctx && bctx) {
    let seed = 8821;
    const rand = (): number => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    ctx.fillStyle = '#5c5852';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6500; i += 1) {
      const v = 58 + Math.floor(rand() * 68);
      ctx.fillStyle = `rgb(${v + 4},${v + 1},${v - 2})`;
      ctx.fillRect(rand() * 512, rand() * 512, 3 + rand() * 4, 3 + rand() * 4);
      const bv = 70 + Math.floor(rand() * 115);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(rand() * 512, rand() * 512, 3, 3);
    }
    // Concrete sleepers centered symmetrically on -1.60m (px 122) & +1.60m (px 390) tracks
    for (let y = 14; y < 512; y += 42) {
      ctx.fillStyle = '#7c7f82';
      ctx.fillRect(24, y, 196, 13);
      ctx.fillRect(292, y, 196, 13);
      ctx.fillStyle = '#3f434a';
      ctx.fillRect(54, y + 2, 16, 9);
      ctx.fillRect(174, y + 2, 16, 9);
      ctx.fillRect(322, y + 2, 16, 9);
      ctx.fillRect(442, y + 2, 16, 9);
      bctx.fillStyle = '#d4d4d4';
      bctx.fillRect(24, y, 196, 13);
      bctx.fillRect(292, y, 196, 13);
    }
  }
  const albedo = new THREE.CanvasTexture(c);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = maxAniso;
  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = maxAniso;
  return {
    albedo: registerTramVram(albedo, 'texture', 'tram-ballast-a'),
    bump: registerTramVram(bump, 'texture', 'tram-ballast-b'),
  };
}

function buildCurbAndBallastRibbons(
  lineId: TramLineId,
  totalLengthM: number,
  ballastMat: THREE.Material,
  curbMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const dummy = new THREE.Object3D();

  // Raised granite separation curbs along both sides of the tramway corridor
  const curbSpacing = 8;
  const curbCount = Math.floor(totalLengthM / curbSpacing);
  const curbGeo = createRoundedPanelGeometry(0.24, 0.16, curbSpacing + 0.15, 0.03, 0.01);
  const curbInst = new THREE.InstancedMesh(curbGeo, curbMat, curbCount * 2);
  curbInst.frustumCulled = false;
  curbInst.receiveShadow = true;
  curbInst.castShadow = true;
  let cIdx = 0;
  for (let i = 0; i < curbCount; i += 1) {
    const s = i * curbSpacing + 4;
    if (lineId === '9' && s >= 1925 && s <= 2475) continue;
    if (isInIsolatedTramZone(lineId, s, 4)) continue;
    const smp = sampleTramRouteSpline(s, lineId);
    const cosY = Math.cos(smp.yawRad);
    const sinY = Math.sin(smp.yawRad);
    for (const lat of [-3.22, 3.16] as const) {
      dummy.position.set(smp.x + cosY * lat, smp.y + 0.08, smp.z - sinY * lat);
      dummy.rotation.set(smp.pitchRad, smp.yawRad, 0, 'YXZ');
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      curbInst.setMatrixAt(cIdx, dummy.matrix);
      cIdx += 1;
    }
  }
  curbInst.count = cIdx;
  curbInst.instanceMatrix.needsUpdate = true;
  g.add(curbInst);

  // Crushed stone ballast + concrete sleeper slabs strictly on public street turnout/boulevard sections
  const { streetStartM, streetEndM } = getTramStreetCorridorBounds(lineId);
  const ballastRanges: readonly [number, number][] =
    lineId === '17'
      ? [[streetStartM + 5, 360], [1150, 1340], [3350, streetEndM - 5]]
      : [[streetStartM + 5, 290], [2740, 2960], [3220, streetEndM - 5]];
  const slabGeo = registerTramVram(new THREE.PlaneGeometry(6.1, 10.2), 'geometry', `ballast-slab-${lineId}`);
  slabGeo.rotateX(-Math.PI * 0.5);
  for (const [fromS, toS] of ballastRanges) {
    for (let s = fromS + 5; s < toS; s += 10) {
      if (isInIsolatedTramZone(lineId, s, 2)) continue;
      const smp = sampleTramRouteSpline(s, lineId);
      const m = new THREE.Mesh(slabGeo, ballastMat);
      m.position.set(smp.x, smp.y + 0.04, smp.z);
      m.rotation.set(smp.pitchRad, smp.yawRad, 0, 'YXZ');
      m.receiveShadow = true;
      g.add(m);
    }
  }
  return g;
}

function buildCrossingSlabsAndZebras(
  lineId: TramLineId,
  stops: readonly ITramStopSpec[],
  concreteMat: THREE.Material,
  zebraMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  // Crossing slabs & zebra bars stay strictly below TRAM_STEEL_RAIL_TOP_Y_M (0.088m) so steel rails stay continuously visible
  const slabGeo = createRoundedPanelGeometry(6.3, 0.04, 13.5, 0.04, 0.008);
  const jctDeckGeo = createRoundedPanelGeometry(20.4, 0.04, 22.0, 0.04, 0.008);
  const zebraBarGeo = registerTramVram(new THREE.PlaneGeometry(0.46, 3.2), 'geometry', `zebra-bar-${lineId}`);
  zebraBarGeo.rotateX(-Math.PI * 0.5);
  const stopLineGeo = registerTramVram(new THREE.PlaneGeometry(6.4, 0.36), 'geometry', `stop-line-${lineId}`);
  stopLineGeo.rotateX(-Math.PI * 0.5);

  for (const stop of stops) {
    if (stop.isTerminalLoop) continue;
    const sCross = Math.max(25, stop.distanceM - 22);
    if (isInIsolatedTramZone(lineId, sCross, 6)) continue;
    const smp = sampleTramRouteSpline(sCross, lineId);
    const crossGroup = new THREE.Group();
    crossGroup.position.set(smp.x, smp.y, smp.z);
    crossGroup.rotation.set(smp.pitchRad, smp.yawRad, 0, 'YXZ');

    const slab = new THREE.Mesh(slabGeo, concreteMat);
    slab.position.set(0, TRAM_CROSSING_SLAB_TOP_Y_M - 0.02, 0);
    slab.receiveShadow = true;
    crossGroup.add(slab);

    for (let zx = -10.8; zx <= 10.8; zx += 0.96) {
      const overRail =
        Math.abs(zx + 2.32) < 0.28 ||
        Math.abs(zx + 0.88) < 0.28 ||
        Math.abs(zx - 0.88) < 0.28 ||
        Math.abs(zx - 2.32) < 0.28;
      if (overRail) continue;
      const bar = new THREE.Mesh(zebraBarGeo, zebraMat);
      bar.position.set(zx, TRAM_ZEBRA_STRIPE_Y_M, 0);
      crossGroup.add(bar);
    }
    g.add(crossGroup);
  }

  // Paved grooved-rail intersection crossing plates (płyty przejazdowe) at signalized Warsaw junctions
  const junctionStations =
    lineId === '17' ? [292, 1188, 1658, 2628] : [448, 1288, 1708, 2608];
  for (const sJct of junctionStations) {
    const smp = sampleTramRouteSpline(sJct, lineId);
    const jctGroup = new THREE.Group();
    jctGroup.position.set(smp.x, smp.y, smp.z);
    jctGroup.rotation.set(smp.pitchRad, smp.yawRad, 0, 'YXZ');

    const deck = new THREE.Mesh(jctDeckGeo, concreteMat);
    deck.position.set(0, TRAM_CROSSING_SLAB_TOP_Y_M - 0.02, 0);
    deck.receiveShadow = true;
    jctGroup.add(deck);

    // Roadway white stop lines flanking the tramway crossing
    for (const side of [-1, 1] as const) {
      const stopLine = new THREE.Mesh(stopLineGeo, zebraMat);
      stopLine.position.set(side * 6.8, TRAM_ZEBRA_STRIPE_Y_M, 11.4);
      jctGroup.add(stopLine);
    }
    g.add(jctGroup);
  }
  return g;
}

function buildOncomingCatenaryAndInsulators(
  lineId: TramLineId,
  totalLengthM: number,
  stops: readonly ITramStopSpec[],
  wireMat: THREE.Material,
  insulatorMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const contactPts: THREE.Vector3[] = [];
  const messengerPts: THREE.Vector3[] = [];
  const startS = lineId === '17' ? 208 : stops[0].distanceM;
  const endS = stops[stops.length - 1].distanceM;
  for (let s = startS; s <= endS; s += 12) {
    const smp = sampleTramTrackPose(s, lineId, 'oncoming');
    contactPts.push(new THREE.Vector3(smp.x, smp.y + 5.35, smp.z));
    messengerPts.push(new THREE.Vector3(smp.x, smp.y + 6.02, smp.z));
  }
  const cWire = new THREE.Mesh(
    registerTramVram(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(contactPts), 220, 0.015, 5, false), 'geometry', `on-cwire-${lineId}`),
    wireMat,
  );
  const mWire = new THREE.Mesh(
    registerTramVram(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(messengerPts), 160, 0.012, 5, false), 'geometry', `on-mwire-${lineId}`),
    wireMat,
  );
  g.add(cWire, mWire);

  // Ceramic brown insulators & dropper hangers directly over both -1.60m and +1.60m contact wires
  const spacing = 34;
  const count = Math.floor(totalLengthM / spacing);
  const insGeo = registerTramVram(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 8), 'geometry', `cat-ins-${lineId}`);
  const insInst = new THREE.InstancedMesh(insGeo, insulatorMat, count * 2);
  insInst.frustumCulled = false;
  const dummy = new THREE.Object3D();
  let insIdx = 0;
  for (let i = 0; i < count; i += 1) {
    const s = i * spacing + 14;
    if (isInIsolatedTramZone(lineId, s, 4)) continue;
    const smp = sampleTramRouteSpline(s, lineId);
    const cosY = Math.cos(smp.yawRad);
    const sinY = Math.sin(smp.yawRad);
    for (const lat of [TRAM_LEFT_TRACK_OFFSET_M, TRAM_RIGHT_TRACK_OFFSET_M] as const) {
      dummy.position.set(smp.x + cosY * lat, smp.y + 5.56, smp.z - sinY * lat);
      dummy.rotation.set(0, smp.yawRad, 0);
      dummy.updateMatrix();
      insInst.setMatrixAt(insIdx, dummy.matrix);
      insIdx += 1;
    }
  }
  insInst.count = insIdx;
  insInst.instanceMatrix.needsUpdate = true;
  g.add(insInst);
  return g;
}

/**
 * Adds multi-layered Warsaw tramway infrastructure: ballast + sleepers on depot/turnout zones,
 * raised granite separation curbs, concrete crossing slabs with zebra stripes, and oncoming-track
 * overhead 600V DC catenary wires + insulators.
 */
export function buildTramTrackbedDetailGroup(opts: ITramTrackbedDetailOptions): THREE.Group {
  const group = new THREE.Group();
  const balTex = createBallastSleeperTextures(opts.maxAnisotropy);
  const ballastMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: balTex.albedo,
      bumpMap: balTex.bump,
      bumpScale: 0.06,
      roughness: 0.94,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    }),
    'material',
    `tram-ballast-mat-${opts.lineId}`,
  );
  const curbMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x8f949c, roughness: 0.84, metalness: 0.08 }),
    'material',
    `tram-curb-mat-${opts.lineId}`,
  );
  const concreteMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x7b828b, roughness: 0.86, metalness: 0.06 }),
    'material',
    `tram-crossing-mat-${opts.lineId}`,
  );
  const zebraMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.72, metalness: 0.04, polygonOffset: true, polygonOffsetFactor: -4 }),
    'material',
    `tram-zebra-mat-${opts.lineId}`,
  );
  const wireMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.32, metalness: 0.82 }),
    'material',
    `tram-onwire-mat-${opts.lineId}`,
  );
  const insulatorMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.36, metalness: 0.25 }),
    'material',
    `tram-ins-mat-${opts.lineId}`,
  );

  group.add(
    buildCurbAndBallastRibbons(opts.lineId, opts.totalLengthM, ballastMat, curbMat),
    buildCrossingSlabsAndZebras(opts.lineId, opts.stops, concreteMat, zebraMat),
    buildOncomingCatenaryAndInsulators(opts.lineId, opts.totalLengthM, opts.stops, wireMat, insulatorMat),
  );
  return group;
}
