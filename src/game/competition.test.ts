import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AI_DIFFICULTIES,
  AI_DIFFICULTY_MAP,
  COMPETITORS,
  MAX_ACTIVITY_FEED_ENTRIES,
  MAX_PRICE_MULTIPLIER,
  MIN_PRICE_MULTIPLIER,
  PRICE_CHANGE_COOLDOWN_SECONDS,
} from './competitionData';
import {
  adjustPlayerBusinessPrice,
  buildMarketRankings,
  calcCompetitionPressureModifier,
  calcCompetitorNetWorth,
  calcCompetitorRevenuePerSecond,
  calcCompetitorTotalUnits,
  calcMarketShares,
  evaluateCompetitorCandidates,
  executeCompetitorBusinessAcquisition,
  getEligibleBusinessAcquisitions,
  setAIDifficulty,
  tickAICompetition,
} from './competitionEngine';
import {
  CURRENT_SAVE_VERSION,
  SAVE_STORAGE_KEY,
} from './data';
import {
  acquireRival,
  buyBusiness,
  claimRivalMilestone,
  createInitialGameState,
  performPrestige,
  tickGame,
} from './engine';
import { loadSaveFromStorage, parseAndValidateSave, saveGameToStorage } from './storage';
import type { StorageLike } from './types';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

test('Milestone 4 AI Competition: initializes 5 persistent companies with valid identity and fair funds', () => {
  const state = createInitialGameState(1000);
  assert.equal(state.saveVersion, CURRENT_SAVE_VERSION);
  assert.equal(state.aiCompetition.difficulty, 'normal');
  assert.equal(COMPETITORS.length, 5);

  for (const cfg of COMPETITORS) {
    const comp = state.aiCompetition.competitors[cfg.id];
    assert.ok(comp, `Expected competitor ${cfg.id}`);
    assert.equal(comp.id, cfg.id);
    assert.equal(comp.cash, cfg.startingCapital);
    assert.equal(calcCompetitorTotalUnits(comp), 0);
    assert.equal(calcCompetitorRevenuePerSecond(comp, null), 0);
    assert.equal(comp.acquiredByPlayer, false);
  }

  // Neutral competition modifier when isolated at default 1.0x price
  assert.equal(calcCompetitionPressureModifier(state.aiCompetition, 'lemonade', 1), 1);
});

test('Milestone 4 AI Competition: difficulty levels govern cadence & growth fairly without free cash', () => {
  assert.equal(AI_DIFFICULTIES.length, 5);

  let beginnerState = setAIDifficulty(createInitialGameState(0), 'beginner');
  let expertState = setAIDifficulty(createInitialGameState(0), 'expert');

  for (let i = 0; i < 45; i++) {
    beginnerState = tickGame(beginnerState, 2);
    expertState = tickGame(expertState, 2);
  }

  const begUnits = COMPETITORS.reduce(
    (sum, c) => sum + calcCompetitorTotalUnits(beginnerState.aiCompetition.competitors[c.id]),
    0
  );
  const expUnits = COMPETITORS.reduce(
    (sum, c) => sum + calcCompetitorTotalUnits(expertState.aiCompetition.competitors[c.id]),
    0
  );

  assert.ok(begUnits > 0, 'Beginner AI should eventually buy businesses from starting capital');
  assert.ok(expUnits > begUnits, `Expert AI (${expUnits}) should outpace Beginner (${begUnits}) via cadence & efficiency`);

  // Verify no AI competitor has negative cash or bypassed costs
  for (const c of COMPETITORS) {
    const comp = expertState.aiCompetition.competitors[c.id];
    assert.ok(comp.cash >= 0 && Number.isFinite(comp.cash));
    assert.ok(calcCompetitorNetWorth(comp) > 0);
  }
});

test('Milestone 4 AI Competition: personalities diverge measurably in strategy and reserve allocation', () => {
  let state = setAIDifficulty(createInitialGameState(0), 'hard');
  for (let i = 0; i < 90; i++) {
    state = tickAICompetition(state, 2);
  }

  const conservative = state.aiCompetition.competitors.meridian;
  const aggressive = state.aiCompetition.competitors.vertex;

  // Conservative investor preserves deeper cash/treasury cushion than aggressive expander
  const conservativeLiquidity = conservative.cash + conservative.treasuryReserve;
  assert.ok(
    conservative.treasuryReserve > 0 || conservativeLiquidity >= aggressive.cash,
    'Conservative investor should hold treasury reserves or stronger cash buffer'
  );

  // Bounded candidate evaluation always honors cash constraints
  const shares = calcMarketShares(state);
  const candidates = evaluateCompetitorCandidates(aggressive, state, shares);
  assert.ok(candidates.length > 0);
  for (const cand of candidates) {
    assert.ok(cand.cost <= aggressive.cash + 1e-6);
    assert.ok(Number.isFinite(cand.totalScore));
  }
});

