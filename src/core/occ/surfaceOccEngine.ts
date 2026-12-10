import { corridorLocalToWarsawGps } from '../map/WarsawGeoProjection';
import type { WtpCorridorId as OsmCorridorId } from '../map/osmMapTypes';
import type { TransportModuleId } from '../contracts/transportModule';

export interface IOccJumpInTarget {
  readonly moduleId: Extract<TransportModuleId, 'trams' | 'buses'>;
  readonly lineId: string;
  readonly vehicleId: string;
  readonly startMode: 'loop_quick';
  readonly quickDrive: true;
  readonly jumpInS: number;
  readonly jumpInSpeedKmh: number;
  readonly jumpInWeather: 'clear' | 'rain' | 'winter_ice';
  readonly jumpInTimeOfDay: 'morning' | 'noon' | 'sunset' | 'night';
}

export interface IOccVehicleState {
  readonly id: string;
  readonly fleetNumber: string;
  readonly moduleId: Extract<TransportModuleId, 'trams' | 'buses'>;
  readonly lineId: '9' | '17' | '175' | '179' | 'N37';
  readonly corridorId: OsmCorridorId;
  readonly vehicleId: string;
  readonly vehicleLabel: string;
  readonly sM: number;
  readonly maxDistanceM: number;
  readonly direction: 1 | -1;
  readonly speedKmh: number;
  readonly targetSpeedKmh: number;
  readonly delayMin: number;
  readonly energyPct: number;
  readonly energyKind: 'overhead_600v' | 'battery' | 'diesel';
  readonly isReserve: boolean;
  readonly timeOfDay: 'day' | 'dusk' | 'night';
  readonly weather: 'clear' | 'rain' | 'snow' | 'fog';
  readonly lat: number;
  readonly lon: number;
  readonly nextStopPl: string;
  readonly nextStopEn: string;
}

export interface IOccSbJunctionState {
  readonly id: string;
  readonly namePl: string;
  readonly nameEn: string;
  readonly corridorId: OsmCorridorId;
  readonly sM: number;
  readonly lat: number;
  readonly lon: number;
  readonly greenWaveActive: boolean;
  readonly greenWaveRemainingSec: number;
}

export interface IOccIncidentState {
  readonly id: string;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly locationPl: string;
  readonly locationEn: string;
  readonly affectedLineId: '9' | '17' | '175' | '179' | 'N37';
  readonly corridorId: OsmCorridorId;
  readonly sM: number;
  readonly lat: number;
  readonly lon: number;
  readonly severity: 'jam' | 'breakdown' | 'priority_delay';
  readonly nrDispatched: boolean;
  readonly resolved: boolean;
  readonly clearCountdownSec: number;
}

export interface ISurfaceOccSnapshot {
  readonly simTimeSec: number;
  readonly vehicles: readonly IOccVehicleState[];
  readonly junctions: readonly IOccSbJunctionState[];
  readonly incidents: readonly IOccIncidentState[];
  readonly reserveCountDispatched: number;
  readonly greenWaveCount: number;
  readonly nrDispatchesCount: number;
  readonly lastDispatchLogPl: string;
  readonly lastDispatchLogEn: string;
}

interface IOccVehicleSeed {
  readonly id: string;
  readonly fleetNumber: string;
  readonly moduleId: Extract<TransportModuleId, 'trams' | 'buses'>;
  readonly lineId: '9' | '17' | '175' | '179' | 'N37';
  readonly corridorId: OsmCorridorId;
  readonly vehicleId: string;
  readonly vehicleLabel: string;
  readonly sM: number;
  readonly maxDistanceM: number;
  readonly direction: 1 | -1;
  readonly targetSpeedKmh: number;
  readonly delayMin: number;
  readonly energyPct: number;
  readonly energyKind: 'overhead_600v' | 'battery' | 'diesel';
  readonly timeOfDay: 'day' | 'dusk' | 'night';
  readonly weather: 'clear' | 'rain' | 'snow' | 'fog';
  readonly stopsPl: readonly string[];
  readonly stopsEn: readonly string[];
}

