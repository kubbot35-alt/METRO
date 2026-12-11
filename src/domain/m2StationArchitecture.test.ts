import test from 'node:test';
import assert from 'node:assert/strict';
import {
  M2_STATION_ARCHITECTURE_PROFILES,
  resolveM2StationArchitecture,
} from './m2StationArchitectureCatalog';
import { LINE_M2_STATIONS, METRO_LINE_M2 } from './routeData';
import { compileRouteVariant } from './routeVariant';
import { getStationPlatformLayout, getStationPlatformSide } from './trackGeometry';

const EXPECTED_M2_CODES_BR_TO_KAR = [
  'C21', 'C20', 'C19', 'C18', 'C17', 'C16', 'C15', 'C14', 'C13', 'C12', 'C11',
  'C10', 'C9', 'C8', 'C7', 'C6', 'C5', 'C4', 'C3', 'C2', 'C1',
];

const CENTRAL_FANGOR_STATIONS = [
  'Rondo Daszyńskiego',
  'Rondo ONZ',
  'Świętokrzyska',
  'Nowy Świat-Uniwersytet',
  'Centrum Nauki Kopernik',
  'Stadion Narodowy',
  'Dworzec Wileński',
];

test('all 21 M2 stations have official C1-C21 codes, island platforms, and unique architecture styles', () => {
  assert.equal(LINE_M2_STATIONS.length, 21);
  assert.equal(M2_STATION_ARCHITECTURE_PROFILES.length, 21);
  assert.deepEqual(
    LINE_M2_STATIONS.map((s) => s.code),
    EXPECTED_M2_CODES_BR_TO_KAR,
  );

  const seenStyles = new Set<string>();
  for (const st of LINE_M2_STATIONS) {
    assert.equal(getStationPlatformLayout(st), 'island', `${st.name} must be island platform`);
    assert.equal(getStationPlatformSide(st), 'left', `${st.name} must open left [Q]`);
    const profile = resolveM2StationArchitecture(st.name);
    assert.ok(profile, `Missing M2 architecture profile for ${st.name}`);
    assert.equal(profile.officialCode, st.code);
    assert.ok(!seenStyles.has(profile.styleId), `Duplicate styleId ${profile.styleId}`);
    seenStyles.add(profile.styleId);
  }
  assert.equal(seenStyles.size, 21);
});

test('all 7 central M2 stations use Fangor blurred supergraphics and V/Y structural pillars', () => {
  for (const name of CENTRAL_FANGOR_STATIONS) {
    const p = resolveM2StationArchitecture(name);
    assert.ok(p, `Missing profile for ${name}`);
    assert.equal(p.section, 'central_fangor');
    assert.equal(p.muralMode, 'fangor_blur');
    assert.equal(p.columnStyle, 'v_y_pillars');
  }
  assert.equal(resolveM2StationArchitecture('Rondo Daszyńskiego')?.officialCode, 'C9');
  assert.equal(resolveM2StationArchitecture('Świętokrzyska')?.officialCode, 'C11');
  assert.equal(resolveM2StationArchitecture('Stadion Narodowy')?.styleId, 'stadion_fangor_lime_m3');
  assert.equal(resolveM2StationArchitecture('Dworzec Wileński')?.officialCode, 'C15');
});

test('western corten (C4-C5), Wola neon (C6-C8), and eastern Praga-Targówek (C16-C21) stations match architectural specs', () => {
  assert.equal(resolveM2StationArchitecture('Bemowo')?.wallPattern, 'corten_steel');
  assert.equal(resolveM2StationArchitecture('Ulrychów')?.wallPattern, 'corten_steel');
  assert.equal(resolveM2StationArchitecture('Ulrychów')?.ceilingHex, 0x111318);

  assert.equal(resolveM2StationArchitecture('Księcia Janusza')?.styleId, 'janusza_green_neon');
  assert.equal(resolveM2StationArchitecture('Młynów')?.styleId, 'mlynow_wave_bubbles');
  assert.equal(resolveM2StationArchitecture('Płocka')?.styleId, 'plocka_circuit_copper');

  assert.equal(resolveM2StationArchitecture('Szwedzka')?.wallPattern, 'industrial_brick');
  assert.equal(resolveM2StationArchitecture('Targówek Mieszkaniowy')?.columnStyle, 'columnless');
  assert.equal(resolveM2StationArchitecture('Trocka')?.styleId, 'trocka_triangle_led');
  assert.equal(resolveM2StationArchitecture('Zacisze')?.styleId, 'zacisze_green_grid');
  assert.ok((resolveM2StationArchitecture('Kondratowicza')?.hallHeightBoostM ?? 0) >= 2.0);
  assert.equal(resolveM2StationArchitecture('Bródno')?.styleId, 'brodno_glass_sidings');
});

test('compileRouteVariant preserves official C1-C21 codes for M2 normal, reverse, and intermediate starts', () => {
  const fromDaszynskiego = compileRouteVariant(METRO_LINE_M2, 'normal', 12);
  assert.equal(fromDaszynskiego.stations[0].name, 'Rondo Daszyńskiego');
  assert.equal(fromDaszynskiego.stations[0].code, 'C9');

  const reverseM2 = compileRouteVariant(METRO_LINE_M2, 'reverse', 0);
  assert.equal(reverseM2.stations[0].name, 'Karolin');
  assert.equal(reverseM2.stations[0].code, 'C1');
  assert.equal(reverseM2.stations[reverseM2.stations.length - 1].name, 'Bródno');
  assert.equal(reverseM2.stations[reverseM2.stations.length - 1].code, 'C21');
});
