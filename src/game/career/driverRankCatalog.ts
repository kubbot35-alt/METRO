import { CONNECTOR_CLEAR_XP_BONUS, M1_M2_CONNECTOR_LINE_ID, resolveConnectorZoneSpan } from '../../engine/stations';
import type { ISimulationSnapshot } from '../../engine/core';
import type {
  DriverGrade,
  ICourseXpReward,
  IDriverProfileStats,
  IDriverRankSpec,
} from '../../engine/types';

export interface IRankProgressInfo {
  readonly currentRank: IDriverRankSpec;
  readonly nextRank: IDriverRankSpec | null;
  readonly progressRatio: number;
  readonly xpIntoRank: number;
  readonly xpRequiredForNext: number;
}

export const DRIVER_RANKS: readonly IDriverRankSpec[] = [
  {
    id: 'trainee',
    title: 'Praktykant',
    minXp: 0,
    badgeColor: '#94a3b8',
    description: 'Początkujący kandydat na maszynistę metra warszawskiego.',
  },
  {
    id: 'junior',
    title: 'Młodszy Maszynista',
    minXp: 400,
    badgeColor: '#38bdf8',
    description: 'Samodzielne prowadzenie składów w normalnym ruchu pasażerskim.',
  },
  {
    id: 'driver',
    title: 'Maszynista',
    minXp: 1200,
    badgeColor: '#34d399',
    description: 'Pewne hamowanie w strefie STOP, punktualny rozkład i obsługa usterek.',
  },
  {
    id: 'senior',
    title: 'Starszy Maszynista',
    minXp: 2600,
    badgeColor: '#f59e0b',
    description: 'Doświadczony prowadzący w godzinach szczytu, deszczu i wyzwaniach.',
  },
  {
    id: 'instructor',
    title: 'Instruktor Ruchu',
    minXp: 4800,
    badgeColor: '#a78bfa',
    description: 'Autorytet techniczny szkolący nowe pokolenia maszynistów M1 i M2.',
  },
  {
    id: 'legend',
    title: 'Legenda Metra',
    minXp: 8000,
    badgeColor: '#facc15',
    description: 'Mistrz wszystkich linii i scenariuszy o nieskazitelnej punktualności.',
  },
];

const GRADE_ORDER: Record<DriverGrade, number> = { D: 1, C: 2, B: 3, A: 4, S: 5 };

export function pickBetterGrade(a: DriverGrade | null, b: DriverGrade): DriverGrade {
  if (!a) return b;
  return GRADE_ORDER[b] > GRADE_ORDER[a] ? b : a;
}

export function getRankForXp(xp: number): IDriverRankSpec {
  const safeXp = Math.max(0, Number.isFinite(xp) ? xp : 0);
  let active = DRIVER_RANKS[0];
  for (let i = 0; i < DRIVER_RANKS.length; i += 1) {
    if (safeXp >= DRIVER_RANKS[i].minXp) active = DRIVER_RANKS[i];
  }
  return active;
}

export function getRankProgress(xp: number): IRankProgressInfo {
  const safeXp = Math.max(0, Number.isFinite(xp) ? xp : 0);
  const currentRank = getRankForXp(safeXp);
  const currentIdx = DRIVER_RANKS.findIndex((r) => r.id === currentRank.id);
  const nextRank = currentIdx >= 0 && currentIdx + 1 < DRIVER_RANKS.length ? DRIVER_RANKS[currentIdx + 1] : null;
  if (!nextRank) {
    return { currentRank, nextRank: null, progressRatio: 1, xpIntoRank: safeXp - currentRank.minXp, xpRequiredForNext: 0 };
  }
  const span = Math.max(1, nextRank.minXp - currentRank.minXp);
  const xpIntoRank = Math.max(0, safeXp - currentRank.minXp);
  return { currentRank, nextRank, progressRatio: Math.max(0, Math.min(1, xpIntoRank / span)), xpIntoRank, xpRequiredForNext: span };
}

export function getPunctualityPercent(profile: IDriverProfileStats): number | null {
  if (profile.totalArrivals <= 0) return null;
  return Math.round((profile.punctualArrivals / profile.totalArrivals) * 100);
}