const OCC_VEHICLE_SEEDS: readonly IOccVehicleSeed[] = [
  {
    id: 'occ-t9-3142',
    fleetNumber: '3142',
    moduleId: 'trams',
    lineId: '9',
    corridorId: 'line_9',
    vehicleId: 'pesa_120na_swing',
    vehicleLabel: 'Pesa 120Na Swing',
    sM: 920,
    maxDistanceM: 3400,
    direction: 1,
    targetSpeedKmh: 38,
    delayMin: 2,
    energyPct: 100,
    energyKind: 'overhead_600v',
    timeOfDay: 'day',
    weather: 'clear',
    stopsPl: ['P+R Al. Krakowska', 'Pl. Narutowicza', 'Pl. Zawiszy', 'Centrum', 'Rondo Waszyngtona', 'Gocławek'],
    stopsEn: ['P+R Al. Krakowska', 'Pl. Narutowicza', 'Pl. Zawiszy', 'Centrum', 'Rondo Waszyngtona', 'Gocławek'],
  },
  {
    id: 'occ-t9-1428',
    fleetNumber: '1428+1429',
    moduleId: 'trams',
    lineId: '9',
    corridorId: 'line_9',
    vehicleId: 'konstal_105na',
    vehicleLabel: 'Konstal 105Na',
    sM: 2260,
    maxDistanceM: 3400,
    direction: -1,
    targetSpeedKmh: 34,
    delayMin: 0,
    energyPct: 100,
    energyKind: 'overhead_600v',
    timeOfDay: 'day',
    weather: 'clear',
    stopsPl: ['Gocławek', 'Rondo Waszyngtona', 'Centrum', 'Pl. Zawiszy', 'Pl. Narutowicza'],
    stopsEn: ['Gocławek', 'Rondo Waszyngtona', 'Centrum', 'Pl. Zawiszy', 'Pl. Narutowicza'],
  },
  {
    id: 'occ-t17-4210',
    fleetNumber: '4210',
    moduleId: 'trams',
    lineId: '17',
    corridorId: 'line_17',
    vehicleId: 'hyundai_140n_warsolino',
    vehicleLabel: 'Hyundai 140N Warsolino',
    sM: 1280,
    maxDistanceM: 3250,
    direction: 1,
    targetSpeedKmh: 42,
    delayMin: 3,
    energyPct: 100,
    energyKind: 'overhead_600v',
    timeOfDay: 'day',
    weather: 'clear',
    stopsPl: ['PKP Służewiec', 'Woronicza', 'Metro Pole Mokotowskie', 'Dw. Centralny', 'Rondo Radosława'],
    stopsEn: ['PKP Służewiec', 'Woronicza', 'Metro Pole Mokotowskie', 'Central Station', 'Rondo Radosława'],
  },
  {
    id: 'occ-t17-1390',
    fleetNumber: '1390+1391',
    moduleId: 'trams',
    lineId: '17',
    corridorId: 'line_17',
    vehicleId: 'konstal_105na',
    vehicleLabel: 'Konstal 105Na',
    sM: 2540,
    maxDistanceM: 3250,
    direction: -1,
    targetSpeedKmh: 36,
    delayMin: 1,
    energyPct: 100,
    energyKind: 'overhead_600v',
    timeOfDay: 'day',
    weather: 'clear',
    stopsPl: ['Metro Marymont', 'Rondo Radosława', 'Dw. Centralny', 'Metro Pole Mokotowskie'],
    stopsEn: ['Metro Marymont', 'Rondo Radosława', 'Central Station', 'Metro Pole Mokotowskie'],
  },
  {
    id: 'occ-b175-1942',
    fleetNumber: '1942',
    moduleId: 'buses',
    lineId: '175',
    corridorId: 'line_175',
    vehicleId: 'solaris_urbino_12_electric',
    vehicleLabel: 'Solaris Urbino 12E',
    sM: 1450,
    maxDistanceM: 3600,
    direction: 1,
    targetSpeedKmh: 44,
    delayMin: 1,
    energyPct: 78,
    energyKind: 'battery',
    timeOfDay: 'day',
    weather: 'clear',
    stopsPl: ['Lotnisko Chopina', 'Rakowiec', 'Pl. Zawiszy', 'Dw. Centralny', 'Centrum', 'Pl. Piłsudskiego'],
    stopsEn: ['Chopin Airport', 'Rakowiec', 'Pl. Zawiszy', 'Central Station', 'Centrum', 'Piłsudski Sq.'],
  },
  {
    id: 'occ-b175-8514',
    fleetNumber: '8514',
    moduleId: 'buses',
    lineId: '175',
    corridorId: 'line_175',
    vehicleId: 'solaris_urbino_18_diesel',
    vehicleLabel: 'Solaris Urbino 18',
    sM: 2820,
    maxDistanceM: 3600,
    direction: -1,
    targetSpeedKmh: 36,
    delayMin: 4,
    energyPct: 64,
    energyKind: 'diesel',
    timeOfDay: 'dusk',
    weather: 'rain',
    stopsPl: ['Pl. Piłsudskiego', 'Uniwersytet', 'Centrum', 'Dw. Centralny', 'Pl. Zawiszy'],
    stopsEn: ['Piłsudski Sq.', 'University', 'Centrum', 'Central Station', 'Pl. Zawiszy'],
  },
  {
    id: 'occ-b179-5208',
    fleetNumber: '5208',
    moduleId: 'buses',
    lineId: '179',
    corridorId: 'line_179',
    vehicleId: 'ikarus_280',
    vehicleLabel: 'Ikarus 280.70E',
    sM: 1120,
    maxDistanceM: 3200,
    direction: 1,
    targetSpeedKmh: 39,
    delayMin: 0,
    energyPct: 71,
    energyKind: 'diesel',
    timeOfDay: 'day',
    weather: 'clear',
    stopsPl: ['Ursynów Płn.', 'Metro Ursynów', 'Metro Stokłosy', 'Metro Imielin', 'Os. Kabaty'],
    stopsEn: ['Ursynów North', 'Metro Ursynów', 'Metro Stokłosy', 'Metro Imielin', 'Os. Kabaty'],
  },
  {
    id: 'occ-b179-1988',
    fleetNumber: '1988',
    moduleId: 'buses',
    lineId: '179',
    corridorId: 'line_179',
    vehicleId: 'solaris_urbino_12_electric',
    vehicleLabel: 'Solaris Urbino 12E',
    sM: 2380,
    maxDistanceM: 3200,
    direction: -1,
    targetSpeedKmh: 41,
    delayMin: 0,
    energyPct: 84,
    energyKind: 'battery',
    timeOfDay: 'day',
    weather: 'clear',
    stopsPl: ['Os. Kabaty', 'Metro Natolin', 'Metro Imielin', 'Metro Ursynów'],
    stopsEn: ['Os. Kabaty', 'Metro Natolin', 'Metro Imielin', 'Metro Ursynów'],
  },
  {
    id: 'occ-bn37-8840',
    fleetNumber: '8840',
    moduleId: 'buses',
    lineId: 'N37',
    corridorId: 'line_n37',
    vehicleId: 'solaris_urbino_18_diesel',
    vehicleLabel: 'Solaris Urbino 18 (Nocny)',
    sM: 2450,
    maxDistanceM: 3550,
    direction: 1,
    targetSpeedKmh: 46,
    delayMin: 0,
    energyPct: 89,
    energyKind: 'diesel',
    timeOfDay: 'night',
    weather: 'clear',
    stopsPl: ['Os. Kabaty', 'Al. KEN (NŻ)', 'Metro Wilanowska (NŻ)', 'Puławska / Dolna (NŻ)', 'Dw. Centralny (Zlot)'],
    stopsEn: ['Os. Kabaty', 'Al. KEN (Req)', 'Metro Wilanowska (Req)', 'Puławska / Dolna (Req)', 'Central Station (Gathering)'],
  },
  {
    id: 'occ-bn37-1965',
    fleetNumber: '1965',
    moduleId: 'buses',
    lineId: 'N37',
    corridorId: 'line_n37',
    vehicleId: 'solaris_urbino_12_electric',
    vehicleLabel: 'Solaris Urbino 12E (Nocny)',
    sM: 760,
    maxDistanceM: 3550,
    direction: 1,
    targetSpeedKmh: 43,
    delayMin: 1,
    energyPct: 92,
    energyKind: 'battery',
    timeOfDay: 'night',
    weather: 'clear',
    stopsPl: ['Os. Kabaty', 'Al. KEN (NŻ)', 'Metro Wilanowska (NŻ)', 'Marszałkowska (NŻ)', 'Dw. Centralny (Zlot)'],
    stopsEn: ['Os. Kabaty', 'Al. KEN (Req)', 'Metro Wilanowska (Req)', 'Marszałkowska (Req)', 'Central Station (Gathering)'],
  },
];

