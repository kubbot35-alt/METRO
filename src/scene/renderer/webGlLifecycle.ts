import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CAMERA_FAR_PLANE_M,
  CAMERA_NEAR_PLANE_M,
  computeExposureMultiplier,
  resolveEffectivePixelRatio,
} from '../../domain/graphicsCalibration';
import { applyShadowMapQuality } from '../../core/graphics/nextGenPostProcessing';
import { getGraphicsQualityPreset } from '../../domain/settingsService';
import type { IGameSettings } from '../../domain/types';
import type { ISceneRendererContext } from './rendererContext';

export function detectSoftwareWebGl(): boolean {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export function createMetroScene(): THREE.Scene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x06080d);
  scene.fog = new THREE.FogExp2(0x06080d, 0.0096);
  return scene;
}

export function createMetroWebGlRenderer(width: number, height: number, isSoftwareGl: boolean): THREE.WebGLRenderer {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, powerPreference: 'high-performance', preserveDrawingBuffer: isSoftwareGl });
  } catch {
    renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'default', preserveDrawingBuffer: isSoftwareGl });
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.72;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.max(1, Math.min(window.devicePixelRatio || 1, 1.5)));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  return renderer;
}

export function attachWebGlContextListeners(
  ctx: ISceneRendererContext,
  onRestored: () => void,
): void {
  ctx.detachContextListeners?.();
  const canvas = ctx.renderer?.domElement;
  if (!canvas) return;
  const handleLost = (event: Event): void => {
    event.preventDefault();
    ctx.contextLost = true;
  };
  const handleRestored = (): void => {
    ctx.contextLost = false;
    if (ctx.renderer && ctx.scene) {
      setupSceneEnvironment(ctx, ctx.renderer, ctx.scene);
      applyGraphicsQualityToRenderer(ctx, ctx.settings);
      ctx.liveMirrorSystem?.markDirty();
      onRestored();
    }
  };
  canvas.addEventListener('webglcontextlost', handleLost, false);
  canvas.addEventListener('webglcontextrestored', handleRestored, false);
  ctx.detachContextListeners = () => {
    canvas.removeEventListener('webglcontextlost', handleLost, false);
    canvas.removeEventListener('webglcontextrestored', handleRestored, false);
  };
}

export function setupSceneEnvironment(
  ctx: ISceneRendererContext,
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
): void {
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    ctx.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = ctx.enableIbl ? ctx.envTexture : null;
    scene.environmentIntensity = ctx.enableIbl ? 0.36 : 0;
    pmrem.dispose();
  } catch {
    ctx.envTexture = null;
    scene.environment = null;
    scene.environmentIntensity = 0;
  }
}

export function syncViewportDimensions(ctx: ISceneRendererContext, container: HTMLElement): void {
  if (!ctx.renderer || !ctx.camera) return;
  const preset = getGraphicsQualityPreset(ctx.settings.graphicsQuality);
  const ratio = resolveEffectivePixelRatio(
    ctx.settings.resolutionScale,
    preset.pixelRatioCap,
    typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
    ctx.isSoftwareGl,
  );
  const w = Math.max(container.clientWidth, 1);
  const h = Math.max(container.clientHeight, 1);
  ctx.camera.aspect = w / h;
  ctx.camera.near = CAMERA_NEAR_PLANE_M;
  ctx.camera.far = CAMERA_FAR_PLANE_M;
  ctx.camera.updateProjectionMatrix();
  ctx.renderer.setPixelRatio(ratio);
  ctx.renderer.setSize(w, h);
  ctx.postProcessing?.setPixelRatio(ratio);
  ctx.postProcessing?.setSize(w, h);
}

export function applyGraphicsQualityToRenderer(ctx: ISceneRendererContext, settings: IGameSettings): void {
  const preset = getGraphicsQualityPreset(settings.graphicsQuality);
  ctx.passengerDensity = preset.passengerDensity;
  ctx.fogDensityScale = preset.id === 'low' ? 1.24 : preset.id === 'medium' ? 1.08 : 0.96;
  ctx.enableIbl = preset.enableIbl;
  ctx.rainRig?.setDensity(preset.rainDensity);
  ctx.tunnelEffectsRig?.setQuality(settings.graphicsQuality);
  ctx.nightCrewRig?.setQuality(settings.graphicsQuality);
  ctx.cabRig?.setOpticalQuality(preset.enableWindshieldOptics);
  if (ctx.scene) {
    ctx.scene.environment = preset.enableIbl ? ctx.envTexture : null;
    if (!preset.enableIbl) ctx.scene.environmentIntensity = 0;
  }
  applyShadowMapQuality(ctx.sunLight, ctx.renderer, settings.graphicsQuality, ctx.isSoftwareGl);
  if (ctx.renderer) {
    ctx.renderer.toneMappingExposure = ctx.currentExposure * computeExposureMultiplier(settings.exposurePercent);
  }
  if (ctx.container) {
    syncViewportDimensions(ctx, ctx.container);
  }
  ctx.postProcessing?.setQuality(settings.graphicsQuality, ctx.isSoftwareGl, {
    bloomEnabled: settings.bloomEnabled,
    aoEnabled: settings.aoEnabled,
  });
}

export function attachCanvasResizeObserver(
  ctx: ISceneRendererContext,
  container: HTMLElement,
  onResized?: () => void,
): void {
  ctx.detachResizeListeners?.();
  const handleViewportChange = (): void => {
    syncViewportDimensions(ctx, container);
    onResized?.();
  };
  ctx.resizeObserver = new ResizeObserver(handleViewportChange);
  ctx.resizeObserver.observe(container);
  window.addEventListener('resize', handleViewportChange);
  window.addEventListener('orientationchange', handleViewportChange);
  document.addEventListener('fullscreenchange', handleViewportChange);
  ctx.detachResizeListeners = () => {
    ctx.resizeObserver?.disconnect();
    ctx.resizeObserver = null;
    window.removeEventListener('resize', handleViewportChange);
    window.removeEventListener('orientationchange', handleViewportChange);
    document.removeEventListener('fullscreenchange', handleViewportChange);
  };
}

export function scheduleSoftwareGlFrame(renderer: THREE.WebGLRenderer, callback: () => void): number {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  let timerId = 0;
  const poll = (): void => {
    const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
    if (status === gl.UNSIGNALED) {
      timerId = window.setTimeout(poll, 5);
      return;
    }
    if (sync) gl.deleteSync(sync);
    timerId = window.setTimeout(callback, 220);
  };
  timerId = window.setTimeout(poll, 5);
  return timerId;
}
