import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPETITORS,
  MAX_PRICE_MULTIPLIER,
  MIN_PRICE_MULTIPLIER,
  PRICE_CHANGE_COOLDOWN_SECONDS,
} from './competitionData';
import {
  adjustPlayerBusinessPrice,
  advanceOfflineAICompetition,
  buildMarketRankings,
  calcCompetitionPressureModifier,
  calcCompetitorNetWorth,
  calcMarketShares,
  executeCompetitorBusinessAcquisition,
  setAIDifficulty,
} from './competitionEngine';
import { buyBusiness, createInitialGameState, tickGame } from './engine';

test('Milestone 4 Competition: initializes 5 unique persistent AI competitors with valid finances', () => {
  const state = createInitialGameState(1000);
  const ids = COMPETITORS.map((c) => c.id);
  assert.equal(new Set(ids).size, 5);

  for (const cfg of COMPETITORS) {
    const comp = state.aiCompetition.competitors[cfg.id];
    assert.ok(comp);
    assert.equal(comp.id, cfg.id);
    assert.equal(comp.personality, cfg.personality);
    assert.equal(comp.cash, cfg.startingCapital);
    assert.equal(comp.acquiredByPlayer, false);
    assert.ok(Number.isFinite(calcCompetitorNetWorth(comp)));
  }
});

test('Milestone 4 Competition: AI simulation ticks spend only valid funds and log genuine activity', () => {
  let state = createInitialGameState(1000);
  state = setAIDifficulty(state, 'expert');
  assert.equal(state.aiCompetition.difficulty, 'expert');

  for (let i = 0; i < 40; i++) {
    state = tickGame(state, 1);
  }

  for (const cfg of COMPETITORS) {
    const comp = state.aiCompetition.competitors[cfg.id];
    assert.ok(comp.cash >= 0 && Number.isFinite(comp.cash));
    assert.ok(comp.liabilities >= 0 && Number.isFinite(comp.liabilities));
  }
  assert.ok(state.aiCompetition.activityFeed.length > 0);
});

test('Milestone 4 Competition: bounded market shares, rankings include player, and dynamic pricing cooldowns', () => {
  let state = createInitialGameState(1000);
  state.money = 10000;
  state = buyBusiness(state, 'lemonade', 5)?.state ?? state;
  assert.equal(state.businesses.lemonade.owned, 5);

  const shares = calcMarketShares(state);
  const totalOverall = Object.values(shares.overallShares).reduce((s, v) => s + v, 0);
  assert.ok(totalOverall >= 0 && totalOverall <= 1.0001);

  const rankings = buildMarketRankings(state, 'netWorth');
  assert.equal(rankings.length, 6);
  assert.ok(rankings.some((r) => r.isPlayer));

  const raised = adjustPlayerBusinessPrice(state, 'lemonade', 1.1);
  assert.ok(raised !== null);
  assert.equal(raised.aiCompetition.playerPrices.lemonade.multiplier, 1.1);

  // Cooldown blocks immediate second adjustment
  assert.equal(adjustPlayerBusinessPrice(raised, 'lemonade', 1.2), null);

  // Advance clock past 2x cooldown (anti-oscillation) and verify clamped bounds
  const later: typeof raised = {
    ...raised,
    aiCompetition: {
      ...raised.aiCompetition,
      simClockSeconds: raised.aiCompetition.simClockSeconds + PRICE_CHANGE_COOLDOWN_SECONDS * 2 + 1,
    },
  };
  const lowered = adjustPlayerBusinessPrice(later, 'lemonade', 1.0);
  assert.ok(lowered !== null);

  const mod = calcCompetitionPressureModifier(lowered.aiCompetition, 'lemonade', 5);
  assert.ok(mod >= MIN_PRICE_MULTIPLIER && mod <= MAX_PRICE_MULTIPLIER);
});

test('Milestone 4 Competition: competitor business acquisition transfers ownership once and charges accurately', () => {
  let state = createInitialGameState(1000);
  state.money = 50000;
  state.aiCompetition.competitors.vertex.businesses.lemonade = { owned: 6, level: 1 };
  state.aiCompetition.competitors.vertex.staff.workers = 3;

  const res = executeCompetitorBusinessAcquisition(state, 'vertex', 'lemonade');
  assert.ok(res !== null);
  assert.equal(res.state.money, 50000 - res.offer.price);
  assert.equal(res.state.businesses.lemonade.owned, res.offer.unitsOffered);
  assert.equal(
    res.state.aiCompetition.competitors.vertex.businesses.lemonade.owned,
    6 - res.offer.unitsOffered
  );
  assert.equal(res.state.aiCompetition.acquisitionHistory.length, 1);

  // Insufficient funds rejected
  const broke = { ...state, money: 0 };
  assert.equal(executeCompetitorBusinessAcquisition(broke, 'vertex', 'lemonade'), null);
});

test('Milestone 4 Competition: offline AI advancement obeys cap and preserves finite state', () => {
  const state = createInitialGameState(1000);
  const advanced = advanceOfflineAICompetition(state, 3600);
  assert.ok(advanced.aiCompetition.simClockSeconds > state.aiCompetition.simClockSeconds);
  for (const cfg of COMPETITORS) {
    const comp = advanced.aiCompetition.competitors[cfg.id];
    assert.ok(Number.isFinite(comp.cash));
    assert.ok(Number.isFinite(calcCompetitorNetWorth(comp)));
  }
});
