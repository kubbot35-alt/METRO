import type { SemaphoreKind, SignalAspect, WarsawSignalCode } from '../types/systemTypes';

export interface IWarsawSignalSpec {
  readonly code: WarsawSignalCode;
  readonly aspect: SignalAspect;
  readonly maxSpeedKmh: number | null;
  readonly speedStripKmh: 20 | 40 | null;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly detailPl: string;
  readonly detailEn: string;
}

export interface IWarsawSemaphoreProfile {
  readonly designation: string;
  readonly kind: SemaphoreKind;
  readonly turnoutLimitKmh: 20 | 40 | null;
  readonly directionArrow: 'straight' | 'diverge' | null;
  readonly isShunting: boolean;
}

export interface IWarsawPlacementContext {
  readonly hasSurfaceStart: boolean;
  readonly tunnelPortalDistanceM: number | null;
  readonly connectorSpan: { readonly startM: number; readonly endM: number } | null;
  readonly sidingStartM: number | null;
  readonly depotExitActive: boolean;
  readonly rescueTowingActive: boolean;
}

export const WARSAW_SIGNAL_CATALOG: Readonly<Record<WarsawSignalCode, IWarsawSignalSpec>> = {
  S1: {
    code: 'S1', aspect: 'red', maxSpeedKmh: 0, speedStripKmh: null,
    labelPl: 'S1 · STÓJ', labelEn: 'S1 · STOP',
    detailPl: 'Zakaz wjazdu! Przejechanie wywołuje hamowanie awaryjne SOP-2',
    detailEn: 'Stop! Passing S1 triggers immediate SOP-2 emergency braking',
  },
  S2: {
    code: 'S2', aspect: 'green', maxSpeedKmh: 80, speedStripKmh: null,
    labelPl: 'S2 · WOLNA DROGA', labelEn: 'S2 · CLEAR (80)',
    detailPl: 'Jazda z maksymalną prędkością rozkładową (do 80 km/h)',
    detailEn: 'Proceed at maximum timetable speed (up to 80 km/h)',
  },
  S5: {
    code: 'S5', aspect: 'yellow', maxSpeedKmh: 30, speedStripKmh: null,
    labelPl: 'S5 · NASTĘPNY STÓJ', labelEn: 'S5 · NEXT STOP',
    detailPl: 'Wolna droga, następny semafor wskazuje S1 — przygotuj się do zatrzymania',
    detailEn: 'Proceed with caution, next signal shows S1 — prepare to stop',
  },
  S10: {
    code: 'S10', aspect: 'green', maxSpeedKmh: 40, speedStripKmh: 40,
    labelPl: 'S10 · ROZJAZD 40', labelEn: 'S10 · TURNOUT 40',
    detailPl: 'Jazda przez rozjazd z ograniczoną prędkością maks. 40 km/h',
    detailEn: 'Proceed through diverging turnout at max 40 km/h',
  },
  S13: {
    code: 'S13', aspect: 'green', maxSpeedKmh: 20, speedStripKmh: 20,
    labelPl: 'S13 · ROZJAZD 20', labelEn: 'S13 · TURNOUT 20',
    detailPl: 'Jazda na tor zwrotny / łącznicę z ograniczeniem maks. 20 km/h',
    detailEn: 'Proceed onto diverging connector / siding at max 20 km/h',
  },
  Ms1: {
    code: 'Ms1', aspect: 'red', maxSpeedKmh: 0, speedStripKmh: null,
    labelPl: 'Ms1 · ZAKAZ MANEWRÓW', labelEn: 'Ms1 · SHUNT STOP',
    detailPl: 'Tarcza manewrowa (niebieskie): jazda manewrowa ZABRONIONA — czekaj na podanie Ms2',
    detailEn: 'Dwarf shunting signal (blue): shunting prohibited — wait for Ms2 clearance',
  },
  Ms2: {
    code: 'Ms2', aspect: 'green', maxSpeedKmh: 20, speedStripKmh: null,
    labelPl: 'Ms2 · JAZDA MANEWROWA', labelEn: 'Ms2 · SHUNT CLEAR',
    detailPl: 'Tarcza manewrowa (2 białe): jazda manewrowa dozwolona (≤ 20 km/h)',
    detailEn: 'Dwarf shunting signal (2 white): shunting movement allowed (≤ 20 km/h)',
  },
  Sz: {
    code: 'Sz', aspect: 'red', maxSpeedKmh: 20, speedStripKmh: null,
    labelPl: 'Sz · SYGNAŁ ZASTĘPCZY (≤ 20)', labelEn: 'Sz · SUBSTITUTE SIGNAL (≤ 20)',
    detailPl: 'Sygnał zastępczy na polecenie dyspozytora: wolno minąć S1 z prędkością ≤ 20 km/h',
    detailEn: 'Substitute signal authorized by dispatcher: pass S1 at max 20 km/h',
  },
};

