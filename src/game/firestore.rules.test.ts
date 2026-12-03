import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALLOWED_EMPIRE_TOP_KEYS,
  ALLOWED_EMPIRE_UPDATE_KEYS,
  ALLOWED_GAME_STATE_KEYS,
  buildEmpireSavePayload,
  decideCloudSignInAction,
} from './cloudSyncPayload';
import { applyClick, buyBusiness, createInitialGameState } from './engine';

const SERVER_TIME = 1_700_000_000_000;

interface MockAuth {
  uid: string;
  emailVerified: boolean;
}

/**
 * Mirrors the exact boolean gates of firestore.rules so every Dirty Dozen
 * adversarial payload from security_spec.md can be deterministically verified.
 */
function evaluateEmpireRule(
  op: 'get' | 'list' | 'create' | 'update' | 'delete',
  auth: MockAuth | null,
  pathUserId: string,
  incoming: Record<string, unknown> | null,
  existing: Record<string, unknown> | null = null
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (op === 'list') return 'PERMISSION_DENIED';
  if (!auth || !auth.emailVerified) return 'PERMISSION_DENIED';
  if (auth.uid !== pathUserId) return 'PERMISSION_DENIED';
  if (
    typeof pathUserId !== 'string' ||
    pathUserId.length < 1 ||
    pathUserId.length > 128 ||
    !/^[a-zA-Z0-9_-]+$/.test(pathUserId)
  ) {
    return 'PERMISSION_DENIED';
  }

  if (op === 'get' || op === 'delete') return 'ALLOW';
  if (!incoming || typeof incoming !== 'object') return 'PERMISSION_DENIED';

  const keys = Object.keys(incoming);
  const hasAll = ALLOWED_EMPIRE_TOP_KEYS.every((k) => keys.includes(k));
  const hasOnly = keys.every((k) => (ALLOWED_EMPIRE_TOP_KEYS as readonly string[]).includes(k));
  if (!hasAll || !hasOnly) return 'PERMISSION_DENIED';

  if (
    typeof incoming.ownerId !== 'string' ||
    incoming.ownerId.length < 1 ||
    incoming.ownerId.length > 128 ||
    !/^[a-zA-Z0-9_-]+$/.test(incoming.ownerId) ||
    incoming.ownerId !== auth.uid ||
    incoming.ownerId !== pathUserId
  ) {
    return 'PERMISSION_DENIED';
  }

  if (
    typeof incoming.saveVersion !== 'number' ||
    !Number.isInteger(incoming.saveVersion) ||
    incoming.saveVersion < 1 ||
    incoming.saveVersion > 20
  ) {
    return 'PERMISSION_DENIED';
  }

  if (typeof incoming.money !== 'number' || incoming.money < 0) return 'PERMISSION_DENIED';
  if (
    typeof incoming.prestigePoints !== 'number' ||
    !Number.isInteger(incoming.prestigePoints) ||
    incoming.prestigePoints < 0
  ) {
    return 'PERMISSION_DENIED';
  }
  if (
    typeof incoming.empireLevel !== 'number' ||
    !Number.isInteger(incoming.empireLevel) ||
    incoming.empireLevel < 1 ||
    incoming.empireLevel > 1000
  ) {
    return 'PERMISSION_DENIED';
  }
  if (typeof incoming.netWorth !== 'number' || incoming.netWorth < 0) return 'PERMISSION_DENIED';
  if (typeof incoming.playTimeSeconds !== 'number' || incoming.playTimeSeconds < 0) {
    return 'PERMISSION_DENIED';
  }

  const gs = incoming.gameState as Record<string, unknown> | null;
  if (!gs || typeof gs !== 'object' || Array.isArray(gs)) return 'PERMISSION_DENIED';
  const gsKeys = Object.keys(gs);
  const requiredGs = ['saveVersion', 'money', 'businesses', 'settings', 'globalExpansion', 'aiCompetition'];
  if (!requiredGs.every((k) => gsKeys.includes(k))) return 'PERMISSION_DENIED';
  if (!gsKeys.every((k) => (ALLOWED_GAME_STATE_KEYS as readonly string[]).includes(k))) {
    return 'PERMISSION_DENIED';
  }
  if (
    typeof gs.saveVersion !== 'number' ||
    !Number.isInteger(gs.saveVersion) ||
    gs.saveVersion < 1 ||
    gs.saveVersion > 20
  ) {
    return 'PERMISSION_DENIED';
  }
  if (typeof gs.money !== 'number' || gs.money < 0) return 'PERMISSION_DENIED';
  if (!gs.businesses || typeof gs.businesses !== 'object' || Object.keys(gs.businesses).length > 15) {
    return 'PERMISSION_DENIED';
  }
  if (!gs.settings || typeof gs.settings !== 'object' || Object.keys(gs.settings).length > 10) {
    return 'PERMISSION_DENIED';
  }

  if (op === 'create') {
    if (incoming.createdAt !== SERVER_TIME || incoming.updatedAt !== SERVER_TIME) {
      return 'PERMISSION_DENIED';
    }
    return 'ALLOW';
  }

  if (!existing) return 'PERMISSION_DENIED';
  if (incoming.ownerId !== existing.ownerId) return 'PERMISSION_DENIED';
  if (incoming.createdAt !== existing.createdAt) return 'PERMISSION_DENIED';
  if (incoming.updatedAt !== SERVER_TIME) return 'PERMISSION_DENIED';

  const affectedKeys = keys.filter(
    (k) => JSON.stringify(incoming[k]) !== JSON.stringify(existing[k])
  );
  if (
    !affectedKeys.every((k) => (ALLOWED_EMPIRE_UPDATE_KEYS as readonly string[]).includes(k))
  ) {
    return 'PERMISSION_DENIED';
  }

  return 'ALLOW';
}

