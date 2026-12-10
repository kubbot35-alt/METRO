import * as THREE from 'three';
import { coreAssetRegistry, type VramResourceKind } from '../../../core';
import type { IBusSimulationSnapshot } from '../physics/busPhysicsTypes';

let busAssetSeq = 0;

export function registerBusVram<T extends { dispose(): void }>(
  resource: T,
  kind: VramResourceKind,
  label = 'bus-res',
): T {
  busAssetSeq += 1;
  coreAssetRegistry.register('buses', `buses:${label}:${busAssetSeq}`, resource, kind);
  return resource;
}

export function createBusRoundedGeometry(
  width: number,
  height: number,
  depth: number,
  radius = 0.06,
  bevel = 0.018,
): THREE.ExtrudeGeometry {
  const r = Math.min(radius, width * 0.4, height * 0.4);
  const hw = width * 0.5 - bevel;
  const hh = height * 0.5 - bevel;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, depth - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.center();
  return registerBusVram(geo, 'geometry', 'rounded-ext');
}

export function createSolarisMzaLiveryTexture(
  maxAnisotropy = 4,
  fleetLabel = 'MZA WARSZAWA · #5842',
  subLabel = 'SOLARIS URBINO 12 ELECTRIC · WTP',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d61f2c';
    ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = '#f5c71a';
    ctx.fillRect(0, 0, 1024, 150);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 46px "JetBrains Mono", monospace';
    ctx.fillText(fleetLabel, 48, 280);
    ctx.fillStyle = '#f5c71a';
    ctx.font = 'bold 36px "Chakra Petch", sans-serif';
    ctx.fillText(subLabel, 48, 355);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return registerBusVram(tex, 'texture', 'solaris-livery-1024');
}

export function createBusLedMatrixTexture(text = '175  PL. PIŁSUDSKIEGO'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const isNightLine = /^N\d{2}/i.test(text.trim());
    ctx.fillStyle = isNightLine ? '#020408' : '#07090e';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = isNightLine ? '#f8fafc' : '#1e293b';
    ctx.lineWidth = isNightLine ? 5 : 4;
    ctx.strokeRect(4, 4, 504, 120);
    if (isNightLine) {
      // Authentic Warsaw night bus high-contrast white line box + crisp amber destination
      const parts = text.trim().split(/\s+/);
      const code = parts[0] ?? 'N37';
      const dest = parts.slice(1).join(' ') || 'DW. CENTRALNY';
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(10, 12, 122, 104);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(10, 12, 122, 104);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 46px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(code, 71, 66);

      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 34px "JetBrains Mono", monospace';
      ctx.fillText(dest, 322, 66);
    } else {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 44px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 256, 66);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return registerBusVram(tex, 'texture', 'bus-led');
}

export function paintSolarisClusterCanvas(
  ctx: CanvasRenderingContext2D,
  snap: IBusSimulationSnapshot,
): void {
  const isUrbino18 = snap.selectedVehicle === 'solaris_urbino_18_diesel';
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, 512, 280);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 504, 272);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(10, 10, 492, 38);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 17px "JetBrains Mono", monospace';
  ctx.fillText(
    isUrbino18 ? 'SOLARIS URBINO 18 DIESEL #8832 (ZF 6AP)' : 'SOLARIS URBINO 12 ELECTRIC #5842',
    16,
    34,
  );
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(snap.clockLabel, 402, 34);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px "JetBrains Mono", monospace';
  ctx.fillText(`${Math.abs(Math.round(snap.speedKmh))}`, 24, 114);
  ctx.font = 'bold 16px "JetBrains Mono", monospace';
  ctx.fillStyle = '#94a3b8';
  const gearBadge = isUrbino18 && snap.gear === 'D' ? `D${snap.zfGear} (${snap.engineRpm} RPM)` : snap.gear;
  ctx.fillText(`km/h (Vmax ${snap.splineSample.speedLimitKmh}) · BIEG: ${gearBadge}`, 112, 110);

  if (isUrbino18) {
    ctx.fillStyle = snap.dieselFuelPct > 20 ? '#34d399' : '#f87171';
    ctx.fillText(`Paliwo ON: ${snap.dieselFuelPct.toFixed(1)}% · Temp: ${snap.coolantTempC.toFixed(0)}°C`, 24, 152);
    ctx.fillStyle = snap.antiJackknifeActive ? '#ef4444' : '#fbbf24';
    ctx.fillText(`Przegub: ${snap.articulationAngleDeg.toFixed(1)}°`, 335, 152);
  } else {
    ctx.fillStyle = snap.batterySocPct > 25 ? '#34d399' : '#f87171';
    ctx.fillText(`SoC: ${snap.batterySocPct.toFixed(1)}% (${snap.estimatedRangeKm} km)`, 24, 152);
    ctx.fillStyle = snap.powerKw < 0 ? '#38bdf8' : '#fbbf24';
    ctx.fillText(`Moc: ${snap.powerKw > 0 ? '+' : ''}${snap.powerKw} kW`, 270, 152);
  }

  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(`ECAS: ${snap.airPressureBar} bar ${snap.kneelingActive ? '[PRZYKLĘK -8cm]' : ''}`, 24, 184);
  ctx.fillStyle = snap.absActive ? '#f87171' : snap.projection.distanceToCurbM <= 0.5 ? '#34d399' : '#fbbf24';
  ctx.fillText(
    snap.absActive
      ? '[ABS AKTYWNY!]'
      : `Krawężnik: ${snap.projection.distanceToCurbM.toFixed(2)} m`,
    315,
    184,
  );

  if (snap.antiJackknifeActive) {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(18, 204, 476, 54);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 21px "Chakra Petch", sans-serif';
    ctx.fillText('ALARM ANTI-JACKKNIFE! ZŁAMANIE PRZEGUBU >= 44°!', 28, 238);
  } else if (snap.onDemandState.cabinStopBellPressed) {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(18, 204, 476, 54);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px "Chakra Petch", sans-serif';
    ctx.fillText('STOP – PRZYSTANEK NA ŻĄDANIE (NŻ)!', 42, 239);
  } else {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(18, 204, 476, 54);
    ctx.fillStyle = snap.fastChargingActive || snap.dieselRefuelingActive ? '#34d399' : '#38bdf8';
    ctx.font = 'bold 16px "JetBrains Mono", monospace';
    ctx.fillText(
      snap.fastChargingActive
        ? 'ŁADOWANIE PANTOGRAFOWE 450 kW AKTYWNE'
        : snap.dieselRefuelingActive
          ? 'TANKOWANIE OLEJU NAPĘDOWEGO ON (R-1 WORONICZA)'
          : !snap.engineRunning
            ? 'SILNIK WYŁĄCZONY (COLD & DARK) – NACIŚNIJ [G]'
            : `Klima ${snap.cabinEnv.cabinTempC.toFixed(1)}°C · Komfort ${Math.round(snap.cabinEnv.passengerComfortPct)}% · ${snap.cabinEnv.defoggerOn ? 'Nadmuch ON' : 'Szyba OFF'}`,
      22,
      238,
    );
  }
}

