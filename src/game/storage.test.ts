import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CURRENT_SAVE_VERSION,
  LOAN_INTEREST_RATE,
  OFFLINE_CAP_SECONDS,
  OFFLINE_RATE_FACTOR,
  SAVE_BACKUP_KEY,
  SAVE_OFFLINE_CHECKPOINT_KEY,
  SAVE_STORAGE_KEY,
} from './data';
import {
  borrowLoan,
  buyBusiness,
  calcBusinessPerSecond,
  createInitialGameState,
  toggleManager,
  triggerMarketEvent,
} from './engine';
import {
  importSaveToStorage,
  loadSaveFromStorage,
  resetGameStorage,
  saveGameToStorage,
  serializeSave,
} from './storage';
import type { StorageLike } from './types';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
  };
}

test('1. loads a valid existing v2 save cleanly and preserves manager state', () => {
  const storage = createMemoryStorage();
  let state = createInitialGameState(1000);
  state = { ...state, money: 500, lifetimeEarned: 500 };
  state = buyBusiness(state, 'newsstand', 1)!.state;
  state = toggleManager(state, 'newsstand')!;

  const saved = saveGameToStorage(storage, state, 1000);
  assert.equal(saved, true);

  const loaded = loadSaveFromStorage(storage, 1000);
  assert.equal(loaded.status, 'loaded');
  assert.equal(loaded.allowAutoPersist, true);
  assert.equal(loaded.state.saveVersion, CURRENT_SAVE_VERSION);
  assert.equal(loaded.state.businesses.newsstand.owned, 1);
  assert.equal(loaded.state.managers.newsstand, true);
  assert.ok(Math.abs(calcBusinessPerSecond(loaded.state, 'newsstand') - 1.25) < 1e-9);
});

test('2 & 3. migrates legacy v1 save to v2 and preserves original save in backup before migration', () => {
  const legacyV1Raw = JSON.stringify({
    money: 250,
    prestigePoints: 2,
    lifetimeEarned: 250,
    totalClicks: 12,
    lastSave: 1000,
    businesses: {
      lemonade: { owned: 10, level: 2 },
      newsstand: { owned: 1, level: 1 },
    },
    upgrades: {
      clicker1: true,
    },
    managers: {
      lemonade: true,
      clicker1: false, // legacy HTML bug artifact should be ignored safely
    },
  });

  const storage = createMemoryStorage({ [SAVE_STORAGE_KEY]: legacyV1Raw });
  const loaded = loadSaveFromStorage(storage, 1000);

  assert.equal(loaded.status, 'migrated');
  assert.equal(loaded.allowAutoPersist, true);
  assert.equal(loaded.state.saveVersion, CURRENT_SAVE_VERSION);
  assert.equal(loaded.state.money, 250);
  assert.equal(loaded.state.prestigePoints, 2);
  assert.equal(loaded.state.businesses.lemonade.owned, 10);
  assert.equal(loaded.state.businesses.lemonade.level, 2);
  assert.equal(loaded.state.managers.lemonade, true);
  assert.equal(loaded.state.upgrades.clicker1, true);

  // Backup preserves the exact pre-migration save
  assert.equal(storage.getItem(SAVE_BACKUP_KEY), legacyV1Raw);

  // Primary now holds migrated v2 save
  const migratedPrimary = JSON.parse(storage.getItem(SAVE_STORAGE_KEY)!);
  assert.equal(migratedPrimary.saveVersion, CURRENT_SAVE_VERSION);
});

