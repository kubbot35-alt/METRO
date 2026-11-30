import * as THREE from 'three';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import {
  resolveSafeComposerTargetConfig,
  type IComposerCapabilityHints,
  type ISafeComposerTargetConfig,
} from '../../domain/postProcessingSafety';

export interface IRendererCapabilityProbe {
  probe(renderer: THREE.WebGLRenderer, isSoftwareGl: boolean): IComposerCapabilityHints;
}

export class WebGlComposerCapabilityProbe implements IRendererCapabilityProbe {
  public probe(renderer: THREE.WebGLRenderer, isSoftwareGl: boolean): IComposerCapabilityHints {
    const gl = renderer.getContext();
    const isWebGl2 = renderer.capabilities.isWebGL2;
    const maxSamples = typeof renderer.capabilities.maxSamples === 'number' ? renderer.capabilities.maxSamples : 0;
    const supportsHalfFloatRenderTarget = isWebGl2
      && Boolean(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    const maxRenderbufferSize = Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)) || 4096;
    return { isWebGl2, isSoftwareGl, maxSamples, supportsHalfFloatRenderTarget, maxRenderbufferSize };
  }
}

export function createSafeComposerTarget(
  renderer: THREE.WebGLRenderer,
  cssWidth: number,
  cssHeight: number,
  isSoftwareGl: boolean,
  probe: IRendererCapabilityProbe = new WebGlComposerCapabilityProbe(),
): { readonly target: THREE.WebGLRenderTarget; readonly config: ISafeComposerTargetConfig } {
  const caps = probe.probe(renderer, isSoftwareGl);
  const config = resolveSafeComposerTargetConfig(cssWidth, cssHeight, renderer.getPixelRatio(), caps);
  const target = new THREE.WebGLRenderTarget(config.width, config.height, {
    type: config.useHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
    samples: config.samples,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
  });
  return { target, config };
}

export function tryCreateConfiguredGtaoPass(
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
): GTAOPass | null {
  try {
    const pass = new GTAOPass(scene, camera, Math.max(1, width), Math.max(1, height));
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
    pass.enabled = true;
    return pass;
  } catch {
    return null;
  }
}
