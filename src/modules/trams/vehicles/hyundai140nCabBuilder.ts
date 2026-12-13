import * as THREE from 'three';
import {
  createSharedCockpitVinylPbr,
  createSurfaceCabInterior,
  createWindshieldRainOverlay,
} from '../../../core';
import type { ITramSimulationSnapshot } from '../physics/tramPhysicsTypes';
import type { ICabInteractiveControl, IPesaSwingCabRig, TramCabControlId } from './pesaSwingCabBuilder';
import { createRoundedPanelGeometry, registerTramVram } from './tramVehicleAssets';

function paintWarsolinoDmiCanvas(
  ctx: CanvasRenderingContext2D,
  snap: ITramSimulationSnapshot,
  isLeftScreen: boolean,
): void {
  ctx.fillStyle = '#070b13';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 248);

  if (isLeftScreen) {
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 17px "JetBrains Mono", monospace';
    ctx.fillText(`HYUNDAI 140N · KABINA ${snap.activeCab ?? 'A'}`, 20, 32);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 64px "JetBrains Mono", monospace';
    ctx.fillText(`${Math.round(snap.speedKmh)}`, 24, 114);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 18px "JetBrains Mono", monospace';
    ctx.fillText(`km/h  (LIM ${snap.splineSample.speedLimitKmh})`, 146, 108);

    const pNorm = Math.max(-1, Math.min(1, snap.controllerNotch));
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(22, 138, 468, 22);
    if (pNorm >= 0) {
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(256, 138, pNorm * 234, 22);
    } else {
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(256 + pNorm * 234, 138, -pNorm * 234, 22);
    }

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 16px "JetBrains Mono", monospace';
    ctx.fillText(
      `600V SiC: ${Math.round(snap.lineVoltageV)}V  ${Math.round(snap.tractionCurrentA)}A  BAT:${snap.batteryConverterOn ? 'OK' : 'OFF'}`,
      22,
      194,
    );
    ctx.fillStyle = snap.collisionAssistWarning || snap.wheelSlipActive || snap.czuwakAlertActive ? '#ef4444' : '#10b981';
    ctx.fillText(
      snap.wheelSlipActive
        ? '⚠ POŚLIZG KÓŁ! UŻYJ PIASECZNICY [X]'
        : snap.czuwakAlertActive
          ? '⚠ CZUWAK AKTYWNY! POTWIERDŹ [Y]'
          : snap.collisionAssistWarning
            ? '⚠ RADAR FCA: PRZESZKODA NA TORZE!'
            : '● RADAR FCA: TOR WOLNY · CZUWAK OK',
      22,
      230,
    );
  } else {
    ctx.fillStyle = '#f5c71a';
    ctx.font = 'bold 17px "JetBrains Mono", monospace';
    ctx.fillText(`LINIA ${snap.selectedLine} · SYSTEM DRZWI L+P & SIP`, 20, 32);

    const lOpen = Boolean(snap.leftDoorsOpen);
    const rOpen = Boolean(snap.rightDoorsOpen);
    ctx.fillStyle = lOpen ? '#22c55e' : '#1e293b';
    ctx.fillRect(24, 52, 210, 44);
    ctx.fillStyle = lOpen ? '#052e16' : '#cbd5e1';
    ctx.font = 'bold 15px "JetBrains Mono", monospace';
    ctx.fillText(lOpen ? '◄ DRZWI LEWE: OTW' : '◄ DRZWI LEWE: ZAMK', 36, 80);

    ctx.fillStyle = rOpen ? '#22c55e' : '#1e293b';
    ctx.fillRect(274, 52, 210, 44);
    ctx.fillStyle = rOpen ? '#052e16' : '#cbd5e1';
    ctx.fillText(rOpen ? 'DRZWI PRAWE: OTW ►' : 'DRZWI PRAWE: ZAMK ►', 286, 80);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`NAST.: ${snap.nextStop.namePl.slice(0, 28)}`, 24, 146);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 18px "JetBrains Mono", monospace';
    ctx.fillText(`DYSTANS: ${Math.max(0, Math.round(snap.distanceToNextStopM))} m`, 24, 180);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 15px "JetBrains Mono", monospace';
    ctx.fillText(
      `TEMP: ${snap.cabinEnv.cabinTempC.toFixed(1)}°C  KOMFORT: ${snap.cabinEnv.passengerComfortPct}%`,
      24,
      228,
    );
  }
}