test('4 & 7. detects corrupted/unsupported save data and does not overwrite original save', () => {
  const corruptRaw = '{not valid json!!!';
  const storage1 = createMemoryStorage({ [SAVE_STORAGE_KEY]: corruptRaw });
  const res1 = loadSaveFromStorage(storage1, 5000);
  assert.equal(res1.status, 'corrupted');
  assert.equal(res1.allowAutoPersist, false);
  assert.ok(res1.message);
  assert.equal(storage1.getItem(SAVE_STORAGE_KEY), corruptRaw);

  const unsupportedVersionRaw = JSON.stringify({ saveVersion: 99, money: 99999 });
  const storage2 = createMemoryStorage({ [SAVE_STORAGE_KEY]: unsupportedVersionRaw });
  const res2 = loadSaveFromStorage(storage2, 5000);
  assert.equal(res2.status, 'corrupted');
  assert.equal(res2.allowAutoPersist, false);
  assert.equal(storage2.getItem(SAVE_STORAGE_KEY), unsupportedVersionRaw);

  // Simulated migration write failure preserves original primary save
  const legacyRaw = JSON.stringify({ money: 500, businesses: { lemonade: { owned: 1, level: 1 } } });
  const storage3 = createMemoryStorage({ [SAVE_STORAGE_KEY]: legacyRaw });
  const res3 = loadSaveFromStorage(storage3, 5000, {
    onBeforeMigrateWrite() {
      throw new Error('migration failure');
    },
  });
  assert.equal(res3.status, 'corrupted');
  assert.equal(res3.allowAutoPersist, false);
  assert.equal(storage3.getItem(SAVE_STORAGE_KEY), legacyRaw);
  assert.equal(storage3.getItem(SAVE_BACKUP_KEY), legacyRaw);
});

test('5. recovers from valid backup when primary save is corrupted', () => {
  let validState = createInitialGameState(1000);
  validState = { ...validState, money: 777, prestigePoints: 3, lifetimeEarned: 777 };
  validState = buyBusiness(validState, 'newsstand', 2)!.state;

  const backupJson = JSON.stringify(validState);
  const storage = createMemoryStorage({
    [SAVE_STORAGE_KEY]: '{"money": -999, "saveVersion": 2}',
    [SAVE_BACKUP_KEY]: backupJson,
  });

  const loaded = loadSaveFromStorage(storage, 1000);
  assert.equal(loaded.status, 'recovered_from_backup');
  assert.equal(loaded.allowAutoPersist, true);
  assert.ok(loaded.message?.includes('recovered from your backup'));
  assert.equal(loaded.state.prestigePoints, 3);
  assert.equal(loaded.state.businesses.newsstand.owned, 2);

  // Recovered primary save is now valid and loadable
  const reloaded = loadSaveFromStorage(storage, 1000);
  assert.equal(reloaded.status, 'loaded');
  assert.equal(reloaded.state.prestigePoints, 3);
});

test('6. handles missing optional properties safely without losing progress', () => {
  const partialSave = JSON.stringify({
    money: 1200,
    businesses: {
      carwash: { owned: 2 },
    },
  });
  const storage = createMemoryStorage({ [SAVE_STORAGE_KEY]: partialSave });
  const loaded = loadSaveFromStorage(storage, 2000);

  assert.equal(loaded.status, 'migrated');
  assert.equal(loaded.state.money, 1200);
  assert.equal(loaded.state.lifetimeEarned, 1200);
  assert.equal(loaded.state.businesses.carwash.owned, 2);
  assert.equal(loaded.state.businesses.carwash.level, 1);
  assert.equal(loaded.state.businesses.lemonade.owned, 0);
  assert.equal(loaded.state.upgrades.clicker1, false);
  assert.equal(loaded.state.managers.carwash, false);
});

test('8. newly created save can be saved, loaded back, and reset cleanly', () => {
  const storage = createMemoryStorage();
  const initial = loadSaveFromStorage(storage, 1000);
  assert.equal(initial.status, 'fresh');

  let state = { ...initial.state, money: 50, lifetimeEarned: 50, totalClicks: 50 };
  state = buyBusiness(state, 'lemonade', 2)!.state;
  saveGameToStorage(storage, state, 2000);

  const loaded = loadSaveFromStorage(storage, 2000);
  assert.equal(loaded.status, 'loaded');
  assert.equal(loaded.state.totalClicks, 50);
  assert.equal(loaded.state.businesses.lemonade.owned, 2);
  assert.equal(storage.getItem(SAVE_OFFLINE_CHECKPOINT_KEY), '2000');

  resetGameStorage(storage);
  assert.equal(storage.getItem(SAVE_STORAGE_KEY), null);
  assert.equal(storage.getItem(SAVE_BACKUP_KEY), null);
  assert.equal(storage.getItem(SAVE_OFFLINE_CHECKPOINT_KEY), null);
});