test('Cloud Sync & Dirty Dozen Security Spec: valid create/update succeed and all 12 adversarial payloads fail', () => {
  const userA: MockAuth = { uid: 'userA_123', emailVerified: true };
  let state = createInitialGameState(1000);
  state = { ...state, money: 1000 };
  state = buyBusiness(state, 'lemonade', 2)!.state;

  const basePayload = {
    ...buildEmpireSavePayload(userA.uid, state, SERVER_TIME),
    createdAt: SERVER_TIME,
    updatedAt: SERVER_TIME,
  };

  assert.equal(evaluateEmpireRule('create', userA, userA.uid, basePayload), 'ALLOW');
  assert.equal(evaluateEmpireRule('get', userA, userA.uid, null, basePayload), 'ALLOW');
  assert.equal(
    evaluateEmpireRule('update', userA, userA.uid, { ...basePayload, money: 5000 }, basePayload),
    'ALLOW'
  );

  // Dirty Dozen #1: Cross-User Read
  assert.equal(evaluateEmpireRule('get', userA, 'userB_456', null), 'PERMISSION_DENIED');

  // Dirty Dozen #2: Cross-User Create Spoof
  assert.equal(
    evaluateEmpireRule('create', userA, userA.uid, { ...basePayload, ownerId: 'userB_456' }),
    'PERMISSION_DENIED'
  );

  // Dirty Dozen #3: Unverified Email Bypass
  assert.equal(
    evaluateEmpireRule('create', { uid: userA.uid, emailVerified: false }, userA.uid, basePayload),
    'PERMISSION_DENIED'
  );

  // Dirty Dozen #4: Collection Scraping (list)
  assert.equal(evaluateEmpireRule('list', userA, userA.uid, null), 'PERMISSION_DENIED');

  // Dirty Dozen #5: Shadow / Ghost Field Injection (top-level & nested gameState)
  assert.equal(
    evaluateEmpireRule('create', userA, userA.uid, { ...basePayload, isAdmin: true }),
    'PERMISSION_DENIED'
  );
  assert.equal(
    evaluateEmpireRule('create', userA, userA.uid, {
      ...basePayload,
      gameState: { ...basePayload.gameState, ghostKey: 'junk' },
    }),
    'PERMISSION_DENIED'
  );

  // Dirty Dozen #6: Client-Forged Timestamps
  assert.equal(
    evaluateEmpireRule('create', userA, userA.uid, { ...basePayload, createdAt: 915148800000 }),
    'PERMISSION_DENIED'
  );

  // Dirty Dozen #7: createdAt Tampering on Update
  const oldDoc = { ...basePayload, createdAt: SERVER_TIME - 60000 };
  assert.equal(
    evaluateEmpireRule(
      'update',
      userA,
      userA.uid,
      { ...basePayload, createdAt: SERVER_TIME },
      oldDoc
    ),
    'PERMISSION_DENIED'
  );

  // Dirty Dozen #8: ownerId Reassignment on Update
  assert.equal(
    evaluateEmpireRule(
      'update',
      userA,
      userA.uid,
      { ...oldDoc, updatedAt: SERVER_TIME, ownerId: 'userB_456' },
      oldDoc
    ),
    'PERMISSION_DENIED'
  );

  // Dirty Dozen #9: Negative / Corrupt Economy Values
  assert.equal(
    evaluateEmpireRule('create', userA, userA.uid, { ...basePayload, money: -5000, netWorth: -10 }),
    'PERMISSION_DENIED'
  );

  // Dirty Dozen #10: JSON String Injection Instead of Native Map
  assert.equal(
    evaluateEmpireRule('create', userA, userA.uid, {
      ...basePayload,
      gameState: JSON.stringify(basePayload.gameState),
    }),
    'PERMISSION_DENIED'
  );

  // Dirty Dozen #11: Oversized / Invalid Path ID Poisoning
  assert.equal(
    evaluateEmpireRule('create', { uid: 'bad$id', emailVerified: true }, 'bad$id', basePayload),
    'PERMISSION_DENIED'
  );

  // Dirty Dozen #12: Out-of-Bounds empireLevel / saveVersion
  assert.equal(
    evaluateEmpireRule(
      'update',
      userA,
      userA.uid,
      { ...oldDoc, updatedAt: SERVER_TIME, empireLevel: 0, saveVersion: 999 },
      oldDoc
    ),
    'PERMISSION_DENIED'
  );
});