export function paintSolarisENavCanvas(
  ctx: CanvasRenderingContext2D,
  snap: IBusSimulationSnapshot,
): void {
  ctx.fillStyle = '#090e18';
  ctx.fillRect(0, 0, 384, 256);
  const isNightN37 = snap.selectedLine === 'N37';
  ctx.fillStyle = isNightN37 ? '#0f172a' : '#f5c71a';
  ctx.fillRect(0, 0, 384, 42);
  ctx.fillStyle = isNightN37 ? '#fde047' : '#0f172a';
  ctx.font = 'bold 20px "Chakra Petch", sans-serif';
  ctx.fillText(
    isNightN37 ? `NOCNA LINIA N37 · ZLOT ${snap.nightGathering.targetClockLabel}` : `E-ROZKŁAD MZA · LINIA ${snap.selectedLine}`,
    14,
    28,
  );

  const arrow = isNightN37
    ? snap.nightGathering.phase === 'departing_convoy'
      ? '⚡ ZLOT: ODJAZD ZBIORCZY!'
      : `🌙 ZLOT ZA ${Math.max(0, Math.ceil(snap.nightGathering.countdownSec))} s`
    : snap.splineSample.surfaceType === 'ursynow_roundabout'
      ? '↻ RONDO URSYNOWSKIE'
      : snap.nextStop.id === 'foksal_nz' && snap.distanceToNextStopM > 180
        ? '↰ LEWO: NOWY ŚWIAT'
        : snap.distanceToNextStopM < 90
          ? '↱ ZATOCZKA PRZYSTANKOWA'
          : snap.selectedLine === '179'
            ? '↑ AL. KEN (URSYNÓW)'
            : '↑ PROSTO (BUSPAS)';
  ctx.fillStyle = isNightN37 ? '#fde047' : '#38bdf8';
  ctx.font = 'bold 21px "JetBrains Mono", monospace';
  ctx.fillText(arrow, 16, 82);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px "Chakra Petch", sans-serif';
  ctx.fillText(snap.nextStop.namePl.toUpperCase(), 16, 124);
  ctx.fillStyle = '#fbbf24';
  ctx.font = '17px "JetBrains Mono", monospace';
  ctx.fillText(`Odległość: ${Math.max(0, Math.round(snap.distanceToNextStopM))} m`, 16, 156);
  ctx.fillStyle = snap.nextStop.isOnDemand ? '#f87171' : '#34d399';
  ctx.fillText(snap.nextStop.isOnDemand ? 'STATUS: NA ŻĄDANIE (NŻ)' : 'STATUS: PRZYSTANEK STAŁY', 16, 190);
  ctx.fillStyle = '#94a3b8';
  const endlessTag = snap.endlessShift.enabled ? ` · 24H #${snap.endlessShift.completedHalfTrips}` : '';
  ctx.fillText(`Pasażerowie: ${snap.passengersOnboard}${endlessTag}`, 16, 226);
}