test('offline 1: awards normal offline earnings at 50% rate and respects 8h cap', () => {
  const storage = createMemoryStorage();
  let state = createInitialGameState(0);
  state = { ...state, money: 100, lifetimeEarned: 100 };
  state = buyBusiness(state, 'newsstand', 1)!.state; // $1/s, remaining money = $0
  saveGameToStorage(storage, state, 0);

  // 2 hours elapsed -> 7200s * $1/s * 0.5 = $3,600
  const twoHoursMs = 2 * 3600 * 1000;
  const twoHourLoad = loadSaveFromStorage(storage, twoHoursMs);
  assert.equal(twoHourLoad.offlineSeconds, 7200);
  assert.equal(twoHourLoad.offlineEarned, 3600);
  assert.equal(twoHourLoad.state.money, 3600);
  assert.equal(twoHourLoad.state.lastSave, twoHoursMs);

  // Immediately persisted with updated timestamp and offline checkpoint
  const persisted = JSON.parse(storage.getItem(SAVE_STORAGE_KEY)!);
  assert.equal(persisted.lastSave, twoHoursMs);
  assert.equal(persisted.money, 3600);
  assert.equal(storage.getItem(SAVE_OFFLINE_CHECKPOINT_KEY), String(twoHoursMs));

  // Separate save left untouched for 10 hours -> capped at 8h (28,800s * $1/s * 0.5 = $14,400)
  const capStorage = createMemoryStorage();
  saveGameToStorage(capStorage, state, 0);
  const tenHoursMs = 10 * 3600 * 1000;
  const capLoad = loadSaveFromStorage(capStorage, tenHoursMs);
  assert.equal(capLoad.offlineSeconds, OFFLINE_CAP_SECONDS);
  assert.equal(capLoad.offlineEarned, OFFLINE_CAP_SECONDS * 1 * OFFLINE_RATE_FACTOR);
});

test('offline 2 & 4: reloading immediately and repeated consecutive reloads award 0 duplicate offline earnings', () => {
  const storage = createMemoryStorage();
  let state = createInitialGameState(0);
  state = { ...state, money: 100, lifetimeEarned: 100 };
  state = buyBusiness(state, 'newsstand', 1)!.state; // $1/s
  saveGameToStorage(storage, state, 0);

  const oneHourMs = 3600 * 1000;
  const firstLoad = loadSaveFromStorage(storage, oneHourMs);
  assert.equal(firstLoad.offlineEarned, 1800);
  assert.equal(firstLoad.state.money, 1800);

  // Immediate reload + 3 rapid consecutive reloads
  for (let i = 0; i < 4; i++) {
    const reload = loadSaveFromStorage(storage, oneHourMs);
    assert.equal(reload.offlineEarned, 0);
    assert.equal(reload.offlineSeconds, 0);
    assert.equal(reload.state.money, 1800);
  }
});

