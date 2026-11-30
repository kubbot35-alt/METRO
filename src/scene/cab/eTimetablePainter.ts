import { formatClockTime, formatDeviationTime } from '../../domain/scheduleSystem';
import type { ISimulationSnapshot, LanguageId } from '../../domain/types';

function resolveTrainBadge(s: ISimulationSnapshot): string {
  if (s.trainModel.id === 'varsovia') return 'ŠKODA VARSOVIA';
  if (s.trainModel.id === 'seria81') return 'SERIA 81-717';
  return 'SIEMENS INSPIRO';
}

function drawHeader(
  ctx: CanvasRenderingContext2D,
  s: ISimulationSnapshot,
  lang: LanguageId,
  compact: boolean,
): void {
  ctx.fillStyle = '#070c14';
  ctx.fillRect(0, 0, 512, 640);
  ctx.fillStyle = '#0f1b2d';
  ctx.fillRect(0, 0, 512, 82);
  ctx.fillStyle = s.line.id === 'M2' ? '#d61f2c' : '#2563eb';
  ctx.fillRect(18, 16, 78, 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(s.line.badgeCode ?? s.line.id, 57, 50);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillText(lang === 'en' ? 'E-TIMETABLE' : 'E-ROZKŁAD', 110, 38);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText(`${resolveTrainBadge(s)} · ${compact ? 'MINI' : 'FULL'}`, 110, 62);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f5c71a';
  ctx.font = 'bold 28px "JetBrains Mono", monospace';
  ctx.fillText(formatClockTime(s.schedule.currentClockSec), 492, 50);
}

function drawTelemetryBanner(
  ctx: CanvasRenderingContext2D,
  s: ISimulationSnapshot,
  lang: LanguageId,
): void {
  const devColor = s.schedule.status === 'heavy-delay' ? '#ef4444'
    : s.schedule.status === 'slight-delay' ? '#f59e0b' : '#10b981';
  ctx.fillStyle = '#0d1726';
  ctx.fillRect(18, 98, 476, 118);
  ctx.strokeStyle = '#1e3a5f';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 98, 476, 118);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText(lang === 'en' ? 'DEVIATION / LIMIT' : 'ODCHYŁKA / LIMIT Vmax', 32, 126);
  ctx.fillStyle = devColor;
  ctx.font = 'bold 34px "JetBrains Mono", monospace';
  ctx.fillText(formatDeviationTime(s.schedule.deviationSec), 32, 168);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 22px "JetBrains Mono", monospace';
  ctx.fillText(`W4: ${Math.max(0, Math.round(s.currentStation.distanceToTargetM))} m`, 32, 200);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px "JetBrains Mono", monospace';
  ctx.fillText(`${Math.round(s.speedLimitKmh)} km/h`, 478, 168);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillText(`${Math.round(s.passengerLoad.massTonnes)}t · ${s.passengerLoad.occupancyPercent}%`, 478, 200);
}

function drawStationRow(
  ctx: CanvasRenderingContext2D,
  y: number,
  idx: number,
  name: string,
  sideLabel: string,
  schedClockSec: number,
  distM: number,
  isNext: boolean,
): void {
  ctx.fillStyle = isNext ? '#10243d' : '#0b1320';
  ctx.fillRect(18, y, 476, 98);
  ctx.strokeStyle = isNext ? '#f5c71a' : '#1e293b';
  ctx.lineWidth = isNext ? 2.5 : 1.5;
  ctx.strokeRect(18, y, 476, 98);
  ctx.textAlign = 'left';
  ctx.fillStyle = isNext ? '#f5c71a' : '#64748b';
  ctx.font = 'bold 15px "JetBrains Mono", monospace';
  ctx.fillText(`#${idx + 1} · ${sideLabel} · ${Math.max(0, Math.round(distM))} m`, 32, y + 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 25px "Inter", sans-serif';
  ctx.fillText(name.slice(0, 22), 32, y + 66);
  ctx.textAlign = 'right';
  ctx.fillStyle = isNext ? '#38bdf8' : '#cbd5e1';
  ctx.font = 'bold 23px "JetBrains Mono", monospace';
  ctx.fillText(formatClockTime(schedClockSec), 478, y + 64);
}

function drawUpcomingStations(ctx: CanvasRenderingContext2D, s: ISimulationSnapshot, lang: LanguageId, compact: boolean): void {
  const startIdx = s.currentStation.stationIndex;
  const count = compact ? 1 : 3;
  const baseStation = s.stations[startIdx];
  for (let i = 0; i < count; i += 1) {
    const st = s.stations[startIdx + i];
    if (!st) break;
    const distDelta = Math.max(0, st.distanceM - (baseStation?.distanceM ?? st.distanceM));
    const estClock = s.schedule.nextArrivalClockSec + (distDelta / 560) * 54;
    const sideLabel = st.platformSide === 'left' ? (lang === 'en' ? 'LEFT' : 'LEWY') : (lang === 'en' ? 'RIGHT' : 'PRAWY');
    drawStationRow(ctx, 232 + i * 112, startIdx + i, st.name, sideLabel, estClock, st.distanceM - s.kinematics.positionM, i === 0);
  }
  if (compact) {
    ctx.fillStyle = '#0d1726';
    ctx.fillRect(18, 356, 476, 210);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 94px "JetBrains Mono", monospace';
    ctx.fillText(String(Math.round(s.kinematics.speedKmh)), 256, 475);
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 24px "JetBrains Mono", monospace';
    ctx.fillText('KM/H · F1 CLEAN OK', 256, 526);
  }
}

export function paintETimetableTablet(
  ctx: CanvasRenderingContext2D,
  s: ISimulationSnapshot,
  lang: LanguageId,
  compact: boolean,
): void {
  drawHeader(ctx, s, lang, compact);
  drawTelemetryBanner(ctx, s, lang);
  drawUpcomingStations(ctx, s, lang, compact);
  ctx.fillStyle = '#64748b';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    lang === 'en' ? 'CLICK TABLET TO SWITCH VIEW · [O] VISOR · [K] CAB LIGHT' : 'KLIKNIJ TABLET ABY ZMIENIĆ WIDOK · [O] ROLETA · [K] LAMPKA',
    256,
    614,
  );
}
