import type { TramLineId } from '../routes/tramRouteTypes';

export type TramIsolatedZoneKind = 'depot_r3' | 'terminal_loop';

export interface ITramSZoneRange {
  readonly fromM: number;
  readonly toM: number;
  readonly kind: TramIsolatedZoneKind;
  readonly labelPl: string;
}

export interface ITramStreetCorridorBounds {
  readonly lineId: TramLineId;
  readonly streetStartM: number;
  readonly streetEndM: number;
  readonly isolatedZones: readonly ITramSZoneRange[];
}

export interface ITramClearZone {
  readonly side: -1 | 0 | 1;
  readonly fromM: number;
  readonly toM: number;
}

export interface ITramLoopArcPoint {
  readonly x: number;
  readonly z: number;
  readonly yawRad: number;
}

export interface ITramTerminalLoopDescriptor {
  readonly id: string;
  readonly lineId: TramLineId;
  readonly namePl: string;
  readonly subtitlePl: string;
  readonly stopDistanceM: number;
  readonly isStartTerminus: boolean;
  readonly throatEndM: number;
  readonly hideInColdDarkDepot: boolean;
}

export const R3_DEPOT_GATE_PORTAL_S_M = 108;
export const R3_DEPOT_COMPOUND_END_S_M = 212;

const LINE_9_BOUNDS: ITramStreetCorridorBounds = {
  lineId: '9',
  streetStartM: 145,
  streetEndM: 3425,
  isolatedZones: [
    { fromM: 0, toM: 145, kind: 'terminal_loop', labelPl: 'Pętla Pl. Narutowicza' },
    { fromM: 3425, toM: 3680, kind: 'terminal_loop', labelPl: 'Pętla Wiatraczna' },
  ],
};

const LINE_17_BOUNDS: ITramStreetCorridorBounds = {
  lineId: '17',
  streetStartM: R3_DEPOT_COMPOUND_END_S_M,
  streetEndM: 3530,
  isolatedZones: [
    { fromM: 0, toM: R3_DEPOT_COMPOUND_END_S_M, kind: 'depot_r3', labelPl: 'Zajezdnia R-3 Mokotów + Łącznik ul. Woronicza' },
    { fromM: 3530, toM: 3820, kind: 'terminal_loop', labelPl: 'Pętla PKP Służewiec' },
  ],
};

const LINE_9_LOOPS: readonly ITramTerminalLoopDescriptor[] = [
  {
    id: 'pl_narutowicza',
    lineId: '9',
    namePl: 'PĘTLA PL. NARUTOWICZA',
    subtitlePl: 'EKSPEDYCJA TW · OCHOTA',
    stopDistanceM: 80,
    isStartTerminus: true,
    throatEndM: 145,
    hideInColdDarkDepot: false,
  },
  {
    id: 'wiatraczna',
    lineId: '9',
    namePl: 'PĘTLA WIATRACZNA',
    subtitlePl: 'EKSPEDYCJA TW · GROCHÓW',
    stopDistanceM: 3520,
    isStartTerminus: false,
    throatEndM: 3425,
    hideInColdDarkDepot: false,
  },
];

const LINE_17_LOOPS: readonly ITramTerminalLoopDescriptor[] = [
  {
    id: 'sluzewiec',
    lineId: '17',
    namePl: 'PĘTLA PKP SŁUŻEWIEC',
    subtitlePl: 'EKSPEDYCJA TW · MOKOTÓW',
    stopDistanceM: 3640,
    isStartTerminus: false,
    throatEndM: 3530,
    hideInColdDarkDepot: false,
  },
];

export function getTramStreetCorridorBounds(lineId: TramLineId): ITramStreetCorridorBounds {
  return lineId === '17' ? LINE_17_BOUNDS : LINE_9_BOUNDS;
}

export function isInIsolatedTramZone(lineId: TramLineId, sM: number, padM = 0): boolean {
  const { isolatedZones } = getTramStreetCorridorBounds(lineId);
  for (const zone of isolatedZones) {
    if (sM >= zone.fromM - padM && sM <= zone.toM + padM) return true;
  }
  return false;
}