test('offline 3: recovering from a stale backup save never replays an already-claimed offline period', () => {
  // Simulate legacy v1 save at t=0 migrated at t=3600s (so backup retains pre-migration lastSave=0)
  let initialState = createInitialGameState(0);
  initialState = { ...initialState, money: 100, lifetimeEarned: 100 };
  initialState = buyBusiness(initialState, 'newsstand', 1)!.state; // $1/s
  const legacyV1AtZero = JSON.stringify({
    money: initialState.money,
    prestigePoints: 0,
    lifetimeEarned: initialState.lifetimeEarned,
    lastSave: 0,
    businesses: initialState.businesses,
    upgrades: initialState.upgrades,
    managers: initialState.managers,
  });

  const storage = createMemoryStorage({
    [SAVE_STORAGE_KEY]: legacyV1AtZero,
  });

  // First load at t=3600s claims 1h offline ($1,800) and keeps pre-migration save (lastSave=0) in backup
  const oneHourMs = 3600 * 1000;
  const migrated = loadSaveFromStorage(storage, oneHourMs);
  assert.equal(migrated.status, 'migrated');
  assert.equal(migrated.offlineEarned, 1800);

  // Primary save subsequently becomes corrupted at t=3600s; backup still has lastSave=0
  storage.setItem(SAVE_STORAGE_KEY, '{corrupted-primary-json');
  const recoveredAtSameTime = loadSaveFromStorage(storage, oneHourMs);
  assert.equal(recoveredAtSameTime.status, 'recovered_from_backup');
  assert.equal(recoveredAtSameTime.offlineEarned, 0);
  assert.equal(recoveredAtSameTime.offlineSeconds, 0);
  assert.equal(recoveredAtSameTime.state.money, 0);

  // Even if backup recovers 100s later (t=3700s), ONLY the un-claimed [3600s, 3700s] window is awarded
  storage.setItem(SAVE_BACKUP_KEY, legacyV1AtZero);
  storage.setItem(SAVE_STORAGE_KEY, '{corrupted-primary-again');
  const recoveredLater = loadSaveFromStorage(storage, oneHourMs + 100_000);
  assert.equal(recoveredLater.status, 'recovered_from_backup');
  assert.equal(recoveredLater.offlineSeconds, 100);
  assert.equal(recoveredLater.offlineEarned, 50); // 100s * $1/s * 0.5
});

test('offline 5 & 6: handles missing, invalid, negative, and future timestamps safely with 0 offline reward', () => {
  let base = createInitialGameState(0);
  base = { ...base, money: 250, lifetimeEarned: 250 };
  base = buyBusiness(base, 'newsstand', 2)!.state;

  const invalidTimestamps: unknown[] = ['not-a-number', null, undefined, -5000];
  for (const badTs of invalidTimestamps) {
    const payload = { ...base, lastSave: badTs };
    const storage = createMemoryStorage({
      [SAVE_STORAGE_KEY]: JSON.stringify(payload),
    });
    const res = loadSaveFromStorage(storage, 50_000);
    assert.equal(res.status, 'loaded');
    assert.equal(res.offlineEarned, 0);
    assert.equal(res.offlineSeconds, 0);
    assert.equal(res.state.lastSave, 50_000);
    assert.equal(res.state.businesses.newsstand.owned, 2);
  }

  // Future timestamp
  const futurePayload = { ...base, lastSave: 9_999_999 };
  const futureStorage = createMemoryStorage({
    [SAVE_STORAGE_KEY]: JSON.stringify(futurePayload),
  });
  const futureRes = loadSaveFromStorage(futureStorage, 50_000);
  assert.equal(futureRes.status, 'loaded');
  assert.equal(futureRes.offlineEarned, 0);
  assert.equal(futureRes.offlineSeconds, 0);
  assert.equal(futureRes.state.lastSave, 50_000);
});

test('offline 7 & 8: recovers from valid backup when primary corrupted, and pauses auto-persist when both corrupted', () => {
  let valid = createInitialGameState(0);
  valid = { ...valid, money: 500, lifetimeEarned: 500 };
  valid = buyBusiness(valid, 'newsstand', 1)!.state; // $1/s, money=$400

  // 7: Corrupted primary + valid backup
  const validBackupStorage = createMemoryStorage({
    [SAVE_STORAGE_KEY]: '{broken',
    [SAVE_BACKUP_KEY]: JSON.stringify(valid),
  });
  const recovered = loadSaveFromStorage(validBackupStorage, 200_000); // 200s elapsed
  assert.equal(recovered.status, 'recovered_from_backup');
  assert.equal(recovered.allowAutoPersist, true);
  assert.equal(recovered.offlineSeconds, 200);
  assert.equal(recovered.offlineEarned, 100);
  assert.equal(recovered.state.money, 500);

  // 8: Both primary and backup corrupted
  const bothCorruptStorage = createMemoryStorage({
    [SAVE_STORAGE_KEY]: '{broken-primary',
    [SAVE_BACKUP_KEY]: '{"money": -100, "saveVersion": 2}',
  });
  const failed = loadSaveFromStorage(bothCorruptStorage, 200_000);
  assert.equal(failed.status, 'corrupted');
  assert.equal(failed.allowAutoPersist, false);
  assert.equal(failed.offlineEarned, 0);
  assert.ok(failed.message);
  assert.equal(bothCorruptStorage.getItem(SAVE_STORAGE_KEY), '{broken-primary');
});

