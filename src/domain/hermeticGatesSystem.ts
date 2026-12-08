import type { IStationSpec, MetroLineId } from './types';

export type HermeticGatePhase = 'open' | 'closing' | 'closed' | 'opening';

export interface IHermeticGateUnitSnapshot {
  readonly id: string;
  readonly distanceM: number;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly closure01: number;
  readonly phase: HermeticGatePhase;
  readonly beaconActive: boolean;
}

export interface IHermeticGatesSnapshot {
  readonly equippedOnLine: boolean;
  readonly testActive: boolean;
  readonly activeGateId: string | null;
  readonly activeGateLabelPl: string;
  readonly activeGateLabelEn: string;
  readonly activePhase: HermeticGatePhase;
  readonly activeClosure01: number;
  readonly clearanceWarning: boolean;
  readonly hydraulicsAudioActive: boolean;
  readonly gates: readonly IHermeticGateUnitSnapshot[];
}

export interface IHermeticGatesSystem {
  configureForRoute(lineId: MetroLineId, stations: readonly IStationSpec[]): void;
  triggerTest(trainPositionM: number): boolean;
  step(dtSec: number, trainPositionM: number): void;
  getSnapshot(): IHermeticGatesSnapshot;
  reset(): void;
}

interface IMutableHermeticGateUnit {
  readonly id: string;
  readonly distanceM: number;
  readonly labelPl: string;
  readonly labelEn: string;
  closure01: number;
  phase: HermeticGatePhase;
  phaseTimerSec: number;
}

const CLOSING_DURATION_SEC = 5.5;
const CLOSED_HOLD_DURATION_SEC = 4.5;
const OPENING_DURATION_SEC = 5.5;
const CLEARANCE_WARN_RADIUS_M = 145;

