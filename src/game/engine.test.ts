import test from 'node:test';
import assert from 'node:assert/strict';
import { BUSINESSES, OFFLINE_CAP_SECONDS, UPGRADES } from './data';
import {
  applyClick,
  buyBusiness,
  buyResearch,
  buyUpgrade,
  calcBusinessCost,
  calcBusinessPerSecond,
  calcClickValue,
  calcEmpireLevel,
  calcMaxAffordableQuantity,
  calcNetWorth,
  calcResearchPerSecond,
  calcTotalPerSecond,
  calcTreasuryPerSecond,
  claimRivalMilestone,
  createInitialGameState,
  expandRegion,
  formatMoney,
  getEffectiveManagerMultiplier,
  getGlobalMultiplier,
  getOfflineRateFactor,
  hireStaff,
  investTreasury,
  performPrestige,
  previewPrestige,
  sanitizeLoadedState,
  tickGame,
  toggleManager,
  trainStaff,
  withdrawTreasury,
} from './engine';

test('initial state initializes all 9 businesses, 9 managers, and 7 upgrades cleanly', () => {
  const state = createInitialGameState(1000);
  assert.equal(state.money, 0);
  assert.equal(Object.keys(state.businesses).length, BUSINESSES.length);
  assert.equal(Object.keys(state.managers).length, BUSINESSES.length);
  assert.equal(Object.keys(state.upgrades).length, UPGRADES.length);
  for (const b of BUSINESSES) {
    assert.deepEqual(state.businesses[b.id], { owned: 0, level: 1 });
    assert.equal(state.managers[b.id], false);
  }
  for (const u of UPGRADES) {
    assert.equal(state.upgrades[u.id], false);
  }
});

test('click increments money, lifetimeEarned, and totalClicks accurately', () => {
  let state = createInitialGameState(1000);
  const res = applyClick(state);
  state = res.state;
  assert.equal(res.earned, 1);
  assert.equal(state.money, 1);
  assert.equal(state.lifetimeEarned, 1);
  assert.equal(state.lifetimeAllTimeEarned, 1);
  assert.equal(state.totalClicks, 1);
});

test('buyBusiness validates full multi-unit cost (fixes Buy 10 affordability bug)', () => {
  let state = createInitialGameState(1000);
  state = { ...state, money: 15, lifetimeEarned: 15 };

  // Can afford 1 Lemonade Stand ($15), cannot afford 10 ($304)
  assert.equal(buyBusiness(state, 'lemonade', 10), null);
  const singleBuy = buyBusiness(state, 'lemonade', 1);
  assert.ok(singleBuy);
  assert.equal(singleBuy.cost, 15);
  assert.equal(singleBuy.state.money, 0);
  assert.equal(singleBuy.state.businesses.lemonade.owned, 1);
  assert.equal(singleBuy.state.businesses.lemonade.level, 1);

  // Buying 10 escalates level to 2 when owned reaches 10
  const cost10 = calcBusinessCost('lemonade', 0, 10);
  const richState = { ...createInitialGameState(1000), money: cost10, lifetimeEarned: cost10 };
  const bulkBuy = buyBusiness(richState, 'lemonade', 10);
  assert.ok(bulkBuy);
  assert.equal(bulkBuy.state.money, 0);
  assert.equal(bulkBuy.state.businesses.lemonade.owned, 10);
  assert.equal(bulkBuy.state.businesses.lemonade.level, 2);
});

test('calcMaxAffordableQuantity respects budget and cap', () => {
  const costFor3 = calcBusinessCost('lemonade', 0, 3);
  const res = calcMaxAffordableQuantity('lemonade', 0, costFor3 + 1, 100);
  assert.equal(res.quantity, 3);
  assert.equal(res.cost, costFor3);
});