test('Milestone 2: migrates v2 save to v3 safely and persists Milestone 2 fields without duplicating offline RP', () => {
  const v2Raw = JSON.stringify({
    saveVersion: 2,
    money: 5000,
    prestigePoints: 1,
    totalPrestiges: 1,
    lifetimeEarned: 5000,
    lifetimeAllTimeEarned: 2e12,
    totalClicks: 42,
    playTimeSeconds: 300,
    lastSave: 1000,
    businesses: {
      lemonade: { owned: 10, level: 2 },
      newsstand: { owned: 2, level: 1 },
    },
    upgrades: { clicker1: true },
    managers: { lemonade: true },
    offlineEarnings: 0,
  });

  const storage = createMemoryStorage({ [SAVE_STORAGE_KEY]: v2Raw });
  const migrated = loadSaveFromStorage(storage, 1000);
  assert.equal(migrated.status, 'migrated');
  assert.equal(migrated.state.saveVersion, CURRENT_SAVE_VERSION);
  assert.equal(migrated.state.money, 5000);
  assert.equal(migrated.state.prestigePoints, 1);
  assert.equal(migrated.state.businesses.lemonade.owned, 10);
  assert.equal(migrated.state.managers.lemonade, true);
  assert.equal(migrated.state.regions.north_america, 100);
  assert.equal(migrated.state.regions.europe, 0);
  assert.equal(migrated.state.staff.workers, 0);
  assert.equal(storage.getItem(SAVE_BACKUP_KEY), v2Raw);

  // Rejects corrupted Milestone 2 fields without overwriting primary save
  const badVariants = [
    { ...migrated.state, staff: { workers: -5 } },
    { ...migrated.state, regions: { europe: -25 } },
    { ...migrated.state, researchPoints: -10 },
    { ...migrated.state, treasuryInvested: -100 },
  ];
  for (const variant of badVariants) {
    const rawBad = JSON.stringify(variant);
    const corruptM2Storage = createMemoryStorage({ [SAVE_STORAGE_KEY]: rawBad });
    const corruptRes = loadSaveFromStorage(corruptM2Storage, 2000);
    assert.equal(corruptRes.status, 'corrupted');
    assert.equal(corruptRes.allowAutoPersist, false);
    assert.equal(corruptM2Storage.getItem(SAVE_STORAGE_KEY), rawBad);
  }
});

test('Milestone 2 Stabilization: full v3 round-trip preserves staff, research, regions, treasury, and rivals without duplicate offline rewards', () => {
  const storage = createMemoryStorage();
  let state = createInitialGameState(0);
  state = {
    ...state,
    money: 50000,
    lifetimeEarned: 50000,
    lifetimeAllTimeEarned: 50000,
    researchPoints: 42.5,
    treasuryInvested: 20000,
    staff: { workers: 3, researchers: 2, executives: 1, trainingLevel: 2 },
    research: { ...state.research, supply_chain: true, lean_ops: true },
    regions: { ...state.regions, europe: 50 },
    rivalsDefeated: { ...state.rivalsDefeated, vertex: true },
  };

  assert.equal(saveGameToStorage(storage, state, 0), true);

  // Load after 1000s: treasury yield = 20000 * 0.00005 = $1/s -> 1000 * 1 * 0.5 = $500 offline
  const firstLoad = loadSaveFromStorage(storage, 1_000_000);
  assert.equal(firstLoad.status, 'loaded');
  assert.equal(firstLoad.state.saveVersion, CURRENT_SAVE_VERSION);
  assert.equal(firstLoad.state.treasuryInvested, 20000);
  assert.deepEqual(firstLoad.state.staff, {
    workers: 3,
    researchers: 2,
    executives: 1,
    trainingLevel: 2,
  });
  assert.equal(firstLoad.state.research.supply_chain, true);
  assert.equal(firstLoad.state.research.lean_ops, true);
  assert.equal(firstLoad.state.regions.europe, 50);
  assert.equal(firstLoad.state.rivalsDefeated.vertex, true);
  assert.ok(Math.abs(firstLoad.offlineEarned - 500) < 1e-6);

  // Immediate consecutive reload awards 0 duplicate treasury offline income or RP
  const secondLoad = loadSaveFromStorage(storage, 1_000_000);
  assert.equal(secondLoad.offlineEarned, 0);
  assert.equal(secondLoad.state.money, firstLoad.state.money);
  assert.equal(secondLoad.state.researchPoints, firstLoad.state.researchPoints);
});

