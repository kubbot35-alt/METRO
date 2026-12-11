import type { M1WallPatternKind } from '../../domain/m1StationArchitectureCatalog';
import type { M2WallPatternKind } from '../../domain/m2StationArchitectureCatalog';
import { createTextureCanvas, finalizeRepeatTexture } from './textureCanvasUtils';
import { getPolishedGranitePbrSet, getTactileWarningPbrSet } from './pbrProceduralLibrary';
import type { IPbrTextureSet, StationWallFinishKind } from './pbrEnvironmentTextures';

export type StationArchitecturalWallPattern = M1WallPatternKind | M2WallPatternKind;

export interface IStationWallPbrOptions {
  readonly secondaryHex?: number;
  readonly pattern?: StationArchitecturalWallPattern;
}

export function createGranitePlatformPbrSet(maxAnisotropy: number): IPbrTextureSet {
  return getPolishedGranitePbrSet(maxAnisotropy);
}

export function createTactileSafetyStripPbrSet(maxAnisotropy: number): IPbrTextureSet {
  return getTactileWarningPbrSet(maxAnisotropy);
}

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

export function createStationWallPbrSet(
  accentHex: number,
  maxAnisotropy: number,
  wallBaseHex: number | undefined,
  finish: StationWallFinishKind,
  options?: IStationWallPbrOptions,
): IPbrTextureSet {
  const [cCol, col] = createTextureCanvas(256, 256, 2);
  const [cBump, bump] = createTextureCanvas(256, 256, 2);
  const [cRough, rough] = createTextureCanvas(256, 256, 2);
  col.fillStyle = wallBaseHex !== undefined ? hexToCss(wallBaseHex) : '#cfd6de';
  col.fillRect(0, 0, 256, 256);
  bump.fillStyle = '#808080';
  bump.fillRect(0, 0, 256, 256);
  rough.fillStyle = resolveBaseRoughnessCss(finish, options?.pattern);
  rough.fillRect(0, 0, 256, 256);
  if (options?.pattern) {
    paintM1ArchitecturalWallPattern(col, bump, rough, options.pattern, options.secondaryHex ?? accentHex);
  } else {
    paintWallFinishDetail(col, bump, rough, finish);
  }
  paintWallAccentBand(col, bump, rough, accentHex, options?.secondaryHex);
  const map = finalizeRepeatTexture(cCol, 16, 1, maxAnisotropy, true);
  const bumpMap = finalizeRepeatTexture(cBump, 16, 1, maxAnisotropy, false);
  const roughnessMap = finalizeRepeatTexture(cRough, 16, 1, maxAnisotropy, false);
  return { map, bumpMap, roughnessMap, dispose: () => { map.dispose(); bumpMap.dispose(); roughnessMap.dispose(); } };
}

function resolveBaseRoughnessCss(finish: StationWallFinishKind, pattern?: StationArchitecturalWallPattern): string {
  if (pattern === 'brushed_steel' || pattern === 'steel_navy') return '#444444';
  if (pattern === 'corten_steel') return '#8c8c8c';
  if (pattern === 'green_ceramic' || pattern === 'geometric_blue') return '#3c3c3c';
  if (pattern === 'arch_concrete' || pattern === 'terracotta_brick' || pattern === 'crimson_brick' || pattern === 'industrial_brick') return '#b8b8b8';
  return finish === 'brushed_steel' ? '#464646' : finish === 'ceramic_tile' ? '#383838' : '#969696';
}

