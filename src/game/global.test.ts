import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMarketRankings,
  calcCompetitorRevenuePerSecond,
  setAIDifficulty,
  tickAICompetition,
} from './competitionEngine';
import {
  COUNTRY_EVENTS,
  CURRENT_SAVE_VERSION,
  INTERNATIONAL_RESEARCH_NODES,
  MAX_BRANCH_OPERATING_LEVEL,
  MAX_COUNTRY_BRANCH_LEVEL,
  MAX_LOCAL_TRAINING_LEVEL,
  MAX_LOCAL_WORKERS_PER_COUNTRY,
  OFFLINE_CAP_SECONDS,
  REGIONS,
} from './data';
import {
  acquireRival,
  adjustBranchPrice,
  adjustCountrySalary,
  assignBranchBusiness,
  assignWorkersToBranch,
  buyBusiness,
  buyIntlResearch,
  buyResearch,
  calcBusinessPerSecond,
  calcCountryBranchBreakdown,
  calcCountryMarketShares,
  calcCountryRankings,
  calcGlobalBranchesSummary,
  calcInternationalBranchBreakdown,
  calcRegionalPerformance,
  calcTotalExpensesPerSecond,
  calcTotalGlobalBranchesExpensesPerSecond,
  calcTotalGlobalBranchesGrossPerSecond,
  calcTotalGlobalBranchesPerSecond,
  calcTotalPerSecond,
  calcWorkforceComparison,
  claimRivalMilestone,
  createInitialGameState,
  enterCountry,
  expandRegion,
  getBranchOpenCost,
  getBranchOperatingLevelCost,
  getBranchUpgradeCost,
  getCountryBranchOpenCost,
  getCountryBranchUpgradeCost,
  getCountryEntryCost,
  getCountryExpansionPreview,
  getCountryUnassignedWorkers,
  getLocalStaffHireCost,
  hireStaff,
  isCountryMarketEligible,
  isIntlResearchUnlocked,
  openCountryBranch,
  openInternationalBranch,
  performPrestige,
  recruitAndAssignBranchWorker,
  recruitLocalEmployee,
  sanitizeLoadedState,
  tickGame,
  toggleInternationalBranchStatus,
  triggerCountryEvent,
  upgradeBranchOperatingLevel,
  upgradeCountryBranch,
  upgradeInternationalBranch,
  upgradeLocalStaffTraining,
} from './engine';
import { COUNTRY_MARKETS, COUNTRY_MARKET_MAP } from './globalData';
import type { CountryId } from './types';

const EXPECTED_COUNTRIES: CountryId[] = [
  'us',
  'uk',
  'gh',
  'ca',
  'de',
  'fr',
  'jp',
  'cn',
  'in',
  'au',
  'br',
  'za',
  'ng',
  'ae',
  'sg',
  'kr',
  'ch',
  'nl',
  'mx',
  'sa',
];

test('Milestone 5: defines exact 20 unique country markets across all 6 regions with distinct modifiers', () => {
  assert.equal(COUNTRY_MARKETS.length, 20);
  const ids = new Set(COUNTRY_MARKETS.map((m) => m.id));
  const codes = new Set(COUNTRY_MARKETS.map((m) => m.code));
  assert.equal(ids.size, 20);
  assert.equal(codes.size, 20);

  for (const expectedId of EXPECTED_COUNTRIES) {
    assert.ok(expectedId in COUNTRY_MARKET_MAP, `Missing required country ${expectedId}`);
  }

  for (const reg of REGIONS) {
    const inRegion = COUNTRY_MARKETS.filter((m) => m.regionId === reg.id);
    assert.ok(inRegion.length >= 1, `Region ${reg.id} should contain at least 1 country market`);
  }

  for (const market of COUNTRY_MARKETS) {
    assert.ok(market.marketSize > 0);
    assert.ok(market.demandIndex > 0.8 && market.demandIndex < 1.6);
    assert.ok(market.operatingCostFactor > 0.5 && market.operatingCostFactor < 1.5);
    assert.ok(market.taxRate > 0 && market.taxRate < 0.4);
    assert.ok(market.growthRate > 0 && market.growthRate < 0.25);
    assert.ok(market.salaryIndex >= 0.4 && market.salaryIndex <= 1.4);
    assert.ok(market.specialtySectors.length >= 2);
    assert.ok(market.opportunities.length >= 2);
    assert.ok(market.summary.length > 20);
  }
});