test('Milestone 3: migrates v1, v2, and v3 saves to v4 safely without losing progress', () => {
  const v3Raw = JSON.stringify({
    saveVersion: 3,
    money: 12000,
    prestigePoints: 2,
    totalPrestiges: 1,
    lifetimeEarned: 12000,
    lifetimeAllTimeEarned: 5e12,
    totalClicks: 75,
    playTimeSeconds: 900,
    lastSave: 5000,
    businesses: { lemonade: { owned: 12, level: 2 } },
    upgrades: { clicker1: true },
    managers: { lemonade: true },
    researchPoints: 30,
    staff: { workers: 2, researchers: 1, executives: 1, trainingLevel: 1 },
    research: { supply_chain: true },
    regions: { north_america: 100, europe: 50 },
    treasuryInvested: 5000,
    rivalsDefeated: { vertex: true },
  });

  const storage = createMemoryStorage({ [SAVE_STORAGE_KEY]: v3Raw });
  const migrated = loadSaveFromStorage(storage, 5000);
  assert.equal(migrated.status, 'migrated');
  assert.equal(migrated.state.saveVersion, CURRENT_SAVE_VERSION);
  assert.equal(migrated.state.money, 12000);
  assert.equal(migrated.state.treasuryInvested, 5000);
  assert.equal(migrated.state.rivalsDefeated.vertex, true);
  assert.equal(migrated.state.loanPrincipal, 0);
  assert.equal(migrated.state.totalLoansRepaid, 0);
  assert.equal(migrated.state.achievements.first_dollar, false);
  assert.equal(migrated.state.rivalsAcquired.vertex, false);
  assert.equal(migrated.state.activeEvent, null);
  assert.equal(storage.getItem(SAVE_BACKUP_KEY), v3Raw);
});

