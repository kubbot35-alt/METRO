import type { IColdDarkState } from '../../domain/coldDarkSystem';

export function paintColdDarkScreenOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  coldDark: IColdDarkState,
  systemLabel: string,
): boolean {
  if (!coldDark.enabled) return false;
  if (!coldDark.batteryOn) {
    ctx.fillStyle = '#03060b';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.strokeRect(3, 3, width - 6, height - 6);
    ctx.fillStyle = '#1e293b';
    ctx.font = `bold ${Math.max(12, Math.round(height * 0.075))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('OFF · 0V', width * 0.5, height * 0.5);
    ctx.textBaseline = 'alphabetic';
    return true;
  }
  if (!coldDark.bootComplete) {
    drawBootSequenceScreen(ctx, width, height, coldDark.bootProgress, systemLabel);
    return true;
  }
  return false;
}

function drawBootSequenceScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number,
  systemLabel: string,
): void {
  const pct = Math.round(Math.max(0, Math.min(1, progress)) * 100);
  ctx.fillStyle = '#050c17';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, width - 8, height - 8);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#38bdf8';
  ctx.font = `bold ${Math.max(13, Math.round(height * 0.072))}px "JetBrains Mono", monospace`;
  ctx.fillText(`${systemLabel} · BOOT`, Math.round(width * 0.06), Math.round(height * 0.24));
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 ${Math.max(11, Math.round(height * 0.056))}px "JetBrains Mono", monospace`;
  ctx.fillText(pct < 40 ? '24V/110V DC SELF-TEST...' : pct < 80 ? 'INIT TCMS / SOP-2 BUS...' : 'READY FOR 750V COLLECTOR', Math.round(width * 0.06), Math.round(height * 0.44));
  const bx = Math.round(width * 0.06);
  const by = Math.round(height * 0.58);
  const bw = Math.round(width * 0.88);
  const bh = Math.max(12, Math.round(height * 0.1));
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = '#22d3ee';
  ctx.fillRect(bx + 2, by + 2, Math.max(4, Math.round((bw - 4) * Math.min(1, progress))), bh - 4);
  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'right';
  ctx.fillText(`${pct}%`, bx + bw, by - 8);
}