test('Milestone 5: initial state has 0 entered countries/branches and preserves M1-M4 baseline income & expenses', () => {
  let state = { ...createInitialGameState(0), money: 1000 };
  state = buyBusiness(state, 'newsstand', 1)!.state;
  const summary = calcGlobalBranchesSummary(state);
  assert.equal(summary.countriesEntered, 0);
  assert.equal(summary.openedCount, 0);
  assert.equal(summary.netPerSec, 0);
  assert.equal(calcTotalGlobalBranchesGrossPerSecond(state), 0);
  assert.equal(calcTotalGlobalBranchesExpensesPerSecond(state), 0);
  assert.equal(calcTotalGlobalBranchesPerSecond(state), 0);
  assert.equal(calcTotalPerSecond(state), calcBusinessPerSecond(state, 'newsstand'));
  assert.equal(calcTotalExpensesPerSecond(state), 0);
});

test('Milestone 5: enforces eligibility, preview risk/payback, cost discounts, and duplicate entry protection', () => {
  let state = {
    ...createInitialGameState(0),
    money: 5_000_000,
    lifetimeEarned: 5_000_000,
    lifetimeAllTimeEarned: 5_000_000,
    researchPoints: 500,
  };

  // Before owning 1 unit, even US (minOwnedUnits: 1) is ineligible
  assert.equal(isCountryMarketEligible(state, 'us').eligible, false);
  assert.equal(enterCountry(state, 'us'), null);

  state = buyBusiness(state, 'lemonade', 1)!.state;
  assert.equal(isCountryMarketEligible(state, 'us').eligible, true);
  assert.equal(isCountryMarketEligible(state, 'uk').eligible, false);
  assert.equal(enterCountry(state, 'uk'), null);

  // Preview reports cost, risk assessment, and estimated payback
  const preview = getCountryExpansionPreview(state, 'us')!;
  assert.equal(preview.eligible, true);
  assert.ok(preview.costCash > 0);
  assert.ok(preview.riskScore >= 12 && preview.riskScore <= 98);
  assert.ok(['Low', 'Moderate', 'Elevated', 'High'].includes(preview.riskLevel));
  assert.ok(preview.projectedNetPerSec > 0);
  assert.ok(preview.estimatedPaybackSeconds !== null && preview.estimatedPaybackSeconds > 0);

  // Discounts from executives & global_logistics apply cleanly
  const baseOpenCost = getCountryEntryCost(state, 'us')!;
  state = hireStaff(state, 'executives')!;
  state = buyResearch(state, 'supply_chain')!;
  state = buyResearch(state, 'lean_ops')!;
  state = buyResearch(state, 'quant_finance')!;
  state = buyResearch(state, 'automation_ai')!;
  state = buyResearch(state, 'global_logistics')!;
  const discountedCost = getCountryEntryCost(state, 'us')!;
  assert.ok(discountedCost.cash < baseOpenCost.cash);

  // Insufficient cash rejected
  const broke = { ...state, money: discountedCost.cash - 1 };
  assert.equal(enterCountry(broke, 'us'), null);

  // Enter US cleanly, record investment history, and reject duplicate entry
  const beforeCash = state.money;
  state = enterCountry(state, 'us')!;
  assert.equal(state.money, beforeCash - discountedCost.cash);
  assert.equal(state.globalExpansion.countries.us.entered, true);
  assert.equal(state.globalExpansion.branches.length, 1);
  assert.equal(state.globalExpansion.branches[0].countryId, 'us');
  assert.equal(state.globalExpansion.branches[0].businessId, 'lemonade');
  assert.equal(state.globalExpansion.investmentHistory.length, 1);
  assert.equal(enterCountry(state, 'us'), null);
  assert.equal(getCountryBranchOpenCost(state, 'us'), null);
});