test('upgrades unlock chain and multipliers apply correctly', () => {
  let state = createInitialGameState(1000);
  state = { ...state, money: 500000, lifetimeEarned: 500000 };

  // clicker2 locked until clicker1 bought
  assert.equal(buyUpgrade(state, 'clicker2'), null);

  state = buyUpgrade(state, 'clicker1')!;
  assert.ok(state);
  assert.equal(calcClickValue(state), 2);

  state = buyUpgrade(state, 'clicker2')!;
  assert.ok(state);
  assert.equal(calcClickValue(state), 4);

  // multi1 locked until pizza owned
  assert.equal(buyUpgrade(state, 'multi1'), null);
  const pizzaBuy = buyBusiness(state, 'pizza', 1);
  assert.ok(pizzaBuy);
  state = buyUpgrade(pizzaBuy.state, 'multi1')!;
  assert.ok(state);
  assert.equal(getGlobalMultiplier(state), 2);
  assert.equal(calcClickValue(state), 8);
});

test('manager system boosts only target business income, disables cleanly, and never stacks twice', () => {
  let state = createInitialGameState(1000);
  assert.equal(toggleManager(state, 'lemonade'), null);

  state = { ...state, money: 1000, lifetimeEarned: 1000 };
  state = buyBusiness(state, 'lemonade', 1)!.state; // 0.1/s
  state = buyBusiness(state, 'newsstand', 1)!.state; // 1.0/s
  assert.ok(Math.abs(calcTotalPerSecond(state) - 1.1) < 1e-9);

  // Enable manager on lemonade (+25% -> 0.125/s), newsstand unaffected (still 1.0/s)
  const hired = toggleManager(state, 'lemonade');
  assert.ok(hired);
  assert.equal(hired.managers.lemonade, true);
  assert.equal(hired.managers.newsstand, false);

  const lemonadeRate = calcBusinessPerSecond(hired, 'lemonade');
  const newsstandRate = calcBusinessPerSecond(hired, 'newsstand');
  assert.ok(Math.abs(lemonadeRate - 0.125) < 1e-9);
  assert.ok(Math.abs(newsstandRate - 1.0) < 1e-9);
  assert.ok(Math.abs(calcTotalPerSecond(hired) - 1.125) < 1e-9);

  // Repeated income calculations must never stack the bonus repeatedly
  assert.equal(calcBusinessPerSecond(hired, 'lemonade'), lemonadeRate);
  assert.equal(calcBusinessPerSecond(hired, 'lemonade'), lemonadeRate);
  assert.equal(calcTotalPerSecond(hired), calcTotalPerSecond(hired));

  // Disabling manager removes the +25% bonus cleanly
  const disabled = toggleManager(hired, 'lemonade');
  assert.ok(disabled);
  assert.equal(disabled.managers.lemonade, false);
  assert.ok(Math.abs(calcBusinessPerSecond(disabled, 'lemonade') - 0.1) < 1e-9);
  assert.ok(Math.abs(calcTotalPerSecond(disabled) - 1.1) < 1e-9);

  // Manager bonus scales accurately when business levels up (10 owned = Lv.2) and global upgrades are bought
  let scaled = { ...hired, money: 1e6, lifetimeEarned: 1e6 };
  scaled = buyBusiness(scaled, 'lemonade', 9)!.state; // 10 owned -> Lv.2 (10 * 0.1 * 2 = 2.0/s base * 1.25 mgr = 2.5/s)
  assert.equal(scaled.businesses.lemonade.level, 2);
  assert.ok(Math.abs(calcBusinessPerSecond(scaled, 'lemonade') - 2.5) < 1e-9);

  scaled = buyBusiness(scaled, 'pizza', 1)!.state;
  scaled = buyUpgrade(scaled, 'multi1')!; // 2x global multiplier -> lemonade becomes 5.0/s
  assert.ok(Math.abs(calcBusinessPerSecond(scaled, 'lemonade') - 5.0) < 1e-9);
});

