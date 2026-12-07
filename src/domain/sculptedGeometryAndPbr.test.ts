import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  clampByte,
  fbmTileable2D,
  hashNoise2D,
  synthesizeSobelNormalBuffer,
  valueNoiseTileable2D,
} from './pbrNormalSynthesis';
import {
  buildArchedRoofProfile,
  buildErgonomicConsoleProfile,
  buildErgonomicSeatProfile,
  buildFlangedWheelLatheProfile,
  buildTunnelVaultProfile,
  buildVignolesRailProfile,
} from './sculptedProfiles';
import {
  createArchedRoofGeometry,
  createFlangedWheelsetGeometry,
  createMultiRibGangwayGeometry,
  createScharfenbergCouplerGeometry,
  createSculptedBogieFrameGeometry,
  safeMergeGeometries,
} from '../scene/shared/sculptedGeometryUtils';
import {
  createCurvedBenchLegGeometry,
  createCurvedStationBenchWoodGeometry,
  createErgonomicCabDeskGeometry,
  createErgonomicPassengerSeatGeometry,
  createOrganicSeatedPassengerGeometry,
  createOrganicStandingPassengerGeometry,
} from '../scene/shared/sculptedInteriorAndHumanGeo';

describe('pbrNormalSynthesis', () => {
  it('produces deterministic normalized noise in [0, 1] and wraps seamlessly at boundaries', () => {
    const a = hashNoise2D(17, 42, 7);
    const b = hashNoise2D(17, 42, 7);
    assert.equal(a, b);
    assert.ok(a >= 0 && a <= 1);

    const v0 = valueNoiseTileable2D(0, 0.35, 8, 8, 13);
    const v1 = valueNoiseTileable2D(1, 0.35, 8, 8, 13);
    assert.ok(Math.abs(v0 - v1) < 1e-6, 'Tileable noise must match at u=0 and u=1');

    const fbm0 = fbmTileable2D(0.2, 0, 6, 4, 29);
    const fbm1 = fbmTileable2D(0.2, 1, 6, 4, 29);
    assert.ok(Math.abs(fbm0 - fbm1) < 1e-6, 'Tileable fBm must match at v=0 and v=1');
    assert.equal(clampByte(-12), 0);
    assert.equal(clampByte(300), 255);
  });

  it('outputs flat tangent normal (128, 128, 255, 255) for a constant heightfield', () => {
    const w = 16;
    const h = 16;
    const flat = new Float32Array(w * h).fill(0.5);
    const buf = synthesizeSobelNormalBuffer(flat, w, h, 3.0);
    assert.equal(buf.length, w * h * 4);
    for (let i = 0; i < buf.length; i += 4) {
      assert.equal(buf[i], 128);
      assert.equal(buf[i + 1], 128);
      assert.equal(buf[i + 2], 255);
      assert.equal(buf[i + 3], 255);
    }
  });

  it('tilts tangent-space normal along X/Y slope with unit length and wraps periodically', () => {
    const w = 32;
    const h = 32;
    const wave = new Float32Array(w * h);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        wave[y * w + x] = 0.5 + 0.4 * Math.sin((x / w) * Math.PI * 2);
      }
    }
    const buf = synthesizeSobelNormalBuffer(wave, w, h, 2.5);
    let sawLeftTilt = false;
    let sawRightTilt = false;
    for (let i = 0; i < buf.length; i += 4) {
      const nx = (buf[i] / 255) * 2 - 1;
      const ny = (buf[i + 1] / 255) * 2 - 1;
      const nz = (buf[i + 2] / 255) * 2 - 1;
      const len = Math.hypot(nx, ny, nz);
      assert.ok(Math.abs(len - 1) < 0.03, `Normal length should be ~1, got ${len}`);
      assert.ok(nz > 0, 'Tangent-space normal Z must point outward');
      if (nx < -0.15) sawLeftTilt = true;
      if (nx > 0.15) sawRightTilt = true;
    }
    assert.ok(sawLeftTilt && sawRightTilt, 'Sine wave heightfield must tilt normals both left and right');
  });
});