test('Milestone 3: v4 round-trip persists loans, achievements, rival acquisitions, active events, and offline loan interest', () => {
  const storage = createMemoryStorage();
  let state = createInitialGameState(0);
  state = {
    ...state,
    money: 25000,
    lifetimeEarned: 25000,
    lifetimeAllTimeEarned: 25000,
    totalLoansRepaid: 2,
    rivalsDefeated: { ...state.rivalsDefeated, vertex: true },
    rivalsAcquired: { ...state.rivalsAcquired, vertex: true },
    achievements: { ...state.achievements, first_dollar: true, debt_free_tycoon: true },
  };
  state = borrowLoan(state, 1000)!;
  state = triggerMarketEvent(state, 'efficiency_wave')!;

  assert.equal(saveGameToStorage(storage, state, 0), true);

  // Advance 1000s offline with $0 passive income and $1,000 loan -> interest = 1000 * LOAN_INTEREST_RATE * 1000 = $80
  const expectedInterest = 1000 * LOAN_INTEREST_RATE * 1000;
  const loaded = loadSaveFromStorage(storage, 1_000_000);
  assert.equal(loaded.status, 'loaded');
  assert.equal(loaded.state.saveVersion, CURRENT_SAVE_VERSION);
  assert.equal(loaded.offlineEarned, 0);
  assert.ok(Math.abs(loaded.state.money - (26000 - expectedInterest)) < 1e-6);
  assert.equal(loaded.state.loanPrincipal, 1000);
  assert.equal(loaded.state.totalLoansRepaid, 2);
  assert.equal(loaded.state.achievements.first_dollar, true);
  assert.equal(loaded.state.achievements.debt_free_tycoon, true);
  assert.equal(loaded.state.rivalsAcquired.vertex, true);
  assert.equal(loaded.state.activeEvent?.id, 'efficiency_wave');

  // Immediate reload must not apply duplicate offline interest
  const reload = loadSaveFromStorage(storage, 1_000_000);
  assert.equal(reload.state.money, loaded.state.money);
  assert.equal(reload.state.loanPrincipal, loaded.state.loanPrincipal);

  // Rejects corrupted Milestone 3 fields without overwriting primary save
  const badVariants = [
    { ...loaded.state, loanPrincipal: -50 },
    { ...loaded.state, totalLoansRepaid: -2 },
    { ...loaded.state, achievements: ['first_dollar'] },
    { ...loaded.state, activeEvent: { id: 'nonexistent', remainingSeconds: 10 } },
    { ...loaded.state, activeEvent: { id: 'retail_boom', remainingSeconds: -5 } },
  ];
  for (const variant of badVariants) {
    const rawBad = JSON.stringify(variant);
    const badStorage = createMemoryStorage({ [SAVE_STORAGE_KEY]: rawBad });
    const res = loadSaveFromStorage(badStorage, 2_000_000);
    assert.equal(res.status, 'corrupted');
    assert.equal(res.allowAutoPersist, false);
    assert.equal(badStorage.getItem(SAVE_STORAGE_KEY), rawBad);
  }
});

test('Milestone 4: migrates v4 save to latest version preserving modernization, assetPortfolio, and settings', () => {
  const v4Raw = JSON.stringify({
    saveVersion: 4,
    money: 90000,
    lifetimeEarned: 120000,
    lastSave: 10000,
    businesses: { lemonade: { owned: 10, level: 2 } },
    loanPrincipal: 500,
    totalLoansRepaid: 1,
    achievements: { first_dollar: true },
  });

  const storage = createMemoryStorage({ [SAVE_STORAGE_KEY]: v4Raw });
  const loaded = loadSaveFromStorage(storage, 10000);
  assert.equal(loaded.status, 'migrated');
  assert.equal(loaded.state.saveVersion, CURRENT_SAVE_VERSION);
  assert.equal(loaded.state.businessModernization.lemonade, 0);
  assert.equal(loaded.state.assetPortfolio.gov_index, 0);
  assert.equal(loaded.state.settings.soundMuted, false);
  assert.equal(loaded.state.settings.showParticles, true);
  assert.equal(loaded.state.settings.confirmPrestige, true);
  assert.equal(loaded.state.globalExpansion.countries.us.entered, false);
  assert.equal(loaded.state.globalExpansion.branches.length, 0);
  assert.equal(storage.getItem(SAVE_BACKUP_KEY), v4Raw);
});

