import type { IBusDriverCardReport } from './busPhysicsTypes';

export interface IBusScoringInput {
  readonly curbDistanceSamplesM: readonly number[];
  readonly punctualStopsCount: number;
  readonly stopsServedCount: number;
  readonly kneelingAndRampBonusCount: number;
  readonly trafficLightViolations: number;
  readonly onDemandMistakes: number;
  readonly blinkerMergeBonuses: number;
  readonly ecoRegenKwh: number;
  readonly finalSocPct: number;
  readonly distanceKm: number;
  readonly passengerComfortPct?: number;
  readonly emergencyYieldBonuses?: number;
  readonly emergencyYieldViolations?: number;
  readonly nrInterventionsCompleted?: number;
  readonly completedHalfTrips?: number;
  readonly shiftMultiplier?: number;
  readonly isHighFloorIkarus?: boolean;
  readonly smoothGearShiftsCount?: number;
  readonly harshGearShiftsCount?: number;
}

export function buildBusDriverCardReport(
  input: IBusScoringInput,
): IBusDriverCardReport {
  const avgCurbM =
    input.curbDistanceSamplesM.length > 0
      ? input.curbDistanceSamplesM.reduce((a, b) => a + b, 0) / input.curbDistanceSamplesM.length
      : 0.35;

  const punctualityPct =
    input.stopsServedCount > 0
      ? Math.min(100, Math.round((input.punctualStopsCount / input.stopsServedCount) * 100))
      : 100;

  const baseScore = 1000;
  const curbBonus = avgCurbM <= 0.5 ? 180 : Math.max(0, Math.round(140 - avgCurbM * 55));
  const kneelBonus = input.isHighFloorIkarus
    ? (input.smoothGearShiftsCount ?? 0) * 22 - (input.harshGearShiftsCount ?? 0) * 35
    : input.kneelingAndRampBonusCount * 60;
  const blinkerBonus = input.blinkerMergeBonuses * 35;
  const regenBonus = Math.min(160, Math.round(input.ecoRegenKwh * 45));
  const comfortPct = input.passengerComfortPct ?? 97;
  const comfortBonus = comfortPct >= 88 ? Math.round((comfortPct - 80) * 6) : -Math.round((88 - comfortPct) * 5);
  const emergencyBonus = (input.emergencyYieldBonuses ?? 0) * 75 - (input.emergencyYieldViolations ?? 0) * 150;
  const nrBonus = (input.nrInterventionsCompleted ?? 0) * 80;
  const redLightPenalty = input.trafficLightViolations * 240;
  const nzPenalty = input.onDemandMistakes * 150;

  const totalScore = Math.max(
    100,
    baseScore + curbBonus + kneelBonus + blinkerBonus + regenBonus + comfortBonus + emergencyBonus + nrBonus - redLightPenalty - nzPenalty,
  );

  const grade: IBusDriverCardReport['grade'] =
    totalScore >= 1220 && input.trafficLightViolations === 0 && (input.emergencyYieldViolations ?? 0) === 0
      ? 'S'
      : totalScore >= 1020
        ? 'A'
        : totalScore >= 820
          ? 'B'
          : totalScore >= 620
            ? 'C'
            : 'D';

  const mult = Math.max(1, input.shiftMultiplier ?? 1);
  const rawXp = Math.max(100, Math.round(totalScore * 0.26 + input.stopsServedCount * 22));
  const xpEarned = Math.round(rawXp * mult);

  return {
    totalScore,
    grade,
    xpEarned,
    punctualityPct,
    curbPrecisionAvgM: Number(avgCurbM.toFixed(2)),
    kneelingAndRampBonusCount: input.kneelingAndRampBonusCount,
    trafficLightViolations: input.trafficLightViolations,
    onDemandMistakes: input.onDemandMistakes,
    blinkerMergeBonuses: input.blinkerMergeBonuses,
    ecoRegenKwh: Number(input.ecoRegenKwh.toFixed(2)),
    finalSocPct: Number(input.finalSocPct.toFixed(1)),
    distanceKm: Number(input.distanceKm.toFixed(2)),
    stopsServed: input.stopsServedCount,
    passengerComfortPct: Number(comfortPct.toFixed(1)),
    emergencyYieldBonuses: input.emergencyYieldBonuses ?? 0,
    emergencyYieldViolations: input.emergencyYieldViolations ?? 0,
    nrInterventionsCompleted: input.nrInterventionsCompleted ?? 0,
    completedHalfTrips: input.completedHalfTrips ?? 0,
    shiftMultiplier: mult,
    isHighFloorIkarus: Boolean(input.isHighFloorIkarus),
    smoothGearShiftsCount: input.smoothGearShiftsCount ?? 0,
    harshGearShiftsCount: input.harshGearShiftsCount ?? 0,
  };
}
