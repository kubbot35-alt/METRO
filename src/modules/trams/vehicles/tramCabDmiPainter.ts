import type { ITramSimulationSnapshot } from '../physics/tramPhysicsTypes';
import { formatTramNotchLabelPl } from '../physics/tramControllerAndDriveModel';

function drawDriveHeader(
  ctx: CanvasRenderingContext2D,
  snap: ITramSimulationSnapshot,
  vehicleTitle: string,
): void {
  ctx.fillStyle = '#0e1525';
  ctx.fillRect(8, 8, 496, 32);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(vehicleTitle, 18, 29);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 14px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(snap.clockLabel, 494, 29);
  ctx.textAlign = 'left';
}

function drawSpeedometerArc(ctx: CanvasRenderingContext2D, snap: ITramSimulationSnapshot): void {
  const cx = 96;
  const cy = 128;
  const r = 62;
  const startA = Math.PI * 0.78;
  const sweepA = Math.PI * 1.44;
  const speedRatio = Math.max(0, Math.min(1, snap.speedKmh / 70));
  const limitRatio = Math.max(0, Math.min(1, snap.splineSample.speedLimitKmh / 70));
  const overLimit = snap.speedKmh > snap.splineSample.speedLimitKmh + 2;

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, r, startA, startA + sweepA);
  ctx.stroke();

  ctx.strokeStyle = overLimit ? '#ef4444' : '#38bdf8';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, r, startA, startA + sweepA * speedRatio);
  ctx.stroke();

  const limA = startA + sweepA * limitRatio;
  ctx.strokeStyle = '#f5c71a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(limA) * (r - 11), cy + Math.sin(limA) * (r - 11));
  ctx.lineTo(cx + Math.cos(limA) * (r + 9), cy + Math.sin(limA) * (r + 9));
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(snap.speedKmh)}`, cx, cy + 12);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 12px "JetBrains Mono", monospace';
  ctx.fillText(`km/h · LIM ${snap.splineSample.speedLimitKmh}`, cx, cy + 32);
  ctx.textAlign = 'left';
}

function drawDriveEffortAndBrakes(ctx: CanvasRenderingContext2D, snap: ITramSimulationSnapshot): void {
  const x = 180;
  const w = 314;
  const notch = snap.appliedControllerNotch ?? snap.controllerNotch;
  const label = formatTramNotchLabelPl(snap.controllerNotch, snap.trackBrakeActive);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 13px "JetBrains Mono", monospace';
  ctx.fillText(`NAPĘD / HAMOWANIE: ${label}`, x, 64);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(x, 72, w, 18);
  const midX = x + w * 0.5;
  if (snap.trackBrakeActive) {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(x, 72, w * 0.5, 18);
  } else if (notch >= 0) {
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(midX, 72, notch * w * 0.5, 18);
  } else {
    ctx.fillStyle = notch < -0.52 ? '#ef4444' : '#f59e0b';
    ctx.fillRect(midX + notch * w * 0.5, 72, -notch * w * 0.5, 18);
  }
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(midX - 1, 70, 2, 22);

  // Brake system lamps (ED, ROB, SZYN, PIAS)
  const brakes = [
    { txt: 'ED', on: snap.brakeMode === 'electrodynamic', bg: '#0284c7' },
    { txt: 'ROB', on: snap.brakeMode === 'service', bg: '#f59e0b' },
    { txt: 'SZYN', on: snap.trackBrakeActive, bg: '#dc2626' },
    { txt: 'PIAS', on: snap.sandingActive || snap.wheelSlipActive, bg: '#d97706' },
  ];
  brakes.forEach((b, idx) => {
    const bx = x + idx * 79;
    ctx.fillStyle = b.on ? b.bg : '#151e30';
    ctx.fillRect(bx, 102, 74, 28);
    ctx.strokeStyle = b.on ? '#f8fafc' : '#334155';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(bx, 102, 74, 28);
    ctx.fillStyle = b.on ? '#ffffff' : '#64748b';
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(b.txt, bx + 37, 121);
  });
  ctx.textAlign = 'left';

  // 600V DC Line, Current, Battery & Pantograph row
  ctx.fillStyle = '#111a2c';
  ctx.fillRect(x, 142, w, 46);
  ctx.strokeStyle = '#293548';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x, 142, w, 46);

  ctx.font = 'bold 14px "JetBrains Mono", monospace';
  ctx.fillStyle = snap.lineVoltageV > 0 ? '#34d399' : '#f87171';
  ctx.fillText(`${Math.round(snap.lineVoltageV)}V`, x + 12, 169);
  ctx.fillStyle = snap.tractionCurrentA < 0 ? '#38bdf8' : '#fbbf24';
  ctx.fillText(`${Math.round(snap.tractionCurrentA)}A`, x + 82, 169);
  ctx.fillStyle = snap.batteryConverterOn ? '#34d399' : '#f87171';
  ctx.fillText(snap.batteryConverterOn ? 'BAT:OK' : 'BAT:WYŁ', x + 150, 169);
  ctx.fillStyle = snap.pantographUp ? '#34d399' : '#fbbf24';
  ctx.fillText(snap.pantographUp ? 'PNT:▲' : 'PNT:▼', x + 242, 169);
}

function drawDriveFooter(ctx: CanvasRenderingContext2D, snap: ITramSimulationSnapshot): void {
  ctx.fillStyle = '#0e1525';
  ctx.fillRect(8, 206, 496, 40);
  ctx.font = 'bold 13px "JetBrains Mono", monospace';

  if (snap.wheelSlipActive) {
    ctx.fillStyle = '#f97316';
    ctx.fillText('⚠ POŚLIZG KÓŁ — ZAŁĄCZ PIASECZNICĘ [X]', 18, 231);
    return;
  }
  if (snap.wsBreakerTripped) {
    ctx.fillStyle = '#ef4444';
    ctx.fillText('⚠ WYŁĄCZNIK SZYBKI 600V — RESET [G]', 18, 231);
    return;
  }
  ctx.fillStyle = snap.czuwakAlertActive ? '#ef4444' : '#10b981';
  ctx.fillText(snap.czuwakAlertActive ? '⚠ CZUWAK AKTYWNY [Y]' : '● CZUWAK: OK', 18, 231);
  ctx.fillStyle = snap.collisionAssistWarning ? '#ef4444' : '#38bdf8';
  ctx.fillText(snap.collisionAssistWarning ? '⚠ RADAR FCA: PRZESZKODA' : '● FCA: TOR WOLNY', 214, 231);
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'right';
  ctx.fillText(`+${snap.ecoRegenKwh.toFixed(1)} kWh`, 494, 231);
  ctx.textAlign = 'left';
}

/**
 * LEFT DIAGNOSTIC SCREEN (512×256):
 * Speedometer arc + Vmax limit, drive/braking effort bar, brake mode lamps (ED/ROB/SZYN/PIAS),
 * 600V traction power & safety diagnostics. Zero duplicated route/stop tiles.
 */
export function paintTramDriveDiagnosticsScreen(
  ctx: CanvasRenderingContext2D,
  snap: ITramSimulationSnapshot,
  vehicleTitle = 'PESA 120Na #3148 · NAPĘD',
): void {
  ctx.fillStyle = '#070b13';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 3, 506, 250);

  drawDriveHeader(ctx, snap, vehicleTitle);
  drawSpeedometerArc(ctx, snap);
  drawDriveEffortAndBrakes(ctx, snap);
  drawDriveFooter(ctx, snap);
}

/**
 * RIGHT ROUTE, STOP & CAMERA MONITOR SCREEN (512×256):
 * Route line, live SB signal aspect, next stop & distance, door status, and framed live
 * platform/side-door CCTV camera viewport in the lower half (no duplicated speedometer).
 */
export function paintTramRouteAndCameraScreen(
  ctx: CanvasRenderingContext2D,
  snap: ITramSimulationSnapshot,
): void {
  ctx.fillStyle = '#070b13';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 3, 506, 250);

  // Header: Line + SB Signal Aspect
  ctx.fillStyle = '#0e1525';
  ctx.fillRect(8, 8, 496, 32);
  ctx.fillStyle = '#f5c71a';
  ctx.font = 'bold 15px "JetBrains Mono", monospace';
  ctx.fillText(`LINIA ${snap.selectedLine} · TRASA & SIP`, 18, 29);

  const aspect = snap.nextSbSignal?.aspect;
  const badgeBg = aspect === 'stop' ? '#991b1b' : aspect === 'go_straight' ? '#065f46' : '#92400e';
  const badgeTxt = aspect === 'stop' ? 'SB: — STOP' : aspect === 'go_straight' ? 'SB: | JEDŹ' : 'SB: •••';
  ctx.fillStyle = badgeBg;
  ctx.fillRect(376, 12, 122, 24);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(badgeTxt, 437, 28);
  ctx.textAlign = 'left';

  // Upper Card: Next Stop, Distance & Doors
  ctx.fillStyle = '#111a2c';
  ctx.fillRect(14, 48, 484, 74);
  ctx.strokeStyle = '#293548';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(14, 48, 484, 74);

  const cleanStop = snap.nextStop.namePl.trim().toUpperCase();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 16px "Chakra Petch", sans-serif';
  ctx.fillText(`NAST.: ${cleanStop}`, 24, 73, 464);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 14px "JetBrains Mono", monospace';
  ctx.fillText(`DYSTANS: ${Math.max(0, Math.round(snap.distanceToNextStopM))} m`, 24, 104);

  const isWarsolino = snap.selectedVehicle === 'hyundai_140n_warsolino';
  if (isWarsolino) {
    const lOpen = Boolean(snap.leftDoorsOpen);
    const rOpen = Boolean(snap.rightDoorsOpen);
    ctx.fillStyle = lOpen ? '#22c55e' : '#1e293b';
    ctx.fillRect(256, 86, 112, 26);
    ctx.fillStyle = lOpen ? '#052e16' : '#cbd5e1';
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(lOpen ? '◄ L: OTW' : '◄ L: ZAMK', 312, 104);

    ctx.fillStyle = rOpen ? '#22c55e' : '#1e293b';
    ctx.fillRect(376, 86, 112, 26);
    ctx.fillStyle = rOpen ? '#052e16' : '#cbd5e1';
    ctx.fillText(rOpen ? 'P: OTW ►' : 'P: ZAMK ►', 432, 104);
    ctx.textAlign = 'left';
  } else {
    const open = snap.doorState !== 'closed';
    ctx.fillStyle = open ? '#22c55e' : '#1e293b';
    ctx.fillRect(272, 86, 216, 26);
    ctx.fillStyle = open ? '#052e16' : '#e2e8f0';
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(open ? 'DRZWI: OTWARTE' : 'DRZWI: ZAMKNIĘTE', 380, 104);
    ctx.textAlign = 'left';
  }

  // Lower Bezel: Framed Live Platform/Side-Door Camera Viewport (3D CCTV inset sits inside y=156..242)
  ctx.fillStyle = '#0e1525';
  ctx.fillRect(14, 130, 484, 22);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 11px "JetBrains Mono", monospace';
  ctx.fillText('● KAMERY BURTOWE L / P · PODGLĄD PERONU (LIVE)', 22, 145);
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'right';
  ctx.fillText(`PAS: ${snap.passengersOnboard} · ${snap.cabinEnv.cabinTempC.toFixed(1)}°C`, 490, 145);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#050810';
  ctx.fillRect(14, 154, 484, 92);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(14, 154, 484, 92);
}

/** Backwards-compatible alias for single-screen callers. */
export function paintCabTerminalCanvas(
  ctx: CanvasRenderingContext2D,
  snap: ITramSimulationSnapshot,
): void {
  paintTramDriveDiagnosticsScreen(ctx, snap, `PESA 120Na #3148 · LINIA ${snap.selectedLine}`);
}