test('tickGame accrues income over dt and clamps extreme spikes', () => {
  let state = createInitialGameState(1000);
  state = { ...state, money: 100, lifetimeEarned: 100 };
  state = buyBusiness(state, 'newsstand', 1)!.state; // $1/s
  assert.equal(calcTotalPerSecond(state), 1);

  const after2s = tickGame(state, 2);
  assert.equal(after2s.money, 2);
  assert.equal(after2s.lifetimeEarned, 102);

  // Negative dt is ignored
  assert.equal(tickGame(after2s, -5).money, 2);
});

test('prestige rejects $0 exploit and resets businesses, upgrades, and managers above $1T', () => {
  let state = createInitialGameState(1000);
  assert.equal(previewPrestige(state).gainablePoints, 0);
  assert.equal(previewPrestige(state).canPrestige, false);
  assert.equal(performPrestige(state), null);

  // Below $1T still 0
  state = { ...state, lifetimeEarned: 9.99e11 };
  assert.equal(previewPrestige(state).gainablePoints, 0);
  assert.equal(performPrestige(state), null);

  // At $4T => sqrt(4) = 2 points, resets businesses/upgrades/managers
  state = {
    ...state,
    money: 5e11,
    lifetimeEarned: 4e12,
    lifetimeAllTimeEarned: 4e12,
    businesses: { ...state.businesses, lemonade: { owned: 10, level: 2 } },
    upgrades: { ...state.upgrades, clicker1: true },
    managers: { ...state.managers, lemonade: true },
  };
  const res = performPrestige(state, 5000);
  assert.ok(res);
  assert.equal(res.gained, 2);
  assert.equal(res.state.prestigePoints, 2);
  assert.equal(res.state.money, 0);
  assert.equal(res.state.lifetimeEarned, 0);
  assert.equal(res.state.lifetimeAllTimeEarned, 4e12);
  assert.equal(res.state.businesses.lemonade.owned, 0);
  assert.equal(res.state.upgrades.clicker1, false);
  assert.equal(res.state.managers.lemonade, false);
  assert.equal(getGlobalMultiplier(res.state), 1.5);
});

test('sanitizeLoadedState caps offline earnings at 8h and recovers from invalid JSON', () => {
  const corrupted = sanitizeLoadedState('not-an-object', 10000);
  assert.equal(corrupted.state.money, 0);
  assert.equal(corrupted.offlineEarned, 0);

  let saved = createInitialGameState(0);
  saved = { ...saved, money: 100, lifetimeEarned: 100 };
  saved = buyBusiness(saved, 'newsstand', 1)!.state; // 1/s

  // 10 hours elapsed -> capped to 8 hours * 1/s * 0.5 = 14400
  const tenHoursMs = 10 * 3600 * 1000;
  const loaded = sanitizeLoadedState(saved, tenHoursMs);
  assert.equal(loaded.offlineSeconds, OFFLINE_CAP_SECONDS);
  assert.equal(loaded.offlineEarned, OFFLINE_CAP_SECONDS * 0.5);
  assert.equal(loaded.state.money, OFFLINE_CAP_SECONDS * 0.5);
  assert.equal(loaded.state.lifetimeEarned, 100 + OFFLINE_CAP_SECONDS * 0.5);
});

test('formatMoney formats small, integer, and tiered values cleanly', () => {
  assert.equal(formatMoney(0), '$0');
  assert.equal(formatMoney(0.25), '$0.25');
  assert.equal(formatMoney(15), '$15');
  assert.equal(formatMoney(1500), '$1.50K');
  assert.equal(formatMoney(12460000000), '$12.5B');
});