export function getWarsawSignalSpec(code: WarsawSignalCode): IWarsawSignalSpec {
  return WARSAW_SIGNAL_CATALOG[code];
}

export function resolveWarsawSignalCode(
  aspect: SignalAspect,
  profile: IWarsawSemaphoreProfile,
  substituteAuthorized = false,
): { readonly code: WarsawSignalCode; readonly speedStripKmh: 20 | 40 | null } {
  if (aspect === 'red') {
    if (substituteAuthorized) return { code: 'Sz', speedStripKmh: null };
    return profile.isShunting ? { code: 'Ms1', speedStripKmh: null } : { code: 'S1', speedStripKmh: null };
  }
  if (profile.isShunting) return { code: 'Ms2', speedStripKmh: null };
  if (aspect === 'yellow') return { code: 'S5', speedStripKmh: null };
  if (profile.turnoutLimitKmh === 20) return { code: 'S13', speedStripKmh: 20 };
  if (profile.turnoutLimitKmh === 40) return { code: 'S10', speedStripKmh: 40 };
  return { code: 'S2', speedStripKmh: null };
}

export function getSignalSpeedLimitKmh(code: WarsawSignalCode): number | null {
  return WARSAW_SIGNAL_CATALOG[code].maxSpeedKmh;
}

export function buildWarsawSemaphoreProfile(
  index: number,
  distanceM: number,
  ctx: IWarsawPlacementContext,
): IWarsawSemaphoreProfile {
  const isOutdoor = ctx.hasSurfaceStart && distanceM < (ctx.tunnelPortalDistanceM ?? 300);
  const inConnector = ctx.connectorSpan !== null
    && distanceM >= ctx.connectorSpan.startM - 160
    && distanceM <= ctx.connectorSpan.endM + 40;
  const nearSiding = ctx.sidingStartM !== null && distanceM >= ctx.sidingStartM - 140;
  if (distanceM < 0 || (ctx.depotExitActive && distanceM <= 12)) {
    return { designation: 'Tm1', kind: 'dwarf_shunt', turnoutLimitKmh: 20, directionArrow: 'diverge', isShunting: true };
  }
  if (ctx.rescueTowingActive && index === 0) {
    return { designation: 'Tm2', kind: 'dwarf_shunt', turnoutLimitKmh: 20, directionArrow: 'straight', isShunting: true };
  }
  if (inConnector) {
    return { designation: `D${index + 1}`, kind: 'tunnel', turnoutLimitKmh: 20, directionArrow: 'diverge', isShunting: false };
  }
  if (nearSiding) {
    return { designation: `Tm${index + 1}`, kind: 'dwarf_shunt', turnoutLimitKmh: 20, directionArrow: 'diverge', isShunting: true };
  }
  if (isOutdoor && index === 0) {
    return { designation: 'D1', kind: 'mast', turnoutLimitKmh: 40, directionArrow: 'diverge', isShunting: false };
  }
  const isHome = index % 2 === 1;
  const designation = isHome ? `W${Math.floor(index / 2) + 1}` : `S${(Math.floor(index / 2) + 1) * 2}`;
  return {
    designation,
    kind: isOutdoor ? 'mast' : 'tunnel',
    turnoutLimitKmh: null,
    directionArrow: null,
    isShunting: false,
  };
}
