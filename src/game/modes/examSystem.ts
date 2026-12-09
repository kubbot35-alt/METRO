import type { ExamId } from '../../engine/types';
import {
  EXAM_MAX_SCORE_PTS,
  EXAM_PASS_THRESHOLD_PTS,
  getLicenseExamSpec,
  type IExamCriterionResult,
  type IExamReport,
  type IExamSpec,
  type IExamState,
} from './examCatalog';

export interface IExamTelemetryInput {
  readonly positionM: number;
  readonly speedKmh: number;
  readonly coldDarkReady: boolean;
  readonly tcmsResolvedCount: number;
  readonly bestStopErrorM: number | null;
  readonly stationsServed: number;
  readonly totalStations: number;
  readonly czuwakAcksCount: number;
  readonly czuwakViolations: number;
  readonly overspeedViolations: number;
  readonly sop2Interventions: number;
  readonly redSignalViolations: number;
  readonly ecoScorePercent: number;
  readonly comfortAveragePercent: number;
  readonly inConnectorZone: boolean;
  readonly passedConnectorZone: boolean;
  readonly deadZoneCleanPasses?: number;
  readonly wsBreakerTripCount?: number;
  readonly wsBreakerTrippedNow?: boolean;
}

export interface ILicenseExamController {
  configure(active: boolean, examId: ExamId): void;
  reset(): void;
  step(input: IExamTelemetryInput): void;
  finalize(input: IExamTelemetryInput, abortedByS1: boolean): IExamReport;
  getState(input: IExamTelemetryInput): IExamState;
}

export class LicenseExamSystem implements ILicenseExamController {
  private active = false;
  private examId: ExamId = 'exam_seria81';
  private ms2Overspeed = false;
  private ms2Completed = false;
  private connectorOverspeed = false;
  private connectorTraversed = false;
  private report: IExamReport | null = null;

  public configure(active: boolean, examId: ExamId): void {
    this.active = active;
    this.examId = examId;
    this.reset();
  }

  public reset(): void {
    this.ms2Overspeed = false;
    this.ms2Completed = false;
    this.connectorOverspeed = false;
    this.connectorTraversed = false;
    this.report = null;
  }

  public step(input: IExamTelemetryInput): void {
    if (!this.active || this.report) return;
    if (this.examId === 'exam_seria81') {
      if (input.positionM < 5 && input.speedKmh > 22) this.ms2Overspeed = true;
      if (input.positionM >= 5) this.ms2Completed = true;
    }
    if (this.examId === 'exam_varsovia') {
      if (input.inConnectorZone && input.speedKmh > 22.5) this.connectorOverspeed = true;
      if (input.passedConnectorZone) this.connectorTraversed = true;
    }
  }

  public finalize(input: IExamTelemetryInput, abortedByS1: boolean): IExamReport {
    const spec = getLicenseExamSpec(this.examId);
    const criteria = this.evaluateCriteria(spec, input, abortedByS1);
    const rawScore = criteria.reduce((acc, c) => acc + c.earnedPoints, 0);
    const totalScore = abortedByS1 ? Math.min(40, Math.max(0, rawScore - 50)) : Math.max(0, Math.min(EXAM_MAX_SCORE_PTS, rawScore));
    const passed = !abortedByS1 && input.redSignalViolations === 0 && totalScore >= EXAM_PASS_THRESHOLD_PTS;
    this.report = {
      examId: spec.id, trainModelId: spec.trainModelId, rewardLiveryId: spec.rewardLiveryId,
      totalScore, maxScore: EXAM_MAX_SCORE_PTS, passThreshold: EXAM_PASS_THRESHOLD_PTS,
      passed, abortedByS1, criteria,
      summaryPl: abortedByS1
        ? 'EGZAMIN PRZERWANY: Przejechanie semafora S1 (Stój) skutkuje natychmiastowym niezaliczeniem.'
        : passed
          ? `EGZAMIN ZDANY (${totalScore}/100 pkt)! Przyznano oficjalną Licencję Maszynisty i odblokowano malowanie zajezdniowe.`
          : `EGZAMIN NIEZDANY (${totalScore}/100 pkt). Do uzyskania licencji wymagane jest min. ${EXAM_PASS_THRESHOLD_PTS}/100 pkt.`,
      summaryEn: abortedByS1
        ? 'EXAM ABORTED: Passing an S1 (Stop) signal results in immediate automatic failure.'
        : passed
          ? `EXAM PASSED (${totalScore}/100 pts)! Official Train License awarded and exclusive depot livery unlocked.`
          : `EXAM FAILED (${totalScore}/100 pts). A minimum score of ${EXAM_PASS_THRESHOLD_PTS}/100 pts is required.`,
    };
    return this.report;
  }

