import * as THREE from 'three';
import { createManagedWtpLiveService, releaseManagedWtpLiveService } from '../../../core';
import { LINE_9_STOPS, sampleLine9Spline, type ITramStopSpec } from '../routes';
import { createRoundedPanelGeometry, registerTramVram } from '../vehicles/tramVehicleAssets';

export interface IStopsAndLandmarksRig {
  readonly group: THREE.Group;
  update(elapsedSec: number): void;
}

function createStopTotemAndSipTexture(stop: ITramStopSpec): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#f5c71a';
    ctx.fillRect(0, 0, 512, 58);
    ctx.fillStyle = '#d61f2c';
    ctx.fillRect(0, 58, 512, 14);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 30px "Chakra Petch", sans-serif';
    ctx.fillText(`WTP · ${stop.namePl.toUpperCase()}`, 18, 40);

    const wtpSvc = createManagedWtpLiveService({ autoPolling: false });
    const snapshot = wtpSvc.getSnapshot();
    releaseManagedWtpLiveService(wtpSvc);
    const deps = [
      { line: '9', dest: 'Wiatraczna (Pętla)', min: Math.max(1, Math.round(2 * snapshot.activeGameplayEffect.aiHeadwayMultiplier)) },
      { line: '24', dest: 'Nowe Bemowo', min: 5 },
      { line: '507', dest: 'Gocław (MZA)', min: 7 },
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
  return registerTramVram(tex, 'texture', `stop-sip-${stop.id}`);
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
  tex.repeat.set(16, 16);
  return registerTramVram(tex, 'texture', 'vistula-normal');
}