test('Milestone 5: multi-branch math, operating & upgrade tiers, pause/resume, pricing, and zero double-counting', () => {
  let state = {
    ...createInitialGameState(0),
    money: 500_000_000,
    lifetimeEarned: 500_000_000,
    lifetimeAllTimeEarned: 500_000_000,
    researchPoints: 1000,
  };
  state = buyBusiness(state, 'carwash', 5)!.state;
  state = buyBusiness(state, 'bank', 2)!.state;

  // Enter US with carwash (Services, non-specialty in US), then swap to bank (Finance, specialty in US)
  state = openCountryBranch(state, 'us', 'carwash')!;
  const nonSpec = calcCountryBranchBreakdown(state, 'us');
  assert.equal(nonSpec.sectorSynergy, 1);
  assert.ok(nonSpec.grossPerSec > 0);
  assert.ok(nonSpec.totalExpensesPerSec > 0);
  assert.ok(Math.abs(nonSpec.netPerSec - (nonSpec.grossPerSec - nonSpec.totalExpensesPerSec)) < 1e-6);

  assert.equal(assignBranchBusiness(state, 'us', 'space'), null);
  state = assignBranchBusiness(state, 'us', 'bank')!;
  const spec = calcCountryBranchBreakdown(state, 'us');
  assert.ok(spec.sectorSynergy >= 1.15); // Bank matches Finance opportunity (+15%)

  // Open a second branch in US (carwash)
  assert.ok(getBranchOpenCost(state, 'us', 'carwash') !== null);
  state = openInternationalBranch(state, 'us', 'carwash')!;
  assert.equal(state.globalExpansion.branches.length, 2);
  // Duplicate branch same business in same country rejected
  assert.equal(openInternationalBranch(state, 'us', 'carwash'), null);

  const bankBranch = state.globalExpansion.branches.find((b) => b.businessId === 'bank')!;
  const beforeNet = calcInternationalBranchBreakdown(state, bankBranch).netProfitPerSec;

  // Upgrade branch tier 1 -> MAX_COUNTRY_BRANCH_LEVEL and operatingLevel 1 -> MAX_BRANCH_OPERATING_LEVEL
  for (let lv = 1; lv < MAX_COUNTRY_BRANCH_LEVEL; lv++) {
    const upCost = getBranchUpgradeCost(state, bankBranch.id)!;
    assert.equal(upCost.nextLevel, lv + 1);
    state = upgradeInternationalBranch(state, bankBranch.id)!;
  }
  assert.equal(getCountryBranchUpgradeCost(state, 'us'), null);
  assert.equal(upgradeCountryBranch(state, 'us'), null);

  for (let opLv = 1; opLv < MAX_BRANCH_OPERATING_LEVEL; opLv++) {
    const opCost = getBranchOperatingLevelCost(state, bankBranch.id)!;
    assert.equal(opCost.nextOperatingLevel, opLv + 1);
    state = upgradeBranchOperatingLevel(state, bankBranch.id)!;
  }
  assert.equal(upgradeBranchOperatingLevel(state, bankBranch.id), null);

  const upgradedBranch = state.globalExpansion.branches.find((b) => b.id === bankBranch.id)!;
  const afterNet = calcInternationalBranchBreakdown(state, upgradedBranch).netProfitPerSec;
  assert.ok(afterNet > beforeNet);

  // Price adjustment bounds & revenue response
  state = adjustBranchPrice(state, bankBranch.id, 1.25)!;
  assert.equal(
    state.globalExpansion.branches.find((b) => b.id === bankBranch.id)!.priceMultiplier,
    1.25
  );

  // Pause branch stops both its revenue and expenses cleanly
  const activeGross = calcTotalGlobalBranchesGrossPerSecond(state);
  state = toggleInternationalBranchStatus(state, bankBranch.id)!;
  const pausedGross = calcTotalGlobalBranchesGrossPerSecond(state);
  assert.ok(pausedGross < activeGross);
  state = toggleInternationalBranchStatus(state, bankBranch.id)!;
  assert.ok(Math.abs(calcTotalGlobalBranchesGrossPerSecond(state) - activeGross) < 1e-6);

  // Verify zero double counting: totalRate - totalExpenses === domestic + global net
  const expectedNetPerSec = calcTotalPerSecond(state) - calcTotalExpensesPerSecond(state);
  const domesticRate =
    calcBusinessPerSecond(state, 'carwash') + calcBusinessPerSecond(state, 'bank');
  const intlNet = calcTotalGlobalBranchesPerSecond(state);
  assert.ok(Math.abs(expectedNetPerSec - (domesticRate + intlNet)) < 1e-6);

  // Expand Europe & enter UK to check regional performance & market rankings parity
  state = buyResearch(state, 'supply_chain')!;
  state = buyBusiness(state, 'newsstand', 5)!.state;
  state = expandRegion(state, 'europe')!;
  state = enterCountry(state, 'uk', 'newsstand')!;

  const perf = calcRegionalPerformance(state);
  const naPerf = perf.find((r) => r.regionId === 'north_america')!;
  const euPerf = perf.find((r) => r.regionId === 'europe')!;
  assert.equal(naPerf.openedBranches, 2);
  assert.equal(euPerf.openedBranches, 1);

  const summary = calcGlobalBranchesSummary(state);
  assert.equal(summary.countriesEntered, 2);
  assert.equal(summary.openedCount, 3);
  assert.ok(Math.abs(summary.netPerSec - (naPerf.netPerSec + euPerf.netPerSec)) < 1e-5);

  const rankings = buildMarketRankings(state, 'revenue');
  const playerRow = rankings.find((r) => r.isPlayer)!;
  assert.ok(Math.abs(playerRow.revenuePerSec - calcTotalPerSecond(state)) < 1e-5);
  assert.ok(Math.abs(playerRow.expensesPerSec - calcTotalExpensesPerSecond(state)) < 1e-5);
});