function resolveModeXpMultiplier(snapshot: ISimulationSnapshot, isAcademyCompleted: boolean): number {
  if (snapshot.gameMode === 'passenger' || snapshot.gameMode === 'trainspotting') return 0;
  if (isAcademyCompleted) return 1.0;
  const coldDarkBonus = snapshot.coldDark?.completedWithBonus ? snapshot.coldDark.xpBonusMultiplier : 1.0;
  const inspBonus = 1 + (snapshot.walkAround?.inspectionXpBonusPct ?? 0) / 100;
  const combinedColdBonus = Number((coldDarkBonus * inspBonus).toFixed(2));
  if (snapshot.gameMode === 'full_shift') return Number((2.5 * combinedColdBonus).toFixed(2));
  if (snapshot.gameMode === 'dispatcher') return 1.6;
  if (snapshot.gameMode === 'sandbox') return 0.55;
  if (snapshot.gameMode === 'challenge') {
    if (snapshot.challenge?.id === 'rescue_towing' && snapshot.challengeOutcome?.passed) return 2.0;
    return snapshot.challengeOutcome?.passed ? 1.5 : 1.15;
  }
  return combinedColdBonus;
}

function calculateDispatcherXp(
  snapshot: ISimulationSnapshot,
  currentXp: number,
  extraMultiplier: number,
): ICourseXpReward {
  const disp = snapshot.trafficDispatcher;
  const baseXp = 140;
  const distanceXp = Math.round(disp.trainsDispatchedCount * 22);
  const scoreXp = Math.max(0, Math.round(disp.score / 8));
  const ecoXp = Math.round(disp.averageFlowPercent * 1.2);
  const modeMultiplier = Number((1.6 * extraMultiplier).toFixed(2));
  const gainedXp = Math.max(120, Math.round((baseXp + distanceXp + scoreXp + ecoXp) * modeMultiplier));
  const previousRank = getRankForXp(currentXp);
  const totalXpAfter = currentXp + gainedXp;
  const newRank = getRankForXp(totalXpAfter);
  return { gainedXp, baseXp, distanceXp, scoreXp, ecoXp, modeMultiplier, previousRank, newRank, rankedUp: newRank.id !== previousRank.id, totalXpAfter };
}

export function calculateCourseXp(
  snapshot: ISimulationSnapshot,
  currentXp: number,
  extraMultiplier = 1,
): ICourseXpReward {
  if (snapshot.gameMode === 'dispatcher') {
    return calculateDispatcherXp(snapshot, currentXp, extraMultiplier);
  }
  const totalDistM = (snapshot.turnaround?.cumulativeDistanceM ?? 0) + Math.max(0, snapshot.kinematics.positionM) + (snapshot.depotZone?.depotHallStartEnabled ? 132 : 0);
  const isAcademy = snapshot.gameMode === 'academy' && snapshot.academy?.completed === true;
  const connSpan = snapshot.line.id === M1_M2_CONNECTOR_LINE_ID ? resolveConnectorZoneSpan(snapshot.line.id, snapshot.stations) : null;
  const connBonus = connSpan && snapshot.kinematics.positionM >= connSpan.endM ? CONNECTOR_CLEAR_XP_BONUS : 0;
  const homologationBonus = snapshot.homologationTest?.active ? (snapshot.homologationTest.bonusXp || 350) : 0;
  const baseXp = isAcademy ? 250 : 80 + connBonus + homologationBonus;
  const distanceXp = isAcademy ? 0 : Math.round(Math.max(0.4, totalDistM / 1000) * 45);
  const scoreXp = isAcademy ? 0 : Math.max(0, Math.round(snapshot.score / 12));
  const ecoXp = isAcademy ? 0 : Math.max(0, snapshot.ecoDriving?.xpBonus ?? 0);
  const baseModeMult = resolveModeXpMultiplier(snapshot, isAcademy);
  const modeMultiplier = baseModeMult === 0 ? 0 : Number((baseModeMult * extraMultiplier).toFixed(2));
  const gainedXp = modeMultiplier === 0 ? 0 : isAcademy ? 250 : Math.max(40, Math.round((baseXp + distanceXp + scoreXp + ecoXp) * modeMultiplier));
  const previousRank = getRankForXp(currentXp);
  const totalXpAfter = currentXp + gainedXp;
  const newRank = getRankForXp(totalXpAfter);
  return { gainedXp, baseXp, distanceXp, scoreXp, ecoXp, modeMultiplier, previousRank, newRank, rankedUp: newRank.id !== previousRank.id, totalXpAfter };
}