  public getState(input: IExamTelemetryInput): IExamState {
    const spec = getLicenseExamSpec(this.examId);
    const criteria = this.report ? this.report.criteria : this.evaluateCriteria(spec, input, input.redSignalViolations > 0);
    const liveScore = this.report
      ? this.report.totalScore
      : Math.max(0, Math.min(EXAM_MAX_SCORE_PTS, criteria.reduce((acc, c) => acc + c.earnedPoints, 0)));
    return {
      active: this.active, examId: this.examId, spec, liveScore,
      maxScore: EXAM_MAX_SCORE_PTS, passThreshold: EXAM_PASS_THRESHOLD_PTS, criteria, report: this.report,
    };
  }

  private evaluateCriteria(spec: IExamSpec, input: IExamTelemetryInput, abortedByS1: boolean): readonly IExamCriterionResult[] {
    if (spec.id === 'exam_seria81') return this.evalSeria81(spec, input);
    if (spec.id === 'exam_inspiro') return this.evalInspiro(spec, input, abortedByS1);
    if (spec.id === 'exam_alstom') return this.evalAlstom(spec, input, abortedByS1);
    return this.evalVarsovia(spec, input, abortedByS1);
  }

  private evalSeria81(spec: IExamSpec, i: IExamTelemetryInput): readonly IExamCriterionResult[] {
    const [cCd, cMs2, cTcms, cW4] = spec.criteria;
    const w4Ok = i.bestStopErrorM !== null && i.bestStopErrorM <= 1.0;
    const w4Mid = i.bestStopErrorM !== null && i.bestStopErrorM <= 2.5;
    const w4Pts = w4Ok ? cW4.maxPoints : w4Mid ? 18 : i.stationsServed > 0 ? 8 : 0;
    return [
      this.mk(cCd, i.coldDarkReady ? cCd.maxPoints : 0, i.coldDarkReady ? 'passed' : 'pending', i.coldDarkReady ? 'Rozruch ukończony' : 'Wykonaj kroki [1]-[4]', i.coldDarkReady ? 'Startup complete' : 'Complete steps [1]-[4]'),
      this.mk(cMs2, this.ms2Overspeed ? 5 : this.ms2Completed ? cMs2.maxPoints : 0, this.ms2Overspeed ? 'failed' : this.ms2Completed ? 'passed' : 'pending', this.ms2Overspeed ? 'Przekroczono 20 km/h na Ms2' : this.ms2Completed ? 'Wyjazd na Ms2 wzorowy' : 'Wyjedź z hali ≤ 20 km/h', this.ms2Overspeed ? 'Exceeded 20 km/h on Ms2' : this.ms2Completed ? 'Clean Ms2 shunting exit' : 'Exit depot hall ≤ 20 km/h'),
      this.mk(cTcms, i.tcmsResolvedCount > 0 ? cTcms.maxPoints : 0, i.tcmsResolvedCount > 0 ? 'passed' : 'pending', i.tcmsResolvedCount > 0 ? 'Usterka TCMS zresetowana' : 'Oczekiwanie na reset TCMS [T]', i.tcmsResolvedCount > 0 ? 'TCMS fault cleared' : 'Await & reset TCMS [T]'),
      this.mk(cW4, w4Pts, w4Ok ? 'passed' : i.stationsServed > 0 ? 'failed' : 'pending', i.bestStopErrorM !== null ? `Najlepszy stop: ±${i.bestStopErrorM.toFixed(2)} m` : 'Zatrzymaj ≤ 1,0 m od W4', i.bestStopErrorM !== null ? `Best stop: ±${i.bestStopErrorM.toFixed(2)} m` : 'Stop within ≤ 1.0 m of W4'),
    ];
  }