function computeStopName(
  sM: number,
  maxDistanceM: number,
  stops: readonly string[],
): string {
  if (stops.length === 0) return 'Warszawa';
  const ratio = Math.max(0, Math.min(0.999, sM / Math.max(1, maxDistanceM)));
  const idx = Math.floor(ratio * stops.length);
  return stops[idx] ?? stops[0];
}

function projectCoord(corridorId: OsmCorridorId, sM: number, _maxDistanceM: number): { lat: number; lon: number } {
  const gps = corridorLocalToWarsawGps(corridorId, 0, -sM);
  return { lat: gps.lat, lon: gps.lon };
}

export function createInitialSurfaceOccState(): ISurfaceOccSnapshot {
  const vehicles: IOccVehicleState[] = OCC_VEHICLE_SEEDS.map((seed) => {
    const pos = projectCoord(seed.corridorId, seed.sM, seed.maxDistanceM);
    return {
      id: seed.id,
      fleetNumber: seed.fleetNumber,
      moduleId: seed.moduleId,
      lineId: seed.lineId,
      corridorId: seed.corridorId,
      vehicleId: seed.vehicleId,
      vehicleLabel: seed.vehicleLabel,
      sM: seed.sM,
      maxDistanceM: seed.maxDistanceM,
      direction: seed.direction,
      speedKmh: seed.targetSpeedKmh,
      targetSpeedKmh: seed.targetSpeedKmh,
      delayMin: seed.delayMin,
      energyPct: seed.energyPct,
      energyKind: seed.energyKind,
      isReserve: false,
      timeOfDay: seed.timeOfDay,
      weather: seed.weather,
      lat: pos.lat,
      lon: pos.lon,
      nextStopPl: computeStopName(seed.sM, seed.maxDistanceM, seed.stopsPl),
      nextStopEn: computeStopName(seed.sM, seed.maxDistanceM, seed.stopsEn),
    };
  });

  const junctionDefs: readonly {
    id: string;
    namePl: string;
    nameEn: string;
    corridorId: OsmCorridorId;
    sM: number;
    maxM: number;
  }[] = [
    { id: 'sb-pl-zawiszy', namePl: 'SB Pl. Zawiszy', nameEn: 'SB Pl. Zawiszy', corridorId: 'line_9', sM: 1200, maxM: 3400 },
    { id: 'sb-rondo-dmowskiego', namePl: 'SB Rondo Dmowskiego', nameEn: 'SB Dmowski Roundabout', corridorId: 'line_9', sM: 1850, maxM: 3400 },
    { id: 'sb-woronicza-woloska', namePl: 'SB Woronicza / Wołoska', nameEn: 'SB Woronicza / Wołoska', corridorId: 'line_17', sM: 880, maxM: 3250 },
    { id: 'sb-pole-mokotowskie', namePl: 'SB Pole Mokotowskie', nameEn: 'SB Pole Mokotowskie', corridorId: 'line_17', sM: 1750, maxM: 3250 },
  ];

  const junctions: IOccSbJunctionState[] = junctionDefs.map((j) => {
    const pos = projectCoord(j.corridorId, j.sM, j.maxM);
    return {
      id: j.id,
      namePl: j.namePl,
      nameEn: j.nameEn,
      corridorId: j.corridorId,
      sM: j.sM,
      lat: pos.lat,
      lon: pos.lon,
      greenWaveActive: false,
      greenWaveRemainingSec: 0,
    };
  });

  const incidentDefs: readonly {
    id: string;
    titlePl: string;
    titleEn: string;
    locationPl: string;
    locationEn: string;
    affectedLineId: '9' | '17' | '175' | '179' | 'N37';
    corridorId: OsmCorridorId;
    sM: number;
    maxM: number;
    severity: 'jam' | 'breakdown' | 'priority_delay';
  }[] = [
    {
      id: 'inc-al-jerozolimskie-jam',
      titlePl: 'Zator na buspasie Al. Jerozolimskie',
      titleEn: 'Bus lane jam at Al. Jerozolimskie',
      locationPl: 'Dw. Centralny → Centrum',
      locationEn: 'Central Station → Centrum',
      affectedLineId: '175',
      corridorId: 'line_175',
      sM: 2320,
      maxM: 3600,
      severity: 'jam',
    },
    {
      id: 'inc-woloska-priority',
      titlePl: 'Spiętrzenie tramwajów na Wołoskiej',
      titleEn: 'Tram bunching on Wołoska St.',
      locationPl: 'Woronicza → Pole Mokotowskie',
      locationEn: 'Woronicza → Pole Mokotowskie',
      affectedLineId: '17',
      corridorId: 'line_17',
      sM: 1260,
      maxM: 3250,
      severity: 'priority_delay',
    },
  ];

  const incidents: IOccIncidentState[] = incidentDefs.map((inc) => {
    const pos = projectCoord(inc.corridorId, inc.sM, inc.maxM);
    return {
      id: inc.id,
      titlePl: inc.titlePl,
      titleEn: inc.titleEn,
      locationPl: inc.locationPl,
      locationEn: inc.locationEn,
      affectedLineId: inc.affectedLineId,
      corridorId: inc.corridorId,
      sM: inc.sM,
      lat: pos.lat,
      lon: pos.lon,
      severity: inc.severity,
      nrDispatched: false,
      resolved: false,
      clearCountdownSec: 0,
    };
  });

  return {
    simTimeSec: 0,
    vehicles,
    junctions,
    incidents,
    reserveCountDispatched: 0,
    greenWaveCount: 0,
    nrDispatchesCount: 0,
    lastDispatchLogPl: 'Centrala Ruchu ZTM gotowa · Monitoring linii 9, 17, 175, 179, N37',
    lastDispatchLogEn: 'ZTM Control Center online · Monitoring lines 9, 17, 175, 179, N37',
  };
}