function buildWarsolinoCameraPod(
  side: -1 | 1,
  targetTex: THREE.Texture,
  shellMat: THREE.MeshStandardMaterial,
  armMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();
  const px = side * 1.07;
  const mx = side * 0.94;
  const my = 2.00;
  const mz = -2.36;

  // Sleek Hyundai digital CCTV camera wing arm + interior A-pillar OLED monitor screen
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(px, my, -2.38),
    new THREE.Vector3(px - side * 0.05, my + 0.01, -2.38),
    new THREE.Vector3(mx, my, mz),
  ]);
  g.add(
    new THREE.Mesh(
      registerTramVram(new THREE.TubeGeometry(armCurve, 8, 0.012, 8, false), 'geometry', `w140-cam-arm-${side}`),
      armMat,
    ),
  );
  const pod = new THREE.Group();
  pod.position.set(mx, my, mz);
  pod.rotation.y = side === -1 ? 0.34 : -0.34;
  const shell = new THREE.Mesh(createRoundedPanelGeometry(0.21, 0.34, 0.048, 0.036, 0.01), shellMat);
  shell.position.z = -0.018;
  const oled = new THREE.Mesh(
    registerTramVram(new THREE.PlaneGeometry(0.18, 0.305), 'geometry', `w140-cam-oled-${side}`),
    registerTramVram(new THREE.MeshBasicMaterial({ map: targetTex }), 'material', `w140-cam-mat-${side}`),
  );
  oled.position.z = 0.011;
  pod.add(shell, oled);
  g.add(pod);
  return g;
}

/**
 * Remastered 2026 Hyundai Rotem 140N "Warsolino" dual-OLED glass cockpit with dark vinyl PBR,
 * low-profile matte-graphite rail pushbuttons (zero pastel Lego cylinders!), horizontal wiper,
 * live digital CCTV wing monitors, saloon interior behind driver, and dashboard `.GLB` anchor.
 */