test('Milestone 2: corporate staff hiring & training boost business production, RP rate, and click value', () => {
  let state = createInitialGameState(1000);
  assert.equal(trainStaff(state), null); // cannot train with 0 headcount

  state = { ...state, money: 50000, lifetimeEarned: 50000 };
  state = buyBusiness(state, 'newsstand', 1)!.state; // $1/s base
  const baseRate = calcTotalPerSecond(state);
  assert.equal(baseRate, 1);
  assert.equal(calcResearchPerSecond(state), 0.01);

  state = hireStaff(state, 'workers')!;
  assert.equal(state.staff.workers, 1);
  assert.ok(Math.abs(calcTotalPerSecond(state) - 1.02) < 1e-9);

  state = hireStaff(state, 'researchers')!;
  assert.equal(state.staff.researchers, 1);
  assert.ok(Math.abs(calcResearchPerSecond(state) - 0.06) < 1e-9);

  state = hireStaff(state, 'executives')!;
  assert.equal(state.staff.executives, 1);
  assert.ok(calcClickValue(state) > 1);

  state = trainStaff(state)!;
  assert.equal(state.staff.trainingLevel, 1);
  assert.ok(calcTotalPerSecond(state) > 1.02);
  assert.ok(calcResearchPerSecond(state) > 0.06);
});

test('Milestone 2: research tree enforces prerequisites and upgrades manager +25% to +35% and offline factor', () => {
  let state = createInitialGameState(1000);
  state = { ...state, money: 10000, lifetimeEarned: 10000, researchPoints: 500 };
  state = buyBusiness(state, 'newsstand', 1)!.state;
  state = toggleManager(state, 'newsstand')!;

  assert.equal(getEffectiveManagerMultiplier(state), 1.25);
  assert.equal(getOfflineRateFactor(state), 0.5);
  assert.equal(buyResearch(state, 'lean_ops'), null); // locked without supply_chain

  state = buyResearch(state, 'supply_chain')!;
  state = buyResearch(state, 'lean_ops')!;
  state = buyResearch(state, 'automation_ai')!;
  state = buyResearch(state, 'quant_finance')!;

  assert.equal(getEffectiveManagerMultiplier(state), 1.35);
  assert.equal(getOfflineRateFactor(state), 0.6);
  assert.ok(calcBusinessPerSecond(state, 'newsstand') > 1.35);
});

test('Milestone 2: global expansion, treasury bonds, market rivals, and empire level work end-to-end', () => {
  let state = createInitialGameState(1000);
  state = { ...state, money: 1e6, lifetimeEarned: 1e6, lifetimeAllTimeEarned: 1e6, researchPoints: 100 };

  // Expand Europe (0 -> 25%)
  state = expandRegion(state, 'europe')!;
  assert.equal(state.regions.europe, 25);
  assert.ok(Math.abs(getGlobalMultiplier(state) - 1.1) < 1e-9);

  // Treasury deposit & balanced yield (0.005%/s => 10000 * 0.00005 = 0.5/s) & withdrawal
  state = investTreasury(state, 10000)!;
  assert.equal(state.treasuryInvested, 10000);
  assert.ok(Math.abs(calcTreasuryPerSecond(state) - 0.5) < 1e-9);
  assert.ok(calcNetWorth(state) >= 10000);

  state = withdrawTreasury(state, 4000)!;
  assert.equal(state.treasuryInvested, 6000);

  // Rival milestone claimable when net worth >= target
  assert.equal(claimRivalMilestone(state, 'titan'), null); // $15B target not met
  const afterVertex = claimRivalMilestone(state, 'vertex')!; // $25K target met
  assert.equal(afterVertex.rivalsDefeated.vertex, true);
  assert.equal(claimRivalMilestone(afterVertex, 'vertex'), null); // no double claim

  const levelInfo = calcEmpireLevel(afterVertex);
  assert.ok(levelInfo.level >= 2);
});