test('Milestone 5: local employees hiring, branch assignment, salary review, training, and workforce comparison', () => {
  let state = {
    ...createInitialGameState(0),
    money: 500_000_000,
    lifetimeEarned: 500_000_000,
    lifetimeAllTimeEarned: 500_000_000,
    researchPoints: 500,
  };
  state = buyBusiness(state, 'bank', 3)!.state;
  state = enterCountry(state, 'us', 'bank')!;
  const branchId = state.globalExpansion.branches[0].id;

  // Cannot hire in unentered country
  assert.equal(recruitLocalEmployee(state, 'uk', 'workers'), null);
  // Cannot train with 0 local staff
  assert.equal(upgradeLocalStaffTraining(state, 'us'), null);

  // Recruit workers, specialists, and managers
  state = recruitLocalEmployee(state, 'us', 'workers')!;
  state = recruitLocalEmployee(state, 'us', 'workers')!;
  state = recruitLocalEmployee(state, 'us', 'specialists')!;
  state = recruitLocalEmployee(state, 'us', 'managers')!;

  assert.equal(state.globalExpansion.countries.us.localStaff.workers, 2);
  assert.equal(state.globalExpansion.countries.us.localStaff.specialists, 1);
  assert.equal(state.globalExpansion.countries.us.localStaff.managers, 1);
  // Auto-assigned to active branch
  assert.equal(state.globalExpansion.branches[0].assignedWorkers, 2);
  assert.equal(getCountryUnassignedWorkers(state, 'us'), 0);

  // Reassign worker count down -> updates unassigned count; over-assignment rejected
  state = assignWorkersToBranch(state, branchId, 1)!;
  assert.equal(getCountryUnassignedWorkers(state, 'us'), 1);
  assert.equal(assignWorkersToBranch(state, branchId, 5), null);
  state = assignWorkersToBranch(state, branchId, 2)!;

  // Salary adjustment & training boost productivity
  const beforeWorkforce = calcWorkforceComparison(state)[0];
  state = adjustCountrySalary(state, 'us', 1.25)!;
  for (let i = 0; i < MAX_LOCAL_TRAINING_LEVEL; i++) {
    state = upgradeLocalStaffTraining(state, 'us')!;
  }
  assert.equal(upgradeLocalStaffTraining(state, 'us'), null);
  const afterWorkforce = calcWorkforceComparison(state)[0];
  assert.ok(afterWorkforce.productivityScore > beforeWorkforce.productivityScore);
  assert.equal(afterWorkforce.salaryMultiplier, 1.25);
});

