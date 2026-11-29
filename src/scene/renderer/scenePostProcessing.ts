import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { getGraphicsQualityPreset } from '../../domain/settingsService';
import type { CameraMode, GraphicsQualityId } from '../../domain/types';

export interface IScenePostProcessing {
  setQuality(quality: GraphicsQualityId, isSoftwareGl: boolean): void;
  setViewOpticalGrade(cameraMode: CameraMode, outdoorBlend: number): void;
  setPixelRatio(ratio: number): void;
  setSize(width: number, height: number): void;
  isActive(): boolean;
  render(): void;
  dispose(): void;
}

const CAB_FILM_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uVignetteDarkness: { value: 0.24 },
    uVignetteOffset: { value: 1.08 },
    uContrast: { value: 1.04 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uVignetteDarkness;
    uniform float uVignetteOffset;
    uniform float uContrast;
    varying vec2 vUv;
    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = (texel.rgb - 0.5) * uContrast + 0.5;
      vec2 centered = (vUv - 0.5) * vec2(uVignetteOffset, uVignetteOffset);
      float dist = dot(centered, centered);
      float vig = clamp(1.0 - dist * uVignetteDarkness, 0.45, 1.0);
      gl_FragColor = vec4(clamp(col * vig, 0.0, 1.0), texel.a);
    }
  `,
};

class MetroPostProcessingPipeline implements IScenePostProcessing {
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private readonly gradePass: ShaderPass;
  private enabled = false;

  public constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number,
  ) {
    this.composer = new EffectComposer(renderer);
    this.composer.setPixelRatio(renderer.getPixelRatio());
    this.composer.setSize(width, height);
    const renderPass = new RenderPass(scene, camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.37, 0.4, 0.85);
    const outputPass = new OutputPass();
    this.gradePass = new ShaderPass(CAB_FILM_GRADE_SHADER);
    this.composer.addPass(renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(outputPass);
    this.composer.addPass(this.gradePass);
  }

  public setQuality(quality: GraphicsQualityId, isSoftwareGl: boolean): void {
    const preset = getGraphicsQualityPreset(quality);
    this.enabled = !isSoftwareGl && preset.enableBloom;
    this.bloomPass.enabled = this.enabled;
    this.bloomPass.strength = preset.bloomStrength;
    this.bloomPass.threshold = 0.85;
    this.bloomPass.radius = 0.4;
    this.gradePass.enabled = this.enabled;
  }

  public setViewOpticalGrade(cameraMode: CameraMode, outdoorBlend: number): void {
    if (!this.enabled) return;
    const isCab = cameraMode === 'cab';
    const tunnelFactor = 1 - Math.max(0, Math.min(1, outdoorBlend));
    this.gradePass.uniforms.uVignetteDarkness.value = isCab ? 0.32 + tunnelFactor * 0.14 : 0.16;
    this.gradePass.uniforms.uVignetteOffset.value = isCab ? 1.12 : 1.02;
    this.gradePass.uniforms.uContrast.value = isCab ? 1.045 : 1.018;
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
    this.bloomPass.dispose();
    this.gradePass.dispose();
    this.composer.dispose();
  }
}

export function createScenePostProcessing(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
): IScenePostProcessing {
  return new MetroPostProcessingPipeline(renderer, scene, camera, width, height);
}
