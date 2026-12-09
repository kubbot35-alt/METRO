import * as THREE from 'three';
import {
  createSleeperConcretePbrSet,
  createTrackBallastPbrSet,
  createTunnelTubingPbrSet,
  type IPbrTextureSet,
} from '../proceduralTextures';

export interface IAssetRegistryStats {
  readonly pooledTextureSets: number;
  readonly cacheHits: number;
  readonly cacheMisses: number;
}

export interface IAssetRegistry {
  getTunnelTubingPbr(maxAnisotropy: number): IPbrTextureSet;
  getTrackBallastPbr(maxAnisotropy: number): IPbrTextureSet;
  getSleeperConcretePbr(maxAnisotropy: number): IPbrTextureSet;
  getOrCreateGeometry<T extends THREE.BufferGeometry>(key: string, factory: () => T): T;
  getOrCreateMaterial<T extends THREE.Material>(key: string, factory: () => T): T;
  getOrCreateTexture<T extends THREE.Texture>(key: string, factory: () => T): T;
  warmUpSharedAssets(maxAnisotropy: number): void;
  getStats(): IAssetRegistryStats;
  disposeByPrefixes(prefixes: readonly string[]): void;
  disposeAll(): void;
}

export class SharedAssetRegistry implements IAssetRegistry {
  private readonly pbrPool = new Map<string, IPbrTextureSet>();
  private readonly geoPool = new Map<string, THREE.BufferGeometry>();
  private readonly matPool = new Map<string, THREE.Material>();
  private readonly texPool = new Map<string, THREE.Texture>();
  private cacheHits = 0;
  private cacheMisses = 0;

  public getTunnelTubingPbr(maxAnisotropy: number): IPbrTextureSet {
    return this.getOrCreate(`tunnel_tubing:${maxAnisotropy}`, () =>
      createTunnelTubingPbrSet(maxAnisotropy),
    );
  }

  public getTrackBallastPbr(maxAnisotropy: number): IPbrTextureSet {
    return this.getOrCreate(`track_ballast:${maxAnisotropy}`, () =>
      createTrackBallastPbrSet(maxAnisotropy, 1),
    );
  }

  public getSleeperConcretePbr(maxAnisotropy: number): IPbrTextureSet {
    return this.getOrCreate(`sleeper_concrete:${maxAnisotropy}`, () =>
      createSleeperConcretePbrSet(maxAnisotropy),
    );
  }

  public getOrCreateGeometry<T extends THREE.BufferGeometry>(key: string, factory: () => T): T {
    const cached = this.geoPool.get(key) as T | undefined;
    if (cached) {
      this.cacheHits += 1;
      return cached;
    }
    this.cacheMisses += 1;
    const created = factory();
    this.geoPool.set(key, created);
    return created;
  }

  public getOrCreateMaterial<T extends THREE.Material>(key: string, factory: () => T): T {
    const cached = this.matPool.get(key) as T | undefined;
    if (cached) {
      this.cacheHits += 1;
      return cached;
    }
    this.cacheMisses += 1;
    const created = factory();
    this.matPool.set(key, created);
    return created;
  }

  public getOrCreateTexture<T extends THREE.Texture>(key: string, factory: () => T): T {
    const cached = this.texPool.get(key) as T | undefined;
    if (cached) {
      this.cacheHits += 1;
      return cached;
    }
    this.cacheMisses += 1;
    const created = factory();
    this.texPool.set(key, created);
    return created;
  }

  public warmUpSharedAssets(maxAnisotropy: number): void {
    this.getTunnelTubingPbr(maxAnisotropy);
    this.getTrackBallastPbr(maxAnisotropy);
    this.getSleeperConcretePbr(maxAnisotropy);
  }

  public getStats(): IAssetRegistryStats {
    return {
      pooledTextureSets: this.pbrPool.size + this.geoPool.size + this.matPool.size + this.texPool.size,
      cacheHits: this.cacheHits,
      cacheMisses: this.cacheMisses,
    };
  }

  public disposeByPrefixes(prefixes: readonly string[]): void {
    const matches = (key: string): boolean => prefixes.some((p) => key.startsWith(p));
    this.disposeMatchingMap(this.geoPool, matches);
    this.disposeMatchingMap(this.matPool, matches);
    this.disposeMatchingMap(this.texPool, matches);
  }

  public disposeAll(): void {
    this.pbrPool.forEach((set) => set.dispose());
    this.pbrPool.clear();
    this.geoPool.forEach((g) => g.dispose());
    this.geoPool.clear();
    this.matPool.forEach((m) => m.dispose());
    this.matPool.clear();
    this.texPool.forEach((t) => t.dispose());
    this.texPool.clear();
  }

  private disposeMatchingMap<T extends { dispose(): void }>(
    map: Map<string, T>,
    predicate: (key: string) => boolean,
  ): void {
    for (const [key, value] of Array.from(map.entries())) {
      if (!predicate(key)) continue;
      value.dispose();
      map.delete(key);
    }
  }

  private getOrCreate(key: string, factory: () => IPbrTextureSet): IPbrTextureSet {
    const cached = this.pbrPool.get(key);
    if (cached) {
      this.cacheHits += 1;
      return cached;
    }
    this.cacheMisses += 1;
    const created = factory();
    this.pbrPool.set(key, created);
    return created;
  }
}

export const sharedAssetRegistry: IAssetRegistry = new SharedAssetRegistry();

export function getGlobalAssetRegistry(): IAssetRegistry {
  return sharedAssetRegistry;
}

export const AssetRegistry = {
  getInstance(): IAssetRegistry {
    return sharedAssetRegistry;
  },
};

