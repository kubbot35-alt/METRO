import test from 'node:test';
import assert from 'node:assert/strict';
import { StationAnnouncementTracker } from './announcementTracker';
import {
  M1_STATION_ARCHITECTURE_PROFILES,
  computeWilsonaDynamicDomeColor,
  resolveM1StationArchitecture,
} from './m1StationArchitectureCatalog';
import { LINE_M1_STATIONS, METRO_LINE_M1 } from './routeData';
import { compileRouteVariant } from './routeVariant';
import { getStationPlatformLayout, getStationPlatformSide } from './trackGeometry';

const EXPECTED_M1_CODES = [
  'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11',
  'A13', 'A14', 'A15', 'A17', 'A18', 'A19', 'A20', 'A21', 'A22', 'A23',
];

const EXPECTED_COLUMNLESS = new Set([
  'Pole Mokotowskie',
  'Politechnika',
  'Plac Wilsona',
  'Marymont',
  'Stare Bielany',
]);

test('all 21 M1 stations have unique architecture profiles, official A1-A23 codes, and exact platform layouts', () => {
  assert.equal(LINE_M1_STATIONS.length, 21);
  assert.equal(M1_STATION_ARCHITECTURE_PROFILES.length, 21);

  const seenStyles = new Set<string>();
  const codes = LINE_M1_STATIONS.map((st) => st.code);
  assert.deepEqual(codes, EXPECTED_M1_CODES);

  for (const st of LINE_M1_STATIONS) {
    const profile = resolveM1StationArchitecture(st.name);
    assert.ok(profile, `Missing architecture profile for M1 station: ${st.name}`);
    assert.equal(profile.officialCode, st.code, `Official code mismatch for ${st.name}`);
    assert.equal(profile.platformLayout, getStationPlatformLayout(st), `Platform layout mismatch for ${st.name}`);
    assert.ok(!seenStyles.has(profile.styleId), `Duplicate M1 styleId ${profile.styleId} on ${st.name}`);
    seenStyles.add(profile.styleId);
  }
  assert.equal(seenStyles.size, 21);
});

test('M1 platform layout places side platforms only at Centrum and Młociny and island platforms at the other 19 stations', () => {
  const sideStations = LINE_M1_STATIONS.filter((st) => getStationPlatformLayout(st) === 'side');
  const islandStations = LINE_M1_STATIONS.filter((st) => getStationPlatformLayout(st) === 'island');

  assert.deepEqual(
    sideStations.map((st) => st.name),
    ['Centrum', 'Młociny'],
  );
  assert.equal(islandStations.length, 19);

  for (const st of sideStations) {
    assert.equal(getStationPlatformSide(st), 'right');
  }
  for (const st of islandStations) {
    assert.equal(getStationPlatformSide(st), 'left');
  }
});

test('M1 column-less single-span halls omit central columns while pillared halls keep column rows', () => {
  for (const profile of M1_STATION_ARCHITECTURE_PROFILES) {
    if (EXPECTED_COLUMNLESS.has(profile.stationName)) {
      assert.equal(profile.columnLayout, 'columnless', `${profile.stationName} should be columnless`);
    } else if (profile.platformLayout === 'side') {
      assert.equal(profile.columnLayout, 'side_rows', `${profile.stationName} should use side_rows`);
    } else {
      assert.equal(profile.columnLayout, 'center_row', `${profile.stationName} should use center_row`);
    }
  }
});

test('Plac Wilsona elliptical dome smoothly cycles blue -> violet -> gold colors', () => {
  const atBlue = computeWilsonaDynamicDomeColor(0, false);
  const atViolet = computeWilsonaDynamicDomeColor(6, false);
  const atGold = computeWilsonaDynamicDomeColor(12, false);
  const wrappedBlue = computeWilsonaDynamicDomeColor(18, false);
  const nightMode = computeWilsonaDynamicDomeColor(6, true);

  assert.equal(atBlue.coreHex, 0x38bdf8);
  assert.equal(atViolet.coreHex, 0x8b5cf6);
  assert.equal(atGold.coreHex, 0xf59e0b);
  assert.equal(wrappedBlue.coreHex, 0x38bdf8);
  assert.ok(nightMode.emissiveIntensity < atViolet.emissiveIntensity);
});

test('StationAnnouncementTracker stays consistent with M1 station names and island/side door sides', () => {
  const tracker = new StationAnnouncementTracker();
  const slodowiec = LINE_M1_STATIONS.find((s) => s.name === 'Słodowiec');
  const centrum = LINE_M1_STATIONS.find((s) => s.name === 'Centrum');
  const mlociny = LINE_M1_STATIONS.find((s) => s.name === 'Młociny');
  assert.ok(slodowiec && centrum && mlociny);

  tracker.update(17, slodowiec.name, 90, 20, 0.1, getStationPlatformSide(slodowiec), 'M1');
  assert.equal(tracker.getCurrent()?.text, 'Stacja: Słodowiec · Peron po LEWEJ [Q]');

  tracker.update(11, centrum.name, 90, 20, 0.1, getStationPlatformSide(centrum), 'M1');
  assert.equal(tracker.getCurrent()?.text, 'Stacja: Centrum · Peron po PRAWEJ [E]');

  tracker.update(20, mlociny.name, 90, 20, 0.1, getStationPlatformSide(mlociny), 'M1');
  assert.equal(tracker.getCurrent()?.text, 'Stacja: Młociny · Peron po PRAWEJ [E]');
});

test('compileRouteVariant preserves official A1-A23 station codes for intermediate and reverse M1 runs', () => {
  const fromWilsona = compileRouteVariant(METRO_LINE_M1, 'normal', 15);
  assert.equal(fromWilsona.stations[0].name, 'Plac Wilsona');
  assert.equal(fromWilsona.stations[0].code, 'A18');
  assert.equal(fromWilsona.stations[fromWilsona.stations.length - 1].code, 'A23');

  const reverseM1 = compileRouteVariant(METRO_LINE_M1, 'reverse', 0);
  assert.equal(reverseM1.stations[0].name, 'Młociny');
  assert.equal(reverseM1.stations[0].code, 'A23');
  assert.equal(reverseM1.stations[reverseM1.stations.length - 1].name, 'Kabaty');
  assert.equal(reverseM1.stations[reverseM1.stations.length - 1].code, 'A1');
});