function isM1HermeticLine(lineId: MetroLineId): boolean {
  return lineId === 'M1' || lineId === 'M1_M2_CONNECTOR' || lineId === 'MUSEUM_NIGHT';
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export class HermeticGatesSystem implements IHermeticGatesSystem {
  private equippedOnLine = false;
  private units: IMutableHermeticGateUnit[] = [];
  private activeGateId: string | null = null;
  private clearanceWarning = false;

  public configureForRoute(lineId: MetroLineId, stations: readonly IStationSpec[]): void {
    this.units = [];
    this.activeGateId = null;
    this.clearanceWarning = false;
    this.equippedOnLine = isM1HermeticLine(lineId);

    if (!this.equippedOnLine) {
      return;
    }

    const politechnikaIndex = stations.findIndex((station) =>
      station.name.includes('Politechnika'),
    );
    const maxIndex =
      politechnikaIndex > 0 ? politechnikaIndex : Math.min(stations.length - 1, 6);

    const candidatePairs: Array<{ readonly a: IStationSpec; readonly b: IStationSpec }> = [];
    for (let i = 0; i < maxIndex; i += 1) {
      const current = stations[i];
      const next = stations[i + 1];
      if (!current || !next) {
        continue;
      }
      if (next.distanceM - current.distanceM >= 450) {
        candidatePairs.push({ a: current, b: next });
      }
    }

    // Place up to 5 authentic blast/flood bulkhead gates on the southern M1 Kabaty-Politechnika corridor
    const selectedPairs = candidatePairs.filter((_, idx) => idx % 2 === 0 || candidatePairs.length <= 4).slice(0, 5);
    selectedPairs.forEach((pair, idx) => {
      const gateDistM = Math.round(pair.a.distanceM + (pair.b.distanceM - pair.a.distanceM) * 0.42);
      this.units.push({
        id: `m1_wh_${idx + 1}`,
        distanceM: gateDistM,
        labelPl: `Wrota Hermetyczne WH-${idx + 1} (${pair.a.name} – ${pair.b.name})`,
        labelEn: `Hermetic Blast Gate WH-${idx + 1} (${pair.a.name} – ${pair.b.name})`,
        closure01: 0,
        phase: 'open',
        phaseTimerSec: 0,
      });
    });
  }

  public triggerTest(trainPositionM: number): boolean {
    if (!this.equippedOnLine || this.units.length === 0) {
      return false;
    }

    const aheadGate = this.units.find(
      (gate) => gate.distanceM >= trainPositionM + 65 && gate.distanceM <= trainPositionM + 950,
    );
    const targetGate =
      aheadGate ??
      this.units.reduce((best, candidate) =>
        Math.abs(candidate.distanceM - trainPositionM) < Math.abs(best.distanceM - trainPositionM)
          ? candidate
          : best,
      );

    if (!targetGate) {
      return false;
    }

    targetGate.phase = 'closing';
    targetGate.phaseTimerSec = 0;
    this.activeGateId = targetGate.id;
    return true;
  }

  public step(dtSec: number, trainPositionM: number): void {
    if (!this.equippedOnLine || this.units.length === 0) {
      this.clearanceWarning = false;
      return;
    }

    const clampedDt = Math.max(0, Math.min(0.2, dtSec));
    let anyActiveId: string | null = null;
    let warning = false;

    for (const gate of this.units) {
      if (gate.phase === 'closing') {
        gate.phaseTimerSec += clampedDt;
        gate.closure01 = clamp01(gate.phaseTimerSec / CLOSING_DURATION_SEC);
        anyActiveId = gate.id;
        if (gate.closure01 >= 1) {
          gate.phase = 'closed';
          gate.phaseTimerSec = 0;
        }
      } else if (gate.phase === 'closed') {
        gate.closure01 = 1;
        gate.phaseTimerSec += clampedDt;
        anyActiveId = gate.id;
        if (gate.phaseTimerSec >= CLOSED_HOLD_DURATION_SEC) {
          gate.phase = 'opening';
          gate.phaseTimerSec = 0;
        }
      } else if (gate.phase === 'opening') {
        gate.phaseTimerSec += clampedDt;
        gate.closure01 = clamp01(1 - gate.phaseTimerSec / OPENING_DURATION_SEC);
        anyActiveId = gate.id;
        if (gate.closure01 <= 0) {
          gate.closure01 = 0;
          gate.phase = 'open';
          gate.phaseTimerSec = 0;
        }
      }

      if (gate.closure01 > 0.08) {
        const distToGate = Math.abs(gate.distanceM - trainPositionM);
        if (distToGate <= CLEARANCE_WARN_RADIUS_M) {
          warning = true;
        }
      }
    }

    this.activeGateId = anyActiveId;
    this.clearanceWarning = warning;
  }

  public getSnapshot(): IHermeticGatesSnapshot {
    const activeGate = this.activeGateId
      ? this.units.find((gate) => gate.id === this.activeGateId) ?? null
      : null;
    const hydraulicsAudioActive =
      activeGate !== null && (activeGate.phase === 'closing' || activeGate.phase === 'opening');

    return {
      equippedOnLine: this.equippedOnLine,
      testActive: activeGate !== null,
      activeGateId: activeGate?.id ?? null,
      activeGateLabelPl: activeGate?.labelPl ?? '',
      activeGateLabelEn: activeGate?.labelEn ?? '',
      activePhase: activeGate?.phase ?? 'open',
      activeClosure01: activeGate?.closure01 ?? 0,
      clearanceWarning: this.clearanceWarning,
      hydraulicsAudioActive,
      gates: this.units.map((gate) => ({
        id: gate.id,
        distanceM: gate.distanceM,
        labelPl: gate.labelPl,
        labelEn: gate.labelEn,
        closure01: gate.closure01,
        phase: gate.phase,
        beaconActive: gate.phase !== 'open',
      })),
    };
  }

  public reset(): void {
    for (const gate of this.units) {
      gate.closure01 = 0;
      gate.phase = 'open';
      gate.phaseTimerSec = 0;
    }
    this.activeGateId = null;
    this.clearanceWarning = false;
  }
}