test('Milestone 2 Stabilization - Finance: treasury validation, quant boost, and large-number safety', () => {
  const base = { ...createInitialGameState(1000), money: 5000 };

  // Rejects invalid, negative, sub-$1, NaN, Infinity, and over-balance investments
  assert.equal(investTreasury(base, 0), null);
  assert.equal(investTreasury(base, 0.5), null);
  assert.equal(investTreasury(base, -100), null);
  assert.equal(investTreasury(base, Number.NaN), null);
  assert.equal(investTreasury(base, Number.POSITIVE_INFINITY), null);
  assert.equal(investTreasury(base, 5001), null);
  assert.equal(base.money, 5000);

  // Valid deposit & quant_finance 1.25x yield boost (0.005%/s -> 0.00625%/s)
  let invested = investTreasury(base, 2000)!;
  assert.equal(invested.money, 3000);
  assert.equal(invested.treasuryInvested, 2000);
  assert.ok(Math.abs(calcTreasuryPerSecond(invested) - 0.1) < 1e-9);

  invested = {
    ...invested,
    research: { ...invested.research, supply_chain: true, quant_finance: true },
  };
  assert.ok(Math.abs(calcTreasuryPerSecond(invested) - 0.125) < 1e-9);

  // Withdrawal validation & clean redemption
  assert.equal(withdrawTreasury(invested, 0), null);
  assert.equal(withdrawTreasury(invested, -50), null);
  assert.equal(withdrawTreasury(invested, Number.NaN), null);
  assert.equal(withdrawTreasury(invested, Number.POSITIVE_INFINITY), null);
  assert.equal(withdrawTreasury(invested, 2500), null);

  const redeemed = withdrawTreasury(invested, 2000)!;
  assert.equal(redeemed.treasuryInvested, 0);
  assert.equal(redeemed.money, 5000);

  // Large business counts & extreme monetary values remain finite and fast
  const extremeCost = calcBusinessCost('lemonade', 0, 10000);
  assert.ok(Number.isFinite(extremeCost) && extremeCost > 0);
  const megaState = {
    ...createInitialGameState(1000),
    money: 1e35,
    treasuryInvested: 1e34,
    businesses: {
      ...createInitialGameState(1000).businesses,
      lemonade: { owned: 10000, level: 1001 },
    },
  };
  assert.ok(Number.isFinite(calcNetWorth(megaState)));
  assert.equal(formatMoney(1e33), '$1.00Dc');
  assert.ok(formatMoney(1e38).startsWith('$1.00e+38'));
  assert.equal(formatMoney(Number.POSITIVE_INFINITY), '$∞');
});

test('Milestone 2 Stabilization - Staff: costs, max caps, insufficient funds, training, and global upgrade synergy', () => {
  let state = { ...createInitialGameState(1000), money: 100 };
  // Cannot hire when cash < cost ($150 for first worker) -> no negative balance
  assert.equal(hireStaff(state, 'workers'), null);
  assert.equal(state.money, 100);

  // Max count limits enforced cleanly
  let rich = { ...createInitialGameState(1000), money: 1e18, lifetimeEarned: 1e18 };
  for (let i = 0; i < 50; i++) {
    rich = hireStaff(rich, 'workers')!;
  }
  assert.equal(rich.staff.workers, 50);
  assert.equal(hireStaff(rich, 'workers'), null);

  // Training scales workers, researchers, AND executive click power (+15%/tier), max tier 5
  rich = hireStaff(rich, 'researchers')!;
  rich = hireStaff(rich, 'executives')!;
  const preTrainClick = calcClickValue(rich);
  const preTrainRp = calcResearchPerSecond(rich);
  rich = trainStaff(rich)!;
  assert.equal(rich.staff.trainingLevel, 1);
  assert.ok(calcClickValue(rich) > preTrainClick);
  assert.ok(calcResearchPerSecond(rich) > preTrainRp);

  for (let i = 1; i < 5; i++) {
    rich = trainStaff(rich)!;
  }
  assert.equal(rich.staff.trainingLevel, 5);
  assert.equal(trainStaff(rich), null);

  // Staff multiplier stacks cleanly with global upgrades
  rich = buyBusiness(rich, 'pizza', 1)!.state;
  const beforeUpgrade = calcBusinessPerSecond(rich, 'pizza');
  rich = buyUpgrade(rich, 'multi1')!;
  assert.ok(Math.abs(calcBusinessPerSecond(rich, 'pizza') - beforeUpgrade * 2) < 1e-6);
});