export function getTramIsolatedClearZones(lineId: TramLineId): readonly ITramClearZone[] {
  const { isolatedZones } = getTramStreetCorridorBounds(lineId);
  const zones: ITramClearZone[] = isolatedZones.map((z) => ({
    side: 0,
    fromM: Math.max(0, z.fromM - 8),
    toM: z.toM + 10,
  }));
  if (lineId === '9') {
    zones.push({ side: 0, fromM: 1920, toM: 2480 });
  }
  return zones;
}

export function getTramStreetscapeSkipZones(
  lineId: TramLineId,
): readonly { readonly fromM: number; readonly toM: number }[] {
  return getTramStreetCorridorBounds(lineId).isolatedZones.map((z) => ({
    fromM: z.fromM,
    toM: z.toM,
  }));
}

export function isAiRoadTrafficAllowedAtS(lineId: TramLineId, sM: number, marginM = 8): boolean {
  const { streetStartM, streetEndM } = getTramStreetCorridorBounds(lineId);
  return sM >= streetStartM + marginM && sM <= streetEndM - marginM;
}

export function wrapAiRoadVehiclePositionM(
  rawSM: number,
  _direction: 1 | -1,
  lineId: TramLineId,
): number {
  const { streetStartM, streetEndM } = getTramStreetCorridorBounds(lineId);
  const minS = streetStartM + 12;
  const maxS = streetEndM - 12;
  const span = Math.max(100, maxS - minS);
  if (rawSM >= minS && rawSM <= maxS) return Number(rawSM.toFixed(2));
  const offset = (((rawSM - minS) % span) + span) % span;
  return Number(Math.max(minS, Math.min(maxS, minS + offset)).toFixed(2));
}

export function getTramTerminalLoopDescriptors(lineId: TramLineId): readonly ITramTerminalLoopDescriptor[] {
  return lineId === '17' ? LINE_17_LOOPS : LINE_9_LOOPS;
}

/**
 * Samples a smooth 180-degree off-street turnaround balloon loop in loop-local coordinates.
 */
export function sampleBalloonLoopTrackPoints(
  radiusM = 11.5,
  straightBackM = 18,
  entryLatM = -3.2,
  arcSegments = 24,
): readonly ITramLoopArcPoint[] {
  const rawPts: { readonly x: number; readonly z: number }[] = [];
  const cx = -radiusM;
  const cz = straightBackM;
  for (let i = 0; i <= 6; i += 1) {
    const t = i / 6;
    const smooth = t * t * (3 - 2 * t);
    rawPts.push({
      x: entryLatM + (cx - radiusM - entryLatM) * smooth,
      z: straightBackM * t,
    });
  }
  for (let i = 1; i <= arcSegments; i += 1) {
    const theta = Math.PI - (i / arcSegments) * Math.PI;
    rawPts.push({
      x: cx + Math.cos(theta) * radiusM,
      z: cz + Math.sin(theta) * radiusM,
    });
  }
  for (let i = 1; i <= 6; i += 1) {
    const t = i / 6;
    rawPts.push({ x: 0, z: straightBackM * (1 - t) });
  }
  return rawPts.map((pt, idx) => {
    const prev = rawPts[Math.max(0, idx - 1)];
    const next = rawPts[Math.min(rawPts.length - 1, idx + 1)];
    return { x: pt.x, z: pt.z, yawRad: Math.atan2(next.x - prev.x, next.z - prev.z) };
  });
}

export function sampleLoopSidingTrackPoints(
  outerOffsetM = -7.6,
  startZ = 4,
  endZ = 24,
  segments = 12,
): readonly ITramLoopArcPoint[] {
  const pts: ITramLoopArcPoint[] = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const ease = t < 0.35 ? (t / 0.35) * (t / 0.35) * (3 - 2 * (t / 0.35)) : 1;
    const x = -3.2 + (outerOffsetM - -3.2) * ease;
    const z = startZ + (endZ - startZ) * t;
    const nextT = Math.min(1, (i + 1) / segments);
    const nextEase = nextT < 0.35 ? (nextT / 0.35) * (nextT / 0.35) * (3 - 2 * (nextT / 0.35)) : 1;
    const nx = -3.2 + (outerOffsetM - -3.2) * nextEase;
    const nz = startZ + (endZ - startZ) * nextT;
    pts.push({ x, z, yawRad: Math.atan2(nx - x, nz - z) });
  }
  return pts;
}
