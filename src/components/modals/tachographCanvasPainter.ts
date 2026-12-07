import type {
  ITachographEventMark,
  ITachographSample,
  ITachographSnapshot,
  TachographEventKind,
} from '../../domain/types';

export const TACHO_W = 640;
export const TACHO_H = 196;
export const PAD_L = 42;
export const PAD_R = 14;
export const PAD_T = 22;
export const PAD_B = 26;
export const PLOT_W = TACHO_W - PAD_L - PAD_R;
export const PLOT_H = TACHO_H - PAD_T - PAD_B;
export const MAX_KMH = 100;

export interface ITachoEventStyle {
  readonly color: string;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly shape: 'circle' | 'diamond' | 'square' | 'triangle';
}

export const TACHO_EVENT_STYLES: Readonly<Record<TachographEventKind, ITachoEventStyle>> = {
  perfect_stop: { color: '#34d399', labelPl: 'Idealny W4', labelEn: 'Perfect W4', shape: 'circle' },
  regen_brake: { color: '#2dd4bf', labelPl: 'Rekuperacja', labelEn: 'Regen', shape: 'triangle' },
  wheel_slip: { color: '#fbbf24', labelPl: 'Poślizg/WSP', labelEn: 'Slip/WSP', shape: 'diamond' },
  horn_rp1: { color: '#38bdf8', labelPl: 'Rp1 Klakson', labelEn: 'Rp1 Horn', shape: 'square' },
  emergency_brake: { color: '#f43f5e', labelPl: 'Ham. awaryjny', labelEn: 'E-Brake/SOP2', shape: 'circle' },
  overspeed: { color: '#ef4444', labelPl: 'Przekr. V', labelEn: 'Overspeed', shape: 'circle' },
  red_signal: { color: '#dc2626', labelPl: 'S1 Czerwone', labelEn: 'S1 Red', shape: 'circle' },
  czuwak: { color: '#fb923c', labelPl: 'CA/SHP', labelEn: 'CA/SHP', shape: 'diamond' },
};

export function formatTachoTime(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function resolveUnifiedEvents(tachograph: ITachographSnapshot): readonly ITachographEventMark[] {
  if (tachograph.eventMarks && tachograph.eventMarks.length > 0) return tachograph.eventMarks;
  return tachograph.violationMarks.map((v) => ({
    timeSec: v.timeSec, distanceM: v.distanceM, speedKmh: v.speedKmh, kind: v.kind,
  }));
}

export function findNearestSampleIndex(
  samples: readonly ITachographSample[],
  durationAxis: number,
  canvasX: number,
): number | null {
  if (samples.length === 0) return null;
  const clampedX = Math.max(PAD_L, Math.min(PAD_L + PLOT_W, canvasX));
  const targetTime = ((clampedX - PAD_L) / PLOT_W) * Math.max(1, durationAxis);
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < samples.length; i += 1) {
    const d = Math.abs(samples[i].timeSec - targetTime);
    if (d < bestDist) { bestDist = d; bestIdx = i; }
  }
  return bestIdx;
}

function toX(timeSec: number, durationAxis: number): number {
  return PAD_L + (Math.max(0, Math.min(durationAxis, timeSec)) / Math.max(1, durationAxis)) * PLOT_W;
}

function toY(speedKmh: number): number {
  return PAD_T + PLOT_H - (Math.max(0, Math.min(MAX_KMH, speedKmh)) / MAX_KMH) * PLOT_H;
}

function drawGridAndAxes(ctx: CanvasRenderingContext2D, durationAxis: number): void {
  ctx.fillStyle = '#070b12';
  ctx.fillRect(0, 0, TACHO_W, TACHO_H);
  ctx.fillStyle = '#0c1320';
  ctx.fillRect(PAD_L, PAD_T, PLOT_W, PLOT_H);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.strokeRect(PAD_L + 0.5, PAD_T + 0.5, PLOT_W, PLOT_H);

  ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  for (let kmh = 0; kmh <= MAX_KMH; kmh += 20) {
    const y = Math.round(toY(kmh)) + 0.5;
    ctx.strokeStyle = kmh === 0 ? '#334155' : '#1e293b';
    ctx.beginPath();
    ctx.moveTo(PAD_L, y);
    ctx.lineTo(PAD_L + PLOT_W, y);
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(String(kmh), PAD_L - 6, y);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let i = 0; i <= 5; i += 1) {
    const t = (durationAxis * i) / 5;
    const x = PAD_L + (PLOT_W * i) / 5;
    if (i > 0 && i < 5) {
      ctx.strokeStyle = '#172033';
      ctx.beginPath();
      ctx.moveTo(x, PAD_T);
      ctx.lineTo(x, PAD_T + PLOT_H);
      ctx.stroke();
    }
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(formatTachoTime(t), x, PAD_T + PLOT_H + 6);
  }
}