test('Milestone 5: unlocks and applies all 6 international research nodes, 7 bounded country events, and safe offline decay', () => {
  let state = {
    ...createInitialGameState(0),
    money: 5_000_000_000,
    lifetimeEarned: 5_000_000_000,
    lifetimeAllTimeEarned: 5_000_000_000,
    researchPoints: 50_000,
  };
  state = buyBusiness(state, 'bank', 5)!.state;
  state = buyBusiness(state, 'lemonade', 25)!.state;
  state = hireStaff(state, 'executives')!;
  state = buyResearch(state, 'supply_chain')!;
  state = buyResearch(state, 'lean_ops')!;
  state = buyResearch(state, 'quant_finance')!;
  state = buyResearch(state, 'automation_ai')!;
  state = expandRegion(state, 'europe')!;
  state = expandRegion(state, 'europe')!;
  state = expandRegion(state, 'asia_pacific')!;
  state = expandRegion(state, 'asia_pacific')!;

  // Enter 6 countries so all tier 1..4 international research nodes unlock
  for (const cId of ['us', 'ca', 'mx', 'uk', 'de', 'fr'] as const) {
    state = enterCountry(state, cId, 'bank')!;
  }

  assert.equal(INTERNATIONAL_RESEARCH_NODES.length, 6);
  for (const node of INTERNATIONAL_RESEARCH_NODES) {
    assert.ok(isIntlResearchUnlocked(state, node.id), `${node.id} should be unlocked`);
    const next = buyIntlResearch(state, node.id);
    assert.ok(next, `Should buy ${node.id}`);
    state = next;
  }
  // Duplicate purchase rejected
  assert.equal(buyIntlResearch(state, 'global_market_intel'), null);

  // Verify all 7 country events apply cleanly and decay boundedly
  assert.equal(COUNTRY_EVENTS.length, 7);
  const baseGross = calcTotalGlobalBranchesGrossPerSecond(state);
  const withBoom = triggerCountryEvent(state, 'us', 'economic_boom')!;
  const boomGross = calcTotalGlobalBranchesGrossPerSecond(withBoom);
  assert.ok(boomGross > baseGross);

  // Advance playtime past boom duration (180s) -> boom expires cleanly
  let ticked = withBoom;
  for (let i = 0; i < 4; i++) {
    ticked = tickGame(ticked, 60);
  }
  assert.equal(
    ticked.globalExpansion.activeCountryEvents.some(
      (e) => e.countryId === 'us' && e.id === 'economic_boom'
    ),
    false
  );

  // Offline progression with an active 60s country event over 8h must NOT apply event for full 8h
  const now = 100_000_000;
  const savedAt = now - OFFLINE_CAP_SECONDS * 1000;
  const offlineWithoutEv = sanitizeLoadedState({ ...state, saveVersion: CURRENT_SAVE_VERSION, lastSave: savedAt }, now);
  const offlineWithEv = sanitizeLoadedState(
    { ...withBoom, saveVersion: CURRENT_SAVE_VERSION, lastSave: savedAt },
    now
  );
  // 60s out of 28,800s is < 1% of window, so 8h offline earnings differ by far less than 5%
  assert.ok(offlineWithEv.offlineEarned > offlineWithoutEv.offlineEarned);
  assert.ok(offlineWithEv.offlineEarned < offlineWithoutEv.offlineEarned * 1.05);
  assert.equal(offlineWithEv.state.globalExpansion.activeCountryEvents.length, 0);
});

test('Milestone 5: country rankings, AI international fairness, acquired rival freeze, and prestige reset', () => {
  let state = {
    ...setAIDifficulty(createInitialGameState(0), 'expert'),
    money: 500_000_000,
    lifetimeEarned: 500_000_000,
    lifetimeAllTimeEarned: 500_000_000,
    researchPoints: 500,
  };
  state = buyBusiness(state, 'bank', 5)!.state;
  state = enterCountry(state, 'us', 'bank')!;

  // Give titan capital + prerequisites to expand internationally cleanly
  state = {
    ...state,
    aiCompetition: {
      ...state.aiCompetition,
      competitors: {
        ...state.aiCompetition.competitors,
        titan: {
          ...state.aiCompetition.competitors.titan,
          cash: 500_000,
          researchPoints: 500,
          decisionCooldownSeconds: 0,
          businesses: {
            ...state.aiCompetition.competitors.titan.businesses,
            bank: { owned: 5, level: 1 },
          },
        },
      },
    },
  };

  for (let i = 0; i < 15; i++) {
    state = tickAICompetition(state, 5);
  }

  // Country rankings work across all 6 metrics without NaNs
  for (const metric of ['revenue', 'profit', 'marketShare', 'branches', 'growth', 'efficiency'] as const) {
    const rows = calcCountryRankings(state, metric);
    assert.equal(rows.length, 20);
    for (const r of rows) {
      assert.ok(Number.isFinite(r.grossRevenuePerSec));
      assert.ok(Number.isFinite(r.netProfitPerSec));
    }
  }
  const shares = calcCountryMarketShares(state, 'us');
  assert.ok(shares.playerShare > 0 && shares.playerShare <= 1);

  // Acquiring vertex freezes all its operations including international
  state = claimRivalMilestone(state, 'vertex')!;
  state = acquireRival(state, 'vertex')!;
  assert.equal(calcCompetitorRevenuePerSecond(state.aiCompetition.competitors.vertex, null, state), 0);

  // Prestige resets all entered countries, branches, intl research, events cleanly
  const prestState = performPrestige({ ...state, lifetimeEarned: 4e12 }, 999_999)!;
  assert.equal(prestState.state.globalExpansion.countries.us.entered, false);
  assert.equal(prestState.state.globalExpansion.branches.length, 0);
  assert.equal(prestState.state.globalExpansion.research.global_market_intel, false);
  assert.equal(calcTotalGlobalBranchesGrossPerSecond(prestState.state), 0);
});