test('Milestone 5: migrates v6 & v7 saves safely to v8 and persists countries, branches, local staff, events & intl research', () => {
  // 1. Migrate v6 -> v8
  const v6Raw = JSON.stringify({
    saveVersion: 6,
    money: 50000,
    lifetimeEarned: 50000,
    lastSave: 5000,
    businesses: { lemonade: { owned: 5, level: 1 } },
    businessModernization: { lemonade: 1 },
    assetPortfolio: { gov_index: 1 },
    settings: { soundMuted: true, showParticles: false, confirmPrestige: true },
  });

  const storage = createMemoryStorage({ [SAVE_STORAGE_KEY]: v6Raw });
  const migratedV6 = loadSaveFromStorage(storage, 5000);
  assert.equal(migratedV6.status, 'migrated');
  assert.equal(migratedV6.state.saveVersion, CURRENT_SAVE_VERSION);
  assert.equal(migratedV6.state.settings.soundMuted, true);
  assert.equal(Object.keys(migratedV6.state.globalExpansion.countries).length, 20);
  assert.equal(migratedV6.state.globalExpansion.branches.length, 0);
  assert.equal(storage.getItem(SAVE_BACKUP_KEY), v6Raw);

  // 2. Migrate legacy v7 object-keyed branches -> v8 array branches + entered country
  const v7Raw = JSON.stringify({
    saveVersion: 7,
    money: 80000,
    lifetimeEarned: 90000,
    lastSave: 5000,
    businesses: { lemonade: { owned: 5, level: 1 } },
    globalExpansion: {
      branches: {
        us: { opened: true, level: 3, assignedBusinessId: 'lemonade' },
      },
    },
  });
  const storageV7 = createMemoryStorage({ [SAVE_STORAGE_KEY]: v7Raw });
  const migratedV7 = loadSaveFromStorage(storageV7, 5000);
  assert.equal(migratedV7.status, 'migrated');
  assert.equal(migratedV7.state.saveVersion, CURRENT_SAVE_VERSION);
  assert.equal(migratedV7.state.globalExpansion.countries.us.entered, true);
  assert.equal(migratedV7.state.globalExpansion.branches.length, 1);
  assert.equal(migratedV7.state.globalExpansion.branches[0].upgradeLevel, 3);
  assert.equal(migratedV7.state.globalExpansion.branches[0].businessId, 'lemonade');

  // 3. Round-trip v8 with entered country, branch, local staff, and intl research
  const withV8 = {
    ...migratedV7.state,
    globalExpansion: {
      ...migratedV7.state.globalExpansion,
      countries: {
        ...migratedV7.state.globalExpansion.countries,
        us: {
          entered: true,
          enteredAt: 100,
          investedCash: 1200,
          investedRP: 0,
          localStaff: {
            workers: 3,
            specialists: 1,
            managers: 1,
            salaryMultiplier: 1.15,
            trainingLevel: 2,
          },
        },
      },
      branches: [
        {
          id: 'us:lemonade',
          countryId: 'us' as const,
          businessId: 'lemonade' as const,
          name: 'United States Lemonade',
          operatingLevel: 2,
          upgradeLevel: 3,
          priceMultiplier: 1.1,
          assignedWorkers: 2,
          status: 'active' as const,
          createdAt: 100,
        },
      ],
      research: {
        ...migratedV7.state.globalExpansion.research,
        global_market_intel: true,
      },
    },
  };
  saveGameToStorage(storageV7, withV8, 5000);
  const reloaded = loadSaveFromStorage(storageV7, 5000);
  assert.equal(reloaded.status, 'loaded');
  assert.equal(reloaded.state.globalExpansion.countries.us.localStaff.workers, 3);
  assert.equal(reloaded.state.globalExpansion.countries.us.localStaff.salaryMultiplier, 1.15);
  assert.equal(reloaded.state.globalExpansion.branches[0].operatingLevel, 2);
  assert.equal(reloaded.state.globalExpansion.branches[0].assignedWorkers, 2);
  assert.equal(reloaded.state.globalExpansion.research.global_market_intel, true);

  // 4. Reject corrupted Milestone 5 globalExpansion fields without overwriting primary save
  const badVariants = [
    { ...withV8, globalExpansion: { branches: [{ countryId: 'atlantis', businessId: 'lemonade' }] } },
    { ...withV8, globalExpansion: { branches: [{ countryId: 'us', businessId: 'invalid_biz' }] } },
    { ...withV8, globalExpansion: { branches: [{ countryId: 'us', businessId: 'lemonade', upgradeLevel: 99 }] } },
    { ...withV8, globalExpansion: { countries: { atlantis: { entered: true } } } },
    { ...withV8, globalExpansion: { activeCountryEvents: [{ id: 'fake_event', countryId: 'us', remainingSeconds: 30 }] } },
  ];
  for (const variant of badVariants) {
    const rawBad = JSON.stringify(variant);
    const badStorage = createMemoryStorage({ [SAVE_STORAGE_KEY]: rawBad });
    const res = loadSaveFromStorage(badStorage, 10000);
    assert.equal(res.status, 'corrupted');
    assert.equal(res.allowAutoPersist, false);
    assert.equal(badStorage.getItem(SAVE_STORAGE_KEY), rawBad);
  }
});


