import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {
  BLOOM_RADIUS,
  BLOOM_STRENGTH_ULTRA,
  BLOOM_THRESHOLD,
  resolvePostProcessingFeatures,
} from '../../domain/graphicsCalibration';
import { getGraphicsQualityPreset } from '../../domain/settingsService';
import type { CameraMode, GraphicsQualityId } from '../../domain/types';
import { CINEMATIC_COLOR_GRADE_SHADER } from './cinematicPostShaders';

export interface IScenePostProcessing {
  setQuality(quality: GraphicsQualityId, isSoftwareGl: boolean): void;
  setViewOpticalGrade(cameraMode: CameraMode, outdoorBlend: number): void;
  setPixelRatio(ratio: number): void;
  setSize(width: number, height: number): void;
  isActive(): boolean;
  render(): void;
  dispose(): void;
}

function createMultisampledComposerTarget(
  renderer: THREE.WebGLRenderer,
  width: number,
  height: number,
  isSoftwareGl: boolean,
): THREE.WebGLRenderTarget {
  const ratio = renderer.getPixelRatio();
  const pw = Math.max(1, Math.floor(width * ratio));
  const ph = Math.max(1, Math.floor(height * ratio));
  const samples = renderer.capabilities.isWebGL2 && !isSoftwareGl ? 4 : 0;
  return new THREE.WebGLRenderTarget(pw, ph, {
    type: THREE.HalfFloatType,
    samples,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
  });
}

function createConfiguredGtaoPass(
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
): GTAOPass {
  const pass = new GTAOPass(scene, camera, width, height);
  pass.output = GTAOPass.OUTPUT.Default;
  pass.blendIntensity = 0.52;
  pass.updateGtaoMaterial({
    radius: 0.42,
    distanceExponent: 1.8,
    thickness: 0.9,
    distanceFallOff: 0.85,
    scale: 1.0,
    samples: 10,
  });
  pass.enabled = false;
  return pass;
}

class MetroPostProcessingPipeline implements IScenePostProcessing {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly renderTarget: THREE.WebGLRenderTarget;
  private readonly composer: EffectComposer;
  private readonly gtaoPass: GTAOPass;
  private readonly bloomPass: UnrealBloomPass;
  private readonly smaaPass: SMAAPass;
  private readonly outputPass: OutputPass;
  private readonly gradePass: ShaderPass;
  private enabled = false;
  private chromaticAmount = 0;

  public constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number,
    isSoftwareGl: boolean,
  ) {
    const safeW = Math.max(1, width);
    const safeH = Math.max(1, height);
    this.renderer = renderer;
    this.renderTarget = createMultisampledComposerTarget(renderer, safeW, safeH, isSoftwareGl);
    this.composer = new EffectComposer(renderer, this.renderTarget);
    this.composer.setPixelRatio(renderer.getPixelRatio());
    this.composer.setSize(safeW, safeH);
    this.gtaoPass = createConfiguredGtaoPass(scene, camera, safeW, safeH);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(safeW, safeH), BLOOM_STRENGTH_ULTRA, BLOOM_RADIUS, BLOOM_THRESHOLD);
    this.smaaPass = new SMAAPass();
    this.smaaPass.setSize(Math.floor(safeW * renderer.getPixelRatio()), Math.floor(safeH * renderer.getPixelRatio()));
    this.outputPass = new OutputPass();
    this.gradePass = new ShaderPass(CINEMATIC_COLOR_GRADE_SHADER);
    this.mountPasses(scene, camera);
  }

  private mountPasses(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    this.composer.addPass(new RenderPass(scene, camera));
    this.composer.addPass(this.gtaoPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.smaaPass);
    this.composer.addPass(this.outputPass);
    this.composer.addPass(this.gradePass);
  }

  public setQuality(quality: GraphicsQualityId, isSoftwareGl: boolean): void {
    const preset = getGraphicsQualityPreset(quality);
    const flags = resolvePostProcessingFeatures(quality, isSoftwareGl, this.renderer.capabilities.isWebGL2);
    this.enabled = flags.useComposer;
    this.chromaticAmount = flags.chromaticAmount;
    this.gtaoPass.enabled = flags.enableGtao;
    this.bloomPass.enabled = flags.enableBloom;
    this.bloomPass.strength = preset.bloomStrength;
    this.bloomPass.threshold = BLOOM_THRESHOLD;
    this.bloomPass.radius = BLOOM_RADIUS;
    this.smaaPass.enabled = flags.enableSmaa;
    this.gradePass.enabled = flags.enableColorGrade;
    this.gradePass.uniforms.uChromatic.value = this.chromaticAmount;
  }

  public setViewOpticalGrade(cameraMode: CameraMode, outdoorBlend: number): void {
    if (!this.enabled) return;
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
    this.composer.setPixelRatio(ratio);
  }

  public setSize(width: number, height: number): void {
    const safeW = Math.max(1, width);
    const safeH = Math.max(1, height);
    this.composer.setSize(safeW, safeH);
    this.bloomPass.resolution.set(safeW, safeH);
  }

  public isActive(): boolean {
    return this.enabled;
  }

  public render(): void {
    this.composer.render();
  }

  public dispose(): void {
    this.gtaoPass.dispose();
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
  return new MetroPostProcessingPipeline(renderer, scene, camera, width, height, isSoftwareGl);
}
