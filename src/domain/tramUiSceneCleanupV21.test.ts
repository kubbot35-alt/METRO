import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isTramInsideR3Hall,
  resolveTramCriticalBanner,
} from '../modules/trams/ui/tramHudVisibilityRules';
import {
  LINE_9_SB_SIGNALS,
  LINE_9_TURNOUTS,
  LINE_17_SB_SIGNALS,
  LINE_17_TURNOUTS,
  R3_MOKOTOW_DEPOT_GATE_M,
} from '../modules/trams/routes';
import type { ITramSimulationSnapshot } from '../modules/trams/physics/tramPhysicsTypes';

type BannerInput = Parameters<typeof resolveTramCriticalBanner>[0];

function createStubSnapshot(overrides: Partial<BannerInput> = {}): BannerInput {
  return {
    collisionAssistWarning: false,
    hazardAheadAlertPl: null,
    hazardAheadAlertEn: null,
    wsBreakerTripped: false,
    czuwakAlertActive: false,
    passengerMode: { enabled: false } as ITramSimulationSnapshot['passengerMode'],
    ...overrides,
  };
}

describe('Tram UI & Scene Cleanup v2.1 rules', () => {
  it('suppresses routine driving states and passenger mode from floating over the windshield', () => {
    assert.equal(resolveTramCriticalBanner(createStubSnapshot()), null);
    assert.equal(
      resolveTramCriticalBanner(
        createStubSnapshot({
          wsBreakerTripped: true,
          passengerMode: { enabled: true } as ITramSimulationSnapshot['passengerMode'],
        }),
      ),
      null,
    );
  });

  it('surfaces critical FCA radar obstacle alert with danger severity', () => {
    const snap = createStubSnapshot({
      collisionAssistWarning: true,
      hazardAheadAlertPl: 'RADAR FCA: PRZESZKODA NA TORZE!',
      hazardAheadAlertEn: 'FCA RADAR: OBSTACLE ON TRACK!',
    });
    const banner = resolveTramCriticalBanner(snap);
    assert.ok(banner);
    assert.equal(banner.severity, 'danger');
    assert.equal(banner.testId, 'tram-fca-warning');
  });

  it('surfaces 600V WS breaker trip and Czuwak vigilance alerts without duplicating routine text', () => {
    const wsBanner = resolveTramCriticalBanner(createStubSnapshot({ wsBreakerTripped: true }));
    assert.ok(wsBanner);
    assert.equal(wsBanner.severity, 'danger');
    assert.match(wsBanner.textPl, /600V/);

    const czuwakBanner = resolveTramCriticalBanner(createStubSnapshot({ czuwakAlertActive: true }));
    assert.ok(czuwakBanner);
    assert.equal(czuwakBanner.severity, 'warning');
    assert.match(czuwakBanner.textPl, /Czuwak/);
  });

  it('accurately detects when the tram is inside the R-3 Mokotow depot hall vs outside on the street', () => {
    assert.equal(isTramInsideR3Hall('depot_r3_cold_dark', '17', 28, R3_MOKOTOW_DEPOT_GATE_M), true);
    assert.equal(isTramInsideR3Hall('depot_r3_cold_dark', '17', 95, R3_MOKOTOW_DEPOT_GATE_M), false);
    assert.equal(isTramInsideR3Hall('loop_quick', '17', 28, R3_MOKOTOW_DEPOT_GATE_M), false);
    assert.equal(isTramInsideR3Hall('depot_r3_cold_dark', '9', 28, R3_MOKOTOW_DEPOT_GATE_M), false);
  });

  it('keeps Line 9 and Line 17 SB signals and turnout IDs strictly disjoint for per-line scene separation', () => {
    const l9SignalIds = new Set(LINE_9_SB_SIGNALS.map((s) => s.id));
    for (const s17 of LINE_17_SB_SIGNALS) {
      assert.equal(l9SignalIds.has(s17.id), false, `Line 17 signal ${s17.id} must not collide with Line 9`);
    }
    const l9TurnoutIds = new Set(LINE_9_TURNOUTS.map((t) => t.id));
    for (const t17 of LINE_17_TURNOUTS) {
      assert.equal(l9TurnoutIds.has(t17.id), false, `Line 17 turnout ${t17.id} must not collide with Line 9`);
    }
  });
});