test('Cloud Sync Decision Logic: handles fresh load, initial backup, matching save, and diverging conflict', () => {
  const now = 2_000_000_000;
  const fresh = createInitialGameState(now);

  let progressedCloud = createInitialGameState(now - 60_000);
  progressedCloud = { ...progressedCloud, money: 5000, lifetimeEarned: 5000, lifetimeAllTimeEarned: 5000 };
  progressedCloud = buyBusiness(progressedCloud, 'lemonade', 3)!.state;

  // 1. Fresh local + no cloud -> ready_empty
  assert.equal(decideCloudSignInAction(fresh, null, null, now).action, 'ready_empty');

  // 2. Progressed local + no cloud -> upload_local
  assert.equal(decideCloudSignInAction(progressedCloud, null, null, now).action, 'upload_local');

  // 3. Fresh local + existing cloud -> load_cloud
  const loadDecision = decideCloudSignInAction(fresh, progressedCloud, now - 60_000, now);
  assert.equal(loadDecision.action, 'load_cloud');
  if (loadDecision.action === 'load_cloud') {
    assert.equal(loadDecision.hydratedState.businesses.lemonade.owned, 3);
  }

  // 4. Diverging local & cloud -> prompt_conflict
  const localOther = applyClick(createInitialGameState(now - 10_000)).state;
  const conflictDecision = decideCloudSignInAction(
    localOther,
    progressedCloud,
    now - 60_000,
    now
  );
  assert.equal(conflictDecision.action, 'prompt_conflict');
});