export function stepSurfaceOccState(
  state: ISurfaceOccSnapshot,
  dtSec: number,
): ISurfaceOccSnapshot {
  const clampedDt = Math.max(0, Math.min(2, dtSec));

  const nextJunctions = state.junctions.map((j) => {
    if (!j.greenWaveActive) return j;
    const rem = Math.max(0, j.greenWaveRemainingSec - clampedDt);
    return {
      ...j,
      greenWaveActive: rem > 0,
      greenWaveRemainingSec: rem,
    };
  });

  const nextIncidents = state.incidents.map((inc) => {
    if (inc.resolved || !inc.nrDispatched) return inc;
    const rem = Math.max(0, inc.clearCountdownSec - clampedDt);
    return {
      ...inc,
      clearCountdownSec: rem,
      resolved: rem <= 0,
    };
  });

  const activeIncidentCorridors = new Set(
    nextIncidents.filter((i) => !i.resolved).map((i) => i.corridorId),
  );
  const greenWaveCorridors = new Set(
    nextJunctions.filter((j) => j.greenWaveActive).map((j) => j.corridorId),
  );

  const nextVehicles = state.vehicles.map((v) => {
    const slowedByIncident = activeIncidentCorridors.has(v.corridorId);
    const boostedByGreenWave = greenWaveCorridors.has(v.corridorId);
    const speedFactor = boostedByGreenWave ? 1.18 : slowedByIncident ? 0.62 : 1.0;
    const speedKmh = Math.round(
      Math.max(12, Math.min(54, v.targetSpeedKmh * speedFactor)),
    );
    const distDelta = (speedKmh / 3.6) * clampedDt * 2.2 * v.direction;
    let nextS = v.sM + distDelta;
    let nextDir = v.direction;
    if (nextS >= v.maxDistanceM - 60) {
      nextS = v.maxDistanceM - 60;
      nextDir = -1;
    } else if (nextS <= 60) {
      nextS = 60;
      nextDir = 1;
    }
    const pos = projectCoord(v.corridorId, nextS, v.maxDistanceM);
    const energyDrain = v.energyKind === 'overhead_600v' ? 0 : clampedDt * 0.015;
    const nextEnergy = Math.max(18, v.energyPct - energyDrain);
    const nextDelay = boostedByGreenWave
      ? Math.max(0, v.delayMin - clampedDt * 0.08)
      : v.delayMin;

    return {
      ...v,
      sM: nextS,
      direction: nextDir,
      speedKmh,
      delayMin: Number(nextDelay.toFixed(1)),
      energyPct: Number(nextEnergy.toFixed(1)),
      lat: pos.lat,
      lon: pos.lon,
    };
  });

  return {
    ...state,
    simTimeSec: state.simTimeSec + clampedDt,
    vehicles: nextVehicles,
    junctions: nextJunctions,
    incidents: nextIncidents,
  };
}

