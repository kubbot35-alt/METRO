import * as THREE from 'three';
import { createManagedWtpLiveService, releaseManagedWtpLiveService } from '../../../core';
import {
  LINE_9_STOPS,
  LINE_17_STOPS,
  sampleTramRouteSpline,
  sampleTramTrackPose,
  type ITramStopSpec,
  type TramLineId,
} from '../routes';
import type { TramStartMode } from '../routes';
import { createRoundedPanelGeometry, registerTramVram } from '../vehicles/tramVehicleAssets';
import { createStopWaitingPassengersGroup } from './stopPassengersBuilder';

export interface IStopsAndLandmarksRig {
  readonly group: THREE.Group;
  setLine(lineId: TramLineId): void;
  setStartMode(startMode: TramStartMode): void;
  update(elapsedSec: number): void;
}

function createWtpStopPlateTexture(stop: ITramStopSpec, lineId: TramLineId): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 320);
    // Warsaw WTP yellow header + crimson band
    ctx.fillStyle = '#f5c71a';
    ctx.fillRect(0, 0, 256, 78);
    ctx.fillStyle = '#d61f2c';
    ctx.fillRect(0, 78, 256, 22);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WTP · TRAM', 128, 50);

    // Line number box
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(36, 122, 184, 88);
    ctx.fillStyle = '#f5c71a';
    ctx.font = 'bold 58px "JetBrains Mono", monospace';
    ctx.fillText(lineId, 128, 186);

    // Stop name
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(stop.namePl.slice(0, 18).toUpperCase(), 128, 260);
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('STREFA 1 · WARSZAWA', 128, 294);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return registerTramVram(tex, 'texture', `tram-plate-${lineId}-${stop.id}`);
}

function createStopSipTexture(stop: ITramStopSpec, lineId: TramLineId): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#f5c71a';
    ctx.fillRect(0, 0, 512, 56);
    ctx.fillStyle = '#d61f2c';
    ctx.fillRect(0, 56, 512, 12);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px "Chakra Petch", sans-serif';
    ctx.fillText(`WTP · ${stop.namePl.toUpperCase()}`, 18, 38);

    const wtpSvc = createManagedWtpLiveService({ autoPolling: false });
    const snapshot = wtpSvc.getSnapshot();
    releaseManagedWtpLiveService(wtpSvc);
    const deps =
      lineId === '17'
        ? [
            { line: '17', dest: 'PKP Służewiec (Pętla)', min: Math.max(1, Math.round(2 * snapshot.activeGameplayEffect.aiHeadwayMultiplier)) },
            { line: '31', dest: 'Metro Wierzbno', min: 4 },
            { line: '33', dest: 'Metro Młociny', min: 7 },
          ]
        : [
            { line: '9', dest: 'Wiatraczna (Pętla)', min: Math.max(1, Math.round(2 * snapshot.activeGameplayEffect.aiHeadwayMultiplier)) },
            { line: '24', dest: 'Nowe Bemowo', min: 5 },
            { line: '7', dest: 'Kawęczyńska-Bazylika', min: 8 },
          ];
    ctx.font = 'bold 24px "JetBrains Mono", monospace';
    deps.forEach((dep, idx) => {
      const y = 112 + idx * 46;
      ctx.fillStyle = '#f5c71a';
      ctx.fillText(dep.line.padEnd(4, ' '), 20, y);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(dep.dest.slice(0, 18), 95, y);
      ctx.fillStyle = '#34d399';
      ctx.fillText(`${dep.min} min`, 400, y);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return registerTramVram(tex, 'texture', `tram-sip-${lineId}-${stop.id}`);
}

function createVistulaNormalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#8080ff';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 8) {
      ctx.fillStyle = y % 16 === 0 ? '#9292ff' : '#6e6eff';
      ctx.fillRect(0, y, 256, 4);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 18);
  return registerTramVram(tex, 'texture', 'vistula-normal');
}