  private evalInspiro(spec: IExamSpec, i: IExamTelemetryInput, aborted: boolean): readonly IExamCriterionResult[] {
    const [cS5, cCa, cEco, cZero] = spec.criteria;
    const cleanSafety = !aborted && i.redSignalViolations === 0 && i.sop2Interventions === 0 && i.overspeedViolations === 0;
    const caOk = i.czuwakAcksCount > 0 && i.czuwakViolations === 0;
    const ecoOk = i.ecoScorePercent >= 65 && i.comfortAveragePercent >= 75;
    const s5Pts = i.redSignalViolations > 0 ? 0 : i.stationsServed >= 1 ? cS5.maxPoints : 15;
    return [
      this.mk(cS5, s5Pts, i.redSignalViolations > 0 ? 'failed' : i.stationsServed >= 1 ? 'passed' : 'pending', `Stacje: ${i.stationsServed}/${i.totalStations}`, `Stations: ${i.stationsServed}/${i.totalStations}`),
      this.mk(cCa, i.czuwakViolations > 0 ? 0 : caOk ? cCa.maxPoints : 0, i.czuwakViolations > 0 ? 'failed' : caOk ? 'passed' : 'pending', caOk ? `Potwierdzono CA/SHP (${i.czuwakAcksCount})` : 'Zbij Czuwak [Spacja]/[C]', caOk ? `CA/SHP acknowledged (${i.czuwakAcksCount})` : 'Ack CA/SHP [Space]/[C]'),
      this.mk(cEco, ecoOk ? cEco.maxPoints : Math.round((Math.min(65, i.ecoScorePercent) / 65) * 18), ecoOk ? 'passed' : 'pending', `Eco ${Math.round(i.ecoScorePercent)}% · Komfort ${Math.round(i.comfortAveragePercent)}%`, `Eco ${Math.round(i.ecoScorePercent)}% · Comfort ${Math.round(i.comfortAveragePercent)}%`),
      this.mk(cZero, cleanSafety ? cZero.maxPoints : Math.max(0, cZero.maxPoints - (i.overspeedViolations + i.sop2Interventions) * 10), cleanSafety ? 'passed' : 'failed', cleanSafety ? 'Brak naruszeń SOP-2/S1' : `Naruszenia: ${i.overspeedViolations + i.sop2Interventions}`, cleanSafety ? 'Zero SOP-2/S1 violations' : `Violations: ${i.overspeedViolations + i.sop2Interventions}`),
    ];
  }

  private evalVarsovia(spec: IExamSpec, i: IExamTelemetryInput, aborted: boolean): readonly IExamCriterionResult[] {
    const [cS13, cM2, cHud, cClean] = spec.criteria;
    const s13Pts = this.connectorOverspeed ? 10 : this.connectorTraversed ? cS13.maxPoints : 0;
    const m2Ok = i.stationsServed >= 2;
    const cleanOk = !aborted && i.redSignalViolations === 0 && i.sop2Interventions === 0 && i.overspeedViolations <= 1;
    return [
      this.mk(cS13, s13Pts, this.connectorOverspeed ? 'failed' : this.connectorTraversed ? 'passed' : 'pending', this.connectorOverspeed ? 'Przekroczono 20 km/h na S13' : this.connectorTraversed ? 'Łącznica S13 bezbłędnie' : 'Przejedź łącznicę ≤ 20 km/h', this.connectorOverspeed ? 'Exceeded 20 km/h on S13' : this.connectorTraversed ? 'Clean S13 connector run' : 'Traverse connector ≤ 20 km/h'),
      this.mk(cM2, m2Ok ? cM2.maxPoints : i.stationsServed >= 1 ? 12 : 0, m2Ok ? 'passed' : 'pending', `Obsłużono stacji M2: ${Math.max(0, i.stationsServed - 1)}`, `M2 stations served: ${Math.max(0, i.stationsServed - 1)}`),
      this.mk(cHud, cHud.maxPoints, 'passed', 'Aktywny Minimalny HUD [F1]', 'Minimal HUD [F1] active'),
      this.mk(cClean, cleanOk ? cClean.maxPoints : 5, cleanOk ? 'passed' : 'failed', cleanOk ? 'Czysty przejazd SOP-2' : `Naruszenia SOP-2: ${i.sop2Interventions + i.overspeedViolations}`, cleanOk ? 'Clean SOP-2 run' : `SOP-2 violations: ${i.sop2Interventions + i.overspeedViolations}`),
    ];
  }