function paintM1ArchitecturalWallPattern(
  col: CanvasRenderingContext2D,
  bump: CanvasRenderingContext2D,
  rough: CanvasRenderingContext2D,
  pattern: StationArchitecturalWallPattern,
  secondaryHex: number,
): void {
  const secCss = hexToCss(secondaryHex);
  if (pattern === 'corten_steel') {
    paintCortenSteelPanels(col, bump, rough, secCss);
    return;
  }
  if (pattern === 'geometric_blue') {
    paintGeometricPanels(col, bump, rough, secCss);
    return;
  }
  if (pattern === 'terracotta_brick' || pattern === 'crimson_brick' || pattern === 'industrial_brick') {
    paintBrickCourses(col, bump, rough, secCss);
    return;
  }
  if (pattern === 'arch_concrete' || pattern === 'wood_concrete') {
    paintArchConcreteFormwork(col, bump, rough, pattern === 'wood_concrete' ? secCss : null);
    return;
  }
  if (pattern === 'green_ceramic') {
    paintWallFinishDetail(col, bump, rough, 'ceramic_tile');
    col.fillStyle = secCss; col.fillRect(0, 152, 256, 36);
    return;
  }
  if (pattern === 'brushed_steel' || pattern === 'steel_navy') {
    paintWallFinishDetail(col, bump, rough, 'brushed_steel');
    col.fillStyle = secCss; col.fillRect(0, 150, 256, 26);
    return;
  }
  paintStoneAndPanelGrid(col, bump, rough, secCss);
}

function paintCortenSteelPanels(
  col: CanvasRenderingContext2D, bump: CanvasRenderingContext2D, rough: CanvasRenderingContext2D, secCss: string,
): void {
  for (let i = 0; i < 64; i += 1) {
    const x = (i * 37) % 256;
    const y = (i * 53) % 256;
    const w = 14 + (i % 5) * 10;
    const h = 18 + (i % 4) * 14;
    col.fillStyle = i % 2 === 0 ? secCss : 'rgba(217, 119, 6, 0.28)';
    col.globalAlpha = 0.35;
    col.fillRect(x, y, w, h);
    rough.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#646464';
    rough.fillRect(x, y, w, h);
  }
  col.globalAlpha = 1;
  for (let x = 0; x <= 256; x += 64) {
    col.strokeStyle = 'rgba(28, 18, 14, 0.58)'; col.lineWidth = 3;
    col.beginPath(); col.moveTo(x, 0); col.lineTo(x, 256); col.stroke();
    bump.strokeStyle = '#282828'; bump.lineWidth = 3;
    bump.beginPath(); bump.moveTo(x, 0); bump.lineTo(x, 256); bump.stroke();
  }
  for (let y = 0; y <= 256; y += 84) {
    col.strokeStyle = 'rgba(28, 18, 14, 0.42)'; col.lineWidth = 2;
    col.beginPath(); col.moveTo(0, y); col.lineTo(256, y); col.stroke();
  }
}

function paintGeometricPanels(
  col: CanvasRenderingContext2D, bump: CanvasRenderingContext2D, rough: CanvasRenderingContext2D, secCss: string,
): void {
  for (let i = 0; i < 4; i += 1) {
    col.fillStyle = i % 2 === 0 ? secCss : 'rgba(255,255,255,0.16)';
    col.fillRect(i * 64 + 4, 42, 56, 54);
    col.fillRect(i * 64 + 4, 154, 56, 62);
  }
  paintWallFinishDetail(col, bump, rough, 'composite');
}

function paintBrickCourses(
  col: CanvasRenderingContext2D, bump: CanvasRenderingContext2D, rough: CanvasRenderingContext2D, secCss: string,
): void {
  col.fillStyle = secCss;
  for (let row = 0; row < 16; row += 1) {
    const y = row * 16;
    const shift = (row % 2) * 16;
    for (let x = -16; x < 256; x += 32) {
      if ((row + x) % 3 === 0) col.fillRect(x + shift + 1, y + 1, 30, 14);
    }
  }
  [col, bump, rough].forEach((ctx, idx) => {
    ctx.strokeStyle = idx === 0 ? 'rgba(15,23,42,0.34)' : idx === 1 ? '#363636' : '#e0e0e0';
    ctx.lineWidth = 2;
    for (let y = 0; y <= 256; y += 16) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }
  });
}

