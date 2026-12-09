import type { IStationSpec } from '../../engine/types';

export type RailfanVantageKind = 'station_platform' | 'depot_portal' | 'turnout_chamber' | 'tunnel_walkway';

export interface IRailfanCameraState {
  readonly active: boolean;
  readonly anchorZ: number;
  readonly lateralOffsetM: number;
  readonly heightM: number;
  readonly vantageKind: RailfanVantageKind;
  readonly vantageLabel: string;
  readonly distanceToTrainM: number;
  readonly dopplerPitchRatio: number;
  readonly externalGain: number;
}

export interface IRailfanAnchorInput {
  readonly trainNoseZ: number;
  readonly travelDirection: 1 | -1;
  readonly speedMs: number;
  readonly stations: readonly IStationSpec[];
  readonly consistLengthM: number;
}

export interface IRailfanAudioPerspective {
  readonly distanceM: number;
  readonly radialVelocityMs: number;
  readonly dopplerPitchRatio: number;
  readonly externalGain: number;
  readonly passBySwell: number;
}

export interface IRailfanCameraDirector {
  activate(input: IRailfanAnchorInput): IRailfanCameraState;
  deactivate(): IRailfanCameraState;
  update(input: IRailfanAnchorInput): IRailfanCameraState;
  getState(): IRailfanCameraState;
}

const SPEED_OF_SOUND_MS = 343;
const MIN_AHEAD_M = 80;
const MAX_AHEAD_M = 120;
const LEAPFROG_BEHIND_M = 150;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function computeRailfanDopplerFactor(
  cameraZ: number,
  lateralM: number,
  trainCenterZ: number,
  signedVelocityMs: number,
): IRailfanAudioPerspective {
  const dz = trainCenterZ - cameraZ;
  const distanceM = Math.hypot(dz, lateralM);
  const safeDist = Math.max(2.5, distanceM);
  const radialVelocityMs = (dz / safeDist) * signedVelocityMs;
  const clampedRadial = clamp(radialVelocityMs, -65, 65);
  const dopplerPitchRatio = clamp(SPEED_OF_SOUND_MS / (SPEED_OF_SOUND_MS + clampedRadial), 0.78, 1.26);
  const externalGain = clamp(1 / (1 + Math.pow(safeDist / 26, 1.45)), 0.08, 1);
  const passBySwell = clamp(1 - safeDist / 38, 0, 1);
  return { distanceM, radialVelocityMs, dopplerPitchRatio, externalGain, passBySwell };
}

function chooseVantagePoint(input: IRailfanAnchorInput): {
  anchorZ: number;
  lateralOffsetM: number;
  heightM: number;
  vantageKind: RailfanVantageKind;
  vantageLabel: string;
} {
  const dir = input.travelDirection;
  const idealZ = input.trainNoseZ + dir * 100;
  const minZ = Math.min(input.trainNoseZ + dir * MIN_AHEAD_M, input.trainNoseZ + dir * MAX_AHEAD_M);
  const maxZ = Math.max(input.trainNoseZ + dir * MIN_AHEAD_M, input.trainNoseZ + dir * MAX_AHEAD_M);
  const stationHit = findNearbyStation(input.stations, idealZ, minZ - 45, maxZ + 45);
  if (stationHit) return buildStationVantage(stationHit, dir);
  if (Math.abs(idealZ) < 260) {
    return {
      anchorZ: idealZ,
      lateralOffsetM: dir > 0 ? 4.4 : -4.4,
      heightM: 2.3,
      vantageKind: 'depot_portal',
      vantageLabel: 'Portal STP / Zajezdnia',
    };
  }
  const nearTurnout = Math.abs(Math.round(idealZ / 450) * 450 - idealZ) < 42;
  return {
    anchorZ: idealZ,
    lateralOffsetM: nearTurnout ? 3.8 : 2.95,
    heightM: nearTurnout ? 2.15 : 1.85,
    vantageKind: nearTurnout ? 'turnout_chamber' : 'tunnel_walkway',
    vantageLabel: nearTurnout ? 'Komora zwrotnicowa' : 'Kładka tunelowa',
  };
}

function findNearbyStation(
  stations: readonly IStationSpec[],
  idealZ: number,
  minZ: number,
  maxZ: number,
): IStationSpec | undefined {
  let best: IStationSpec | undefined;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const st of stations) {
    if (st.distanceM < minZ || st.distanceM > maxZ) continue;
    const dist = Math.abs(st.distanceM - idealZ);
    if (dist < bestDist) {
      bestDist = dist;
      best = st;
    }
  }
  return best;
}

function buildStationVantage(station: IStationSpec, dir: 1 | -1): {
  anchorZ: number;
  lateralOffsetM: number;
  heightM: number;
  vantageKind: RailfanVantageKind;
  vantageLabel: string;
} {
  const isDepot = station.name.toLowerCase().includes('stp') || station.distanceM <= 80;
  return {
    anchorZ: station.distanceM - dir * 18,
    lateralOffsetM: isDepot ? 4.8 : 4.2,
    heightM: isDepot ? 2.4 : 2.35,
    vantageKind: isDepot ? 'depot_portal' : 'station_platform',
    vantageLabel: station.name,
  };
}

const INACTIVE_STATE: IRailfanCameraState = {
  active: false,
  anchorZ: 100,
  lateralOffsetM: 3.6,
  heightM: 2.1,
  vantageKind: 'tunnel_walkway',
  vantageLabel: 'Railfan',
  distanceToTrainM: 100,
  dopplerPitchRatio: 1,
  externalGain: 1,
};

export class RailfanCameraDirector implements IRailfanCameraDirector {
  private state: IRailfanCameraState = INACTIVE_STATE;

  public getState(): IRailfanCameraState {
    return this.state;
  }

  public activate(input: IRailfanAnchorInput): IRailfanCameraState {
    const vantage = chooseVantagePoint(input);
    this.state = this.evaluatePerspective({ ...INACTIVE_STATE, ...vantage, active: true }, input);
    return this.state;
  }

  public deactivate(): IRailfanCameraState {
    this.state = { ...this.state, active: false, dopplerPitchRatio: 1, externalGain: 1 };
    return this.state;
  }

  public update(input: IRailfanAnchorInput): IRailfanCameraState {
    if (!this.state.active) return this.state;
    const trainTailZ = input.trainNoseZ - input.travelDirection * input.consistLengthM;
    const passedDistanceM = (trainTailZ - this.state.anchorZ) * input.travelDirection;
    const farBehindM = (this.state.anchorZ - input.trainNoseZ) * input.travelDirection;
    if (passedDistanceM > LEAPFROG_BEHIND_M || farBehindM > 320) {
      return this.activate(input);
    }
    this.state = this.evaluatePerspective(this.state, input);
    return this.state;
  }

  private evaluatePerspective(base: IRailfanCameraState, input: IRailfanAnchorInput): IRailfanCameraState {
    const centerZ = input.trainNoseZ - input.travelDirection * (input.consistLengthM * 0.35);
    const signedVel = input.speedMs * input.travelDirection;
    const audio = computeRailfanDopplerFactor(base.anchorZ, base.lateralOffsetM, centerZ, signedVel);
    return {
      ...base,
      distanceToTrainM: Number(audio.distanceM.toFixed(1)),
      dopplerPitchRatio: Number(audio.dopplerPitchRatio.toFixed(4)),
      externalGain: Number(audio.externalGain.toFixed(3)),
    };
  }
}
