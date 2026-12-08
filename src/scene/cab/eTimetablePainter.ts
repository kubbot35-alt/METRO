import { formatClockTime, formatDeviationTime } from '../../domain/scheduleSystem';
import type { ISimulationSnapshot, LanguageId } from '../../domain/types';

function resolveTrainBadge(s: ISimulationSnapshot): string {
  if (s.trainModel.id === 'varsovia') return 'ŠKODA VARSOVIA';
  if (s.trainModel.id === 'seria81') return 'SERIA 81-717';
  if (s.trainModel.id === 'alstom') return 'ALSTOM METROPOLIS 98B';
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
  ctx.strokeStyle = s.ecoCoast?.coastRecommended ? '#10b981' : '#1e3a5f';
  ctx.lineWidth = s.ecoCoast?.coastRecommended ? 3 : 2;
  ctx.strokeRect(18, 98, 476, 118);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText(lang === 'en' ? 'DEVIATION / LIMIT' : 'ODCHYŁKA / LIMIT Vmax', 32, 126);
  ctx.fillStyle = devColor;
  ctx.font = 'bold 34px "JetBrains Mono", monospace';
  ctx.fillText(formatDeviationTime(s.schedule.deviationSec), 32, 168);
  if (s.ecoCoast?.coastRecommended) {
    ctx.fillStyle = '#065f46';
    ctx.fillRect(32, 178, 224, 28);
    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 17px "JetBrains Mono", monospace';
    ctx.fillText(lang === 'en' ? '● COASTING ADVISOR' : '● WYBIEG / COAST', 42, 198);
  } else {
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 22px "JetBrains Mono", monospace';
    ctx.fillText(`W4: ${Math.max(0, Math.round(s.currentStation.distanceToTargetM))} m`, 32, 200);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px "JetBrains Mono", monospace';
  ctx.fillText(`${Math.round(s.speedLimitKmh)} km/h`, 478, 168);
  const vSet = s.cruiseControl?.targetKmh ?? 0;
  ctx.fillStyle = s.atoEnabled ? '#34d399' : vSet > 0 ? '#38bdf8' : '#94a3b8';
  ctx.font = 'bold 17px "JetBrains Mono", monospace';
  const modeBadge = s.atoEnabled ? `ATO (${s.atoStatus.toUpperCase()})` : vSet > 0 ? `V-SET ${vSet} km/h` : `${Math.round(s.passengerLoad.massTonnes)}t · ${s.passengerLoad.occupancyPercent}%`;
  ctx.fillText(modeBadge, 478, 200);
}

function drawStationRow(
  ctx: CanvasRenderingContext2D,
  y: number,
  idx: number,
  name: string,
  sideLabel: string,
  arrivalSec: number,
  departureSec: number,
  distM: number,
  isNext: boolean,
  lang: LanguageId,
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
  ctx.font = 'bold 24px "Inter", sans-serif';
  ctx.fillText(name.slice(0, 19), 32, y + 66);
  ctx.textAlign = 'right';
  ctx.fillStyle = isNext ? '#38bdf8' : '#cbd5e1';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillText(`${lang === 'en' ? 'ARR' : 'PRZ'} ${formatClockTime(arrivalSec)}`, 478, y + 42);
  ctx.fillStyle = isNext ? '#fbbf24' : '#94a3b8';
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillText(`${lang === 'en' ? 'DEP' : 'ODJ'} ${formatClockTime(departureSec)}`, 478, y + 74);
}

function findUpcomingTsr(s: ISimulationSnapshot): { readonly limitKmh: number; readonly distM: number } | null {
  const posM = s.kinematics.positionM;
  for (const zone of s.trackworkZones) {
    if (zone.endM < posM) continue;
    const distM = zone.startM - posM;
    if (distM <= 950) return { limitKmh: zone.limitKmh, distM: Math.max(0, Math.round(distM)) };
  }
  return null;
}

function drawUpcomingStations(ctx: CanvasRenderingContext2D, s: ISimulationSnapshot, lang: LanguageId, compact: boolean): void {
  const startIdx = s.currentStation.stationIndex;
  const count = compact ? 1 : 3;
  const baseStation = s.stations[startIdx];
  const entries = s.schedule.entries ?? [];
  for (let i = 0; i < count; i += 1) {
    const idx = startIdx + i;
    const st = s.stations[idx];
    if (!st) break;
    const entry = entries[idx];
    const distDelta = Math.max(0, st.distanceM - (baseStation?.distanceM ?? st.distanceM));
    const arrSec = entry ? entry.plannedArrivalClockSec : s.schedule.nextArrivalClockSec + (distDelta / 560) * 54;
    const depSec = entry ? entry.plannedDepartureClockSec : arrSec + 14;
    const sideLabel = st.platformSide === 'left' ? (lang === 'en' ? 'LEFT' : 'LEWY') : (lang === 'en' ? 'RIGHT' : 'PRAWY');
    drawStationRow(ctx, 232 + i * 112, idx, st.name, sideLabel, arrSec, depSec, st.distanceM - s.kinematics.positionM, i === 0, lang);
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
  const tsr = findUpcomingTsr(s);
  ctx.fillStyle = tsr ? '#f59e0b' : '#64748b';
  ctx.font = tsr ? 'bold 15px "JetBrains Mono", monospace' : '600 14px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  const footerText = tsr
    ? (lang === 'en' ? `TSR ${tsr.limitKmh} km/h (${tsr.distM} m) · WORK ZONE` : `OGRANICZENIE ${tsr.limitKmh} km/h (${tsr.distM} m) · ROBOTY`)
    : (lang === 'en' ? 'CLICK TABLET TO SWITCH VIEW · [O] VISOR · [K] CAB LIGHT' : 'KLIKNIJ TABLET ABY ZMIENIĆ WIDOK · [O] ROLETA · [K] LAMPKA');
  ctx.fillText(footerText, 256, 614);
}