export function activateOccSbGreenWave(
  state: ISurfaceOccSnapshot,
  junctionId: string,
): ISurfaceOccSnapshot {
  const target = state.junctions.find((j) => j.id === junctionId);
  if (!target) return state;

  const junctions = state.junctions.map((j) =>
    j.id === junctionId
      ? { ...j, greenWaveActive: true, greenWaveRemainingSec: 45 }
      : j,
  );
  const vehicles = state.vehicles.map((v) =>
    v.corridorId === target.corridorId
      ? { ...v, delayMin: Math.max(0, Math.round((v.delayMin - 2) * 10) / 10) }
      : v,
  );

  return {
    ...state,
    junctions,
    vehicles,
    greenWaveCount: state.greenWaveCount + 1,
    lastDispatchLogPl: `Zielona Fala SB włączona: ${target.namePl} (45s priorytetu tramwajów)`,
    lastDispatchLogEn: `SB Green Wave enabled: ${target.nameEn} (45s tram priority)`,
  };
}

export function dispatchOccNadzorRuchu(
  state: ISurfaceOccSnapshot,
  incidentId: string,
): ISurfaceOccSnapshot {
  const target = state.incidents.find((inc) => inc.id === incidentId);
  if (!target || target.resolved || target.nrDispatched) return state;

  const incidents = state.incidents.map((inc) =>
    inc.id === incidentId
      ? { ...inc, nrDispatched: true, clearCountdownSec: 12 }
      : inc,
  );
  const vehicles = state.vehicles.map((v) =>
    v.corridorId === target.corridorId
      ? { ...v, delayMin: Math.max(0, Math.round((v.delayMin - 1.5) * 10) / 10) }
      : v,
  );

  return {
    ...state,
    incidents,
    vehicles,
    nrDispatchesCount: state.nrDispatchesCount + 1,
    lastDispatchLogPl: `Wysłano patrol Nadzoru Ruchu (NR) → ${target.locationPl}`,
    lastDispatchLogEn: `Traffic Control (NR) dispatched → ${target.locationEn}`,
  };
}