function drawStationMarks(ctx: CanvasRenderingContext2D, tachograph: ITachographSnapshot, durationAxis: number): void {
  ctx.font = 'bold 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  let lastLabelX = -999;
  for (const st of tachograph.stationMarks) {
    const x = toX(st.timeSec, durationAxis);
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 199, 26, 0.45)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(x, PAD_T);
    ctx.lineTo(x, PAD_T + PLOT_H);
    ctx.stroke();
    ctx.restore();
    if (x - lastLabelX >= 36) {
      ctx.fillStyle = '#f5c71a';
      ctx.fillText(st.stationCode || st.stationName.slice(0, 6), x, PAD_T - 4);
      lastLabelX = x;
    }
  }
}

function drawSpeedAndLimitCurves(ctx: CanvasRenderingContext2D, samples: readonly ITachographSample[], durationAxis: number): void {
  if (samples.length === 0) return;
  const grad = ctx.createLinearGradient(0, PAD_T, 0, PAD_T + PLOT_H);
  grad.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
  grad.addColorStop(1, 'rgba(16, 185, 129, 0.02)');

  ctx.beginPath();
  ctx.moveTo(toX(samples[0].timeSec, durationAxis), PAD_T + PLOT_H);
  for (const s of samples) ctx.lineTo(toX(s.timeSec, durationAxis), toY(s.speedKmh));
  ctx.lineTo(toX(samples[samples.length - 1].timeSec, durationAxis), PAD_T + PLOT_H);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  samples.forEach((s, idx) => {
    const x = toX(s.timeSec, durationAxis);
    const y = toY(s.speedLimitKmh);
    if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  samples.forEach((s, idx) => {
    const x = toX(s.timeSec, durationAxis);
    const y = toY(s.speedKmh);
    if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

function drawEventMarkers(ctx: CanvasRenderingContext2D, events: readonly ITachographEventMark[], durationAxis: number): void {
  for (const ev of events) {
    const st = TACHO_EVENT_STYLES[ev.kind];
    const x = toX(ev.timeSec, durationAxis);
    const y = toY(ev.speedKmh);
    ctx.fillStyle = st.color;
    ctx.strokeStyle = '#070b12';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (st.shape === 'diamond') {
      ctx.moveTo(x, y - 5); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 5, y); ctx.closePath();
    } else if (st.shape === 'square') {
      ctx.rect(x - 3.5, y - 3.5, 7, 7);
    } else if (st.shape === 'triangle') {
      ctx.moveTo(x, y - 5); ctx.lineTo(x + 4.5, y + 4); ctx.lineTo(x - 4.5, y + 4); ctx.closePath();
    } else {
      ctx.arc(x, y, 4.2, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
  }
}

export function paintTachographCanvas(
  ctx: CanvasRenderingContext2D,
  tachograph: ITachographSnapshot,
  hoverIndex: number | null,
): void {
  const { samples, totalDurationSec } = tachograph;
  const durationAxis = Math.max(totalDurationSec, samples[samples.length - 1]?.timeSec ?? 1, 1);
  drawGridAndAxes(ctx, durationAxis);
  drawStationMarks(ctx, tachograph, durationAxis);
  drawSpeedAndLimitCurves(ctx, samples, durationAxis);
  drawEventMarkers(ctx, resolveUnifiedEvents(tachograph), durationAxis);

  if (hoverIndex !== null && samples[hoverIndex]) {
    const s = samples[hoverIndex];
    const x = toX(s.timeSec, durationAxis);
    const y = toY(s.speedKmh);
    ctx.save();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.65)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.moveTo(x, PAD_T);
    ctx.lineTo(x, PAD_T + PLOT_H);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}