export function createHyundai140nCabRig(): IPesaSwingCabRig {
  const group = new THREE.Group();
  const interactiveControls: ICabInteractiveControl[] = [];

  const vinylPbr = createSharedCockpitVinylPbr('trams', 'warsolino-cab', 4);
  const deskMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: vinylPbr.albedo,
      roughnessMap: vinylPbr.roughnessMap,
      bumpMap: vinylPbr.bumpMap,
      bumpScale: 0.006,
      roughness: 0.9,
      metalness: 0.1,
    }),
    'material',
    'warsolino-cab-desk',
  );
  const bezelMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x0d1015, roughness: 0.58, metalness: 0.22 }),
    'material',
    'warsolino-bezel',
  );
  const switchCapMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.54, metalness: 0.14 }),
    'material',
    'warsolino-sw-cap',
  );
  const brushedMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.32, metalness: 0.72 }),
    'material',
    'warsolino-cab-metal',
  );
  const redMushroomMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.38, metalness: 0.16 }),
    'material',
    'warsolino-mush-red',
  );
  const yellowRingMat = registerTramVram(
    new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.45, metalness: 0.22 }),
    'material',
    'warsolino-mush-ring',
  );
  const clearWindshieldMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.06,
      roughness: 0.04,
      envMapIntensity: 0.05,
      depthWrite: false,
    }),
    'material',
    'warsolino-cab-glass',
  );
  const sunvisorMat = registerTramVram(
    new THREE.MeshStandardMaterial({
      color: 0x0b0f14,
      transparent: true,
      opacity: 0.3,
      roughness: 0.26,
      depthWrite: false,
    }),
    'material',
    'warsolino-sunvisor',
  );

  // 1. Sleek Curved Warsolino Console & Wing Bezels
  const mainDesk = new THREE.Mesh(createRoundedPanelGeometry(2.1, 0.26, 0.72, 0.11, 0.028), deskMat);
  mainDesk.position.set(0, 1.33, -2.14);
  mainDesk.rotation.x = 0.14;
  mainDesk.receiveShadow = true;
  group.add(mainDesk);

  const rightBezel = new THREE.Mesh(createRoundedPanelGeometry(0.42, 0.018, 0.34, 0.018, 0.005), bezelMat);
  rightBezel.position.set(0.60, 1.48, -2.02);
  rightBezel.rotation.set(0.14, -0.20, 0, 'YXZ');
  group.add(rightBezel);

  // 2. Slim A-Pillars + Upper Windshield Header + Narrow High Sunvisor
  const pillarGeo = registerTramVram(new THREE.CylinderGeometry(0.036, 0.044, 1.34, 12), 'geometry', 'w140-pil');
  for (const side of [-1, 1] as const) {
    const p = new THREE.Mesh(pillarGeo, bezelMat);
    p.position.set(side * 1.07, 2.02, -2.38);
    p.rotation.set(-0.14, 0, side * 0.05);
    group.add(p);
  }
  const upperHeader = new THREE.Mesh(createRoundedPanelGeometry(2.18, 0.072, 0.088, 0.02, 0.006), bezelMat);
  upperHeader.position.set(0, 2.66, -2.44);
  group.add(upperHeader);

  const sunvisor = new THREE.Mesh(createRoundedPanelGeometry(0.84, 0.085, 0.012, 0.012, 0.003), sunvisorMat);
  sunvisor.position.set(0, 2.57, -2.41);
  sunvisor.rotation.x = 0.24;
  group.add(sunvisor);

  const windshield = new THREE.Mesh(createRoundedPanelGeometry(2.14, 1.24, 0.016, 0.06, 0.004), clearWindshieldMat);
  windshield.position.set(0, 2.04, -2.45);
  windshield.rotation.x = -0.14;
  windshield.renderOrder = 5;
  group.add(windshield);

  const rainOverlay = createWindshieldRainOverlay('trams', 'w140-cab', 2.06, 1.18);
  rainOverlay.mesh.position.set(0, 2.04, -2.435);
  rainOverlay.mesh.rotation.x = -0.14;
  group.add(rainOverlay.mesh);

  // Horizontally-parked single wide Warsolino pantograph wiper along lower edge when off
  const wiperPivot = new THREE.Group();
  wiperPivot.position.set(0, 1.48, -2.42);
  const blade = new THREE.Mesh(createRoundedPanelGeometry(0.016, 0.62, 0.012, 0.003, 0.002), bezelMat);
  blade.position.y = 0.30;
  wiperPivot.add(blade);
  group.add(wiperPivot);

  // 3. Sculpted Left-Hand Master Controller Joystick
  const leverPivot = new THREE.Group();
  leverPivot.position.set(-0.62, 1.47, -1.96);
  const gate = new THREE.Mesh(createRoundedPanelGeometry(0.11, 0.024, 0.26, 0.02, 0.006), bezelMat);
  const stem = new THREE.Mesh(
    registerTramVram(new THREE.CylinderGeometry(0.015, 0.019, 0.23, 12), 'geometry', 'w140-lever-stem'),
    brushedMat,
  );
  stem.position.y = 0.115;
  const grip = new THREE.Mesh(createRoundedPanelGeometry(0.135, 0.044, 0.048, 0.016, 0.006), switchCapMat);
  grip.position.y = 0.23;
  grip.userData.tramControlId = 'controller_lever';
  leverPivot.add(gate, stem, grip);
  group.add(leverPivot);
  interactiveControls.push({
    id: 'controller_lever',
    labelPl: 'Zadajnik jazdy Warsolino [W/S]',
    labelEn: 'Warsolino Master Controller [W/S]',
    mesh: grip,
  });

  // 4. Twin 12" Wide Glass-Cockpit OLED Screens inside Sleek Recessed Glare Hood
  const screenHood = new THREE.Mesh(createRoundedPanelGeometry(1.04, 0.275, 0.10, 0.025, 0.008), deskMat);
  screenHood.position.set(-0.04, 1.585, -2.23);
  screenHood.rotation.x = -0.24;
  group.add(screenHood);

  const leftCanvas = document.createElement('canvas');
  leftCanvas.width = 512;
  leftCanvas.height = 256;
  const leftCtx = leftCanvas.getContext('2d');
  const leftTex = registerTramVram(new THREE.CanvasTexture(leftCanvas), 'texture', 'w140-dmi-l');
  leftTex.colorSpace = THREE.SRGBColorSpace;

  const rightCanvas = document.createElement('canvas');
  rightCanvas.width = 512;
  rightCanvas.height = 256;
  const rightCtx = rightCanvas.getContext('2d');
  const rightTex = registerTramVram(new THREE.CanvasTexture(rightCanvas), 'texture', 'w140-dmi-r');
  rightTex.colorSpace = THREE.SRGBColorSpace;

  const screenGeo = registerTramVram(new THREE.PlaneGeometry(0.46, 0.225), 'geometry', 'w140-dmi-geo');
  const leftScreen = new THREE.Mesh(
    screenGeo,
    registerTramVram(new THREE.MeshBasicMaterial({ map: leftTex }), 'material', 'w140-dmi-mat-l'),
  );
  leftScreen.position.set(-0.25, 0, 0.062);

  const rightScreen = new THREE.Mesh(
    screenGeo,
    registerTramVram(new THREE.MeshBasicMaterial({ map: rightTex }), 'material', 'w140-dmi-mat-r'),
  );
  rightScreen.position.set(0.25, 0, 0.062);
  screenHood.add(leftScreen, rightScreen);

  // 5. Low-Profile Dark-Graphite Pushbutton Matrix (6.5mm tall + 2mm LED strip)
  const capGeo = createRoundedPanelGeometry(0.034, 0.007, 0.026, 0.004, 0.0015);
  const ledGeo = createRoundedPanelGeometry(0.022, 0.0022, 0.0042, 0.001, 0.0005);
  const ledMap: Record<string, THREE.MeshStandardMaterial> = {};

  const addSw = (
    id: TramCabControlId,
    labelPl: string,
    labelEn: string,
    ledHex: number,
    x: number,
    y: number,
    z: number,
  ) => {
    const root = new THREE.Group();
    root.position.set(x, y, z);
    root.rotation.set(0.14, -0.20, 0, 'YXZ');
    const cap = new THREE.Mesh(capGeo, switchCapMat);
    cap.userData.tramControlId = id;
    const ledMat = registerTramVram(
      new THREE.MeshStandardMaterial({ color: ledHex, emissive: ledHex, emissiveIntensity: 0.28, roughness: 0.25 }),
      'material',
      `w140-led-${id}`,
    );
    const led = new THREE.Mesh(ledGeo, ledMat);
    led.position.set(0, 0.0038, -0.0065);
    led.userData.tramControlId = id;
    root.add(cap, led);
    group.add(root);
    ledMap[id] = ledMat;
    interactiveControls.push({ id, labelPl, labelEn, mesh: cap });
  };

  addSw('doors_left', 'Drzwi LEWE [[]', 'Left Doors [[]', 0x38bdf8, 0.45, 1.494, -2.07);
  addSw('doors_right', 'Drzwi PRAWE []]', 'Right Doors []]', 0x22c55e, 0.53, 1.494, -2.05);
  addSw('cab_switch', 'Zmiana Kabiny A↔B [K]', 'Switch Cab A↔B [K]', 0xf59e0b, 0.61, 1.494, -2.03);
  addSw('doors_permit', 'Ciepły guzik', 'Passenger Permit', 0xfacc15, 0.69, 1.494, -2.01);

  addSw('pantograph_toggle', 'Pantograf 600V [P]', 'Pantograph [P]', 0x38bdf8, 0.45, 1.488, -1.98);
  addSw('ws_breaker_btn', 'Wyłącznik WS [G]', 'WS Breaker [G]', 0xef4444, 0.53, 1.488, -1.96);
  addSw('turnout_switch', 'Zwrotnica [Z]', 'Turnout [Z]', 0x818cf8, 0.61, 1.488, -1.94);
  addSw('sanding_btn', 'Piasecznica [X]', 'Sanding [X]', 0xfbbf24, 0.69, 1.488, -1.92);

  addSw('tram_bell', 'Dzwonek [H/B]', 'Bell [H/B]', 0xfef08a, 0.45, 1.482, -1.89);
  addSw('wipers_btn', 'Wycieraczki [V]', 'Wipers [V]', 0x38bdf8, 0.53, 1.482, -1.87);
  addSw('hvac_toggle', 'Klimatyzacja [O]', 'HVAC [O]', 0x10b981, 0.61, 1.482, -1.85);
  addSw('defog_toggle', 'Odparowanie [F]', 'Defogger [F]', 0x60a5fa, 0.69, 1.482, -1.83);

  // Left console Battery/SiC Converter & Czuwak vigilance switches
  addSw('battery_btn', 'Bateria / SiC [U]', 'Battery / SiC [U]', 0x22c55e, -0.45, 1.488, -2.04);
  addSw('czuwak_btn', 'Czuwak [Y]', 'Vigilance Czuwak [Y]', 0xf59e0b, -0.45, 1.482, -1.95);

  // Red Emergency Magnetic Track Brake Mushroom
  const mushGroup = new THREE.Group();
  mushGroup.position.set(0.35, 1.495, -1.91);
  const mushCollar = new THREE.Mesh(
    registerTramVram(new THREE.CylinderGeometry(0.036, 0.04, 0.014, 16), 'geometry', 'w140-mush-collar'),
    yellowRingMat,
  );
  const mushHead = new THREE.Mesh(
    registerTramVram(new THREE.CylinderGeometry(0.028, 0.024, 0.022, 16), 'geometry', 'w140-mush-head'),
    redMushroomMat,
  );
  mushHead.position.y = 0.018;
  mushHead.userData.tramControlId = 'track_brake_mushroom';
  mushGroup.add(mushCollar, mushHead);
  group.add(mushGroup);
  interactiveControls.push({
    id: 'track_brake_mushroom',
    labelPl: 'Grzybek Hamulca Szynowego (AWARYJNY)',
    labelEn: 'Emergency Track Brake',
    mesh: mushHead,
  });

  // 6. Live Digital CCTV Side Mirrors on Physical Curved Arms
  const leftMirrorTarget = registerTramVram(new THREE.WebGLRenderTarget(192, 128), 'renderTarget', 'w140-rt-l');
  const rightMirrorTarget = registerTramVram(new THREE.WebGLRenderTarget(192, 128), 'renderTarget', 'w140-rt-r');
  const leftMirrorCamera = new THREE.PerspectiveCamera(48, 1.45, 0.25, 220);
  const rightMirrorCamera = new THREE.PerspectiveCamera(48, 1.45, 0.25, 220);
  group.add(
    buildWarsolinoCameraPod(-1, leftMirrorTarget.texture, bezelMat, brushedMat),
    buildWarsolinoCameraPod(1, rightMirrorTarget.texture, bezelMat, brushedMat),
  );

  // 7. Saloon Interior Behind Driver
  const interior = createSurfaceCabInterior({
    moduleTag: 'trams',
    labelPrefix: 'w140',
    widthM: 2.22,
    floorY: 0.42,
    partitionZ: -0.78,
    saloonDepthM: 5.4,
    seatRows: 4,
    isRetro: false,
  });
  group.add(interior.group);

  // 8. Dashboard `.GLB` Gadget Anchor
  const gadgetAnchor = new THREE.Group();
  gadgetAnchor.name = 'warsolino-cab-gadget-anchor';
  gadgetAnchor.position.set(0.62, 1.49, -2.26);
  group.add(gadgetAnchor);

  let lastPaintSec = -1;
  let lastLine = '';
  let lastStopId = '';

  return {
    group,
    gadgetAnchor,
    interactiveControls,
    leftMirrorTarget,
    rightMirrorTarget,
    leftMirrorCamera,
    rightMirrorCamera,
    setMirrorResolution(width: number, height: number): void {
      const w = Math.max(64, Math.min(384, Math.round(width)));
      const h = Math.max(64, Math.min(256, Math.round(height)));
      if (leftMirrorTarget.width !== w || leftMirrorTarget.height !== h) {
        leftMirrorTarget.setSize(w, h);
        rightMirrorTarget.setSize(w, h);
      }
    },
    update(snapshot: ITramSimulationSnapshot, elapsedSec: number): void {
      const lead = snapshot.articulatedSections[0];
      if (!lead) return;
      group.position.set(lead.x, lead.y, lead.z);
      group.rotation.set(lead.pitchRad, lead.yawRad, 0, 'YXZ');

      leverPivot.rotation.x = -snapshot.controllerNotch * 0.56;

      // Single wide pantograph wiper parked FLAT horizontally along bottom gasket when off
      const isWet = snapshot.weather === 'rain' || snapshot.weather === 'winter_ice';
      wiperPivot.rotation.z = snapshot.wipersOn ? Math.sin(elapsedSec * 4.8) * 0.92 : -1.48;
      rainOverlay.update(isWet, snapshot.wipersOn, elapsedSec);
      interior.setNightMode(snapshot.timeOfDay === 'night' || snapshot.timeOfDay === 'sunset');
      interior.setTicketValidated(snapshot.passengerMode.ticketValidated);
      interior.setStopRequested(snapshot.passengerMode.stopButtonPressed);

      const blink = Math.floor(elapsedSec * 3.4) % 2 === 0;
      ledMap.doors_left.emissiveIntensity = snapshot.leftDoorsOpen ? 1.9 : 0.2;
      ledMap.doors_right.emissiveIntensity = snapshot.rightDoorsOpen ? 1.9 : 0.2;
      ledMap.cab_switch.emissiveIntensity = snapshot.activeCab === 'B' ? 1.9 : 0.35;
      ledMap.doors_permit.emissiveIntensity = snapshot.passengerDoorPermit ? 1.8 : 0.2;
      ledMap.pantograph_toggle.emissiveIntensity = snapshot.pantographUp ? 1.8 : 0.2;
      ledMap.ws_breaker_btn.emissiveIntensity = snapshot.wsBreakerTripped ? 2.2 : 0.2;
      ledMap.sanding_btn.emissiveIntensity = snapshot.sandingActive ? 2.0 : 0.2;
      ledMap.wipers_btn.emissiveIntensity = snapshot.wipersOn ? 1.8 : 0.2;
      ledMap.hvac_toggle.emissiveIntensity = snapshot.cabinEnv.hvacOn ? 1.8 : 0.2;
      ledMap.defog_toggle.emissiveIntensity = snapshot.cabinEnv.defoggerOn ? 1.8 : 0.2;
      ledMap.battery_btn.emissiveIntensity = snapshot.batteryConverterOn ? 1.9 : 0.15;
      ledMap.czuwak_btn.emissiveIntensity = snapshot.czuwakAlertActive && blink ? 2.4 : 0.22;

      const cosY = Math.cos(lead.yawRad);
      const sinY = Math.sin(lead.yawRad);
      const setMirCam = (cam: THREE.PerspectiveCamera, lx: number, lz: number, yawBias: number) => {
        cam.position.set(
          lead.x + cosY * lx + sinY * lz,
          lead.y + 2.04,
          lead.z - sinY * lx + cosY * lz,
        );
        cam.rotation.set(-0.04, lead.yawRad + Math.PI + yawBias, 0, 'YXZ');
      };
      setMirCam(leftMirrorCamera, -1.28, -2.35, -0.06);
      setMirCam(rightMirrorCamera, 1.28, -2.35, 0.06);

      const stateChanged = snapshot.selectedLine !== lastLine || snapshot.nextStop.id !== lastStopId;
      if (stateChanged || elapsedSec - lastPaintSec >= 0.14) {
        lastPaintSec = elapsedSec;
        lastLine = snapshot.selectedLine;
        lastStopId = snapshot.nextStop.id;
        if (leftCtx) {
          paintWarsolinoDmiCanvas(leftCtx, snapshot, true);
          leftTex.needsUpdate = true;
        }
        if (rightCtx) {
          paintWarsolinoDmiCanvas(rightCtx, snapshot, false);
          rightTex.needsUpdate = true;
        }
      }
    },
  };
}