describe('sculptedProfiles', () => {
  it('builds a symmetric 28-segment circular TBM tunnel vault reaching 5.46m crown', () => {
    const profile = buildTunnelVaultProfile(28);
    assert.equal(profile.length, 33);
    let maxCrown = -Infinity;
    for (let i = 1; i < profile.length; i += 1) {
      assert.ok(profile[i].v > profile[i - 1].v, 'UV v must strictly increase around the vault');
    }
    for (let i = 0; i < profile.length; i += 1) {
      maxCrown = Math.max(maxCrown, profile[i].y);
      const mirror = profile[profile.length - 1 - i];
      assert.ok(Math.abs(profile[i].nx + mirror.nx) < 1e-6, 'Vault nx must be symmetric');
      assert.ok(Math.abs(profile[i].y - mirror.y) < 1e-6, 'Vault y must be symmetric');
    }
    assert.ok(Math.abs(maxCrown - 5.46) < 0.01, `Crown height expected ~5.46m, got ${maxCrown}`);
  });

  it('builds a 14-vertex Vignoles I-beam rail profile with recessed web and wide foot', () => {
    const rail = buildVignolesRailProfile();
    assert.equal(rail.length, 14);
    const headWidth = Math.abs(rail[3].x - rail[0].x);
    const webWidth = Math.abs(rail[6].x - rail[13].x);
    const footWidth = Math.abs(rail[9].x - rail[10].x);
    assert.ok(webWidth < headWidth, 'Rail web must be narrower than running head');
    assert.ok(headWidth < footWidth, 'Rail foot must be wider than running head');
  });

  it('builds valid arched roof, flanged wheel, ergonomic seat, and cab console profiles', () => {
    const roof = buildArchedRoofProfile(1.36, 0.14, 0.22, 16);
    assert.equal(roof.length, 34);

    const wheel = buildFlangedWheelLatheProfile(0.425);
    const maxRadius = Math.max(...wheel.map((p) => p.x));
    assert.ok(maxRadius > 0.45, 'Wheel profile must include raised inner flange lip');

    const seat = buildErgonomicSeatProfile();
    assert.ok(seat.length >= 10);
    assert.ok(Math.max(...seat.map((p) => p.y)) > 0.5, 'Seat profile must include backrest');

    const consoleProfile = buildErgonomicConsoleProfile();
    assert.ok(consoleProfile.length >= 8);
  });
});

describe('sculpted Three.js geometry builders', () => {
  it('merges heterogeneous BufferGeometries cleanly with valid positions, normals, and UVs', () => {
    const merged = safeMergeGeometries([
      new THREE.CylinderGeometry(0.1, 0.1, 1, 12),
      new THREE.SphereGeometry(0.15, 12, 8),
    ]);
    const pos = merged.getAttribute('position');
    const norm = merged.getAttribute('normal');
    const uv = merged.getAttribute('uv');
    assert.ok(pos && pos.count > 100);
    assert.ok(norm && norm.count === pos.count);
    assert.ok(uv && uv.count === pos.count);
    merged.dispose();
  });

  it('constructs train, bogie, coupler, gangway, furniture, and organic human geometries cleanly', () => {
    const builders = [
      () => createArchedRoofGeometry(2.72, 18.0),
      () => createFlangedWheelsetGeometry(0.425),
      () => createSculptedBogieFrameGeometry(),
      () => createScharfenbergCouplerGeometry(1),
      () => createMultiRibGangwayGeometry(),
      () => createErgonomicPassengerSeatGeometry(2.4),
      () => createErgonomicCabDeskGeometry(2.15),
      () => createCurvedStationBenchWoodGeometry(2.5),
      () => createCurvedBenchLegGeometry(),
    ];
    for (const build of builders) {
      const geo = build();
      const pos = geo.getAttribute('position');
      const norm = geo.getAttribute('normal');
      assert.ok(pos && pos.count > 24, 'Sculpted geometry must have non-trivial vertex count');
      assert.ok(norm && norm.count === pos.count, 'Sculpted geometry must have matching normals');
      geo.dispose();
    }

    for (const humanGeo of [
      createOrganicSeatedPassengerGeometry(),
      createOrganicStandingPassengerGeometry(),
    ]) {
      const pos = humanGeo.getAttribute('position');
      const col = humanGeo.getAttribute('color');
      assert.ok(pos && pos.count > 200);
      assert.ok(col && col.count === pos.count, 'Organic passenger silhouettes must carry vertex colors');
      humanGeo.dispose();
    }
  });
});