/**
 * Builds human-scaled Warsaw WTP tram stop shelters & slim `Ø 8 cm × 2.7 m` stop poles
 * (`35 × 45 cm` WTP plate) for BOTH Line 9 and Line 17, plus signature Warsaw Line 9 landmarks
 * (PKiN, Palma, Most Poniatowskiego towers & Vistula River, PGE Narodowy) with real shadows.
 */
export function createStopsAndLandmarksRig(): IStopsAndLandmarksRig {
  const group = new THREE.Group();

  const platformGeo = createRoundedPanelGeometry(2.4, 0.30, 32, 0.06, 0.018);
  const tactileGeo = createRoundedPanelGeometry(0.24, 0.32, 31.4, 0.02, 0.008);
  const shelterRoofGeo = createRoundedPanelGeometry(1.75, 0.08, 6.2, 0.03, 0.01);
  const shelterPostGeo = registerTramVram(new THREE.CylinderGeometry(0.03, 0.03, 2.38, 8), 'geometry', 'tram-sh-post');
  const shelterGlassGeo = createRoundedPanelGeometry(0.025, 2.15, 6.0, 0.01, 0.005);
  const benchGeo = createRoundedPanelGeometry(0.42, 0.06, 2.4, 0.015, 0.006);
  // Realistic slim Warsaw WTP stop pole: Ø 8 cm (radius 0.04m) × 2.7m tall + 35×45 cm plate!
  const stopPoleGeo = registerTramVram(new THREE.CylinderGeometry(0.04, 0.04, 2.7, 10), 'geometry', 'tram-wtp-pole');
  const stopPlateGeo = createRoundedPanelGeometry(0.35, 0.45, 0.03, 0.015, 0.005);
  const sipGeo = createRoundedPanelGeometry(1.18, 0.56, 0.11, 0.03, 0.008);
  const sipPostGeo = registerTramVram(new THREE.CylinderGeometry(0.045, 0.055, 2.02, 10), 'geometry', 'tram-sip-post');

  const platCanvas = document.createElement('canvas');
  platCanvas.width = 256;
  platCanvas.height = 256;
  const pCtx = platCanvas.getContext('2d');
  if (pCtx) {
    pCtx.fillStyle = '#5a636f';
    pCtx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 32) {
        const dv = ((x * 11 + y * 7) % 17) - 8;
        pCtx.fillStyle = `rgb(${88 + dv},${96 + dv},${108 + dv})`;
        pCtx.fillRect(x + 1, y + 1, 30, 30);
      }
    }
  }
  const platTex = registerTramVram(new THREE.CanvasTexture(platCanvas), 'texture', 'tram-stop-plat-tex');
  platTex.colorSpace = THREE.SRGBColorSpace;
  platTex.wrapS = THREE.RepeatWrapping;
  platTex.wrapT = THREE.RepeatWrapping;
  platTex.repeat.set(2, 22);
  const platformMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: platTex,
      bumpMap: platTex,
      bumpScale: 0.018,
      roughness: 0.84,
      metalness: 0.06,
    }),
    'material',
    'tram-stop-plat',
  );
  const yellowMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xe5b91a, roughness: 0.45, metalness: 0.14 }),
    'material',
    'tram-wtp-yellow',
  );
  const poleMetalMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x2a313b, roughness: 0.44, metalness: 0.68 }),
    'material',
    'tram-pole-metal',
  );
  const benchWoodMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.78, metalness: 0.05 }),
    'material',
    'tram-bench-wood',
  );
  const shelterGlassMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0xcbe4fa,
      transparent: true,
      opacity: 0.22,
      roughness: 0.12,
      envMapIntensity: 0.14,
      depthWrite: false,
    }),
    'material',
    'tram-shelter-glass',
  );
  const darkFrameMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x161b23, roughness: 0.46, metalness: 0.62 }),
    'material',
    'tram-shelter-frame',
  );
  const wtpRedMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xc81e2b, roughness: 0.42, metalness: 0.14 }),
    'material',
    'tram-wtp-red-band',
  );
  const timetableMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.52, metalness: 0.06 }),
    'material',
    'tram-shelter-timetable',
  );
  const fasciaYellowGeo = createRoundedPanelGeometry(0.06, 0.11, 6.18, 0.01, 0.004);
  const fasciaRedGeo = createRoundedPanelGeometry(0.06, 0.055, 6.18, 0.01, 0.004);
  const timetableGeo = createRoundedPanelGeometry(0.05, 0.92, 1.35, 0.02, 0.006);

  const buildStopsGroup = (lineId: TramLineId, stops: readonly ITramStopSpec[]): THREE.Group => {
    const lineStopsGroup = new THREE.Group();
    for (const stop of stops) {
      const sample = sampleTramTrackPose(stop.distanceM, lineId, 'player');
      const stopRoot = new THREE.Group();
      stopRoot.position.set(sample.x, sample.y, sample.z);
      stopRoot.rotation.set(sample.pitchRad, sample.yawRad, 0, 'YXZ');

      // Right-hand platform aligned cleanly 14cm from the 2.40m tram body (+1.20m -> +1.34m edge)
      const plat = new THREE.Mesh(platformGeo, platformMat);
      plat.position.set(2.54, 0.14, 0);
      plat.receiveShadow = true;
      plat.castShadow = true;

      const tactile = new THREE.Mesh(tactileGeo, yellowMat);
      tactile.position.set(1.50, 0.155, 0);
      tactile.receiveShadow = true;

      // Slim dark-graphite Warsaw glass shelter with WTP yellow-red fascia, timetable showcase & timber bench
      const roof = new THREE.Mesh(shelterRoofGeo, darkFrameMat);
      roof.position.set(2.80, 2.52, 0);
      roof.castShadow = true;
      roof.receiveShadow = true;

      const fasciaY = new THREE.Mesh(fasciaYellowGeo, yellowMat);
      fasciaY.position.set(1.94, 2.58, 0);
      const fasciaR = new THREE.Mesh(fasciaRedGeo, wtpRedMat);
      fasciaR.position.set(1.94, 2.49, 0);

      const backGlass = new THREE.Mesh(shelterGlassGeo, shelterGlassMat);
      backGlass.position.set(3.62, 1.38, 0);

      const timetable = new THREE.Mesh(timetableGeo, timetableMat);
      timetable.position.set(3.56, 1.48, -1.65);

      for (const pz of [-2.9, 0, 2.9] as const) {
        const post = new THREE.Mesh(shelterPostGeo, darkFrameMat);
        post.position.set(3.60, 1.35, pz);
        post.castShadow = true;
        stopRoot.add(post);
      }

      const bench = new THREE.Mesh(benchGeo, benchWoodMat);
      bench.position.set(3.26, 0.62, 0);
      bench.castShadow = true;

      // Human-scaled WTP Stop Pole (Ø 8cm × 2.7m) + 35×45cm WTP route plate
      const pole = new THREE.Mesh(stopPoleGeo, poleMetalMat);
      pole.position.set(1.95, 1.48, -13.6);
      pole.castShadow = true;

      const plateTex = createWtpStopPlateTexture(stop, lineId);
      const plateMat = registerTramVram(
        new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.35, metalness: 0.1 }),
        'material',
        `tram-plate-mat-${lineId}-${stop.id}`,
      );
      const plate = new THREE.Mesh(stopPlateGeo, darkFrameMat);
      plate.position.set(1.95, 2.52, -13.6);
      const plateFaceGeo = registerTramVram(new THREE.PlaneGeometry(0.33, 0.43), 'geometry', `tram-pface-${lineId}-${stop.id}`);
      const pFront = new THREE.Mesh(plateFaceGeo, plateMat);
      pFront.position.z = 0.018;
      const pBack = new THREE.Mesh(plateFaceGeo, plateMat);
      pBack.position.z = -0.018;
      pBack.rotation.y = Math.PI;
      plate.add(pFront, pBack);

      // Compact SIP Electronic Departure Display (calibrated emissive for subtle selective Bloom)
      const sipTex = createStopSipTexture(stop, lineId);
      const sipScreenMat = registerTramVram(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: sipTex,
          emissiveMap: sipTex,
          emissive: 0xffffff,
          emissiveIntensity: 1.15,
          roughness: 0.25,
          metalness: 0.05,
        }),
        'material',
        `tram-sip-mat-${lineId}-${stop.id}`,
      );
      const sipBoard = new THREE.Mesh(sipGeo, darkFrameMat);
      sipBoard.position.set(2.50, 2.28, -5.0);
      sipBoard.castShadow = true;
      const sipFaceGeo = registerTramVram(new THREE.PlaneGeometry(1.10, 0.50), 'geometry', `tram-sip-face-${lineId}-${stop.id}`);
      const sipFront = new THREE.Mesh(sipFaceGeo, sipScreenMat);
      sipFront.position.z = 0.06;
      const sipBack = new THREE.Mesh(sipFaceGeo, sipScreenMat);
      sipBack.position.z = -0.06;
      sipBack.rotation.y = Math.PI;
      sipBoard.add(sipFront, sipBack);

      const sipPost = new THREE.Mesh(sipPostGeo, poleMetalMat);
      sipPost.position.set(2.50, 1.15, -5.0);
      sipPost.castShadow = true;

      stopRoot.add(plat, tactile, roof, fasciaY, fasciaR, backGlass, timetable, bench, pole, plate, sipPost, sipBoard);
      lineStopsGroup.add(stopRoot);
    }
    lineStopsGroup.add(createStopWaitingPassengersGroup(lineId, stops));
    return lineStopsGroup;
  };

  const line9StopsGroup = buildStopsGroup('9', LINE_9_STOPS);
  const line17StopsGroup = buildStopsGroup('17', LINE_17_STOPS);
  line17StopsGroup.visible = false;
  group.add(line9StopsGroup, line17StopsGroup);

  // Signature Warsaw Line 9 Landmarks (with real shadows; NO raw untextured skyscraper boxes!)
  const line9Landmarks = new THREE.Group();
  const stoneMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xd4cebe, roughness: 0.72, metalness: 0.08 }),
    'material',
    'pkin-stone',
  );

  // 1. Pałac Kultury i Nauki (PKiN)
  const pkinSample = sampleTramRouteSpline(1240, '9');
  const pkinGroup = new THREE.Group();
  pkinGroup.position.set(pkinSample.x - 105, 0, pkinSample.z);
  const pkinBase = new THREE.Mesh(createRoundedPanelGeometry(46, 52, 46, 1.5, 0.4), stoneMat);
  pkinBase.position.y = 26;
  const pkinMid = new THREE.Mesh(createRoundedPanelGeometry(28, 68, 28, 1.2, 0.3), stoneMat);
  pkinMid.position.y = 84;
  const pkinTop = new THREE.Mesh(createRoundedPanelGeometry(16, 44, 16, 0.8, 0.2), stoneMat);
  pkinTop.position.y = 138;
  const spireGeo = registerTramVram(new THREE.CylinderGeometry(0.3, 1.8, 48, 12), 'geometry', 'pkin-spire');
  const pkinSpire = new THREE.Mesh(spireGeo, yellowMat);
  pkinSpire.position.y = 182;
  pkinGroup.add(pkinBase, pkinMid, pkinTop, pkinSpire);
  pkinGroup.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  line9Landmarks.add(pkinGroup);

  // 2. Palma na Rondzie de Gaulle'a (s = 1720m)
  const palmSample = sampleTramRouteSpline(1720, '9');
  const palmGroup = new THREE.Group();
  palmGroup.position.set(palmSample.x - 8.8, palmSample.y, palmSample.z);
  const trunkMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.88 }), 'material', 'palm-trunk');
  const frondMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0x2e6b3e, roughness: 0.68 }), 'material', 'palm-frond');
  const trunk = new THREE.Mesh(registerTramVram(new THREE.CylinderGeometry(0.24, 0.38, 7.8, 12), 'geometry', 'palm-col'), trunkMat);
  trunk.position.y = 3.9;
  trunk.castShadow = true;
  palmGroup.add(trunk);
  const frondGeo = createRoundedPanelGeometry(0.56, 0.09, 3.2, 0.06, 0.015);
  for (let f = 0; f < 8; f += 1) {
    const frond = new THREE.Mesh(frondGeo, frondMat);
    frond.position.set(0, 7.7, 0);
    frond.rotation.set(0.38, (f / 8) * Math.PI * 2, 0, 'YXZ');
    frond.castShadow = true;
    palmGroup.add(frond);
  }
  line9Landmarks.add(palmGroup);

  // 3. Most Poniatowskiego Stone Pavilions & Animated Vistula River (s = 1930..2470m)
  const vistulaNormal = createVistulaNormalTexture();
  const waterMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0x1e4a63,
      roughness: 0.22,
      metalness: 0.38,
      normalMap: vistulaNormal,
    }),
    'material',
    'vistula-water',
  );
  const riverGeo = registerTramVram(new THREE.PlaneGeometry(420, 520), 'geometry', 'vistula-plane');
  riverGeo.rotateX(-Math.PI * 0.5);
  const riverMesh = new THREE.Mesh(riverGeo, waterMat);
  riverMesh.position.set(0, -0.08, -2200);
  riverMesh.receiveShadow = true;
  line9Landmarks.add(riverMesh);

  for (const towerS of [1980, 2410]) {
    const ts = sampleTramRouteSpline(towerS, '9');
    for (const side of [-1, 1] as const) {
      const pav = new THREE.Mesh(createRoundedPanelGeometry(3.6, 15.2, 4.0, 0.22, 0.06), stoneMat);
      pav.position.set(ts.x + side * 11.2, ts.y + 5.0, ts.z);
      pav.castShadow = true;
      pav.receiveShadow = true;
      line9Landmarks.add(pav);
    }
  }

  // 4. PGE Narodowy at Rondo Waszyngtona (s = 2615m)
  const stadiumSample = sampleTramRouteSpline(2615, '9');
  const stadiumGroup = new THREE.Group();
  stadiumGroup.position.set(stadiumSample.x - 92, 0, stadiumSample.z);
  const bowlGeo = registerTramVram(new THREE.CylinderGeometry(48, 42, 26, 32, 1, false), 'geometry', 'pge-bowl');
  const redCrownMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0xc8232c, roughness: 0.48 }), 'material', 'pge-red');
  const whiteCrownMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0xeff3f7, roughness: 0.42 }), 'material', 'pge-white');
  const bowlLower = new THREE.Mesh(bowlGeo, redCrownMat);
  bowlLower.position.y = 13;
  const upperGeo = registerTramVram(new THREE.CylinderGeometry(51, 48, 12, 32), 'geometry', 'pge-upper');
  const bowlUpper = new THREE.Mesh(upperGeo, whiteCrownMat);
  bowlUpper.position.y = 31;
  const needle = new THREE.Mesh(registerTramVram(new THREE.CylinderGeometry(0.4, 1.1, 62, 12), 'geometry', 'pge-needle'), whiteCrownMat);
  needle.position.y = 46;
  stadiumGroup.add(bowlLower, bowlUpper, needle);
  stadiumGroup.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  line9Landmarks.add(stadiumGroup);
  group.add(line9Landmarks);

  return {
    group,
    setLine(lineId: TramLineId): void {
      line9StopsGroup.visible = lineId === '9';
      line9Landmarks.visible = lineId === '9';
      line17StopsGroup.visible = lineId === '17';
    },
    setStartMode(_startMode: TramStartMode): void {
      // PKP Służewiec loop is located at s = 3640m (far outside R-3 Mokotów depot), so all stops stay visible.
    },
    update(elapsedSec: number): void {
      vistulaNormal.offset.set(elapsedSec * 0.03, elapsedSec * 0.05);
    },
  };
}
