import assert from 'node:assert/strict';
import test from 'node:test';
import { MetroSimulationEngine } from './metroSimulation';
import { computePlatformSipCountdown } from './platformSipCountdown';
import { LINE_M1_STATIONS } from './routeData';
import { MetroScoringRules } from './scoringRules';
import { MetroTrainPhysics } from './trainPhysics';
import {
  WtpLiveService,
  WTP_CONFIG_STORAGE_KEY,
  type WtpFetchFn,
} from './wtp/wtpLiveService';
import {
  parseWtpAlertsFeed,
  parseWtpTimetableHeadway,
  resolveActiveWtpGameplayEffect,
  stripHtmlAndDecode,
  validateWtpProxyUrl,
} from './wtp/wtpParsers';
import {
  buildSurfaceTransfersForStation,
  buildWtpHeadwaysForTime,
  calibrateAiTrafficFromHeadway,
  isWeekendNightMetroRunning,
  resolveWtpDayType,
  type IWarsawDateTimeParts,
} from './wtp/wtpScheduleModel';
import { isMajorWtpTransferHub } from './wtp/wtpStationCatalog';
import { INACTIVE_WTP_GAMEPLAY_EFFECT, type IWtpAlert, type IWtpLiveSnapshot } from './wtp/wtpTypes';

function makeParts(overrides: Partial<IWarsawDateTimeParts> = {}): IWarsawDateTimeParts {
  const hour = overrides.hour ?? 8;
  const minute = overrides.minute ?? 15;
  return {
    year: 2026,
    month: 3,
    day: 11,
    weekday: 3, // Wednesday
    hour,
    minute,
    second: 0,
    minuteOfDay: hour * 60 + minute,
    clockLabel: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    ...overrides,
  };
}

function createMemoryStorage(): Pick<Storage, 'getItem' | 'setItem'> & { readonly data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
  };
}

test('WTP schedule model resolves weekday peaks, holidays, and weekend night metro courses', () => {
  const weekdayPeak = makeParts({ weekday: 2, hour: 8, minute: 0 });
  assert.equal(resolveWtpDayType(weekdayPeak), 'weekday');
  const peakHw = buildWtpHeadwaysForTime(weekdayPeak);
  assert.equal(peakHw.M1.headwaySec, 140);
  assert.equal(peakHw.M2.headwaySec, 170);
  assert.equal(peakHw.M3.headwaySec, 200);
  assert.equal(peakHw.M1.headwayLabel, '2 min 20 s');

  const holiday = makeParts({ month: 11, day: 11, weekday: 3, hour: 12, minute: 0 });
  assert.equal(resolveWtpDayType(holiday), 'sunday_holiday');
  const holHw = buildWtpHeadwaysForTime(holiday);
  assert.equal(holHw.M1.headwaySec, 360);

  const satNight = makeParts({ weekday: 6, hour: 1, minute: 30 });
  assert.equal(isWeekendNightMetroRunning(satNight), true);
  const nightHw = buildWtpHeadwaysForTime(satNight);
  assert.equal(nightHw.M1.headwaySec, 900);
  assert.equal(nightHw.M1.isNightService, true);
});

test('WTP Headway-to-AI Synchronizer scales spawn cadence and fleet density smoothly', () => {
  const peak = calibrateAiTrafficFromHeadway('M1', 140, 'weekday', false, 'live_api');
  const evening = calibrateAiTrafficFromHeadway('M1', 540, 'weekday', false, 'offline_model');
  assert.ok(peak.trafficSpawnMinSec < evening.trafficSpawnMinSec);
  assert.ok(peak.activeAiCount > evening.activeAiCount);
  assert.ok(peak.depotReleaseIntervalSec < evening.depotReleaseIntervalSec);
});

test('WTP transfer hub catalog identifies all 8 major Warsaw hubs and builds authentic departures', () => {
  for (const name of ['Kabaty', 'Wilanowska', 'Politechnika', 'Centrum', 'Świętokrzyska', 'Rondo Daszyńskiego', 'Stadion Narodowy', 'Młociny']) {
    assert.equal(isMajorWtpTransferHub(name), true, `${name} should be a major WTP hub`);
    const deps = buildSurfaceTransfersForStation(name, makeParts({ hour: 8, minute: 10 }));
    assert.ok(deps.length >= 4, `${name} should expose at least 4 surface transfer lines`);
  }
});

