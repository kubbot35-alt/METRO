import * as THREE from 'three';

export interface ICinematicGradeUniforms {
  readonly tDiffuse: { value: THREE.Texture | null };
  readonly uVignetteDarkness: { value: number };
  readonly uVignetteOffset: { value: number };
  readonly uContrast: { value: number };
  readonly uBlackCrush: { value: number };
  readonly uSaturation: { value: number };
  readonly uChromatic: { value: number };
}

export const CINEMATIC_COLOR_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uVignetteDarkness: { value: 0.28 },
    uVignetteOffset: { value: 1.1 },
    uContrast: { value: 1.06 },
    uBlackCrush: { value: 0.018 },
    uSaturation: { value: 1.07 },
    uChromatic: { value: 0.0008 },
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
    uniform float uBlackCrush;
    uniform float uSaturation;
    uniform float uChromatic;
    varying vec2 vUv;

    vec3 applyFilmicSCurve(vec3 c, float contrast, float blackCrush) {
      vec3 lifted = max(c - vec3(blackCrush), 0.0) / max(1.0 - blackCrush, 0.001);
      vec3 curved = mix(lifted, lifted * lifted * (3.0 - 2.0 * lifted), 0.24);
      return clamp((curved - 0.5) * contrast + 0.5, 0.0, 1.0);
    }

    void main() {
      vec2 delta = vUv - 0.5;
      float edgeWeight = dot(delta, delta);
      vec2 chromaShift = delta * (edgeWeight * uChromatic * 4.0);
      float r = texture2D(tDiffuse, clamp(vUv + chromaShift, 0.001, 0.999)).r;
      vec4 centerSample = texture2D(tDiffuse, vUv);
      float b = texture2D(tDiffuse, clamp(vUv - chromaShift, 0.001, 0.999)).b;
      vec3 col = vec3(r, centerSample.g, b);

      col = applyFilmicSCurve(col, uContrast, uBlackCrush);
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);

      vec2 vigCoord = delta * vec2(uVignetteOffset, uVignetteOffset);
      float vig = clamp(1.0 - dot(vigCoord, vigCoord) * uVignetteDarkness, 0.42, 1.0);
      gl_FragColor = vec4(clamp(col * vig, 0.0, 1.0), centerSample.a);
    }
  `,
};
