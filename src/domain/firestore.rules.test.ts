import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { resolveFirebaseClientConfig } from '../core/firebase/firebaseConfigResolver';
import {
  buildCloudDriverProfilePayload,
  buildCloudLeaderboardPayload,
  buildCloudShiftRunPayload,
  computeProfileSyncFingerprint,
  isValidFirestoreId,
} from '../core/firebase/wtpFirestorePayloads';
import { HubSaveManager } from '../core/storage/saveManager';

class MemoryStorage {
  private readonly store = new Map<string, string>();
  public getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  public setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
  public removeItem(key: string): void {
    this.store.delete(key);
  }
}

test('resolveFirebaseClientConfig reads strictly from secrets env and protects named Firestore database', () => {
  const empty = resolveFirebaseClientConfig({});
  assert.equal(empty.isConfigured, false);
  assert.equal(empty.source, 'unconfigured');

  const fullEnv = resolveFirebaseClientConfig({
    apiKey: 'env-key',
    authDomain: 'custom.firebaseapp.com',
    projectId: 'custom-proj',
    storageBucket: 'custom.firebasestorage.app',
    messagingSenderId: '99999',
    appId: '1:99999:web:abc',
    firestoreDatabaseId: '(default)',
  });
  assert.equal(fullEnv.isConfigured, true);
  assert.equal(fullEnv.source, 'secrets_env');
  assert.equal(fullEnv.config.firestoreDatabaseId, '(default)');

  // Provisioned project with '(default)' in secrets maps to its named Firestore database
  const provisionedDefault = resolveFirebaseClientConfig({
    apiKey: 'env-key',
    projectId: 'gen-lang-client-0373945504',
    appId: '1:635529106013:web:abc',
    firestoreDatabaseId: '(default)',
  });
  assert.equal(provisionedDefault.isConfigured, true);
  assert.equal(
    provisionedDefault.config.firestoreDatabaseId,
    'ai-studio-metrom1symulator-9751f3d3-0a8e-42a6-8b25-1398cc3d4ebe',
  );

  // Ensure no plaintext firebase-applet-config.json file exists in the repository
  assert.equal(fs.existsSync(path.join(process.cwd(), 'firebase-applet-config.json')), false);
});

test('Firestore payload builders enforce schema bounds, XP integrity, and PII-free leaderboard', () => {
  const manager = new HubSaveManager(new MemoryStorage());
  manager.setDriverName('   Jan Kowalski Very Long Callsign Exceeding 32 Chars   ');
  manager.recordModuleXp('trams', 600, 14.3, { vehicleId: 'pesa_swing_120na' });
  manager.recordModuleXp('buses', 450, 9.8, { vehicleId: 'solaris_urbino_12e' });
  const profile = manager.recordSurfaceLicense('buses', 'mza_curb_kneel', 450);

  const uid = 'user_abc_12345';
  const driverPayload = buildCloudDriverProfilePayload(uid, profile);
  assert.equal(driverPayload.ownerId, uid);
  assert.ok(driverPayload.driverName.length >= 1 && driverPayload.driverName.length <= 32);
  assert.equal(
    driverPayload.totalXp,
    driverPayload.metroXp + driverPayload.tramsXp + driverPayload.busesXp,
  );
  assert.deepEqual(driverPayload.surfaceLicenses, ['mza_curb_kneel']);

  const boardPayload = buildCloudLeaderboardPayload(uid, profile);
  assert.equal(boardPayload.totalXp, driverPayload.totalXp);
  assert.equal(boardPayload.licensesCount, 1);
  assert.equal('email' in boardPayload, false);
  assert.equal('phone' in boardPayload, false);

  const runPayload = buildCloudShiftRunPayload(uid, {
    moduleId: 'buses',
    lineId: 'N37!!<script>',
    vehicleId: 'solaris_urbino_12e',
    distanceKm: 18.456,
    xpEarned: 720,
    flawless: true,
  });
  assert.equal(runPayload.lineId, 'N37script');
  assert.equal(runPayload.distanceKm, 18.46);
  assert.equal(runPayload.xpEarned, 720);

  assert.equal(isValidFirestoreId('valid_UID-123'), true);
  assert.equal(isValidFirestoreId('../etc/passwd'), false);
  assert.equal(isValidFirestoreId(''), false);
});

test('HubSaveManager.mergeCloudProfileSnapshot merges higher cloud progress non-destructively', () => {
  const manager = new HubSaveManager(new MemoryStorage());
  const localBefore = manager.recordModuleXp('buses', 300, 5.2);
  const fp1 = computeProfileSyncFingerprint(localBefore);

  const merged = manager.mergeCloudProfileSnapshot({
    driverName: 'Dyspozytor WAW',
    tramsXp: 1200,
    busesXp: 150, // lower than local 300 -> must keep local 300
    surfaceLicenses: ['mza_curb_kneel', 'tw_hyundai_bidirectional', 'injected_fake_license'],
    multimodalBadges: ['flawless_service'],
    dailyContractDate: localBefore.dailyContractsState.dateKeyWarsaw,
    dailyCompletedModules: ['trams'],
    dailyBonusClaimed: false,
    multimodalStreakDays: 4,
  });

  assert.equal(merged.driverName, 'Dyspozytor WAW');
  assert.equal(merged.trams.xp, 1200);
  assert.equal(merged.buses.xp, 300);
  assert.deepEqual(merged.surfaceLicenses, ['mza_curb_kneel', 'tw_hyundai_bidirectional']);
  assert.equal(merged.dailyContractsState.multimodalStreakDays, 4);
  assert.notEqual(computeProfileSyncFingerprint(merged), fp1);
});

test('firestore.rules and firebase-blueprint.json enforce all Dirty Dozen security invariants', () => {
  const rootDir = process.cwd();
  const rulesText = fs.readFileSync(path.join(rootDir, 'firestore.rules'), 'utf8');
  const blueprintText = fs.readFileSync(path.join(rootDir, 'firebase-blueprint.json'), 'utf8');
  const blueprint = JSON.parse(blueprintText) as Record<string, unknown>;

  assert.ok(blueprint.entities && blueprint.firestore, 'Blueprint must define entities and firestore');

  // Pillar 1: Default deny catch-all
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  // Verified email requirement
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  // No user enumeration
  assert.match(rulesText, /match \/users\/\{userId\}[\s\S]*allow list: if false;/);
  // Bounded leaderboard query <= 25
  assert.match(rulesText, /request\.query\.limit != null[\s\S]*request\.query\.limit <= 25/);
  // Master gate on subcollection runs
  assert.match(rulesText, /exists\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)/);
  // Append-only run history
  assert.match(rulesText, /match \/runs\/\{runId\}[\s\S]*allow update: if false;/);
  // Immutable ownership & server timestamps
  assert.match(rulesText, /incoming\(\)\.ownerId == existing\(\)\.ownerId/);
  assert.match(rulesText, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
  // XP consistency between DriverProfile and LeaderboardEntry
  assert.match(rulesText, /data\.totalXp == \(data\.metroXp \+ data\.tramsXp \+ data\.busesXp\)/);
  assert.match(
    rulesText,
    /getAfter\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)\.data\.totalXp == incoming\(\)\.totalXp/,
  );
});