test('Milestone 4 AI Competition: dynamic pricing enforces bounds, step caps, cooldowns, and anti-oscillation lock', () => {
  let state = { ...createInitialGameState(0), money: 100 };
  state = buyBusiness(state, 'lemonade', 1)!.state;

  // Step +15% rejected (exceeds 10% cap)
  assert.equal(adjustPlayerBusinessPrice(state, 'lemonade', 1.15), null);

  // Valid +10% adjustment succeeds
  const raised = adjustPlayerBusinessPrice(state, 'lemonade', 1.1);
  assert.ok(raised);
  assert.equal(raised.aiCompetition.playerPrices.lemonade.multiplier, 1.1);

  // Immediate another adjustment rejected by 30s cooldown
  assert.equal(adjustPlayerBusinessPrice(raised, 'lemonade', 1.2), null);

  // Advance 35s: reversing direction immediately (-0.05 after +0.10) blocked by 2x cooldown anti-oscillation lock
  const after35s = tickAICompetition(raised, 35);
  assert.equal(adjustPlayerBusinessPrice(after35s, 'lemonade', 1.05), null);

  // Same-direction move after 35s succeeds and stays within [MIN, MAX]
  const raisedAgain = adjustPlayerBusinessPrice(after35s, 'lemonade', 1.2);
  assert.ok(raisedAgain);
  assert.equal(raisedAgain.aiCompetition.playerPrices.lemonade.multiplier, 1.2);

  // Advance >60s: reversal allowed now
  let cooled = raisedAgain;
  cooled = tickAICompetition(cooled, 40);
  cooled = tickAICompetition(cooled, 30);
  const lowered = adjustPlayerBusinessPrice(cooled, 'lemonade', 1.1);
  assert.ok(lowered);
  assert.ok(lowered.aiCompetition.playerPrices.lemonade.multiplier >= MIN_PRICE_MULTIPLIER);
  assert.ok(lowered.aiCompetition.playerPrices.lemonade.multiplier <= MAX_PRICE_MULTIPLIER);
  assert.ok(PRICE_CHANGE_COOLDOWN_SECONDS === 30);
});

test('Milestone 4 AI Competition: market shares sum cleanly and handle zero-demand markets safely', () => {
  // Fresh state -> 0 total revenue -> safe 0 shares with zero NaNs
  const empty = createInitialGameState(0);
  const emptyShares = calcMarketShares(empty);
  assert.equal(emptyShares.totalMarketRevenuePerSec, 0);
  assert.equal(emptyShares.overallShares.player, 0);
  assert.equal(emptyShares.overallShares.vertex, 0);

  // Active state -> shares sum to 1.0 overall and per active sector/region
  let active = { ...createInitialGameState(0), money: 500 };
  active = buyBusiness(active, 'lemonade', 5)!.state;
  for (let i = 0; i < 20; i++) {
    active = tickGame(active, 3);
  }
  const shares = calcMarketShares(active);
  assert.ok(shares.totalMarketRevenuePerSec > 0);
  const totalOverall = Object.values(shares.overallShares).reduce((s, v) => s + v, 0);
  assert.ok(Math.abs(totalOverall - 1) < 1e-6, `Expected overall shares sum ~1, got ${totalOverall}`);

  const naSum = Object.values(shares.regionShares.north_america).reduce((s, v) => s + v, 0);
  assert.ok(Math.abs(naSum - 1) < 1e-6, `Expected North America region sum ~1, got ${naSum}`);

  const rankings = buildMarketRankings(active, 'netWorth');
  assert.equal(rankings.length, 6);
  assert.ok(rankings.some((r) => r.isPlayer && r.name === 'Your Empire'));
});