test('Milestone 5: recruitAndAssignBranchWorker directly hires and assigns workers onto secondary and paused branches', () => {
  let state = {
    ...createInitialGameState(0),
    money: 500_000_000,
    lifetimeEarned: 500_000_000,
    lifetimeAllTimeEarned: 500_000_000,
    researchPoints: 500,
  };
  state = buyBusiness(state, 'bank', 5)!.state;
  state = buyBusiness(state, 'pizza', 5)!.state;
  state = enterCountry(state, 'us', 'bank')!;
  state = openInternationalBranch(state, 'us', 'pizza')!;

  const firstBranch = state.globalExpansion.branches[0];
  const secondBranch = state.globalExpansion.branches[1];
  assert.equal(firstBranch.assignedWorkers, 0);
  assert.equal(secondBranch.assignedWorkers, 0);

  // Invalid branchId returns null
  assert.equal(recruitAndAssignBranchWorker(state, 'nonexistent:branch'), null);

  // Hiring directly on the second branch deducts exact cost and leaves first branch at 0
  const cashBefore = state.money;
  const firstHireCost = getLocalStaffHireCost('us', 'workers', 0);
  const nextState = recruitAndAssignBranchWorker(state, secondBranch.id)!;
  assert.ok(nextState);
  assert.equal(cashBefore - nextState.money, firstHireCost);
  assert.equal(nextState.globalExpansion.countries.us.localStaff.workers, 1);
  assert.equal(nextState.globalExpansion.branches[0].assignedWorkers, 0);
  assert.equal(nextState.globalExpansion.branches[1].assignedWorkers, 1);
  assert.equal(getCountryUnassignedWorkers(nextState, 'us'), 0);

  // Works even when the target branch is paused
  state = toggleInternationalBranchStatus(nextState, secondBranch.id)!;
  assert.equal(state.globalExpansion.branches[1].status, 'paused');
  const pausedHireCost = getLocalStaffHireCost('us', 'workers', 1);
  state = { ...state, money: pausedHireCost + 10 };
  const afterPausedHire = recruitAndAssignBranchWorker(state, secondBranch.id)!;
  assert.ok(afterPausedHire);
  assert.equal(afterPausedHire.money, 10);
  assert.equal(afterPausedHire.globalExpansion.countries.us.localStaff.workers, 2);
  assert.equal(afterPausedHire.globalExpansion.branches[1].assignedWorkers, 2);

  // Insufficient cash returns null
  const nextCost = getLocalStaffHireCost('us', 'workers', 2);
  assert.equal(
    recruitAndAssignBranchWorker({ ...afterPausedHire, money: nextCost - 1 }, secondBranch.id),
    null
  );

  // Rejects once MAX_LOCAL_WORKERS_PER_COUNTRY (40) is reached
  let cappedState = { ...afterPausedHire, money: 500_000_000 };
  for (let i = 2; i < MAX_LOCAL_WORKERS_PER_COUNTRY; i++) {
    cappedState = recruitAndAssignBranchWorker(cappedState, secondBranch.id)!;
    assert.ok(cappedState, `Should hire worker ${i + 1}`);
  }
  assert.equal(cappedState.globalExpansion.countries.us.localStaff.workers, MAX_LOCAL_WORKERS_PER_COUNTRY);
  assert.equal(cappedState.globalExpansion.branches[1].assignedWorkers, MAX_LOCAL_WORKERS_PER_COUNTRY);
  assert.equal(recruitAndAssignBranchWorker(cappedState, secondBranch.id), null);
});