  private evalAlstom(spec: IExamSpec, i: IExamTelemetryInput, aborted: boolean): readonly IExamCriterionResult[] {
    const [cDead, cWs, cW4, cSafe] = spec.criteria;
    const cleanPasses = i.deadZoneCleanPasses ?? 0;
    const trips = i.wsBreakerTripCount ?? 0;
    const deadOk = cleanPasses > 0;
    const wsOk = trips === 0 && !i.wsBreakerTrippedNow;
    const w4Ok = i.bestStopErrorM !== null && i.bestStopErrorM <= 1.5;
    const w4Mid = i.bestStopErrorM !== null && i.bestStopErrorM <= 3.0;
    const w4Pts = w4Ok ? cW4.maxPoints : w4Mid ? 16 : i.stationsServed > 0 ? 8 : 0;
    const safeOk = !aborted && i.redSignalViolations === 0 && i.sop2Interventions === 0 && i.overspeedViolations === 0;
    return [
      this.mk(cDead, deadOk ? cDead.maxPoints : i.stationsServed >= 2 ? 15 : 0, deadOk ? 'passed' : 'pending', deadOk ? `Czysty wybieg 750V (${cleanPasses}×)` : 'Przejedź wybiegiem strefę martwą 750V', deadOk ? `Clean 750V coast (${cleanPasses}×)` : 'Coast through 750V dead zone'),
      this.mk(cWs, wsOk ? cWs.maxPoints : Math.max(8, cWs.maxPoints - trips * 10), wsOk ? 'passed' : 'failed', wsOk ? 'Zero wybić WS (0)' : `Wybicia WS: ${trips} (reset [B])`, wsOk ? 'Zero WS trips (0)' : `WS trips: ${trips} (reset [B])`),
      this.mk(cW4, w4Pts, w4Ok ? 'passed' : i.stationsServed > 0 ? 'failed' : 'pending', i.bestStopErrorM !== null ? `Najlepszy stop: ±${i.bestStopErrorM.toFixed(2)} m` : 'Zatrzymaj ≤ 1,5 m od W4', i.bestStopErrorM !== null ? `Best stop: ±${i.bestStopErrorM.toFixed(2)} m` : 'Stop within ≤ 1.5 m of W4'),
      this.mk(cSafe, safeOk ? cSafe.maxPoints : Math.max(0, cSafe.maxPoints - (i.overspeedViolations + i.sop2Interventions) * 8), safeOk ? 'passed' : 'failed', safeOk ? 'Wzorowa jazda SOP-2' : `Naruszenia: ${i.overspeedViolations + i.sop2Interventions}`, safeOk ? 'Exemplary SOP-2 run' : `Violations: ${i.overspeedViolations + i.sop2Interventions}`),
    ];
  }

  private mk(
    c: { readonly id: string; readonly labelPl: string; readonly labelEn: string; readonly maxPoints: number },
    earnedPoints: number,
    status: 'pending' | 'passed' | 'failed',
    detailPl: string,
    detailEn: string,
  ): IExamCriterionResult {
    return { id: c.id, labelPl: c.labelPl, labelEn: c.labelEn, earnedPoints, maxPoints: c.maxPoints, status, detailPl, detailEn };
  }
}