test('Milestone 4 AI Competition: acquisitions transfer units/staff, charge cash once, and sync full buyouts', () => {
  let state = { ...createInitialGameState(0), money: 2_000_000 };
  for (let i = 0; i < 40; i++) {
    state = tickAICompetition(state, 5);
  }

  const offers = getEligibleBusinessAcquisitions(state);
  assert.ok(offers.length > 0, 'Active AI rivals should generate eligible business acquisition offers');

  const offer = offers[0];
  const sellerBefore = state.aiCompetition.competitors[offer.sellerId];
  const sellerOwnedBefore = sellerBefore.businesses[offer.businessId].owned;
  const playerOwnedBefore = state.businesses[offer.businessId].owned;
  const moneyBefore = state.money;

  // Reject insufficient funds cleanly
  const broke = executeCompetitorBusinessAcquisition(
    { ...state, money: 0 },
    offer.sellerId,
    offer.businessId
  );
  assert.equal(broke, null);

  // Execute valid acquisition
  const res = executeCompetitorBusinessAcquisition(state, offer.sellerId, offer.businessId);
  assert.ok(res);
  const after = res.state;
  assert.equal(after.money, moneyBefore - offer.price);
  assert.equal(after.businesses[offer.businessId].owned, playerOwnedBefore + offer.unitsOffered);

  const sellerAfter = after.aiCompetition.competitors[offer.sellerId];
  assert.equal(sellerAfter.businesses[offer.businessId].owned, sellerOwnedBefore - offer.unitsOffered);
  assert.equal(sellerAfter.cash, sellerBefore.cash + offer.price);
  assert.equal(after.aiCompetition.acquisitionHistory[0].buyerId, 'player');

  // Full buyout syncs acquiredByPlayer & stops rival revenue
  let rich = { ...after, money: 50_000_000, lifetimeEarned: 50_000_000 };
  rich = buyBusiness(rich, 'bank', 1)!.state;
  const withMilestone = claimRivalMilestone(rich, 'vertex');
  assert.ok(withMilestone);
  const fullBuyout = acquireRival(withMilestone, 'vertex');
  assert.ok(fullBuyout);
  assert.equal(fullBuyout.aiCompetition.competitors.vertex.acquiredByPlayer, true);
  assert.equal(calcCompetitorRevenuePerSecond(fullBuyout.aiCompetition.competitors.vertex, null), 0);
  // Duplicate buyout rejected
  assert.equal(acquireRival(fullBuyout, 'vertex'), null);

  // Prestige preserves difficulty while resetting AI competitors cleanly
  const prestState = performPrestige({ ...fullBuyout, lifetimeEarned: 2e12 }, 999999)!;
  assert.equal(prestState.state.aiCompetition.difficulty, fullBuyout.aiCompetition.difficulty);
  assert.equal(prestState.state.aiCompetition.competitors.vertex.acquiredByPlayer, false);
});

test('Milestone 4 AI Competition: activity feed stays bounded and Save v6 migration + offline anti-duplication hold', () => {
  let state = setAIDifficulty(createInitialGameState(0), 'expert');
  for (let i = 0; i < 120; i++) {
    state = tickAICompetition(state, 3);
  }
  assert.ok(state.aiCompetition.activityFeed.length > 0);
  assert.ok(state.aiCompetition.activityFeed.length <= MAX_ACTIVITY_FEED_ENTRIES);

  // Migrate v5 save to v6 safely without wiping player progress
  const v5Raw = JSON.stringify({
    saveVersion: 5,
    money: 25000,
    lifetimeEarned: 40000,
    lastSave: 100_000,
    businesses: { lemonade: { owned: 10, level: 2 } },
    businessModernization: { lemonade: 2 },
    assetPortfolio: { gov_index: 2 },
  });
  const storage = createMemoryStorage({ [SAVE_STORAGE_KEY]: v5Raw });
  const loaded = loadSaveFromStorage(storage, 100_000);
  assert.equal(loaded.status, 'migrated');
  assert.equal(loaded.state.saveVersion, CURRENT_SAVE_VERSION);
  assert.equal(loaded.state.money, 25000);
  assert.equal(loaded.state.businessModernization.lemonade, 2);
  assert.equal(loaded.state.aiCompetition.competitors.vertex.cash, 600);

  // Bounded offline AI progression happens once for elapsed offline window, zero duplicate on immediate reload
  const saveAt = 1_000_000;
  saveGameToStorage(storage, state, saveAt);
  const laterLoad = loadSaveFromStorage(storage, saveAt + 600_000); // 10 min offline
  const simClockAfterFirstLoad = laterLoad.state.aiCompetition.simClockSeconds;
  assert.ok(simClockAfterFirstLoad > state.aiCompetition.simClockSeconds);

  const immediateReload = loadSaveFromStorage(storage, saveAt + 600_000);
  assert.equal(immediateReload.state.aiCompetition.simClockSeconds, simClockAfterFirstLoad);

  // Corrupt aiCompetition rejected cleanly
  const badRes = parseAndValidateSave(
    JSON.stringify({
      saveVersion: CURRENT_SAVE_VERSION,
      aiCompetition: { difficulty: 'cheater_mode' },
    }),
    saveAt
  );
  assert.equal(badRes.ok, false);
  assert.ok('normal' in AI_DIFFICULTY_MAP);
});
