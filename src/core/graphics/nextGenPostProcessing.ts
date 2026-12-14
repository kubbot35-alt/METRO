import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import type { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { IPostProcessingOverrides } from '../../domain/graphicsCalibration';
import {
  NEXT_GEN_BLOOM_RADIUS,
  NEXT_GEN_BLOOM_THRESHOLD,
  resolveNextGenGraphicsProfile,
  resolveShadowMapSize,
  type IGraphicsPipelineController,
} from '../../domain/nextGenGraphicsProfile';
import { resolveSafeComposerPixelRatio } from '../../domain/postProcessingSafety';
import type { GraphicsQualityId } from '../../domain/types';
import {
  createSafeComposerTarget,
  tryCreateConfiguredGtaoPass,
} from '../../scene/renderer/scenePostProcessingFactory';

export type PostProcessingMode = 'surface' | 'tunnel';

class UnifiedNextGenPostPipeline implements IGraphicsPipelineController {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderTarget: THREE.WebGLRenderTarget;
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private readonly smaaPass: SMAAPass;
  private readonly outputPass: OutputPass;
  private gtaoPass: GTAOPass | null = null;
  private readonly supportsHalfFloat: boolean;
  private readonly isSoftwareGl: boolean;
  private readonly mode: PostProcessingMode;
  private cssWidth: number;
  private cssHeight: number;
  private active = false;
  private faulted = false;

  public constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number,
    isSoftwareGl: boolean,
    mode: PostProcessingMode,
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.isSoftwareGl = isSoftwareGl;
    this.mode = mode;
    this.cssWidth = Math.max(1, width);
    this.cssHeight = Math.max(1, height);

    const { target, config } = createSafeComposerTarget(renderer, this.cssWidth, this.cssHeight, isSoftwareGl);
    this.supportsHalfFloat = config.useHalfFloat;
    this.renderTarget = target;
    this.composer = new EffectComposer(renderer, this.renderTarget);
    this.composer.setPixelRatio(config.composerPixelRatio);
    this.composer.setSize(this.cssWidth, this.cssHeight);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.cssWidth, this.cssHeight),
      0.14,
      NEXT_GEN_BLOOM_RADIUS,
      NEXT_GEN_BLOOM_THRESHOLD,
    );
    this.smaaPass = new SMAAPass();
    this.smaaPass.setSize(config.width, config.height);
    this.outputPass = new OutputPass();

    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.smaaPass);
    this.composer.addPass(this.outputPass);
  }

  public applyProfile(quality: GraphicsQualityId, overrides?: IPostProcessingOverrides): void {
    if (this.faulted) return;
    const profile = resolveNextGenGraphicsProfile(
      quality,
      this.isSoftwareGl,
      this.renderer.capabilities.isWebGL2,
      this.renderer.capabilities.getMaxAnisotropy(),
      overrides,
    );
    const flags = profile.postProcessing;
    this.active = flags.useComposer;
    this.syncGtaoPass(flags.enableGtao);
    this.bloomPass.enabled = flags.enableBloom && this.supportsHalfFloat;
    this.bloomPass.strength =
      this.mode === 'tunnel' ? profile.bloomStrengthTunnel : profile.bloomStrengthSurface;
    this.bloomPass.threshold = profile.bloomThreshold;
    this.bloomPass.radius = profile.bloomRadius;
    this.smaaPass.enabled = flags.enableSmaa;
  }

  public setSize(width: number, height: number): void {
    this.cssWidth = Math.max(1, width);
    this.cssHeight = Math.max(1, height);
    if (this.faulted) return;
    this.composer.setSize(this.cssWidth, this.cssHeight);
    this.bloomPass.resolution.set(this.cssWidth, this.cssHeight);
  }

  public setPixelRatio(ratio: number): void {
    if (this.faulted) return;
    this.composer.setPixelRatio(resolveSafeComposerPixelRatio(ratio, this.isSoftwareGl));
  }

  public isComposerActive(): boolean {
    return this.active && !this.faulted;
  }

  public render(): void {
    if (!this.isComposerActive()) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    try {
      this.composer.render();
    } catch {
      this.faulted = true;
      this.active = false;
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose(): void {
    this.gtaoPass?.dispose();
    this.bloomPass.dispose();
    this.smaaPass.dispose();
    this.outputPass.dispose();
    this.composer.dispose();
    this.renderTarget.dispose();
  }

  private syncGtaoPass(enableGtao: boolean): void {
    if (!enableGtao || !this.supportsHalfFloat) {
      if (this.gtaoPass) this.gtaoPass.enabled = false;
      return;
    }
    if (!this.gtaoPass) {
      this.gtaoPass = tryCreateConfiguredGtaoPass(this.scene, this.camera, this.cssWidth, this.cssHeight);
      if (this.gtaoPass) this.composer.insertPass(this.gtaoPass, 1);
    }
    if (this.gtaoPass) this.gtaoPass.enabled = true;
  }
}

class DirectFallbackPipeline implements IGraphicsPipelineController {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;

  public constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
  }

  public applyProfile(): void {}
  public setSize(): void {}
  public setPixelRatio(): void {}
  public isComposerActive(): boolean { return false; }
  public render(): void { this.renderer.render(this.scene, this.camera); }
  public dispose(): void {}
}

export function createNextGenPostProcessingPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  isSoftwareGl: boolean,
  mode: PostProcessingMode = 'surface',
): IGraphicsPipelineController {
  if (isSoftwareGl) {
    return new DirectFallbackPipeline(renderer, scene, camera);
  }
  try {
    return new UnifiedNextGenPostPipeline(renderer, scene, camera, width, height, isSoftwareGl, mode);
  } catch {
    return new DirectFallbackPipeline(renderer, scene, camera);
  }
}

/**
 * Dynamically configures PCFSoftShadowMap and quality-scaled shadow map resolution
 * (0 / 1024 / 2048 / 4096) cleanly disposing stale shadow render targets.
 */
export function applyShadowMapQuality(
  sunLight: THREE.DirectionalLight | null,
  renderer: THREE.WebGLRenderer | null,
  quality: GraphicsQualityId,
  isSoftwareGl: boolean,
): void {
  const size = resolveShadowMapSize(quality, isSoftwareGl);
  const enabled = size > 0;
  if (renderer) {
    renderer.shadowMap.enabled = enabled;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.needsUpdate = enabled;
  }
  if (!sunLight) return;
  sunLight.castShadow = enabled;
  if (enabled && (sunLight.shadow.mapSize.width !== size || sunLight.shadow.mapSize.height !== size)) {
    sunLight.shadow.mapSize.set(size, size);
    if (sunLight.shadow.map) {
      sunLight.shadow.map.dispose();
      sunLight.shadow.map = null;
    }
    sunLight.shadow.needsUpdate = true;
  }
}
