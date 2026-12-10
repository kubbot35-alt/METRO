import type * as THREE from 'three';

export interface IGeoPoint {
  readonly lat: number;
  readonly lon: number;
}

export interface IWorldPoint2D {
  readonly x: number;
  readonly z: number;
}

export type WtpCorridorId = 'line_9' | 'line_17' | 'line_175' | 'line_179' | 'line_n37' | 'warsaw_hub';

export type OsmTileStyleId = 'carto_dark' | 'osm_classic' | 'offline_vector';

export type OsmHighwayKind =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'residential'
  | 'service'
  | 'bus_guideway';

export interface IOsmGeoJsonProperties {
  readonly id?: string;
  readonly name?: string;
  readonly highway?: OsmHighwayKind;
  readonly railway?: 'tram' | 'subway';
  readonly building?: 'office' | 'apartments' | 'commercial' | 'residential' | 'yes' | 'train_station';
  readonly 'building:levels'?: number;
  readonly height?: number;
  readonly natural?: 'water';
  readonly leisure?: 'park';
  readonly landuse?: 'grass';
  readonly busway?: 'lane' | 'opposite_lane';
  readonly corridorId?: WtpCorridorId;
  readonly localSplineOffsetX?: number;
}

export interface IOsmLineStringGeometry {
  readonly type: 'LineString';
  readonly coordinates: readonly (readonly [number, number])[];
}

export interface IOsmPolygonGeometry {
  readonly type: 'Polygon';
  readonly coordinates: readonly (readonly (readonly [number, number])[])[];
}

export type OsmGeoJsonGeometry = IOsmLineStringGeometry | IOsmPolygonGeometry;

export interface IOsmGeoJsonFeature {
  readonly type: 'Feature';
  readonly properties: IOsmGeoJsonProperties;
  readonly geometry: OsmGeoJsonGeometry;
}

export interface IOsmGeoJsonCollection {
  readonly type: 'FeatureCollection';
  readonly features: readonly IOsmGeoJsonFeature[];
}

export interface IOsmCorridorStats {
  readonly corridorId: WtpCorridorId;
  readonly streetCount: number;
  readonly tramTrackCount: number;
  readonly buildingCount: number;
  readonly stopCount: number;
  readonly waterParkCount: number;
  readonly sourceLabel: string;
  readonly isCustomFromIndexedDb: boolean;
  readonly truncatedBuildingsCount: number;
}

export interface IOsm3DWorldBuildOptions {
  readonly corridorId: WtpCorridorId;
  readonly moduleTag: 'trams' | 'buses';
  readonly getElevation?: (x: number, z: number) => number;
  readonly maxBuildings?: number;
}

export interface IOsm3DWorldRig {
  readonly group: THREE.Group;
  readonly stats: IOsmCorridorStats;
  setNightMode(isNight: boolean): void;
  rebuildFromCollection(collection: IOsmGeoJsonCollection, isCustom: boolean, sourceLabel: string): IOsmCorridorStats;
  dispose(): void;
}

export interface IOsmMapRouteOverlay {
  readonly id: string;
  readonly code: string;
  readonly colorHex: string;
  readonly kind: 'route' | 'depot';
  readonly points: readonly IGeoPoint[];
  readonly labelLat: number;
  readonly labelLon: number;
}
