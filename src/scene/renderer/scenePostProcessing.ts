import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import type { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {
  resolvePostProcessingFeatures,
  type IPostProcessingOverrides,
} from '../../domain/graphicsCalibration';
import {
  NEXT_GEN_BLOOM_RADIUS,
  NEXT_GEN_BLOOM_THRESHOLD,
} from '../../domain/nextGenGraphicsProfile';
import { resolveSafeComposerPixelRatio } from '../../domain/postProcessingSafety';
import { getGraphicsQualityPreset } from '../../domain/settingsService';
import type { CameraMode, GraphicsQualityId } from '../../domain/types';
import { CINEMATIC_COLOR_GRADE_SHADER } from './cinematicPostShaders';
import { createSafeComposerTarget, tryCreateConfiguredGtaoPass } from './scenePostProcessingFactory';

export interface IScenePostProcessing {
  setQuality(quality: GraphicsQualityId, isSoftwareGl: boolean, overrides?: IPostProcessingOverrides): void;
  setViewOpticalGrade(cameraMode: CameraMode, outdoorBlend: number): void;
  setPixelRatio(ratio: number): void;
  setSize(width: number, height: number): void;
  isActive(): boolean;
  render(): void;
  dispose(): void;
}

class NoopPostProcessing implements IScenePostProcessing {
  public setQuality(): void {}
  public setViewOpticalGrade(): void {}
  public setPixelRatio(): void {}
  public setSize(): void {}
  public isActive(): boolean { return false; }
  public render(): void {}
  public dispose(): void {}
}

class MetroPostProcessingPipeline implements IScenePostProcessing {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderTarget: THREE.WebGLRenderTarget;
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private readonly smaaPass: SMAAPass;
  private readonly outputPass: OutputPass;
  private readonly gradePass: ShaderPass;
  private gtaoPass: GTAOPass | null = null;
  private readonly supportsHalfFloat: boolean;
  private enabled = false;
  private faulted = false;
  private isSoftwareGl: boolean;
  private cssWidth: number;
  private cssHeight: number;
  private chromaticAmount = 0;

  public constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number,
    isSoftwareGl: boolean,
  ) {
    this.cssWidth = Math.max(1, width);
    this.cssHeight = Math.max(1, height);
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.isSoftwareGl = isSoftwareGl;
    const { target, config } = createSafeComposerTarget(renderer, this.cssWidth, this.cssHeight, isSoftwareGl);
    this.supportsHalfFloat = config.useHalfFloat;
    this.renderTarget = target;
    this.composer = new EffectComposer(renderer, this.renderTarget);
    this.composer.setPixelRatio(config.composerPixelRatio);
    this.composer.setSize(this.cssWidth, this.cssHeight);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(this.cssWidth, this.cssHeight), 0.12, NEXT_GEN_BLOOM_RADIUS, NEXT_GEN_BLOOM_THRESHOLD);
    this.smaaPass = new SMAAPass();
    this.smaaPass.setSize(config.width, config.height);
    this.outputPass = new OutputPass();
    this.gradePass = new ShaderPass(CINEMATIC_COLOR_GRADE_SHADER);
    this.mountBasePasses();
  }

  private mountBasePasses(): void {
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.smaaPass);
    this.composer.addPass(this.outputPass);
    this.composer.addPass(this.gradePass);
  }

  private ensureGtaoPass(shouldEnable: boolean): void {
    if (!shouldEnable || !this.supportsHalfFloat) {
      if (this.gtaoPass) this.gtaoPass.enabled = false;
      return;
    }
    if (!this.gtaoPass) {
      this.gtaoPass = tryCreateConfiguredGtaoPass(this.scene, this.camera, this.cssWidth, this.cssHeight);
      if (this.gtaoPass) this.composer.insertPass(this.gtaoPass, 1);
    }
    if (this.gtaoPass) this.gtaoPass.enabled = true;
  }

  public setQuality(quality: GraphicsQualityId, isSoftwareGl: boolean, overrides?: IPostProcessingOverrides): void {
    this.isSoftwareGl = isSoftwareGl;
    if (this.faulted) return;
    const preset = getGraphicsQualityPreset(quality);
    const flags = resolvePostProcessingFeatures(quality, isSoftwareGl, this.renderer.capabilities.isWebGL2, overrides);
    this.enabled = flags.useComposer;
    this.chromaticAmount = flags.chromaticAmount;
    this.ensureGtaoPass(flags.enableGtao);
    this.bloomPass.enabled = flags.enableBloom && this.supportsHalfFloat;
    this.bloomPass.strength = preset.bloomStrength;
    this.bloomPass.threshold = NEXT_GEN_BLOOM_THRESHOLD;
    this.bloomPass.radius = NEXT_GEN_BLOOM_RADIUS;
    this.smaaPass.enabled = flags.enableSmaa;
    this.gradePass.enabled = flags.enableColorGrade;
    this.gradePass.uniforms.uChromatic.value = this.chromaticAmount;
  }

  public setViewOpticalGrade(cameraMode: CameraMode, outdoorBlend: number): void {
    if (!this.enabled || this.faulted) return;
    const isCab = cameraMode === 'cab';
    const tunnelFactor = 1 - Math.max(0, Math.min(1, outdoorBlend));
    this.gradePass.uniforms.uVignetteDarkness.value = isCab ? 0.30 + tunnelFactor * 0.14 : 0.14;
    this.gradePass.uniforms.uVignetteOffset.value = isCab ? 1.12 : 1.02;
    this.gradePass.uniforms.uContrast.value = isCab ? 1.06 + tunnelFactor * 0.03 : 1.03;
    this.gradePass.uniforms.uBlackCrush.value = 0.012 + tunnelFactor * 0.014;
    this.gradePass.uniforms.uSaturation.value = 1.06 + tunnelFactor * 0.03;
    this.gradePass.uniforms.uChromatic.value = isCab ? this.chromaticAmount : this.chromaticAmount * 0.5;
  }

  public setPixelRatio(ratio: number): void {
    if (this.faulted) return;
    this.composer.setPixelRatio(resolveSafeComposerPixelRatio(ratio, this.isSoftwareGl));
  }

  public setSize(width: number, height: number): void {
    this.cssWidth = Math.max(1, width);
    this.cssHeight = Math.max(1, height);
    if (this.faulted) return;
    this.composer.setSize(this.cssWidth, this.cssHeight);
    this.bloomPass.resolution.set(this.cssWidth, this.cssHeight);
  }

  public isActive(): boolean {
    return this.enabled && !this.faulted;
  }

  public render(): void {
    if (!this.isActive()) return;
    try {
      this.composer.render();
    } catch {
      this.faulted = true;
      this.enabled = false;
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose(): void {
    this.gtaoPass?.dispose();
    this.bloomPass.dispose();
    this.smaaPass.dispose();
    this.outputPass.dispose();
    this.gradePass.dispose();
    this.composer.dispose();
    this.renderTarget.dispose();
  }
}

export function createScenePostProcessing(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  isSoftwareGl = false,
): IScenePostProcessing {
  try {
    return new MetroPostProcessingPipeline(renderer, scene, camera, width, height, isSoftwareGl);
  } catch {
    return new NoopPostProcessing();
  }
}