export function createStopsAndLandmarksRig(): IStopsAndLandmarksRig {
  const group = new THREE.Group();

  const platformGeo = createRoundedPanelGeometry(2.8, 0.34, 34, 0.08, 0.02);
  const tactileGeo = createRoundedPanelGeometry(0.24, 0.36, 33.4, 0.02, 0.01);
  const shelterRoofGeo = createRoundedPanelGeometry(2.1, 0.12, 8.5, 0.05, 0.015);
  const shelterBackGeo = createRoundedPanelGeometry(0.08, 2.25, 8.2, 0.03, 0.01);
  const totemPoleGeo = registerTramVram(new THREE.CylinderGeometry(0.14, 0.16, 3.3, 12), 'geometry', 'stop-totem');
  const sipGeo = createRoundedPanelGeometry(1.4, 0.72, 0.14, 0.04, 0.01);

  const platformMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75, metalness: 0.1 }),
    'material',
    'stop-plat',
  );
  const yellowMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xf5c71a, roughness: 0.4, metalness: 0.15 }),
    'material',
    'wtp-yellow',
  );
  const shelterGlassMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.24,
      roughness: 0.15,
      envMapIntensity: 0.15,
      depthWrite: false,
    }),
    'material',
    'shelter-glass',
  );
  const darkFrameMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.6 }),
    'material',
    'shelter-frame',
  );

  for (const stop of LINE_9_STOPS) {
    const sample = sampleLine9Spline(stop.distanceM);
    const stopRoot = new THREE.Group();
    stopRoot.position.set(sample.x, sample.y, sample.z);
    stopRoot.rotation.set(sample.pitchRad, sample.yawRad, 0, 'YXZ');

    const plat = new THREE.Mesh(platformGeo, platformMat);
    plat.position.set(2.95, 0.15, 0);
    const tactile = new THREE.Mesh(tactileGeo, yellowMat);
    tactile.position.set(1.78, 0.16, 0);
    const roof = new THREE.Mesh(shelterRoofGeo, darkFrameMat);
    roof.position.set(3.2, 2.55, 0);
    const glass = new THREE.Mesh(shelterBackGeo, shelterGlassMat);
    glass.position.set(4.05, 1.4, 0);
    const totem = new THREE.Mesh(totemPoleGeo, yellowMat);
    totem.position.set(2.2, 1.75, -14.2);

    const sipTex = createStopTotemAndSipTexture(stop);
    const sipScreenMat = registerTramVram(
      new THREE.MeshBasicMaterial({ map: sipTex }),
      'material',
      `sip-mat-${stop.id}`,
    );
    const sipBoard = new THREE.Mesh(sipGeo, darkFrameMat);
    sipBoard.position.set(2.85, 2.28, -5.2);
    const sipFaceGeo = registerTramVram(new THREE.PlaneGeometry(1.32, 0.64), 'geometry', `sip-face-${stop.id}`);
    const sipFaceFront = new THREE.Mesh(sipFaceGeo, sipScreenMat);
    sipFaceFront.position.set(0, 0, 0.075);
    const sipFaceBack = new THREE.Mesh(sipFaceGeo, sipScreenMat);
    sipFaceBack.position.set(0, 0, -0.075);
    sipFaceBack.rotation.y = Math.PI;
    sipBoard.add(sipFaceFront, sipFaceBack);

    stopRoot.add(plat, tactile, roof, glass, totem, sipBoard);
    group.add(stopRoot);
  }

  // 1. Pałac Kultury i Nauki (PKiN) + Downtown Towers near Dw. Centralny / Centrum
  const pkinSample = sampleLine9Spline(1060);
  const stoneMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xd6d3c4, roughness: 0.62, metalness: 0.12 }),
    'material',
    'pkin-stone',
  );
  const pkinGroup = new THREE.Group();
  pkinGroup.position.set(pkinSample.x - 95, 0, pkinSample.z);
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
  group.add(pkinGroup);

  const glassTowerMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.2, metalness: 0.75 }),
    'material',
    'skyscraper-glass',
  );
  for (let i = 0; i < 14; i += 1) {
    const s = 300 + i * 190;
    const smp = sampleLine9Spline(s);
    const side = i % 2 === 0 ? -1 : 1;
    const h = 28 + (i % 4) * 18;
    const tower = new THREE.Mesh(createRoundedPanelGeometry(22, h, 24, 0.8, 0.2), glassTowerMat);
    tower.position.set(smp.x + side * 42, h * 0.5, smp.z);
    group.add(tower);
  }

  // 2. Palma na Rondzie de Gaulle'a (s = 1485m)
  const palmSample = sampleLine9Spline(1485);
  const palmGroup = new THREE.Group();
  palmGroup.position.set(palmSample.x - 8.5, palmSample.y, palmSample.z);
  const trunkMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0x78553a, roughness: 0.85 }), 'material', 'palm-trunk');
  const frondMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.55 }), 'material', 'palm-frond');
  const trunk = new THREE.Mesh(registerTramVram(new THREE.CylinderGeometry(0.28, 0.44, 8.2, 12), 'geometry', 'palm-col'), trunkMat);
  trunk.position.y = 4.1;
  palmGroup.add(trunk);
  const frondGeo = createRoundedPanelGeometry(0.65, 0.12, 3.6, 0.08, 0.02);
  for (let f = 0; f < 8; f += 1) {
    const frond = new THREE.Mesh(frondGeo, frondMat);
    frond.position.set(0, 8.1, 0);
    frond.rotation.set(0.38, (f / 8) * Math.PI * 2, 0, 'YXZ');
    palmGroup.add(frond);
  }
  group.add(palmGroup);

  // 3. Most Poniatowskiego Towers & Animated Vistula River (s = 1650..2160m)
  const vistulaNormal = createVistulaNormalTexture();
  const waterMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0x0c4a6e,
      roughness: 0.16,
      metalness: 0.35,
      normalMap: vistulaNormal,
    }),
    'material',
    'vistula-water',
  );
  const riverGeo = registerTramVram(new THREE.PlaneGeometry(380, 460), 'geometry', 'vistula-plane');
  riverGeo.rotateX(-Math.PI * 0.5);
  const riverMesh = new THREE.Mesh(riverGeo, waterMat);
  riverMesh.position.set(0, -0.05, -1910);
  group.add(riverMesh);

  for (const towerS of [1700, 2110]) {
    const ts = sampleLine9Spline(towerS);
    for (const side of [-1, 1] as const) {
      const pav = new THREE.Mesh(createRoundedPanelGeometry(3.8, 15.5, 4.2, 0.25, 0.06), stoneMat);
      pav.position.set(ts.x + side * 9.2, ts.y + 5.2, ts.z);
      group.add(pav);
    }
  }

  // 4. PGE Narodowy (Stadion Narodowy) at Rondo Waszyngtona (s = 2295m)
  const stadiumSample = sampleLine9Spline(2295);
  const stadiumGroup = new THREE.Group();
  stadiumGroup.position.set(stadiumSample.x - 86, 0, stadiumSample.z);
  const bowlGeo = registerTramVram(new THREE.CylinderGeometry(48, 42, 26, 32, 1, false), 'geometry', 'pge-bowl');
  const redCrownMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0xd61f2c, roughness: 0.4 }), 'material', 'pge-red');
  const whiteCrownMat = registerTramVram(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }), 'material', 'pge-white');
  const bowlLower = new THREE.Mesh(bowlGeo, redCrownMat);
  bowlLower.position.y = 13;
  const upperGeo = registerTramVram(new THREE.CylinderGeometry(51, 48, 12, 32), 'geometry', 'pge-upper');
  const bowlUpper = new THREE.Mesh(upperGeo, whiteCrownMat);
  bowlUpper.position.y = 31;
  const needle = new THREE.Mesh(registerTramVram(new THREE.CylinderGeometry(0.4, 1.1, 62, 12), 'geometry', 'pge-needle'), whiteCrownMat);
  needle.position.y = 46;
  stadiumGroup.add(bowlLower, bowlUpper, needle);
  group.add(stadiumGroup);

  return {
    group,
    update(elapsedSec: number): void {
      vistulaNormal.offset.set(elapsedSec * 0.03, elapsedSec * 0.05);
    },
  };
}
