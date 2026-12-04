import type { IDriverRunReportCard, ISimulationSnapshot } from './types';

export interface IDriverReportCardInput {
  readonly snapshot: Pick<
    ISimulationSnapshot,
    | 'schedule'
    | 'stationsServed'
    | 'stationsMissed'
    | 'comfort'
    | 'overspeedViolations'
    | 'redSignalViolations'
    | 'czuwakViolations'
    | 'sop2'
    | 'tcms'
    | 'doorFaultsResolvedCount'
    | 'ecoDriving'
    | 'turnaround'
    | 'kinematics'
    | 'depotZone'
  >;
}

function clampPercent(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val)));
}

function computePunctualityPercent(
  punctualCount: number,
  lateCount: number,
  earlyCount: number,
  avgDevSec: number,
): number {
  const totalSamples = punctualCount + lateCount;
  if (totalSamples === 0) {
    const devPenalty = Math.max(0, Math.abs(avgDevSec) - 8) * 1.4;
    return clampPercent(100 - devPenalty - earlyCount * 10);
  }
  const onTimeRatio = punctualCount / totalSamples;
  const base = onTimeRatio * 100 - earlyCount * 9 - Math.max(0, Math.abs(avgDevSec) - 12) * 0.7;
  return clampPercent(base);
}

function computeSignalingPercent(
  overspeeds: number,
  redSignals: number,
  czuwaks: number,
  sop2Interventions: number,
): number {
  const penalty =
    overspeeds * 10 +
    redSignals * 45 +
    czuwaks * 22 +
    sop2Interventions * 12;
  return clampPercent(100 - penalty);
}

function resolveEcoGrade(consumedKwh: number, regenRatio: number): IDriverRunReportCard['ecoGrade'] {
  if (consumedKwh < 0.25) return 'A';
  if (regenRatio >= 0.26) return 'A+';
  if (regenRatio >= 0.16) return 'A';
  if (regenRatio >= 0.08) return 'B';
  return 'C';
}

export function buildDriverRunReportCard(
  snapshot: IDriverReportCardInput['snapshot'],
): IDriverRunReportCard {
  const punctualCount = snapshot.schedule.punctualArrivalsCount ?? 0;
  const totalSamples = snapshot.schedule.punctualitySamples;
  const lateCount = Math.max(0, totalSamples - punctualCount);
  const earlyCount = snapshot.schedule.earlyDeparturesCount ?? 0;
  const punctualityScorePercent = computePunctualityPercent(
    punctualCount,
    lateCount,
    earlyCount,
    snapshot.schedule.averageDeviationSec,
  );

  const comfortScorePercent = clampPercent(snapshot.comfort.averagePercent);
  const signalingScorePercent = computeSignalingPercent(
    snapshot.overspeedViolations,
    snapshot.redSignalViolations,
    snapshot.czuwakViolations,
    snapshot.sop2.interventionsCount,
  );

  const tcmsResolvedCount = snapshot.tcms.resolvedFaultsCount;
  const doorFaultsResolvedCount = snapshot.doorFaultsResolvedCount;
  const operationalEventsResolvedCount = tcmsResolvedCount + doorFaultsResolvedCount;
  const hasUnresolvedFault = snapshot.tcms.activeFault !== 'none';

  const depotOffset = snapshot.depotZone.depotHallStartEnabled ? 132 : 0;
  const totalDistanceM = snapshot.turnaround.cumulativeDistanceM + Math.max(0, snapshot.kinematics.positionM) + depotOffset;
  const distanceKm = Number((totalDistanceM / 1000).toFixed(2));

  const energyConsumedKwh = Number(snapshot.ecoDriving.consumedKwh.toFixed(1));
  const energyRegeneratedKwh = Number(snapshot.ecoDriving.regeneratedKwh.toFixed(1));
  const netEnergyKwh = Number(Math.max(0, energyConsumedKwh - energyRegeneratedKwh).toFixed(1));
  const regenRatio = energyConsumedKwh > 0.05 ? energyRegeneratedKwh / energyConsumedKwh : 0;
  const ecoGrade = resolveEcoGrade(energyConsumedKwh, regenRatio);

  const overallScorePercent = clampPercent(
    punctualityScorePercent * 0.34 +
      comfortScorePercent * 0.28 +
      signalingScorePercent * 0.38 -
      (hasUnresolvedFault ? 8 : 0) -
      snapshot.stationsMissed * 12,
  );

  return {
    punctualityScorePercent,
    punctualArrivalsCount: punctualCount,
    lateArrivalsCount: lateCount,
    earlyDeparturesCount: earlyCount,
    averageDeviationSec: Number(snapshot.schedule.averageDeviationSec.toFixed(1)),
    comfortScorePercent,
    harshEventsCount: snapshot.comfort.harshEventsCount,
    signalingScorePercent,
    overspeedViolations: snapshot.overspeedViolations,
    redSignalViolations: snapshot.redSignalViolations,
    czuwakViolations: snapshot.czuwakViolations,
    sop2InterventionsCount: snapshot.sop2.interventionsCount,
    operationalEventsResolvedCount,
    tcmsResolvedCount,
    doorFaultsResolvedCount,
    hasUnresolvedFault,
    distanceKm,
    energyConsumedKwh,
    energyRegeneratedKwh,
    netEnergyKwh,
    ecoGrade,
    overallScorePercent,
  };
}