function paintArchConcreteFormwork(
  col: CanvasRenderingContext2D, bump: CanvasRenderingContext2D, rough: CanvasRenderingContext2D, warmBandCss: string | null,
): void {
  if (warmBandCss) {
    col.fillStyle = warmBandCss;
    col.fillRect(0, 38, 256, 28);
  }
  col.strokeStyle = 'rgba(15, 23, 42, 0.24)'; col.lineWidth = 2;
  bump.strokeStyle = '#404040'; bump.lineWidth = 2;
  for (let x = 0; x <= 256; x += 64) {
    col.beginPath(); col.moveTo(x, 0); col.lineTo(x, 256); col.stroke();
    bump.beginPath(); bump.moveTo(x, 0); bump.lineTo(x, 256); bump.stroke();
  }
  for (let y = 64; y < 256; y += 64) {
    col.beginPath(); col.moveTo(0, y); col.lineTo(256, y); col.stroke();
    for (let x = 16; x < 256; x += 32) {
      col.fillStyle = 'rgba(15, 23, 42, 0.32)';
      col.beginPath(); col.arc(x, y - 16, 2.5, 0, Math.PI * 2); col.fill();
      bump.fillStyle = '#303030';
      bump.beginPath(); bump.arc(x, y - 16, 2.5, 0, Math.PI * 2); bump.fill();
    }
  }
  rough.fillStyle = '#c8c8c8'; rough.fillRect(0, 0, 256, 256);
}

function paintStoneAndPanelGrid(
  col: CanvasRenderingContext2D, bump: CanvasRenderingContext2D, rough: CanvasRenderingContext2D, secCss: string,
): void {
  col.fillStyle = secCss;
  col.fillRect(0, 148, 256, 30);
  col.fillStyle = 'rgba(255,255,255,0.14)';
  col.fillRect(0, 40, 256, 56);
  paintWallFinishDetail(col, bump, rough, 'composite');
}

function paintWallFinishDetail(col: CanvasRenderingContext2D, bump: CanvasRenderingContext2D, rough: CanvasRenderingContext2D, finish: StationWallFinishKind): void {
  if (finish === 'ceramic_tile') {
    col.strokeStyle = 'rgba(15, 23, 42, 0.25)'; col.lineWidth = 2;
    bump.strokeStyle = '#383838'; bump.lineWidth = 2;
    rough.strokeStyle = '#e5e5e5'; rough.lineWidth = 3;
    for (let x = 0; x <= 256; x += 32) { [col, bump, rough].forEach((c) => { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 256); c.stroke(); }); }
    for (let y = 0; y <= 256; y += 32) { [col, bump, rough].forEach((c) => { c.beginPath(); c.moveTo(0, y); c.lineTo(256, y); c.stroke(); }); }
    return;
  }
  if (finish === 'brushed_steel') {
    for (let y = 0; y < 256; y += 2) {
      const s = 175 + ((y * 13) % 34);
      col.fillStyle = `rgba(${s}, ${s + 5}, ${s + 12}, 0.28)`; col.fillRect(0, y, 256, 1);
      bump.fillStyle = y % 4 === 0 ? '#929292' : '#707070'; bump.fillRect(0, y, 256, 1);
    }
  }
  col.strokeStyle = 'rgba(15, 23, 42, 0.26)'; col.lineWidth = 3;
  bump.strokeStyle = '#2d2d2d'; bump.lineWidth = 3;
  rough.strokeStyle = '#d4d4d4'; rough.lineWidth = 3;
  for (let x = 0; x <= 256; x += 64) { [col, bump, rough].forEach((c) => { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 256); c.stroke(); }); }
}

function paintWallAccentBand(
  col: CanvasRenderingContext2D, bump: CanvasRenderingContext2D, rough: CanvasRenderingContext2D, accentHex: number, secondaryHex?: number,
): void {
  col.fillStyle = secondaryHex !== undefined ? hexToCss(secondaryHex) : 'rgba(15, 23, 42, 0.24)';
  col.fillRect(0, 0, 256, 36);
  col.fillStyle = hexToCss(accentHex);
  col.fillRect(0, 102, 256, 44);
  col.fillStyle = 'rgba(255, 255, 255, 0.22)';
  col.fillRect(0, 102, 256, 4);
  col.fillStyle = '#1e293b';
  col.fillRect(0, 224, 256, 32);
  bump.fillStyle = '#b0b0b0';
  bump.fillRect(0, 102, 256, 44);
  rough.fillStyle = '#2c2c2c';
  rough.fillRect(0, 102, 256, 44);
}
