import * as THREE from 'three';
import { createManagedWtpLiveService, releaseManagedWtpLiveService } from '../../../core';
import {
  LINE_175_STOPS,
  LINE_179_STOPS,
  LINE_N37_STOPS,
  sampleBusRouteSpline,
  sampleLine175Spline,
  type BusLineId,
  type IBusStopSpec,
} from '../routes';
import { createBusRoundedGeometry, registerBusVram } from '../vehicles/busVehicleAssets';

export interface IBusStopsAndLandmarksRig {
  readonly group: THREE.Group;
  setLine(lineId: BusLineId): void;
  update(elapsedSec: number): void;
}

function createBusStopSipTexture(stop: IBusStopSpec, lineId: BusLineId): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0a0e16';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = stop.isOnDemand ? '#b91c1c' : '#d4a71c';
    ctx.fillRect(0, 0, 512, 58);
    ctx.fillStyle = stop.isOnDemand ? '#ffffff' : '#0f172a';
    ctx.font = 'bold 26px "Chakra Petch", sans-serif';
    ctx.fillText(`${lineId} · ${stop.namePl.toUpperCase()}`, 16, 39);

    const wtpSvc = createManagedWtpLiveService({ autoPolling: false });
    const snap = wtpSvc.getSnapshot();
    releaseManagedWtpLiveService(wtpSvc);
    const mult = snap.activeGameplayEffect.aiHeadwayMultiplier;
    const rows =
      lineId === 'N37'
        ? [
            { line: 'N37', dest: 'Dw. Centralny (Zlot)', min: Math.max(1, Math.round(2 * mult)) },
            { line: 'N31', dest: 'Sadyba (Zlot :15)', min: 4 },
            { line: 'N34', dest: 'Os. Kabaty (Zlot :15)', min: 6 },
          ]
        : lineId === '179'
          ? [
              { line: '179', dest: 'Os. Kabaty (Al. KEN)', min: Math.max(1, Math.round(2 * mult)) },
              { line: '192', dest: 'Metro Wilanowska', min: 5 },
              { line: '503', dest: 'Konwiktorska', min: 8 },
            ]
          : [
              { line: '175', dest: 'Pl. Piłsudskiego', min: Math.max(1, Math.round(2 * mult)) },
              { line: '188', dest: 'Gocławek Wschodni', min: 6 },
              { line: '180', dest: 'Wilanów (Trakt Król.)', min: 9 },
            ];
    ctx.font = 'bold 23px "JetBrains Mono", monospace';
    rows.forEach((r, idx) => {
      const y = 110 + idx * 45;
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(r.line.padEnd(4, ' '), 18, y);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(r.dest.slice(0, 20), 92, y);
      ctx.fillStyle = '#34d399';
      ctx.fillText(`${r.min} min`, 400, y);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return registerBusVram(tex, 'texture', `bus-sip-${lineId}-${stop.id}`);
}

function createWtpFlagTexture(stop: IBusStopSpec, lineId: BusLineId): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f3f4f6';
    ctx.fillRect(0, 0, 256, 320);
    // Warsaw WTP red-yellow top stripe
    ctx.fillStyle = '#d4a71c';
    ctx.fillRect(0, 0, 256, 48);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 48, 256, 26);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 26px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WTP', 128, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(stop.isOnDemand ? 'NA ŻĄDANIE' : 'PRZYSTANEK', 128, 66);

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 58px "JetBrains Mono", monospace';
    ctx.fillText(lineId, 128, 154);

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(stop.namePl.slice(0, 14).toUpperCase(), 128, 218);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 240, 304);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return registerBusVram(tex, 'texture', `wtp-flag-${lineId}-${stop.id}`);
}

