import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

function createTransferSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 1024, 192);

    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(16, 20, 310, 152);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(698, 20, 310, 152);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('← M1 MŁOCINY / KABATY', 171, 108);
    ctx.fillText('M2 BEMOWO / BRÓDNO →', 853, 108);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 28px Inter, Arial, sans-serif';
    ctx.fillText('ŁĄCZNIK PIESZY M1 ↔ M2', 512, 82);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '24px Inter, Arial, sans-serif';
    ctx.fillText('STACJA ŚWIĘTOKRZYSKA • TRANSFER', 512, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildSwietokrzyskaTransferCorridor3D(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SwietokrzyskaTransferCorridorM1M2';

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.42,
    metalness: 0.18,
  });
  const archMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.5,
    metalness: 0.35,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.22,
    metalness: 0.88,
  });
  const accentStripMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.65,
    roughness: 0.3,
  });

  // Sculpted corridor deck extending from right platform edge at midpoint of Świętokrzyska
  const deckGeo = new RoundedBoxGeometry(5.6, 0.24, 6.4, 3, 0.04);
  const deck = new THREE.Mesh(deckGeo, floorMat);
  deck.position.set(7.1, 0.98, 0);
  group.add(deck);

  // Vaulted portal arches (Cylindrical/Torus segments - zero BoxGeometry)
  const portalGeo = new THREE.TorusGeometry(2.8, 0.18, 12, 28, Math.PI);
  for (let i = 0; i < 3; i++) {
    const portal = new THREE.Mesh(portalGeo, archMat);
    portal.rotation.y = Math.PI / 2;
    portal.position.set(4.8 + i * 2.1, 1.1, 0);
    group.add(portal);
  }

  // Sculpted Escalator banks leading to M1/M2 transfer level
  const handrailCurve = new THREE.LineCurve3(
    new THREE.Vector3(5.2, 1.15, -1.2),
    new THREE.Vector3(9.4, 2.75, -1.2)
  );
  const handrailGeo = new THREE.TubeGeometry(handrailCurve, 12, 0.055, 10, false);
  const leftHandrail = new THREE.Mesh(handrailGeo, chromeMat);
  const rightHandrail = new THREE.Mesh(handrailGeo, chromeMat);
  rightHandrail.position.z = 2.4;
  group.add(leftHandrail, rightHandrail);

  const stepGeo = new RoundedBoxGeometry(0.42, 0.14, 2.15, 2, 0.02);
  for (let s = 0; s < 9; s++) {
    const t = s / 8;
    const step = new THREE.Mesh(stepGeo, floorMat);
    step.position.set(5.35 + t * 3.9, 1.15 + t * 1.5, 0);
    group.add(step);
  }

  // Overhead Illuminated Transfer Sign (M1 <-> M2)
  const signTex = createTransferSignTexture();
  const signBoardGeo = new RoundedBoxGeometry(0.14, 0.72, 4.2, 3, 0.03);
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissive: 0xffffff,
    emissiveMap: signTex,
    emissiveIntensity: 0.42,
    roughness: 0.3,
  });
  const signBoard = new THREE.Mesh(signBoardGeo, signMat);
  signBoard.position.set(4.45, 3.45, 0);
  group.add(signBoard);

  // LED floor guidance strips
  const stripGeo = new RoundedBoxGeometry(4.8, 0.025, 0.12, 2, 0.01);
  const stripL = new THREE.Mesh(stripGeo, accentStripMat);
  stripL.position.set(6.8, 1.11, -1.85);
  const stripR = new THREE.Mesh(stripGeo, accentStripMat);
  stripR.position.set(6.8, 1.11, 1.85);
  group.add(stripL, stripR);

  return group;
}