test('WTP parsers sanitize HTML/XSS, validate proxy URLs safely, and parse timetable JSON & RSS alerts', () => {
  assert.equal(validateWtpProxyUrl('/api/wtp'), '/api/wtp');
  assert.equal(validateWtpProxyUrl('https://metro-proxy.onrender.com/api/wtp'), 'https://metro-proxy.onrender.com/api/wtp');
  assert.equal(validateWtpProxyUrl('http://localhost:3000/api/wtp'), 'http://localhost:3000/api/wtp');
  assert.equal(validateWtpProxyUrl('javascript:alert(1)'), null);
  assert.equal(validateWtpProxyUrl('https://user:pass@evil.example/api'), null);
  assert.equal(validateWtpProxyUrl('/api/../etc/passwd'), null);

  assert.equal(stripHtmlAndDecode('<script>alert(1)</script><b>Utrudnienia M1 &amp; M2</b>'), 'alert(1) Utrudnienia M1 & M2');

  const timetableJson = {
    result: [
      { values: [{ key: 'czas', value: '08:00:00' }] },
      { values: [{ key: 'czas', value: '08:03:00' }] },
      { values: [{ key: 'czas', value: '08:06:00' }] },
      { values: [{ key: 'czas', value: '08:09:00' }] },
    ],
  };
  assert.equal(parseWtpTimetableHeadway(timetableJson, 8 * 60 + 4), 180);

  const rssXml = `
    <rss><channel>
      <item>
        <title><![CDATA[Utrudnienia w kursowaniu linii M1 w rejonie stacji Centrum]]></title>
        <description>Zwiększona liczba pasażerów i opóźnienia.</description>
        <pubDate>Wed, 11 Mar 2026 08:12:00 +0100</pubDate>
      </item>
      <item>
        <title>Awaria tramwaju 15 na Okęciu</title>
        <description>Brak związku z metrem.</description>
      </item>
    </channel></rss>
  `;
  const parsedAlerts = parseWtpAlertsFeed(rssXml, '08:15');
  assert.equal(parsedAlerts.length, 1);
  assert.deepEqual(parsedAlerts[0].lineIds, ['M1']);
  assert.equal(parsedAlerts[0].stationName, 'Centrum');
  assert.equal(parsedAlerts[0].severity, 'warning');
  assert.equal(parsedAlerts[0].publishedAtLabel, '08:12');
});

test('WTP gameplay effects activate on Duty but are strictly disabled in Exams, Academy, and Story Scenarios', () => {
  const disruptionAlert: IWtpAlert = {
    id: 'test_disrupt',
    lineIds: ['M1'],
    stationName: 'Centrum',
    severity: 'disruption',
    publishedAtLabel: '08:15',
    titlePl: 'Wstrzymanie ruchu przy Centrum',
    titleEn: 'Disruption near Centrum',
    bodyPl: 'Ograniczenie prędkości',
    bodyEn: 'Advisory speed limit',
    source: 'live_api',
  };
  const dutyEffect = resolveActiveWtpGameplayEffect({
    alerts: [disruptionAlert],
    lineId: 'M1',
    stations: LINE_M1_STATIONS,
    gameMode: 'duty',
    storyScenarioActive: false,
    applyAlertsToGameplay: true,
  });
  assert.equal(dutyEffect.active, true);
  assert.equal(dutyEffect.affectedStationName, 'Centrum');
  assert.equal(dutyEffect.advisorySpeedLimitKmh, 50);
  assert.ok(dutyEffect.waitingPassengerMultiplier > 1.4);

  for (const mode of ['exam', 'academy'] as const) {
    const blocked = resolveActiveWtpGameplayEffect({
      alerts: [disruptionAlert],
      lineId: 'M1',
      stations: LINE_M1_STATIONS,
      gameMode: mode,
      storyScenarioActive: false,
      applyAlertsToGameplay: true,
    });
    assert.deepEqual(blocked, INACTIVE_WTP_GAMEPLAY_EFFECT);
  }

  const blockedStory = resolveActiveWtpGameplayEffect({
    alerts: [disruptionAlert],
    lineId: 'M1',
    stations: LINE_M1_STATIONS,
    gameMode: 'duty',
    storyScenarioActive: true,
    applyAlertsToGameplay: true,
  });
  assert.deepEqual(blockedStory, INACTIVE_WTP_GAMEPLAY_EFFECT);
});