export function createBusStopsAndLandmarksRig(): IBusStopsAndLandmarksRig {
  const group = new THREE.Group();
  const line175Group = new THREE.Group();
  const line179Group = new THREE.Group();
  const lineN37Group = new THREE.Group();
  line179Group.visible = false;
  lineN37Group.visible = false;
  group.add(line175Group, line179Group, lineN37Group);

  // Authentic Warsaw bus shelter materials (anthracite steel, tinted glass, warm wood bench, realistic muted yellow)
  const steelFrameMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x262d36, roughness: 0.42, metalness: 0.72 }),
    'material',
    'shelter-steel',
  );
  const shelterGlassMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0xa5c4de,
      transparent: true,
      opacity: 0.22,
      roughness: 0.08,
      metalness: 0.15,
      depthWrite: false,
    }),
    'material',
    'bus-shelter-glass',
  );
  const woodBenchMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x7c5333, roughness: 0.82, metalness: 0.04 }),
    'material',
    'shelter-bench',
  );
  const ticketMachineMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.48, metalness: 0.42 }),
    'material',
    'ticket-machine',
  );
  const ticketScreenMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35, roughness: 0.2 }),
    'material',
    'ticket-screen',
  );
  const yellowTactileMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.78 }),
    'material',
    'bus-yel-tactile',
  );
  const redNzMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0x991b1b, emissiveIntensity: 0.35, roughness: 0.45 }),
    'material',
    'nz-red',
  );
  const paxCoatMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82 }),
    'material',
    'stop-pax-mat',
  );
  const paxHeadMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xdfb294, roughness: 0.75 }),
    'material',
    'stop-pax-head',
  );

  // Shared human-scaled Warsaw shelter geometries (NO giant bulky blocks!)
  const tactileGeo = createBusRoundedGeometry(0.28, 0.025, 22, 0.01, 0.004);
  const shelterPostGeo = registerBusVram(new THREE.CylinderGeometry(0.038, 0.042, 2.38, 10), 'geometry', 'shelter-post');
  const shelterRoofGeo = createBusRoundedGeometry(1.55, 0.065, 4.4, 0.03, 0.01);
  const shelterBackGlassGeo = createBusRoundedGeometry(0.025, 2.08, 4.1, 0.01, 0.004);
  const shelterSideGlassGeo = createBusRoundedGeometry(1.32, 2.08, 0.025, 0.01, 0.004);
  const benchGeo = createBusRoundedGeometry(0.42, 0.06, 2.4, 0.015, 0.005);
  const stopPoleGeo = registerBusVram(new THREE.CylinderGeometry(0.034, 0.038, 3.05, 10), 'geometry', 'bus-stop-pole');
  const stopFlagGeo = createBusRoundedGeometry(0.38, 0.48, 0.025, 0.015, 0.004);
  const nzBadgeGeo = createBusRoundedGeometry(0.40, 0.14, 0.028, 0.01, 0.004);
  const sipBoxGeo = createBusRoundedGeometry(1.18, 0.56, 0.10, 0.025, 0.008);
  const ticketBodyGeo = createBusRoundedGeometry(0.50, 1.52, 0.42, 0.035, 0.01);
  const ticketScreenGeo = registerBusVram(new THREE.PlaneGeometry(0.28, 0.34), 'geometry', 'ticket-scr-geo');

  const wavingArms: THREE.Object3D[] = [];
  const paxBodyGeo = registerBusVram(new THREE.CapsuleGeometry(0.19, 0.86, 6, 8), 'geometry', 'stop-pax');
  const paxHeadGeo = registerBusVram(new THREE.SphereGeometry(0.13, 8, 8), 'geometry', 'stop-pax-h');
  const paxArmGeo = registerBusVram(new THREE.CapsuleGeometry(0.055, 0.46, 4, 8), 'geometry', 'stop-pax-arm');

  const buildStopsForLine = (target: THREE.Group, stops: readonly IBusStopSpec[], lineId: BusLineId): void => {
    const roadHalfW = lineId === '175' ? 7.1 : 6.4;
    for (const stop of stops) {
      const smp = sampleBusRouteSpline(stop.distanceM, lineId);
      const stopRoot = new THREE.Group();
      stopRoot.position.set(smp.x, smp.y, smp.z);
      stopRoot.rotation.set(smp.pitchRad, smp.yawRad, 0, 'YXZ');

      // Place shelter cleanly on raised sidewalk (+0.14m), well clear of the bus mirror envelope
      const curbX = Math.max(roadHalfW + 0.3, stop.bayLateralOffsetM + 1.55);
      const shelterX = curbX + 1.95;

      // Subtle tactile warning strip at curb edge
      const tactile = new THREE.Mesh(tactileGeo, yellowTactileMat);
      tactile.position.set(curbX + 0.18, 0.155, 0);
      tactile.receiveShadow = true;

      // 4 slender dark-steel shelter columns + thin roof + clear glass windbreaks + bench
      const shelterGroup = new THREE.Group();
      shelterGroup.position.set(shelterX, 0.14, 0);
      for (const pz of [-2.05, 2.05] as const) {
        for (const px of [-0.62, 0.62] as const) {
          const post = new THREE.Mesh(shelterPostGeo, steelFrameMat);
          post.position.set(px, 1.19, pz);
          post.castShadow = true;
          post.receiveShadow = true;
          shelterGroup.add(post);
        }
      }
      const roof = new THREE.Mesh(shelterRoofGeo, steelFrameMat);
      roof.position.set(0, 2.41, 0);
      roof.castShadow = true;
      roof.receiveShadow = true;

      const backGlass = new THREE.Mesh(shelterBackGlassGeo, shelterGlassMat);
      backGlass.position.set(0.62, 1.16, 0);
      const sideGlass = new THREE.Mesh(shelterSideGlassGeo, shelterGlassMat);
      sideGlass.position.set(0, 1.16, -2.05);

      const bench = new THREE.Mesh(benchGeo, woodBenchMat);
      bench.position.set(0.32, 0.48, 0);
      bench.castShadow = true;
      bench.receiveShadow = true;

      shelterGroup.add(roof, backGlass, sideGlass, bench);

      // Compact Warsaw WTP Ticket Machine beside shelter
      const ticketMachine = new THREE.Mesh(ticketBodyGeo, ticketMachineMat);
      ticketMachine.position.set(shelterX + 0.25, 0.90, 3.35);
      ticketMachine.castShadow = true;
      ticketMachine.receiveShadow = true;
      const tScr = new THREE.Mesh(ticketScreenGeo, ticketScreenMat);
      tScr.position.set(-0.255, 0.18, 0);
      tScr.rotation.y = -Math.PI * 0.5;
      ticketMachine.add(tScr);

      // Slender dark-steel WTP Stop Post with slim double-sided WTP flag plate (NO giant yellow pillar!)
      const poleX = curbX + 0.65;
      const poleZ = -8.4;
      const pole = new THREE.Mesh(stopPoleGeo, steelFrameMat);
      pole.position.set(poleX, 1.66, poleZ);
      pole.castShadow = true;

      const flagTex = createWtpFlagTexture(stop, lineId);
      const flagFaceMat = registerBusVram(
        new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.45 }),
        'material',
        `wtp-flag-mat-${lineId}-${stop.id}`,
      );
      const flagPlate = new THREE.Mesh(stopFlagGeo, steelFrameMat);
      flagPlate.position.set(poleX + 0.22, 2.68, poleZ);
      flagPlate.castShadow = true;
      const flagFaceGeo = registerBusVram(new THREE.PlaneGeometry(0.34, 0.44), 'geometry', `flag-f-${lineId}-${stop.id}`);
      const ff1 = new THREE.Mesh(flagFaceGeo, flagFaceMat);
      ff1.position.z = 0.015;
      const ff2 = new THREE.Mesh(flagFaceGeo, flagFaceMat);
      ff2.position.z = -0.015;
      ff2.rotation.y = Math.PI;
      flagPlate.add(ff1, ff2);

      if (stop.isOnDemand) {
        const nzBadge = new THREE.Mesh(nzBadgeGeo, redNzMat);
        nzBadge.position.set(poleX + 0.22, 2.34, poleZ);
        stopRoot.add(nzBadge);
      }

      // Slim SIP Real-time Passenger Display mounted on slender post
      const sipTex = createBusStopSipTexture(stop, lineId);
      const sipFaceMat = registerBusVram(new THREE.MeshBasicMaterial({ map: sipTex }), 'material', `bus-sip-mat-${lineId}-${stop.id}`);
      const sipPole = new THREE.Mesh(stopPoleGeo, steelFrameMat);
      sipPole.position.set(curbX + 1.05, 1.48, -4.4);
      sipPole.scale.y = 0.85;
      sipPole.castShadow = true;

      const sipBox = new THREE.Mesh(sipBoxGeo, steelFrameMat);
      sipBox.position.set(curbX + 1.05, 2.52, -4.4);
      sipBox.castShadow = true;
      const faceGeo = registerBusVram(new THREE.PlaneGeometry(1.10, 0.50), 'geometry', `bus-sip-f-${lineId}-${stop.id}`);
      const fFront = new THREE.Mesh(faceGeo, sipFaceMat);
      fFront.position.z = 0.056;
      const fBack = new THREE.Mesh(faceGeo, sipFaceMat);
      fBack.position.z = -0.056;
      fBack.rotation.y = Math.PI;
      sipBox.add(fFront, fBack);

      // Waiting commuter (natural silhouette; waves arm at NŻ on-demand stops)
      const paxGroup = new THREE.Group();
      paxGroup.position.set(curbX + 0.92, 0.86, -1.8);
      const paxBody = new THREE.Mesh(paxBodyGeo, paxCoatMat);
      paxBody.castShadow = true;
      const paxHead = new THREE.Mesh(paxHeadGeo, paxHeadMat);
      paxHead.position.y = 0.72;
      paxHead.castShadow = true;
      paxGroup.add(paxBody, paxHead);
      if (stop.isOnDemand) {
        const armPivot = new THREE.Group();
        armPivot.position.set(-0.22, 0.34, 0);
        const armMesh = new THREE.Mesh(paxArmGeo, paxCoatMat);
        armMesh.position.y = 0.24;
        armPivot.add(armMesh);
        paxGroup.add(armPivot);
        wavingArms.push(armPivot);
      }

      stopRoot.add(tactile, shelterGroup, ticketMachine, pole, flagPlate, sipPole, sipBox, paxGroup);
      target.add(stopRoot);
    }
  };

  buildStopsForLine(line175Group, LINE_175_STOPS, '175');
  buildStopsForLine(line179Group, LINE_179_STOPS, '179');
  buildStopsForLine(lineN37Group, LINE_N37_STOPS.slice(0, -1), 'N37');

  // 1. Chopin Airport Terminal A (Line 175 only): architectural glass facade set cleanly BACK behind sidewalk
  //    with high slim canopy (y+7.8m) so ZERO dark ceiling slab hangs over the bus windshield!
  const airportSmp = sampleLine175Spline(85);
  const terminalSteelMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x3b4554, roughness: 0.38, metalness: 0.65 }),
    'material',
    'airport-steel',
  );
  const terminalGlassMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x5c7c9a, roughness: 0.16, metalness: 0.45 }),
    'material',
    'airport-glass',
  );
  const airportFacade = new THREE.Mesh(createBusRoundedGeometry(12, 13.5, 118, 0.3, 0.08), terminalGlassMat);
  airportFacade.position.set(airportSmp.x + 25.5, airportSmp.y + 6.7, airportSmp.z);
  airportFacade.castShadow = true;
  airportFacade.receiveShadow = true;

  const airportRoofFascia = new THREE.Mesh(createBusRoundedGeometry(17.5, 0.48, 122, 0.15, 0.04), terminalSteelMat);
  airportRoofFascia.position.set(airportSmp.x + 22.0, airportSmp.y + 13.5, airportSmp.z);
  airportRoofFascia.castShadow = true;

  // Slim cantilevered departure-curb awning strictly over the sidewalk (x + 15.8 .. +20.0, y + 6.4m)
  const airportSidewalkAwning = new THREE.Mesh(createBusRoundedGeometry(5.6, 0.22, 112, 0.08, 0.02), terminalSteelMat);
  airportSidewalkAwning.position.set(airportSmp.x + 17.6, airportSmp.y + 6.6, airportSmp.z);
  airportSidewalkAwning.castShadow = true;
  line175Group.add(airportFacade, airportRoofFascia, airportSidewalkAwning);

  const termColGeo = registerBusVram(new THREE.CylinderGeometry(0.18, 0.22, 6.6, 12), 'geometry', 'airport-col');
  for (let dz = -50; dz <= 50; dz += 16.5) {
    const col = new THREE.Mesh(termColGeo, terminalSteelMat);
    col.position.set(airportSmp.x + 15.2, airportSmp.y + 3.3, airportSmp.z + dz);
    col.castShadow = true;
    col.receiveShadow = true;
    line175Group.add(col);
  }

  // 2. Pomnik Lotnika Monument (s = 1175m) & Tiered Palace of Culture (PKiN) Silhouette (s = 2260m) on Line 175
  const stoneMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xc9c3b4, roughness: 0.78, metalness: 0.06 }),
    'material',
    'bus-stone',
  );
  const lotnikSmp = sampleLine175Spline(1175);
  const lotnikPlinth = new THREE.Mesh(createBusRoundedGeometry(3.8, 8.8, 3.8, 0.25, 0.06), stoneMat);
  lotnikPlinth.position.set(lotnikSmp.x - 14.5, lotnikSmp.y + 4.4, lotnikSmp.z);
  lotnikPlinth.castShadow = true;
  lotnikPlinth.receiveShadow = true;
  line175Group.add(lotnikPlinth);

  const pkinSmp = sampleLine175Spline(2260);
  const pkinGroup = new THREE.Group();
  pkinGroup.position.set(pkinSmp.x - 115, 0, pkinSmp.z);
  const pkinBase = new THREE.Mesh(createBusRoundedGeometry(56, 46, 56, 1.0, 0.2), stoneMat);
  pkinBase.position.y = 23;
  const pkinMid = new THREE.Mesh(createBusRoundedGeometry(32, 96, 32, 0.9, 0.2), stoneMat);
  pkinMid.position.y = 78;
  const pkinCrown = new THREE.Mesh(createBusRoundedGeometry(18, 38, 18, 0.6, 0.15), stoneMat);
  pkinCrown.position.y = 142;
  const pkinSpire = new THREE.Mesh(
    registerBusVram(new THREE.CylinderGeometry(0.4, 3.2, 46, 12), 'geometry', 'pkin-spire'),
    stoneMat,
  );
  pkinSpire.position.y = 182;
  pkinGroup.add(pkinBase, pkinMid, pkinCrown, pkinSpire);
  line175Group.add(pkinGroup);

  return {
    group,
    setLine(lineId: BusLineId): void {
      line175Group.visible = lineId === '175';
      line179Group.visible = lineId === '179';
      lineN37Group.visible = lineId === 'N37';
    },
    update(elapsedSec: number): void {
      const waveAngle = -0.75 + Math.sin(elapsedSec * 5.5) * 0.45;
      for (const arm of wavingArms) {
        arm.rotation.z = waveAngle;
      }
    },
  };
}
