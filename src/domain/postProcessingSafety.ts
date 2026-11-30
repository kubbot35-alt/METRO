export interface IComposerCapabilityHints {
  readonly isWebGl2: boolean;
  readonly isSoftwareGl: boolean;
  readonly maxSamples: number;
  readonly supportsHalfFloatRenderTarget: boolean;
  readonly maxRenderbufferSize: number;
}

export interface ISafeComposerTargetConfig {
  readonly width: number;
  readonly height: number;
  readonly samples: number;
  readonly useHalfFloat: boolean;
  readonly composerPixelRatio: number;
}

const MAX_COMPOSER_PIXEL_RATIO = 2;
const MAX_COMPOSER_EDGE_PX = 3840;
const TARGET_MSAA_SAMPLES = 4;

export function resolveSafeMsaaSamples(
  isWebGl2: boolean,
  isSoftwareGl: boolean,
  maxSamples: number,
): number {
  if (!isWebGl2 || isSoftwareGl) return 0;
  const hwMax = Number.isFinite(maxSamples) ? Math.max(0, Math.floor(maxSamples)) : 0;
  return Math.min(TARGET_MSAA_SAMPLES, hwMax);
}

export function resolveSafeComposerPixelRatio(deviceRatio: number, isSoftwareGl: boolean): number {
  if (isSoftwareGl) return 1;
  const safe = Number.isFinite(deviceRatio) && deviceRatio > 0 ? deviceRatio : 1;
  return Math.max(0.75, Math.min(MAX_COMPOSER_PIXEL_RATIO, safe));
}

export function resolveSafeComposerTargetConfig(
  cssWidth: number,
  cssHeight: number,
  deviceRatio: number,
  caps: IComposerCapabilityHints,
): ISafeComposerTargetConfig {
  const composerPixelRatio = resolveSafeComposerPixelRatio(deviceRatio, caps.isSoftwareGl);
  const maxEdge = Math.max(256, Math.min(MAX_COMPOSER_EDGE_PX, caps.maxRenderbufferSize || MAX_COMPOSER_EDGE_PX));
  const rawW = Math.max(1, Math.floor(Math.max(1, cssWidth) * composerPixelRatio));
  const rawH = Math.max(1, Math.floor(Math.max(1, cssHeight) * composerPixelRatio));
  const downscale = Math.max(rawW / maxEdge, rawH / maxEdge, 1);
  return {
    width: Math.max(1, Math.floor(rawW / downscale)),
    height: Math.max(1, Math.floor(rawH / downscale)),
    samples: resolveSafeMsaaSamples(caps.isWebGl2, caps.isSoftwareGl, caps.maxSamples),
    useHalfFloat: caps.isWebGl2 && caps.supportsHalfFloatRenderTarget,
    composerPixelRatio: composerPixelRatio / downscale,
  };
}
