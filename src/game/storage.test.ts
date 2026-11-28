import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CURRENT_SAVE_VERSION,
  OFFLINE_CAP_SECONDS,
  OFFLINE_RATE_FACTOR,
  SAVE_BACKUP_KEY,
  SAVE_STORAGE_KEY,
} from './data';
import { buyBusiness, calcBusinessPerSecond, createInitialGameState, toggleManager } from './engine';
import { loadSaveFromStorage, saveGameToStorage } from './storage';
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

test('8. newly created save can be saved and loaded back identically', () => {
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
});

test('offline earnings respect 8h cap, 50% factor, invalid/future timestamps, and never duplicate on reload', () => {
  const storage = createMemoryStorage();
  let state = createInitialGameState(0);
  state = { ...state, money: 100, lifetimeEarned: 100 };
  state = buyBusiness(state, 'newsstand', 1)!.state; // $1/s
  saveGameToStorage(storage, state, 0);

  // Elapsed 10 hours -> capped at 8h * $1/s * 0.5 = $14,400
  const tenHoursMs = 10 * 3600 * 1000;
  const firstLoad = loadSaveFromStorage(storage, tenHoursMs);
  assert.equal(firstLoad.offlineSeconds, OFFLINE_CAP_SECONDS);
  const expectedOffline = OFFLINE_CAP_SECONDS * 1 * OFFLINE_RATE_FACTOR;
  assert.equal(firstLoad.offlineEarned, expectedOffline);
  assert.equal(firstLoad.state.money, expectedOffline);
  assert.equal(firstLoad.state.lastSave, tenHoursMs);

  // Immediately persisted to storage with updated timestamp
  const persisted = JSON.parse(storage.getItem(SAVE_STORAGE_KEY)!);
  assert.equal(persisted.lastSave, tenHoursMs);
  assert.equal(persisted.money, expectedOffline);

  // Reloading immediately at same timestamp or 1ms later does NOT reward offline period again
  const secondLoad = loadSaveFromStorage(storage, tenHoursMs);
  assert.equal(secondLoad.offlineEarned, 0);
  assert.equal(secondLoad.state.money, expectedOffline);

  // Future timestamp does not grant negative or unreasonable reward
  const futureSave = createInitialGameState(tenHoursMs + 999999);
  futureSave.businesses.newsstand = { owned: 10, level: 2 };
  const futureStorage = createMemoryStorage({
    [SAVE_STORAGE_KEY]: JSON.stringify(futureSave),
  });
  const futureLoad = loadSaveFromStorage(futureStorage, tenHoursMs);
  assert.equal(futureLoad.offlineEarned, 0);
  assert.equal(futureLoad.offlineSeconds, 0);
  assert.equal(futureLoad.state.money, 0);
});