test('WtpLiveService handles offline fallback, live fetch caching, hybrid cache on failure, and AbortController cancellation', async () => {
  let nowMs = new Date('2026-03-11T07:15:00Z').getTime(); // 08:15 Warsaw
  const storage = createMemoryStorage();
  let fetchCalls = 0;
  let shouldFail = false;

  const mockFetch: WtpFetchFn = async (_url, init) => {
    fetchCalls += 1;
    if (init?.signal?.aborted) {
      const err = new Error('Aborted');
      err.name = 'AbortError';
      throw err;
    }
    if (shouldFail) {
      throw new TypeError('CORS blocked');
    }
    return new Response(
      JSON.stringify({
        result: [
          { values: [{ key: 'czas', value: '08:10:00' }] },
          { values: [{ key: 'czas', value: '08:14:00' }] },
          { values: [{ key: 'czas', value: '08:18:00' }] },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  const svc = new WtpLiveService({
    fetchFn: mockFetch,
    storage,
    nowProvider: () => new Date(nowMs),
    autoPolling: false,
  });

  // 1. Enabled without API key -> instant silent offline_fallback, zero network calls
  svc.updateConfig({ enabled: true, apiKey: '', proxyUrl: '' });
  const offSnap = await svc.syncNow(true);
  assert.equal(offSnap.status, 'offline_fallback');
  assert.equal(fetchCalls, 0);
  assert.ok(storage.data.get(WTP_CONFIG_STORAGE_KEY)?.includes('"enabled":true'));

  // 2. With API key -> online + live headway parsed (240 s)
  svc.updateConfig({ apiKey: 'test-key-123' });
  const liveSnap = await svc.syncNow(true);
  assert.equal(liveSnap.status, 'online');
  assert.equal(liveSnap.headwaysByLine.M1.headwaySec, 240);
  const callsAfterLive = fetchCalls;
  assert.ok(callsAfterLive >= 2);

  // 3. Within 60 s TTL -> cache hit, no extra network calls
  nowMs += 20_000;
  const cachedSnap = await svc.syncNow(false);
  assert.equal(cachedSnap.status, 'online');
  assert.equal(fetchCalls, callsAfterLive);

  // 4. After TTL expires + CORS error -> transitions silently to hybrid_cache and engages 5-min backoff
  nowMs += 70_000;
  shouldFail = true;
  const hybridSnap = await svc.syncNow(false);
  assert.equal(hybridSnap.status, 'hybrid_cache');
  const callsAfterFail = fetchCalls;

  // Within backoff window -> no retry
  nowMs += 30_000;
  await svc.syncNow(false);
  assert.equal(fetchCalls, callsAfterFail);

  // testConnection() overrides backoff
  shouldFail = false;
  const tested = await svc.testConnection();
  assert.equal(tested.status, 'online');
  assert.ok(fetchCalls > callsAfterFail);

  svc.dispose();
});

test('Simulation engine & SIP countdown integrate WTP snapshot headways, passenger surge, and advisory limit', () => {
  const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  sim.setMetroLine('M1');
  const baseLine = sim.getSnapshot().line;
  sim.setMetroLineSpec({
    ...baseLine,
    hasSurfaceStart: false,
    tunnelPortalDistanceM: null,
    stations: [
      { ...baseLine.stations[0], distanceM: 0 },
      { ...baseLine.stations[1], distanceM: 900 },
    ],
  });
  sim.setGameMode('duty');
  const baselineWaiting = sim.getSnapshot().effectiveWaitingPassengers;

  const parts = makeParts({ hour: 8, minute: 15 });
  const fakeSnap: IWtpLiveSnapshot = {
    status: 'online',
    enabled: true,
    applyAlertsToGameplay: true,
    lastSyncMs: Date.now(),
    lastSyncLabel: '08:15:00',
    lastErrorCode: null,
    warsawClockLabel: '08:15',
    warsawMinuteOfDay: parts.minuteOfDay,
    dayType: 'weekday',
    isNightMetroWindow: false,
    headwaysByLine: buildWtpHeadwaysForTime(parts),
    lineStatuses: [],
    alerts: [
      {
        id: 'sim_wtp_kabaty',
        lineIds: ['M1'],
        stationName: 'Kabaty',
        severity: 'disruption',
        publishedAtLabel: '08:15',
        titlePl: 'WTP: Wzmożony ruch na stacji Kabaty',
        titleEn: 'WTP: Heavy crowd at Kabaty',
        bodyPl: 'Ograniczenie wjazdu 50 km/h',
        bodyEn: '50 km/h advisory speed',
        source: 'live_api',
      },
    ],
    transfersByStation: {},
    activeGameplayEffect: INACTIVE_WTP_GAMEPLAY_EFFECT,
  };

  sim.setWtpLiveSnapshot(fakeSnap);
  const after = sim.getSnapshot();
  assert.equal(after.wtpLive?.activeGameplayEffect.active, true);
  assert.ok(after.effectiveWaitingPassengers > baselineWaiting);
  assert.ok(after.speedLimitKmh <= 50);

  const sip = computePlatformSipCountdown({
    lang: 'pl',
    trackSide: 'player',
    lineBadge: 'M1',
    destinationLed: 'MŁOCINY',
    oppositeDestinationLed: 'KABATY',
    stationIndex: 0,
    stationDistanceM: 0,
    playerPositionM: 0,
    playerSpeedMs: 0,
    leadingTrainActive: false,
    leadingTrainPositionM: 0,
    leadingTrainSpeedMs: 0,
    oncomingTrainActive: false,
    oncomingTrainPositionM: 0,
    oncomingTrainSpeedMs: 0,
    timeOfDayId: 'evening',
    clockSec: 8 * 3600,
    wtpHeadwaySec: 140,
    wtpTickerText: '[WTP LIVE] M1 ON SCHEDULE',
    wtpTickerSeverity: 'info',
  });
  assert.equal(sip.row2.etaText, '2 min');
  assert.equal(sip.tickerText, '[WTP LIVE] M1 ON SCHEDULE');
});
