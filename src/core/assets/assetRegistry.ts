import type { TransportModuleId } from '../contracts/transportModule';

export type VramResourceKind = 'geometry' | 'material' | 'texture' | 'renderTarget' | 'other';

export interface IVramDisposable {
  dispose(): void;
}

export interface IVramRegistryStats {
  readonly trackedCount: number;
  readonly geometries: number;
  readonly materials: number;
  readonly textures: number;
  readonly renderTargets: number;
  readonly other: number;
  readonly totalDisposed: number;
}

export interface IVramAssetRegistry {
  register(moduleId: TransportModuleId, key: string, resource: IVramDisposable, kind?: VramResourceKind): void;
  unregister(key: string): void;
  disposeModule(moduleId: TransportModuleId): number;
  disposeAll(): number;
  getStats(): IVramRegistryStats;
}

interface ITrackedEntry {
  readonly moduleId: TransportModuleId;
  readonly kind: VramResourceKind;
  readonly resource: IVramDisposable;
}

function safeDispose(resource: IVramDisposable): void {
  try {
    resource.dispose();
  } catch {
    // Ignore redundant disposal errors
  }
}

export class CoreAssetRegistry implements IVramAssetRegistry {
  private readonly entries = new Map<string, ITrackedEntry>();
  private totalDisposed = 0;

  public register(
    moduleId: TransportModuleId,
    key: string,
    resource: IVramDisposable,
    kind: VramResourceKind = 'other',
  ): void {
    const existing = this.entries.get(key);
    if (existing && existing.resource !== resource) {
      safeDispose(existing.resource);
      this.totalDisposed += 1;
    }
    this.entries.set(key, { moduleId, kind, resource });
  }

  public unregister(key: string): void {
    this.entries.delete(key);
  }

  public disposeModule(moduleId: TransportModuleId): number {
    let disposed = 0;
    for (const [key, entry] of Array.from(this.entries.entries())) {
      if (entry.moduleId !== moduleId) continue;
      safeDispose(entry.resource);
      this.entries.delete(key);
      disposed += 1;
    }
    this.totalDisposed += disposed;
    return disposed;
  }

  public disposeAll(): number {
    let disposed = 0;
    for (const entry of this.entries.values()) {
      safeDispose(entry.resource);
      disposed += 1;
    }
    this.entries.clear();
    this.totalDisposed += disposed;
    return disposed;
  }

  public getStats(): IVramRegistryStats {
    let geometries = 0;
    let materials = 0;
    let textures = 0;
    let renderTargets = 0;
    let other = 0;
    for (const entry of this.entries.values()) {
      if (entry.kind === 'geometry') geometries += 1;
      else if (entry.kind === 'material') materials += 1;
      else if (entry.kind === 'texture') textures += 1;
      else if (entry.kind === 'renderTarget') renderTargets += 1;
      else other += 1;
    }
    return {
      trackedCount: this.entries.size,
      geometries,
      materials,
      textures,
      renderTargets,
      other,
      totalDisposed: this.totalDisposed,
    };
  }
}

export const coreAssetRegistry: IVramAssetRegistry = new CoreAssetRegistry();
