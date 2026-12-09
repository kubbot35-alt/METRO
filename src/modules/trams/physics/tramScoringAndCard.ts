import type { ITramDriverCardReport } from './tramPhysicsTypes';

export interface ITramScoringTelemetry {
  readonly stopPrecisionSamplesM: readonly number[];
  readonly punctualStopsCount: number;
  readonly stopsServedCount: number;
  readonly sbSignalViolations: number;
  readonly trackBrakeUses: number;
  readonly bellWarningsIssued: number;
  readonly ecoRegenKwh: number;
  readonly distanceKm: number;
}

function resolveGrade(score: number): 'S' | 'A' | 'B' | 'C' | 'D' {
  if (score >= 92) return 'S';
  if (score >= 82) return 'A';
  if (score >= 70) return 'B';
  if (score >= 55) return 'C';
  return 'D';
}

export function buildTramDriverCardReport(telemetry: ITramScoringTelemetry): ITramDriverCardReport {
  const samples = telemetry.stopPrecisionSamplesM;
  const avgPrecisionM = samples.length > 0
    ? Number((samples.reduce((acc, v) => acc + v, 0) / samples.length).toFixed(2))
    : 0.4;

  const punctualityPct = telemetry.stopsServedCount > 0
    ? Math.round((telemetry.punctualStopsCount / telemetry.stopsServedCount) * 100)
    : 100;

  const precisionPenalty = Math.min(25, Math.round(avgPrecisionM * 4.5));
  const sbPenalty = telemetry.sbSignalViolations * 18;
  const comfortPenalty = telemetry.trackBrakeUses * 8;
  const bellBonus = Math.min(10, telemetry.bellWarningsIssued * 3);
  const ecoBonus = Math.min(8, Math.round(telemetry.ecoRegenKwh * 2.5));

  const rawScore = 100 - precisionPenalty - sbPenalty - comfortPenalty + bellBonus + ecoBonus;
  const totalScore = Math.max(15, Math.min(100, rawScore));
  const grade = resolveGrade(totalScore);

  const baseXp = telemetry.stopsServedCount * 45 + Math.round(telemetry.distanceKm * 60);
  const gradeMult = grade === 'S' ? 1.4 : grade === 'A' ? 1.2 : grade === 'B' ? 1.0 : 0.75;
  const xpEarned = Math.max(50, Math.round(baseXp * gradeMult + bellBonus * 10));

  return {
    totalScore,
    grade,
    xpEarned,
    punctualityPct,
    stopPrecisionAvgM: avgPrecisionM,
    sbSignalViolations: telemetry.sbSignalViolations,
    trackBrakeUses: telemetry.trackBrakeUses,
    bellWarningsIssued: telemetry.bellWarningsIssued,
    ecoRegenKwh: Number(telemetry.ecoRegenKwh.toFixed(2)),
    distanceKm: Number(telemetry.distanceKm.toFixed(2)),
    stopsServed: telemetry.stopsServedCount,
  };
}
