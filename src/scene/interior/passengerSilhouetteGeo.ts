import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function applyVertexColor(geo: THREE.BufferGeometry, r: number, g: number, b: number): THREE.BufferGeometry {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
  if (nonIndexed !== geo) geo.dispose();
  const count = nonIndexed.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return nonIndexed;
}

export function createSeatedSilhouetteGeometry(): THREE.BufferGeometry {
  const legs = applyVertexColor(new THREE.BoxGeometry(0.28, 0.36, 0.24), 0.16, 0.2, 0.28);
  legs.translate(0, 0.32, 0.12);
  const torso = applyVertexColor(new THREE.CylinderGeometry(0.15, 0.19, 0.56, 7), 1.0, 1.0, 1.0);
  torso.translate(0, 0.72, 0);
  const head = applyVertexColor(new THREE.SphereGeometry(0.125, 8, 7), 0.9, 0.76, 0.64);
  head.translate(0, 1.12, 0.01);
  const merged = mergeGeometries([legs, torso, head], false) ?? torso;
  legs.dispose();
  torso.dispose();
  head.dispose();
  return merged;
}

export function createStandingSilhouetteGeometry(): THREE.BufferGeometry {
  const legs = applyVertexColor(new THREE.BoxGeometry(0.24, 0.76, 0.18), 0.16, 0.2, 0.28);
  legs.translate(0, 0.38, 0);
  const torso = applyVertexColor(new THREE.CylinderGeometry(0.16, 0.2, 0.66, 7), 1.0, 1.0, 1.0);
  torso.translate(0, 1.07, 0);
  const head = applyVertexColor(new THREE.SphereGeometry(0.128, 8, 7), 0.9, 0.76, 0.64);
  head.translate(0, 1.54, 0);
  const merged = mergeGeometries([legs, torso, head], false) ?? torso;
  legs.dispose();
  torso.dispose();
  head.dispose();
  return merged;
}