export function dispatchOccReserveVehicle(
  state: ISurfaceOccSnapshot,
  depotId: 'r3_mokotow' | 'r1_woronicza',
): ISurfaceOccSnapshot {
  const nextSeq = state.reserveCountDispatched + 1;
  const isTram = depotId === 'r3_mokotow';
  const corridorId: OsmCorridorId = isTram ? 'line_17' : 'line_175';
  const maxDistanceM = isTram ? 3250 : 3600;
  const startS = isTram ? 420 : 540;
  const pos = projectCoord(corridorId, startS, maxDistanceM);

  const reserveVehicle: IOccVehicleState = {
    id: `occ-res-${depotId}-${nextSeq}`,
    fleetNumber: isTram ? `R3-${4300 + nextSeq}` : `R1-${1990 + nextSeq}`,
    moduleId: isTram ? 'trams' : 'buses',
    lineId: isTram ? '17' : '175',
    corridorId,
    vehicleId: isTram ? 'hyundai_140n_warsolino' : 'solaris_urbino_12_electric',
    vehicleLabel: isTram ? 'Hyundai 140N (Rezerwa R-3)' : 'Solaris Urbino 12E (Rezerwa R-1)',
    sM: startS,
    maxDistanceM,
    direction: 1,
    speedKmh: 40,
    targetSpeedKmh: 42,
    delayMin: 0,
    energyPct: 100,
    energyKind: isTram ? 'overhead_600v' : 'battery',
    isReserve: true,
    timeOfDay: 'day',
    weather: 'clear',
    lat: pos.lat,
    lon: pos.lon,
    nextStopPl: isTram ? 'Wyjazd z R-3 Mokotów' : 'Wyjazd z R-1 Woronicza',
    nextStopEn: isTram ? 'Pull-out from R-3 Mokotów' : 'Pull-out from R-1 Woronicza',
  };

  return {
    ...state,
    vehicles: [reserveVehicle, ...state.vehicles],
    reserveCountDispatched: nextSeq,
    lastDispatchLogPl: isTram
      ? `Wypuszczono tramwaj rezerwowy ${reserveVehicle.fleetNumber} z Zajezdni R-3 Mokotów`
      : `Wypuszczono autobus rezerwowy ${reserveVehicle.fleetNumber} z Zajezdni R-1 Woronicza`,
    lastDispatchLogEn: isTram
      ? `Reserve tram ${reserveVehicle.fleetNumber} dispatched from R-3 Mokotów Depot`
      : `Reserve bus ${reserveVehicle.fleetNumber} dispatched from R-1 Woronicza Depot`,
  };
}

export function buildOccJumpInPreset(vehicle: IOccVehicleState): IOccJumpInTarget {
  const mappedWeather: 'clear' | 'rain' | 'winter_ice' =
    vehicle.weather === 'snow'
      ? 'winter_ice'
      : vehicle.weather === 'rain'
        ? 'rain'
        : 'clear';
  const mappedTime: 'morning' | 'noon' | 'sunset' | 'night' =
    vehicle.timeOfDay === 'night'
      ? 'night'
      : vehicle.timeOfDay === 'dusk'
        ? 'sunset'
        : 'noon';
  return {
    moduleId: vehicle.moduleId,
    lineId: vehicle.lineId,
    vehicleId: vehicle.vehicleId,
    startMode: 'loop_quick',
    quickDrive: true,
    jumpInS: Math.round(vehicle.sM),
    jumpInSpeedKmh: Math.round(vehicle.speedKmh),
    jumpInWeather: mappedWeather,
    jumpInTimeOfDay: mappedTime,
  };
}