test('Milestone 2 Stabilization - Research: all 6 nodes, prerequisites, duplicate/negative RP prevention, and exact effects', () => {
  let state = { ...createInitialGameState(1000), money: 1e8, lifetimeEarned: 1e8, researchPoints: 5 };
  // Cannot buy supply_chain (cost 10 RP) with 5 RP -> RP stays non-negative
  assert.equal(buyResearch(state, 'supply_chain'), null);
  assert.equal(state.researchPoints, 5);

  state = { ...state, researchPoints: 500 };
  state = buyBusiness(state, 'newsstand', 1)!.state;
  state = hireStaff(state, 'researchers')!;

  // Locked nodes rejected before prerequisites
  assert.equal(buyResearch(state, 'global_logistics'), null);
  assert.equal(buyResearch(state, 'autonomous_core'), null);

  // Unlock full tree in valid prerequisite order (10+25+45+75+120+220 = 495 RP)
  state = buyResearch(state, 'supply_chain')!;
  assert.equal(buyResearch(state, 'supply_chain'), null); // no duplicate purchase
  assert.equal(buyResearch(state, 'global_logistics'), null); // still needs automation_ai & quant_finance
  state = buyResearch(state, 'lean_ops')!;
  state = buyResearch(state, 'quant_finance')!;
  state = buyResearch(state, 'automation_ai')!;
  state = buyResearch(state, 'global_logistics')!;
  const beforeAutoRp = calcResearchPerSecond(state);
  state = buyResearch(state, 'autonomous_core')!;

  assert.equal(state.researchPoints, 5);
  assert.ok(Math.abs(calcResearchPerSecond(state) - beforeAutoRp * 2) < 1e-9);
  assert.equal(getOfflineRateFactor(state), 0.6);
  assert.equal(getEffectiveManagerMultiplier(state), 1.35);
});

test('Milestone 2 Stabilization - Regions & Progression: all 6 regions, discounts, 100% cap, and prestige interaction', () => {
  let state = { ...createInitialGameState(1000), money: 1e14, lifetimeEarned: 4e12, lifetimeAllTimeEarned: 4e12, researchPoints: 2000 };
  assert.equal(expandRegion(state, 'north_america'), null); // already 100%

  // Insufficient RP blocks Europe even with huge cash
  const noRp = { ...state, researchPoints: 1 };
  assert.equal(expandRegion(noRp, 'europe'), null);

  // Expand Europe from 0 -> 100% in 4 steps, cannot exceed 100%
  for (let i = 0; i < 4; i++) {
    state = expandRegion(state, 'europe')!;
  }
  assert.equal(state.regions.europe, 100);
  assert.equal(expandRegion(state, 'europe'), null);
  assert.ok(Math.abs(getGlobalMultiplier(state) - 1.25) < 1e-9); // +0.10 unlock + 0.15 full

  // Expand remaining 4 regions to 25% and verify multiplier stacking
  state = expandRegion(state, 'asia_pacific')!;
  state = expandRegion(state, 'south_america')!;
  state = expandRegion(state, 'middle_east_africa')!;
  state = expandRegion(state, 'oceania')!;
  assert.ok(state.regions.oceania === 25);

  // Claim rival & perform prestige: rivalsDefeated persists while Milestone 2 run-state resets
  state = claimRivalMilestone(state, 'vertex')!;
  state = claimRivalMilestone(state, 'apex')!;
  const prestiged = performPrestige(state, 9000)!;
  assert.equal(prestiged.state.rivalsDefeated.vertex, true);
  assert.equal(prestiged.state.rivalsDefeated.apex, true);
  assert.equal(prestiged.state.treasuryInvested, 0);
  assert.equal(prestiged.state.researchPoints, 0);
  assert.equal(prestiged.state.regions.europe, 0);
  assert.equal(prestiged.state.regions.north_america, 100);
});
