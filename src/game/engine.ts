import {
  ACHIEVEMENTS,
  ACHIEVEMENT_BONUS_PER_UNLOCK,
  ACHIEVEMENT_MAP,
  ASSET_CLASSES,
  ASSET_CLASS_MAP,
  ASSET_LIQUIDATION_RATE,
  BUSINESSES,
  BUSINESS_MAP,
  COST_GROWTH_RATE,
  CURRENT_SAVE_VERSION,
  LOAN_INTEREST_RATE,
  MANAGER_INCOME_MULTIPLIER,
  MANAGER_UPGRADED_MULTIPLIER,
  MARKET_EVENTS,
  MARKET_EVENT_COOLDOWN_SECONDS,
  MARKET_EVENT_MAP,
  MAX_BUSINESS_MODERNIZATION_TIER,
  MAX_STAFF_TRAINING_LEVEL,
  OFFLINE_CAP_SECONDS,
  OFFLINE_QUANT_RATE_FACTOR,
  OFFLINE_RATE_FACTOR,
  PRESTIGE_BONUS_PER_POINT,
  PRESTIGE_DIVISOR,
  REGIONS,
  REGION_MAP,
  RESEARCH_MAP,
  RESEARCH_NODES,
  RIVALS,
  RIVAL_ACQUISITION_BONUS,
  RIVAL_MAP,
  STAFF_ROLE_MAP,
  TREASURY_YIELD_RATE,
  UPGRADES,
  UPGRADE_MAP,
  checkUpgradeUnlock,
} from './data';
import {
  MAX_SAFE_FINITE_MONEY,
  calcBusinessCostShared,
  calcBusinessModernizationCostShared,
  calcModernizationMultiplierShared,
  calcPortfolioValuationShared,
  calcRegionMultiplierShared,
  calcResearchMultiplierShared,
  calcResearchPerSecondShared,
  calcStaffHireCostShared,
  calcStaffProductionMultiplierShared,
  calcTotalPortfolioPerSecondShared,
  getActiveEventBusinessMultiplierShared,
  getRegionNextCostShared,
} from './economyMath';
import {
  calcCompetitionPressureModifier,
  createInitialAICompetitionState,
  sanitizeAICompetitionState,
  syncFullCompetitorAcquisition,
  tickAICompetition,
} from './competitionEngine';
import {
  adjustBranchPrice as adjustBranchPriceCore,
  adjustCountrySalary as adjustCountrySalaryCore,
  assignBranchBusiness as assignBranchBusinessCore,
  assignWorkersToBranch as assignWorkersToBranchCore,
  buyIntlResearch as buyIntlResearchCore,
  calcCountryBranchBreakdown as calcCountryBranchBreakdownCore,
  calcCountryMarketShares as calcCountryMarketSharesCore,
  calcCountryRankings as calcCountryRankingsCore,
  calcGlobalBranchesSummary as calcGlobalBranchesSummaryCore,
  calcInternationalBranchBreakdown as calcInternationalBranchBreakdownCore,
  calcRegionalPerformance as calcRegionalPerformanceCore,
  calcTotalGlobalBranchesExpensesPerSecond as calcTotalGlobalBranchesExpensesPerSecondCore,
  calcTotalGlobalBranchesGrossPerSecond as calcTotalGlobalBranchesGrossPerSecondCore,
  calcTotalGlobalBranchesPerSecond as calcTotalGlobalBranchesPerSecondCore,
  calcWorkforceComparison as calcWorkforceComparisonCore,
  createInitialGlobalExpansionState,
  enterCountry as enterCountryCore,
  getBranchOpenCost,
  getBranchOperatingLevelCost,
  getBranchUpgradeCost,
  getCountryBranchOpenCost,
  getCountryBranchUpgradeCost,
  getCountryEntryCost,
  getCountryExpansionPreview as getCountryExpansionPreviewCore,
  getCountryUnassignedWorkers,
  getLocalStaffHireCost,
  getLocalTrainingCost,
  isCountryMarketEligible,
  isIntlResearchUnlocked,
  openCountryBranch as openCountryBranchCore,
  openInternationalBranch,
  recruitAndAssignBranchWorker,
  recruitLocalEmployee,
  sanitizeGlobalExpansionState,
  tickGlobalExpansion,
  toggleInternationalBranchStatus,
  triggerCountryEvent,
  upgradeBranchOperatingLevel,
  upgradeCountryBranch as upgradeCountryBranchCore,
  upgradeInternationalBranch,
  upgradeLocalStaffTraining,
} from './globalEngine';
import type {
  AchievementId,
  ActiveCountryEvent,
  ActiveMarketEvent,
  AssetClassId,
  BusinessId,
  BusinessState,
  CountryBranchBreakdown,
  CountryEventId,
  CountryExpansionPreview,
  CountryId,
  CountryRankingRow,
  EmpireLevelInfo,
  GameSettings,
  GameState,
  GlobalRankingMetric,
  InternationalBranchBreakdown,
  IntlResearchId,
  LocalStaffRole,
  MarketEventId,
  MultiplierBreakdown,
  PrestigePreview,
  RegionId,
  RegionalPerformanceSummary,
  ResearchId,
  RivalId,
  StaffRole,
  StaffState,
  UpgradeId,
  WorkforceComparisonRow,
} from './types';

export function createEmptyBusinesses(): Record<BusinessId, BusinessState> {
  const map = {} as Record<BusinessId, BusinessState>;
  for (const b of BUSINESSES) {
    map[b.id] = { owned: 0, level: 1 };
  }
  return map;
}

export function createEmptyUpgrades(): Record<UpgradeId, boolean> {
  const map = {} as Record<UpgradeId, boolean>;
  for (const u of UPGRADES) {
    map[u.id] = false;
  }
  return map;
}

export function createEmptyManagers(): Record<BusinessId, boolean> {
  const map = {} as Record<BusinessId, boolean>;
  for (const b of BUSINESSES) {
    map[b.id] = false;
  }
  return map;
}

export function createEmptyStaff(): StaffState {
  return {
    workers: 0,
    researchers: 0,
    executives: 0,
    trainingLevel: 0,
  };
}

export function createEmptyResearch(): Record<ResearchId, boolean> {
  const map = {} as Record<ResearchId, boolean>;
  for (const r of RESEARCH_NODES) {
    map[r.id] = false;
  }
  return map;
}

export function createInitialRegions(): Record<RegionId, number> {
  const map = {} as Record<RegionId, number>;
  for (const reg of REGIONS) {
    map[reg.id] = reg.id === 'north_america' ? 100 : 0;
  }
  return map;
}

export function createEmptyRivals(): Record<RivalId, boolean> {
  const map = {} as Record<RivalId, boolean>;
  for (const rv of RIVALS) {
    map[rv.id] = false;
  }
  return map;
}

export function createEmptyAchievements(): Record<AchievementId, boolean> {
  const map = {} as Record<AchievementId, boolean>;
  for (const ach of ACHIEVEMENTS) {
    map[ach.id] = false;
  }
  return map;
}

export function createEmptyModernization(): Record<BusinessId, number> {
  const map = {} as Record<BusinessId, number>;
  for (const b of BUSINESSES) {
    map[b.id] = 0;
  }
  return map;
}

export function createEmptyAssetPortfolio(): Record<AssetClassId, number> {
  const map = {} as Record<AssetClassId, number>;
  for (const asset of ASSET_CLASSES) {
    map[asset.id] = 0;
  }
  return map;
}

export function createDefaultSettings(): GameSettings {
  return {
    soundMuted: false,
    showParticles: true,
    confirmPrestige: true,
  };
}

export function createInitialGameState(now = Date.now()): GameState {
  return {
    saveVersion: CURRENT_SAVE_VERSION,
    money: 0,
    prestigePoints: 0,
    totalPrestiges: 0,
    lifetimeEarned: 0,
    lifetimeAllTimeEarned: 0,
    totalClicks: 0,
    playTimeSeconds: 0,
    lastSave: now,
    businesses: createEmptyBusinesses(),
    upgrades: createEmptyUpgrades(),
    managers: createEmptyManagers(),
    offlineEarnings: 0,
    researchPoints: 0,
    staff: createEmptyStaff(),
    research: createEmptyResearch(),
    regions: createInitialRegions(),
    treasuryInvested: 0,
    rivalsDefeated: createEmptyRivals(),
    loanPrincipal: 0,
    totalLoansRepaid: 0,
    achievements: createEmptyAchievements(),
    rivalsAcquired: createEmptyRivals(),
    activeEvent: null,
    eventCooldownSeconds: MARKET_EVENT_COOLDOWN_SECONDS,
    businessModernization: createEmptyModernization(),
    assetPortfolio: createEmptyAssetPortfolio(),
    settings: createDefaultSettings(),
    aiCompetition: createInitialAICompetitionState('normal'),
    globalExpansion: createInitialGlobalExpansionState(),
  };
}

function safeNonNegNumber(val: unknown, fallback = 0): number {
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
    return fallback;
  }
  return val;
}

export function sanitizeLoadedState(
  raw: unknown,
  now = Date.now()
): { state: GameState; offlineEarned: number; offlineSeconds: number } {
  const fresh = createInitialGameState(now);
  if (!raw || typeof raw !== 'object') {
    return { state: fresh, offlineEarned: 0, offlineSeconds: 0 };
  }

  const record = raw as Record<string, unknown>;
  const businesses = createEmptyBusinesses();
  const rawBiz = (record.businesses && typeof record.businesses === 'object'
    ? record.businesses
    : {}) as Record<string, unknown>;

  for (const b of BUSINESSES) {
    const entry = rawBiz[b.id];
    if (entry && typeof entry === 'object') {
      const e = entry as Record<string, unknown>;
      const owned = Math.floor(safeNonNegNumber(e.owned, 0));
      businesses[b.id] = {
        owned,
        level: 1 + Math.floor(owned / 10),
      };
    }
  }

  const upgrades = createEmptyUpgrades();
  const rawUpg = (record.upgrades && typeof record.upgrades === 'object'
    ? record.upgrades
    : {}) as Record<string, unknown>;
  for (const u of UPGRADES) {
    upgrades[u.id] = rawUpg[u.id] === true;
  }

  const managers = createEmptyManagers();
  const rawMgr = (record.managers && typeof record.managers === 'object'
    ? record.managers
    : {}) as Record<string, unknown>;
  for (const b of BUSINESSES) {
    managers[b.id] = businesses[b.id].owned > 0 && rawMgr[b.id] === true;
  }

  const rawStaff = (record.staff && typeof record.staff === 'object'
    ? record.staff
    : {}) as Record<string, unknown>;
  const staff: StaffState = {
    workers: Math.min(STAFF_ROLE_MAP.workers.maxCount, Math.floor(safeNonNegNumber(rawStaff.workers, 0))),
    researchers: Math.min(
      STAFF_ROLE_MAP.researchers.maxCount,
      Math.floor(safeNonNegNumber(rawStaff.researchers, 0))
    ),
    executives: Math.min(
      STAFF_ROLE_MAP.executives.maxCount,
      Math.floor(safeNonNegNumber(rawStaff.executives, 0))
    ),
    trainingLevel: Math.min(
      MAX_STAFF_TRAINING_LEVEL,
      Math.floor(safeNonNegNumber(rawStaff.trainingLevel, 0))
    ),
  };

  const research = createEmptyResearch();
  const rawResearch = (record.research && typeof record.research === 'object'
    ? record.research
    : {}) as Record<string, unknown>;
  for (const r of RESEARCH_NODES) {
    research[r.id] = rawResearch[r.id] === true;
  }

  const regions = createInitialRegions();
  const rawRegions = (record.regions && typeof record.regions === 'object'
    ? record.regions
    : {}) as Record<string, unknown>;
  for (const reg of REGIONS) {
    if (reg.id === 'north_america') {
      regions[reg.id] = 100;
    } else if (rawRegions[reg.id] !== undefined) {
      const pct = Math.min(100, Math.floor(safeNonNegNumber(rawRegions[reg.id], 0)));
      regions[reg.id] = Math.floor(pct / 25) * 25;
    }
  }

  const rivalsDefeated = createEmptyRivals();
  const rawRivals = (record.rivalsDefeated && typeof record.rivalsDefeated === 'object'
    ? record.rivalsDefeated
    : {}) as Record<string, unknown>;
  for (const rv of RIVALS) {
    rivalsDefeated[rv.id] = rawRivals[rv.id] === true;
  }

  const rivalsAcquired = createEmptyRivals();
  const rawRivalsAcquired = (record.rivalsAcquired && typeof record.rivalsAcquired === 'object'
    ? record.rivalsAcquired
    : {}) as Record<string, unknown>;
  for (const rv of RIVALS) {
    rivalsAcquired[rv.id] = rivalsDefeated[rv.id] && rawRivalsAcquired[rv.id] === true;
  }

  const achievements = createEmptyAchievements();
  const rawAchievements = (record.achievements && typeof record.achievements === 'object'
    ? record.achievements
    : {}) as Record<string, unknown>;
  for (const ach of ACHIEVEMENTS) {
    achievements[ach.id] = rawAchievements[ach.id] === true;
  }

  let activeEvent: ActiveMarketEvent | null = null;
  if (record.activeEvent && typeof record.activeEvent === 'object') {
    const rawEv = record.activeEvent as Record<string, unknown>;
    const evId = rawEv.id;
    const rem = rawEv.remainingSeconds;
    if (
      typeof evId === 'string' &&
      evId in MARKET_EVENT_MAP &&
      typeof rem === 'number' &&
      Number.isFinite(rem) &&
      rem > 0
    ) {
      const cfg = MARKET_EVENT_MAP[evId as MarketEventId];
      activeEvent = {
        id: evId as MarketEventId,
        remainingSeconds: Math.min(cfg.durationSeconds, rem),
      };
    }
  }

  const eventCooldownSeconds = safeNonNegNumber(
    record.eventCooldownSeconds,
    MARKET_EVENT_COOLDOWN_SECONDS
  );

  const money = safeNonNegNumber(record.money, 0);
  const prestigePoints = Math.floor(safeNonNegNumber(record.prestigePoints, 0));
  const totalPrestiges = Math.floor(safeNonNegNumber(record.totalPrestiges, 0));
  const lifetimeEarned = safeNonNegNumber(record.lifetimeEarned, money);
  const lifetimeAllTimeEarned = Math.max(
    lifetimeEarned,
    safeNonNegNumber(record.lifetimeAllTimeEarned, lifetimeEarned)
  );
  const totalClicks = Math.floor(safeNonNegNumber(record.totalClicks, 0));
  const playTimeSeconds = safeNonNegNumber(record.playTimeSeconds, 0);
  const researchPoints = safeNonNegNumber(record.researchPoints, 0);
  const treasuryInvested = safeNonNegNumber(record.treasuryInvested, 0);
  const loanPrincipal = safeNonNegNumber(record.loanPrincipal, 0);
  const totalLoansRepaid = Math.floor(safeNonNegNumber(record.totalLoansRepaid, 0));

  const rawLastSave =
    typeof record.lastSave === 'number' &&
    Number.isFinite(record.lastSave) &&
    record.lastSave >= 0 &&
    record.lastSave <= now
      ? record.lastSave
      : now;

  const businessModernization = createEmptyModernization();
  const rawMod = (record.businessModernization && typeof record.businessModernization === 'object'
    ? record.businessModernization
    : {}) as Record<string, unknown>;
  for (const b of BUSINESSES) {
    if (businesses[b.id].owned > 0) {
      businessModernization[b.id] = Math.min(
        MAX_BUSINESS_MODERNIZATION_TIER,
        Math.floor(safeNonNegNumber(rawMod[b.id], 0))
      );
    }
  }

  const assetPortfolio = createEmptyAssetPortfolio();
  const rawPortfolio = (record.assetPortfolio && typeof record.assetPortfolio === 'object'
    ? record.assetPortfolio
    : {}) as Record<string, unknown>;
  for (const asset of ASSET_CLASSES) {
    assetPortfolio[asset.id] = Math.floor(safeNonNegNumber(rawPortfolio[asset.id], 0));
  }

  const rawSettings = (record.settings && typeof record.settings === 'object'
    ? record.settings
    : {}) as Record<string, unknown>;
  const settings: GameSettings = {
    soundMuted: rawSettings.soundMuted === true,
    showParticles: rawSettings.showParticles !== false,
    confirmPrestige: rawSettings.confirmPrestige !== false,
  };

  const sourceVersion =
    typeof record.saveVersion === 'number' && Number.isInteger(record.saveVersion)
      ? record.saveVersion
      : 1;
  const aiCompetition = sanitizeAICompetitionState(record.aiCompetition, rivalsAcquired);
  const globalExpansion = sanitizeGlobalExpansionState(
    record.globalExpansion,
    businesses,
    sourceVersion
  );

  const hydrated: GameState = {
    saveVersion: CURRENT_SAVE_VERSION,
    money,
    prestigePoints,
    totalPrestiges,
    lifetimeEarned,
    lifetimeAllTimeEarned,
    totalClicks,
    playTimeSeconds,
    lastSave: now,
    businesses,
    upgrades,
    managers,
    offlineEarnings: 0,
    researchPoints,
    staff,
    research,
    regions,
    treasuryInvested,
    rivalsDefeated,
    loanPrincipal,
    totalLoansRepaid,
    achievements,
    rivalsAcquired,
    activeEvent,
    eventCooldownSeconds,
    businessModernization,
    assetPortfolio,
    settings,
    aiCompetition,
    globalExpansion,
  };

  const diffSeconds = Math.max(0, (now - rawLastSave) / 1000);
  const cappedSeconds = Math.min(diffSeconds, OFFLINE_CAP_SECONDS);
  const offlineRate = getOfflineRateFactor(hydrated);
  const offlineTotals = calcOfflineProgressTotals(hydrated, cappedSeconds, offlineRate);
  const { netDelta, offlineEarned, offlineRP, decayedCountryEvents } = offlineTotals;
  if (cappedSeconds > 0 && hydrated.globalExpansion.activeCountryEvents.length > 0) {
    hydrated.globalExpansion = {
      ...hydrated.globalExpansion,
      activeCountryEvents: decayedCountryEvents,
    };
  }

  if (netDelta >= 0 && netDelta > 0) {
    hydrated.money += netDelta;
    hydrated.lifetimeEarned += netDelta;
    hydrated.lifetimeAllTimeEarned += netDelta;
    hydrated.offlineEarnings = netDelta;
  } else if (netDelta < 0) {
    const shortfall = -netDelta;
    const paidFromCash = Math.min(hydrated.money, shortfall);
    hydrated.money = Math.max(0, hydrated.money - paidFromCash);
    const unpaid = Math.max(0, shortfall - paidFromCash);
    const nextLoan = hydrated.loanPrincipal + unpaid;
    hydrated.loanPrincipal = Number.isFinite(nextLoan)
      ? Math.min(MAX_SAFE_FINITE_MONEY, nextLoan)
      : MAX_SAFE_FINITE_MONEY;
  }
  if (offlineRP > 0) {
    hydrated.researchPoints += offlineRP;
  }

  return {
    state: hydrated,
    offlineEarned,
    offlineSeconds: offlineEarned > 0 ? cappedSeconds : 0,
  };
}

export function getOfflineRateFactor(state: GameState): number {
  return state.research?.quant_finance ? OFFLINE_QUANT_RATE_FACTOR : OFFLINE_RATE_FACTOR;
}

export function getEffectiveManagerMultiplier(state: GameState): number {
  return state.research?.automation_ai ? MANAGER_UPGRADED_MULTIPLIER : MANAGER_INCOME_MULTIPLIER;
}

export function calcStaffProductionMultiplier(state: GameState): number {
  return calcStaffProductionMultiplierShared(state.staff);
}

export function calcResearchMultiplier(state: GameState): number {
  return calcResearchMultiplierShared(state.research);
}

export function calcRegionMultiplier(state: GameState): number {
  return calcRegionMultiplierShared(state.regions);
}

export function calcAchievementMultiplier(state: GameState): number {
  let unlocked = 0;
  for (const ach of ACHIEVEMENTS) {
    if (state.achievements?.[ach.id]) {
      unlocked++;
    }
  }
  return 1 + unlocked * ACHIEVEMENT_BONUS_PER_UNLOCK;
}

export function calcRivalAcquisitionMultiplier(state: GameState): number {
  let acquired = 0;
  for (const rv of RIVALS) {
    if (state.rivalsAcquired?.[rv.id]) {
      acquired++;
    }
  }
  return 1 + acquired * RIVAL_ACQUISITION_BONUS;
}

export function getActiveEventBusinessMultiplier(
  state: GameState,
  businessId: BusinessId
): number {
  return getActiveEventBusinessMultiplierShared(state.activeEvent, businessId);
}

export function getActiveEventClickMultiplier(state: GameState): number {
  const active = state.activeEvent;
  if (!active || active.remainingSeconds <= 0) return 1;
  return MARKET_EVENT_MAP[active.id]?.clickMultiplier ?? 1;
}

export function getActiveEventTreasuryMultiplier(state: GameState): number {
  const active = state.activeEvent;
  if (!active || active.remainingSeconds <= 0) return 1;
  return MARKET_EVENT_MAP[active.id]?.treasuryMultiplier ?? 1;
}

export function getActiveEventResearchMultiplier(state: GameState): number {
  const active = state.activeEvent;
  if (!active || active.remainingSeconds <= 0) return 1;
  return MARKET_EVENT_MAP[active.id]?.researchRateMultiplier ?? 1;
}

export function getMultiplierBreakdown(state: GameState): MultiplierBreakdown {
  const prestigeMultiplier = 1 + state.prestigePoints * PRESTIGE_BONUS_PER_POINT;
  const staffMultiplier = calcStaffProductionMultiplier(state);
  const researchMultiplier = calcResearchMultiplier(state);
  const regionMultiplier = calcRegionMultiplier(state);
  const achievementMultiplier = calcAchievementMultiplier(state);
  const acquisitionMultiplier = calcRivalAcquisitionMultiplier(state);
  const upgradeMultipliers: Array<{ id: UpgradeId; name: string; factor: number }> = [];
  let totalMultiplier =
    prestigeMultiplier *
    staffMultiplier *
    researchMultiplier *
    regionMultiplier *
    achievementMultiplier *
    acquisitionMultiplier;

  for (const u of UPGRADES) {
    if (state.upgrades[u.id] && u.type !== 'click') {
      upgradeMultipliers.push({ id: u.id, name: u.name, factor: u.value });
      totalMultiplier *= u.value;
    }
  }

  return {
    prestigeMultiplier,
    staffMultiplier,
    researchMultiplier,
    regionMultiplier,
    achievementMultiplier,
    acquisitionMultiplier,
    upgradeMultipliers,
    totalMultiplier,
  };
}

export function getGlobalMultiplier(state: GameState): number {
  return getMultiplierBreakdown(state).totalMultiplier;
}

export function getBusinessManagerMultiplier(
  state: GameState,
  businessId: BusinessId
): number {
  const st = state.businesses[businessId];
  if (!st || st.owned <= 0) return 1;
  return state.managers[businessId] ? getEffectiveManagerMultiplier(state) : 1;
}

export function calcBusinessModernizationCost(
  businessId: BusinessId,
  currentTier: number
): number {
  return calcBusinessModernizationCostShared(businessId, currentTier);
}

export function calcBusinessModernizationMultiplier(
  state: GameState,
  businessId: BusinessId
): number {
  return calcModernizationMultiplierShared(state.businessModernization?.[businessId] ?? 0);
}

export function calcBusinessBasePerSecond(state: GameState, businessId: BusinessId): number {
  const cfg = BUSINESS_MAP[businessId];
  const st = state.businesses[businessId];
  if (!cfg || !st || st.owned <= 0) return 0;
  return (
    st.owned *
    cfg.basePS *
    st.level *
    calcBusinessModernizationMultiplier(state, businessId) *
    getBusinessManagerMultiplier(state, businessId) *
    getActiveEventBusinessMultiplier(state, businessId) *
    calcCompetitionPressureModifier(state.aiCompetition, businessId, st.owned)
  );
}

export function calcBusinessPerSecond(state: GameState, businessId: BusinessId): number {
  return calcBusinessBasePerSecond(state, businessId) * getGlobalMultiplier(state);
}

export function calcTreasuryPerSecond(state: GameState): number {
  const principal = state.treasuryInvested ?? 0;
  if (!Number.isFinite(principal) || principal <= 0) return 0;
  const boost = state.research?.quant_finance ? 1.25 : 1;
  const rate =
    principal * TREASURY_YIELD_RATE * boost * getActiveEventTreasuryMultiplier(state);
  return Number.isFinite(rate) ? rate : MAX_SAFE_FINITE_MONEY;
}

export function calcPortfolioAssetValue(state: GameState, assetId: AssetClassId): number {
  const cfg = ASSET_CLASS_MAP[assetId];
  if (!cfg) return 0;
  const qty = Math.max(0, Math.floor(state.assetPortfolio?.[assetId] ?? 0));
  return qty * cfg.unitPrice;
}

export function calcPortfolioValuation(state: GameState): number {
  return calcPortfolioValuationShared(state.assetPortfolio);
}

export function calcPortfolioAssetPerSecond(state: GameState, assetId: AssetClassId): number {
  const cfg = ASSET_CLASS_MAP[assetId];
  if (!cfg) return 0;
  const val = calcPortfolioAssetValue(state, assetId);
  return val * cfg.yieldRatePerSec;
}

export function calcTotalPortfolioPerSecond(state: GameState): number {
  return calcTotalPortfolioPerSecondShared(state.assetPortfolio);
}

export function calcTotalGlobalBranchesGrossPerSecond(
  state: GameState,
  activeCountryEventsOverride?: ActiveCountryEvent[]
): number {
  return calcTotalGlobalBranchesGrossPerSecondCore(
    state,
    calcBusinessPerSecond,
    activeCountryEventsOverride
  );
}

export function calcTotalGlobalBranchesExpensesPerSecond(
  state: GameState,
  activeCountryEventsOverride?: ActiveCountryEvent[]
): number {
  return calcTotalGlobalBranchesExpensesPerSecondCore(
    state,
    calcBusinessPerSecond,
    activeCountryEventsOverride
  );
}

export function calcTotalGlobalBranchesPerSecond(state: GameState): number {
  return calcTotalGlobalBranchesPerSecondCore(state, calcBusinessPerSecond);
}

export function calcCountryBranchBreakdown(
  state: GameState,
  countryId: CountryId
): CountryBranchBreakdown {
  return calcCountryBranchBreakdownCore(state, countryId, calcBusinessPerSecond);
}

export function calcGlobalBranchesSummary(state: GameState) {
  return calcGlobalBranchesSummaryCore(state, calcBusinessPerSecond);
}

export function calcRegionalPerformance(state: GameState): RegionalPerformanceSummary[] {
  return calcRegionalPerformanceCore(state, calcBusinessPerSecond);
}

export function calcTotalPerSecond(state: GameState): number {
  let baseTotal = 0;
  for (const b of BUSINESSES) {
    baseTotal += calcBusinessBasePerSecond(state, b.id);
  }
  return (
    baseTotal * getGlobalMultiplier(state) +
    calcTreasuryPerSecond(state) +
    calcTotalPortfolioPerSecond(state) +
    calcTotalGlobalBranchesGrossPerSecond(state)
  );
}

export function calcTotalExpensesPerSecond(state: GameState): number {
  return (
    calcLoanInterestPerSecond(state) + calcTotalGlobalBranchesExpensesPerSecond(state)
  );
}

export function calcOfflineProgressTotals(
  state: GameState,
  cappedSeconds: number,
  offlineRate: number
): {
  netDelta: number;
  offlineEarned: number;
  offlineRP: number;
  decayedCountryEvents: ActiveCountryEvent[];
} {
  const activeEvents = state.globalExpansion?.activeCountryEvents ?? [];
  const decayedCountryEvents =
    cappedSeconds > 0
      ? activeEvents
          .map((e) => ({ ...e, remainingSeconds: e.remainingSeconds - cappedSeconds }))
          .filter((e) => e.remainingSeconds > 0)
      : activeEvents.map((e) => ({ ...e }));

  const offlineRP = cappedSeconds * calcResearchPerSecond(state) * offlineRate;
  const offlineInterest = (state.loanPrincipal ?? 0) * LOAN_INTEREST_RATE * cappedSeconds;
  const nonIntlPerSec =
    calcTotalPerSecond(state) - calcTotalGlobalBranchesGrossPerSecond(state);

  if (
    cappedSeconds <= 0 ||
    activeEvents.length === 0 ||
    (state.globalExpansion?.branches?.length ?? 0) === 0
  ) {
    const gross = cappedSeconds * calcTotalPerSecond(state) * offlineRate;
    const intlExp = cappedSeconds * calcTotalGlobalBranchesExpensesPerSecond(state) * offlineRate;
    const netDelta = gross - intlExp - offlineInterest;
    return {
      netDelta,
      offlineEarned: netDelta > 0 ? netDelta : 0,
      offlineRP,
      decayedCountryEvents,
    };
  }

  // Exact piecewise integration over active country event expiry points
  const cuts = Array.from(
    new Set([
      0,
      ...activeEvents
        .map((e) => e.remainingSeconds)
        .filter((r) => r > 0 && r < cappedSeconds),
      cappedSeconds,
    ])
  ).sort((a, b) => a - b);

  let intlGross = 0;
  let intlExp = 0;
  for (let i = 0; i < cuts.length - 1; i++) {
    const t0 = cuts[i];
    const dt = cuts[i + 1] - t0;
    if (dt <= 0) continue;
    const activeAtSlice = activeEvents.filter((e) => e.remainingSeconds > t0);
    intlGross +=
      dt * calcTotalGlobalBranchesGrossPerSecond(state, activeAtSlice) * offlineRate;
    intlExp +=
      dt * calcTotalGlobalBranchesExpensesPerSecond(state, activeAtSlice) * offlineRate;
  }

  const grossOfflineEarned = cappedSeconds * nonIntlPerSec * offlineRate + intlGross;
  const netDelta = grossOfflineEarned - intlExp - offlineInterest;
  return {
    netDelta,
    offlineEarned: netDelta > 0 ? netDelta : 0,
    offlineRP,
    decayedCountryEvents,
  };
}

export function calcResearchPerSecond(state: GameState): number {
  const anyOwned = BUSINESSES.some((b) => state.businesses[b.id].owned > 0);
  return calcResearchPerSecondShared(anyOwned, state.staff, state.research, state.activeEvent);
}

export function calcClickValue(state: GameState): number {
  let baseClick = 1;
  if (state.upgrades.clicker1) baseClick += UPGRADE_MAP.clicker1.value;
  if (state.upgrades.clicker2) baseClick += UPGRADE_MAP.clicker2.value;
  const trainingScale = 1 + (state.staff?.trainingLevel ?? 0) * 0.15;
  const executiveBonus = 1 + (state.staff?.executives ?? 0) * 0.05 * trainingScale;
  const leanClickBonus = state.research?.lean_ops ? 1.1 : 1;
  return (
    baseClick *
    executiveBonus *
    leanClickBonus *
    getActiveEventClickMultiplier(state) *
    getGlobalMultiplier(state)
  );
}

export function calcBusinessCost(
  businessId: BusinessId,
  currentOwned: number,
  quantity: number
): number {
  return calcBusinessCostShared(businessId, currentOwned, quantity);
}

export function calcMaxAffordableQuantity(
  businessId: BusinessId,
  currentOwned: number,
  money: number,
  maxCap = 100
): { quantity: number; cost: number } {
  const cfg = BUSINESS_MAP[businessId];
  if (!cfg || !Number.isFinite(currentOwned) || !Number.isFinite(money) || money <= 0) {
    return { quantity: 0, cost: 0 };
  }

  let quantity = 0;
  let totalCost = 0;
  while (quantity < maxCap) {
    const nextCost = Math.floor(
      cfg.baseCost * Math.pow(COST_GROWTH_RATE, currentOwned + quantity)
    );
    if (totalCost + nextCost > money) break;
    totalCost += nextCost;
    quantity++;
  }

  return { quantity, cost: totalCost };
}

export function isBusinessUnlocked(state: GameState, businessId: BusinessId): boolean {
  if (businessId === 'lemonade') return true;
  const st = state.businesses[businessId];
  if (st && st.owned > 0) return true;
  const cfg = BUSINESS_MAP[businessId];
  if (!cfg) return false;
  return state.money >= cfg.baseCost || state.lifetimeEarned >= cfg.baseCost;
}

export function isUpgradeUnlocked(state: GameState, upgradeId: UpgradeId): boolean {
  return checkUpgradeUnlock(state, upgradeId);
}

export function applyClick(state: GameState): { state: GameState; earned: number } {
  const earned = calcClickValue(state);
  return {
    earned,
    state: {
      ...state,
      money: state.money + earned,
      lifetimeEarned: state.lifetimeEarned + earned,
      lifetimeAllTimeEarned: state.lifetimeAllTimeEarned + earned,
      totalClicks: state.totalClicks + 1,
    },
  };
}

export function buyBusiness(
  state: GameState,
  businessId: BusinessId,
  quantity: number
): { state: GameState; bought: number; cost: number } | null {
  if (quantity <= 0) return null;
  if (!isBusinessUnlocked(state, businessId)) return null;

  const current = state.businesses[businessId];
  if (!current) return null;

  const cost = calcBusinessCost(businessId, current.owned, quantity);
  if (state.money < cost) return null;

  const nextOwned = current.owned + quantity;
  const nextLevel = 1 + Math.floor(nextOwned / 10);

  return {
    bought: quantity,
    cost,
    state: {
      ...state,
      money: state.money - cost,
      businesses: {
        ...state.businesses,
        [businessId]: {
          owned: nextOwned,
          level: nextLevel,
        },
      },
    },
  };
}

export function buyUpgrade(state: GameState, upgradeId: UpgradeId): GameState | null {
  const cfg = UPGRADE_MAP[upgradeId];
  if (!cfg) return null;
  if (state.upgrades[upgradeId]) return null;
  if (!isUpgradeUnlocked(state, upgradeId)) return null;
  if (state.money < cfg.cost) return null;

  return {
    ...state,
    money: state.money - cfg.cost,
    upgrades: {
      ...state.upgrades,
      [upgradeId]: true,
    },
  };
}

export function toggleManager(state: GameState, businessId: BusinessId): GameState | null {
  const current = state.businesses[businessId];
  if (!current || current.owned <= 0) return null;

  return {
    ...state,
    managers: {
      ...state.managers,
      [businessId]: !state.managers[businessId],
    },
  };
}

export function modernizeBusiness(state: GameState, businessId: BusinessId): GameState | null {
  const st = state.businesses[businessId];
  if (!st || st.owned <= 0) return null;
  const currentTier = state.businessModernization?.[businessId] ?? 0;
  if (currentTier >= MAX_BUSINESS_MODERNIZATION_TIER) return null;
  const cost = calcBusinessModernizationCost(businessId, currentTier);
  if (cost <= 0 || state.money < cost) return null;

  return {
    ...state,
    money: Math.max(0, state.money - cost),
    businessModernization: {
      ...state.businessModernization,
      [businessId]: currentTier + 1,
    },
  };
}

// Milestone 2: Staff & Training
export function calcStaffHireCost(role: StaffRole, currentCount: number): number {
  return calcStaffHireCostShared(role, currentCount);
}

export function hireStaff(state: GameState, role: StaffRole): GameState | null {
  const cfg = STAFF_ROLE_MAP[role];
  if (!cfg) return null;
  const current = state.staff[role];
  if (current >= cfg.maxCount) return null;
  const cost = calcStaffHireCost(role, current);
  if (state.money < cost) return null;

  return {
    ...state,
    money: state.money - cost,
    staff: {
      ...state.staff,
      [role]: current + 1,
    },
  };
}

export function calcStaffTrainingCost(currentLevel: number): number {
  return Math.floor(2500 * Math.pow(4, currentLevel));
}

export function trainStaff(state: GameState): GameState | null {
  if (state.staff.trainingLevel >= MAX_STAFF_TRAINING_LEVEL) return null;
  const totalHeadcount =
    state.staff.workers + state.staff.researchers + state.staff.executives;
  if (totalHeadcount <= 0) return null;
  const cost = calcStaffTrainingCost(state.staff.trainingLevel);
  if (state.money < cost) return null;

  return {
    ...state,
    money: state.money - cost,
    staff: {
      ...state.staff,
      trainingLevel: state.staff.trainingLevel + 1,
    },
  };
}

// Milestone 2: Research Tree
export function isResearchUnlocked(state: GameState, id: ResearchId): boolean {
  const cfg = RESEARCH_MAP[id];
  if (!cfg) return false;
  return cfg.requires.every((req) => state.research[req]);
}

export function buyResearch(state: GameState, id: ResearchId): GameState | null {
  const cfg = RESEARCH_MAP[id];
  if (!cfg) return null;
  if (state.research[id]) return null;
  if (!isResearchUnlocked(state, id)) return null;
  if (state.researchPoints < cfg.costRP) return null;

  return {
    ...state,
    researchPoints: state.researchPoints - cfg.costRP,
    research: {
      ...state.research,
      [id]: true,
    },
  };
}

// Milestone 2: Global Expansion
export function calcExpansionDiscount(state: GameState): number {
  const execDiscount = Math.min(0.25, (state.staff?.executives ?? 0) * 0.01);
  const researchDiscount = state.research?.global_logistics ? 0.1 : 0;
  return Math.min(0.35, execDiscount + researchDiscount);
}

export function getRegionNextCost(
  state: GameState,
  regionId: RegionId
): { cash: number; rp: number; nextProgress: number; isUnlock: boolean } | null {
  return getRegionNextCostShared(
    state.regions,
    state.staff?.executives ?? 0,
    Boolean(state.research?.global_logistics),
    regionId
  );
}

export function expandRegion(state: GameState, regionId: RegionId): GameState | null {
  const next = getRegionNextCost(state, regionId);
  if (!next) return null;
  if (state.money < next.cash || state.researchPoints < next.rp) return null;

  return {
    ...state,
    money: state.money - next.cash,
    researchPoints: state.researchPoints - next.rp,
    regions: {
      ...state.regions,
      [regionId]: next.nextProgress,
    },
  };
}

// Milestone 2: Finance Treasury Bonds
export function investTreasury(state: GameState, amount: number): GameState | null {
  if (!Number.isFinite(amount) || amount < 1) return null;
  if (!Number.isFinite(state.money) || state.money < 1) return null;
  if (amount > state.money + 1e-6) return null;
  const deposit = Math.min(state.money, amount);
  if (deposit < 1) return null;
  const nextTreasury = state.treasuryInvested + deposit;
  if (!Number.isFinite(nextTreasury)) return null;

  return {
    ...state,
    money: Math.max(0, state.money - deposit),
    treasuryInvested: nextTreasury,
  };
}

export function withdrawTreasury(state: GameState, amount: number): GameState | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  if (!Number.isFinite(state.treasuryInvested) || state.treasuryInvested <= 0) return null;
  if (amount > state.treasuryInvested + 1e-6) return null;
  const withdraw = Math.min(state.treasuryInvested, amount);
  if (withdraw <= 0) return null;
  const nextMoney = state.money + withdraw;
  if (!Number.isFinite(nextMoney)) return null;

  return {
    ...state,
    money: nextMoney,
    treasuryInvested: Math.max(0, state.treasuryInvested - withdraw),
  };
}

// Milestone 4: Diversified Asset Portfolio & Settings
export function buyPortfolioAsset(
  state: GameState,
  assetId: AssetClassId,
  quantity: number
): GameState | null {
  const cfg = ASSET_CLASS_MAP[assetId];
  if (!cfg) return null;
  if (!Number.isInteger(quantity) || quantity <= 0) return null;
  const cost = cfg.unitPrice * quantity;
  if (!Number.isFinite(cost) || state.money < cost) return null;
  const currentQty = Math.max(0, Math.floor(state.assetPortfolio?.[assetId] ?? 0));

  return {
    ...state,
    money: Math.max(0, state.money - cost),
    assetPortfolio: {
      ...state.assetPortfolio,
      [assetId]: currentQty + quantity,
    },
  };
}

export function sellPortfolioAsset(
  state: GameState,
  assetId: AssetClassId,
  quantity: number
): GameState | null {
  const cfg = ASSET_CLASS_MAP[assetId];
  if (!cfg) return null;
  if (!Number.isInteger(quantity) || quantity <= 0) return null;
  const currentQty = Math.max(0, Math.floor(state.assetPortfolio?.[assetId] ?? 0));
  if (currentQty < quantity) return null;
  const proceeds = Math.floor(quantity * cfg.unitPrice * ASSET_LIQUIDATION_RATE);
  const nextMoney = state.money + proceeds;
  if (!Number.isFinite(nextMoney)) return null;

  return {
    ...state,
    money: nextMoney,
    assetPortfolio: {
      ...state.assetPortfolio,
      [assetId]: currentQty - quantity,
    },
  };
}

export function updateSettings(
  state: GameState,
  partial: Partial<GameSettings>
): GameState {
  const nextSettings: GameSettings = {
    soundMuted:
      typeof partial.soundMuted === 'boolean' ? partial.soundMuted : state.settings.soundMuted,
    showParticles:
      typeof partial.showParticles === 'boolean'
        ? partial.showParticles
        : state.settings.showParticles,
    confirmPrestige:
      typeof partial.confirmPrestige === 'boolean'
        ? partial.confirmPrestige
        : state.settings.confirmPrestige,
  };
  return {
    ...state,
    settings: nextSettings,
  };
}

// Milestone 5: International Expansion, Branches, Local Staff & Research
export {
  getBranchOpenCost,
  getBranchOperatingLevelCost,
  getBranchUpgradeCost,
  getCountryBranchOpenCost,
  getCountryBranchUpgradeCost,
  getCountryEntryCost,
  getCountryUnassignedWorkers,
  getLocalStaffHireCost,
  getLocalTrainingCost,
  isCountryMarketEligible,
  isIntlResearchUnlocked,
  openInternationalBranch,
  recruitAndAssignBranchWorker,
  recruitLocalEmployee,
  toggleInternationalBranchStatus,
  triggerCountryEvent,
  upgradeBranchOperatingLevel,
  upgradeInternationalBranch,
  upgradeLocalStaffTraining,
};

export function getCountryExpansionPreview(
  state: GameState,
  countryId: CountryId,
  preferredBusinessId?: BusinessId | null
): CountryExpansionPreview | null {
  return getCountryExpansionPreviewCore(
    state,
    countryId,
    calcBusinessPerSecond,
    preferredBusinessId
  );
}

export function enterCountry(
  state: GameState,
  countryId: CountryId,
  preferredBusinessId?: BusinessId | null
): GameState | null {
  return enterCountryCore(state, countryId, calcBusinessPerSecond, preferredBusinessId);
}

export function adjustBranchPrice(
  state: GameState,
  branchId: string,
  targetMultiplier: number
): GameState | null {
  return adjustBranchPriceCore(state, branchId, targetMultiplier);
}

export function assignWorkersToBranch(
  state: GameState,
  branchId: string,
  workerCount: number
): GameState | null {
  return assignWorkersToBranchCore(state, branchId, workerCount);
}

export function adjustCountrySalary(
  state: GameState,
  countryId: CountryId,
  salaryMultiplier: number
): GameState | null {
  return adjustCountrySalaryCore(state, countryId, salaryMultiplier);
}

export function buyIntlResearch(state: GameState, id: IntlResearchId): GameState | null {
  return buyIntlResearchCore(state, id);
}

export function calcInternationalBranchBreakdown(
  state: GameState,
  branch: Parameters<typeof calcInternationalBranchBreakdownCore>[1]
): InternationalBranchBreakdown {
  return calcInternationalBranchBreakdownCore(state, branch, calcBusinessPerSecond);
}

export function calcCountryRankings(
  state: GameState,
  metric: GlobalRankingMetric
): CountryRankingRow[] {
  return calcCountryRankingsCore(state, metric, calcBusinessPerSecond);
}

export function calcWorkforceComparison(state: GameState): WorkforceComparisonRow[] {
  return calcWorkforceComparisonCore(state, calcBusinessPerSecond);
}

export function calcCountryMarketShares(state: GameState, countryId: CountryId) {
  return calcCountryMarketSharesCore(state, countryId, calcBusinessPerSecond);
}

export function openCountryBranch(
  state: GameState,
  countryId: CountryId,
  preferredBusinessId?: BusinessId | null
): GameState | null {
  return openCountryBranchCore(state, countryId, calcBusinessPerSecond, preferredBusinessId);
}

export function upgradeCountryBranch(state: GameState, countryId: CountryId): GameState | null {
  return upgradeCountryBranchCore(state, countryId);
}

export function assignBranchBusiness(
  state: GameState,
  countryId: CountryId,
  businessId: BusinessId | null
): GameState | null {
  return assignBranchBusinessCore(state, countryId, businessId);
}

// Milestone 2: Valuation, Empire Level, and Market Rivals
export function calcAssetValuation(state: GameState): number {
  let businessAssets = 0;
  for (const b of BUSINESSES) {
    const owned = state.businesses[b.id].owned;
    if (owned > 0) {
      const part = calcBusinessCost(b.id, 0, owned) * 0.7;
      if (Number.isFinite(part)) {
        businessAssets += part;
      }
    }
  }
  const total =
    businessAssets + (state.treasuryInvested ?? 0) + calcPortfolioValuation(state);
  return Number.isFinite(total) ? total : MAX_SAFE_FINITE_MONEY;
}

export function calcNetWorth(state: GameState): number {
  const total = state.money + calcAssetValuation(state) - (state.loanPrincipal ?? 0);
  if (!Number.isFinite(total)) return MAX_SAFE_FINITE_MONEY;
  return Math.max(0, total);
}

// Milestone 3: Corporate Credit Facility / Loans
export function calcCreditLimit(state: GameState): number {
  const grossWorth = Math.max(0, state.money + calcAssetValuation(state));
  if (!Number.isFinite(grossWorth)) return MAX_SAFE_FINITE_MONEY;
  return Math.min(MAX_SAFE_FINITE_MONEY, Math.max(1000, Math.floor(grossWorth * 0.5)));
}

export function calcLoanInterestPerSecond(state: GameState): number {
  const principal = state.loanPrincipal ?? 0;
  if (!Number.isFinite(principal) || principal <= 0) return 0;
  const rate = principal * LOAN_INTEREST_RATE;
  return Number.isFinite(rate) ? rate : MAX_SAFE_FINITE_MONEY;
}

export function borrowLoan(state: GameState, amount: number): GameState | null {
  if (!Number.isFinite(amount) || amount < 1) return null;
  const currentLoan = state.loanPrincipal ?? 0;
  const creditLimit = calcCreditLimit(state);
  if (currentLoan + amount > creditLimit + 1e-6) return null;
  const draw = Math.min(amount, Math.max(0, creditLimit - currentLoan));
  if (draw < 1) return null;
  const nextMoney = state.money + draw;
  const nextLoan = currentLoan + draw;
  if (!Number.isFinite(nextMoney) || !Number.isFinite(nextLoan)) return null;

  return {
    ...state,
    money: nextMoney,
    loanPrincipal: nextLoan,
  };
}

export function repayLoan(state: GameState, amount: number): GameState | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const currentLoan = state.loanPrincipal ?? 0;
  if (currentLoan <= 0 || state.money <= 0) return null;
  if (amount > state.money + 1e-6 || amount > currentLoan + 1e-6) return null;

  const payment = Math.min(amount, state.money, currentLoan);
  if (payment <= 0) return null;

  const rawRemaining = currentLoan - payment;
  const paidInFull = rawRemaining <= 1e-6;

  return {
    ...state,
    money: Math.max(0, state.money - payment),
    loanPrincipal: paidInFull ? 0 : rawRemaining,
    totalLoansRepaid: paidInFull ? (state.totalLoansRepaid ?? 0) + 1 : state.totalLoansRepaid ?? 0,
  };
}

// Milestone 3: Achievements System
export function isAchievementEligible(state: GameState, id: AchievementId): boolean {
  switch (id) {
    case 'first_dollar':
      return state.lifetimeAllTimeEarned >= 100;
    case 'click_centurion':
      return state.totalClicks >= 100;
    case 'portfolio_builder': {
      const totalUnits = BUSINESSES.reduce((sum, b) => sum + state.businesses[b.id].owned, 0);
      return totalUnits >= 50;
    }
    case 'manager_network': {
      const activeMgrs = BUSINESSES.filter((b) => state.managers[b.id]).length;
      return activeMgrs >= 5;
    }
    case 'staff_director': {
      const totalStaff =
        state.staff.workers + state.staff.researchers + state.staff.executives;
      return totalStaff >= 10;
    }
    case 'tech_pioneer': {
      const techCount = RESEARCH_NODES.filter((n) => state.research[n.id]).length;
      return techCount >= 3;
    }
    case 'bondholder':
      return state.treasuryInvested >= 10000;
    case 'debt_free_tycoon':
      return (state.totalLoansRepaid ?? 0) >= 1;
    case 'global_footprint': {
      const unlockedRegions = REGIONS.filter((r) => (state.regions[r.id] ?? 0) > 0).length;
      return unlockedRegions >= 3;
    }
    case 'rival_slayer': {
      const defeatedCount = RIVALS.filter((r) => state.rivalsDefeated[r.id]).length;
      return defeatedCount >= 2;
    }
    case 'millionaire_club':
      return calcNetWorth(state) >= 1_000_000;
    case 'prestige_ascendant':
      return state.totalPrestiges >= 1;
    default:
      return false;
  }
}

export function claimAchievement(state: GameState, id: AchievementId): GameState | null {
  const cfg = ACHIEVEMENT_MAP[id];
  if (!cfg) return null;
  if (state.achievements?.[id]) return null;
  if (!isAchievementEligible(state, id)) return null;

  return {
    ...state,
    money: state.money + cfg.rewardCash,
    lifetimeEarned: state.lifetimeEarned + cfg.rewardCash,
    lifetimeAllTimeEarned: state.lifetimeAllTimeEarned + cfg.rewardCash,
    researchPoints: state.researchPoints + cfg.rewardRP,
    achievements: {
      ...state.achievements,
      [id]: true,
    },
  };
}

export function claimAllEligibleAchievements(
  state: GameState
): { state: GameState; claimed: AchievementId[] } | null {
  let next = state;
  const claimed: AchievementId[] = [];
  for (const ach of ACHIEVEMENTS) {
    const updated = claimAchievement(next, ach.id);
    if (updated) {
      next = updated;
      claimed.push(ach.id);
    }
  }
  if (claimed.length === 0) return null;
  return { state: next, claimed };
}

// Milestone 3: Dynamic Market Events & Competitor Acquisitions
export function triggerMarketEvent(state: GameState, id: MarketEventId): GameState | null {
  const cfg = MARKET_EVENT_MAP[id];
  if (!cfg) return null;
  return {
    ...state,
    activeEvent: {
      id,
      remainingSeconds: cfg.durationSeconds,
    },
    eventCooldownSeconds: MARKET_EVENT_COOLDOWN_SECONDS,
  };
}

export function getRivalBuyoutCost(rivalId: RivalId): number {
  const cfg = RIVAL_MAP[rivalId];
  if (!cfg) return 0;
  return Math.floor(cfg.targetNetWorth * 0.4);
}

export function acquireRival(state: GameState, rivalId: RivalId): GameState | null {
  const cfg = RIVAL_MAP[rivalId];
  if (!cfg) return null;
  if (!state.rivalsDefeated[rivalId]) return null;
  if (state.rivalsAcquired?.[rivalId]) return null;
  const cost = getRivalBuyoutCost(rivalId);
  if (state.money < cost) return null;

  const updatedState: GameState = {
    ...state,
    money: state.money - cost,
    rivalsAcquired: {
      ...state.rivalsAcquired,
      [rivalId]: true,
    },
  };
  return syncFullCompetitorAcquisition(updatedState, rivalId, cost);
}

export function calcEmpireLevel(state: GameState): EmpireLevelInfo {
  const unlockedRegions = REGIONS.filter((r) => (state.regions[r.id] ?? 0) > 0).length;
  const researchCount = RESEARCH_NODES.filter((r) => state.research[r.id]).length;
  const staffCount = state.staff.workers + state.staff.researchers + state.staff.executives;

  const earnedScore =
    state.lifetimeAllTimeEarned > 0 ? Math.log10(1 + state.lifetimeAllTimeEarned) * 140 : 0;
  const currentXp = Math.floor(
    earnedScore + unlockedRegions * 80 + researchCount * 110 + staffCount * 20
  );

  const level = Math.max(1, Math.min(100, 1 + Math.floor(currentXp / 250)));
  const levelFloor = (level - 1) * 250;
  const nextLevelXp = level * 250;
  const progress = level >= 100 ? 1 : Math.min(1, Math.max(0, (currentXp - levelFloor) / 250));

  const title =
    level >= 40
      ? 'Global Hegemon'
      : level >= 25
      ? 'Industry Titan'
      : level >= 15
      ? 'Capital Magnate'
      : level >= 6
      ? 'Growth Executive'
      : 'Venture Founder';

  return { level, progress, currentXp, nextLevelXp, title };
}

export function claimRivalMilestone(state: GameState, rivalId: RivalId): GameState | null {
  const cfg = RIVAL_MAP[rivalId];
  if (!cfg) return null;
  if (state.rivalsDefeated[rivalId]) return null;
  if (calcNetWorth(state) < cfg.targetNetWorth) return null;

  return {
    ...state,
    money: state.money + cfg.rewardCash,
    lifetimeEarned: state.lifetimeEarned + cfg.rewardCash,
    lifetimeAllTimeEarned: state.lifetimeAllTimeEarned + cfg.rewardCash,
    researchPoints: state.researchPoints + cfg.rewardRP,
    rivalsDefeated: {
      ...state.rivalsDefeated,
      [rivalId]: true,
    },
  };
}

export function tickGame(state: GameState, dtSeconds: number): GameState {
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return state;
  const clampedDt = Math.min(dtSeconds, 60);
  const rawEarned = calcTotalPerSecond(state) * clampedDt;
  const grossEarned = Number.isFinite(rawEarned) && rawEarned > 0 ? rawEarned : 0;
  const rawExpenses = calcTotalExpensesPerSecond(state) * clampedDt;
  const totalExpenses = Number.isFinite(rawExpenses) && rawExpenses > 0 ? rawExpenses : 0;
  const netDelta = grossEarned - totalExpenses;

  const rawEarnedRP = calcResearchPerSecond(state) * clampedDt;
  const earnedRP = Number.isFinite(rawEarnedRP) && rawEarnedRP > 0 ? rawEarnedRP : 0;

  const clampMoney = (v: number) =>
    !Number.isFinite(v) ? MAX_SAFE_FINITE_MONEY : Math.min(MAX_SAFE_FINITE_MONEY, Math.max(0, v));

  let nextMoney = state.money;
  let nextLoanPrincipal = state.loanPrincipal ?? 0;
  let nextLifetimeEarned = state.lifetimeEarned;
  let nextLifetimeAllTime = state.lifetimeAllTimeEarned;

  if (netDelta >= 0) {
    nextMoney = clampMoney(nextMoney + netDelta);
    nextLifetimeEarned = clampMoney(nextLifetimeEarned + netDelta);
    nextLifetimeAllTime = clampMoney(nextLifetimeAllTime + netDelta);
  } else {
    const shortfall = -netDelta;
    const paidFromCash = Math.min(nextMoney, shortfall);
    nextMoney = clampMoney(nextMoney - paidFromCash);
    const unpaid = Math.max(0, shortfall - paidFromCash);
    nextLoanPrincipal = clampMoney(nextLoanPrincipal + unpaid);
  }

  let nextActiveEvent: ActiveMarketEvent | null = state.activeEvent;
  let nextCooldown = state.eventCooldownSeconds ?? MARKET_EVENT_COOLDOWN_SECONDS;

  if (nextActiveEvent) {
    const remaining = nextActiveEvent.remainingSeconds - clampedDt;
    if (remaining <= 0) {
      nextActiveEvent = null;
      nextCooldown = MARKET_EVENT_COOLDOWN_SECONDS;
    } else {
      nextActiveEvent = {
        ...nextActiveEvent,
        remainingSeconds: remaining,
      };
    }
  } else {
    const hasBusiness = BUSINESSES.some((b) => state.businesses[b.id].owned > 0);
    if (hasBusiness) {
      nextCooldown -= clampedDt;
      if (nextCooldown <= 0) {
        const idx = Math.floor(state.playTimeSeconds / 15) % MARKET_EVENTS.length;
        const cfg = MARKET_EVENTS[idx];
        nextActiveEvent = {
          id: cfg.id,
          remainingSeconds: cfg.durationSeconds,
        };
        nextCooldown = MARKET_EVENT_COOLDOWN_SECONDS;
      }
    }
  }

  const nextPlayerState: GameState = {
    ...state,
    money: nextMoney,
    loanPrincipal: nextLoanPrincipal,
    lifetimeEarned: nextLifetimeEarned,
    lifetimeAllTimeEarned: nextLifetimeAllTime,
    playTimeSeconds: state.playTimeSeconds + clampedDt,
    researchPoints: clampMoney(state.researchPoints + earnedRP),
    activeEvent: nextActiveEvent,
    eventCooldownSeconds: nextCooldown,
  };

  const withGlobalTick = tickGlobalExpansion(nextPlayerState, clampedDt, calcBusinessPerSecond);
  return tickAICompetition(withGlobalTick, clampedDt);
}

export function previewPrestige(state: GameState): PrestigePreview {
  const earnedRatio = Math.max(0, state.lifetimeEarned) / PRESTIGE_DIVISOR;
  const gainablePoints = Math.floor(Math.sqrt(earnedRatio));
  const currentPoints = state.prestigePoints;
  const projectedTotalPoints = currentPoints + gainablePoints;
  const nextPointIndex = gainablePoints + 1;
  const nextPointLifetimeRequired = nextPointIndex * nextPointIndex * PRESTIGE_DIVISOR;
  const prevThreshold = gainablePoints * gainablePoints * PRESTIGE_DIVISOR;
  const span = Math.max(1, nextPointLifetimeRequired - prevThreshold);
  const progressToNextPoint = Math.min(
    1,
    Math.max(0, (state.lifetimeEarned - prevThreshold) / span)
  );

  return {
    currentPoints,
    gainablePoints,
    projectedTotalPoints,
    currentMultiplier: 1 + currentPoints * PRESTIGE_BONUS_PER_POINT,
    projectedMultiplier: 1 + projectedTotalPoints * PRESTIGE_BONUS_PER_POINT,
    nextPointLifetimeRequired,
    progressToNextPoint,
    canPrestige: gainablePoints > 0,
  };
}

export function performPrestige(
  state: GameState,
  now = Date.now()
): { state: GameState; gained: number } | null {
  const preview = previewPrestige(state);
  if (!preview.canPrestige) return null;

  return {
    gained: preview.gainablePoints,
    state: {
      saveVersion: CURRENT_SAVE_VERSION,
      money: 0,
      prestigePoints: preview.projectedTotalPoints,
      totalPrestiges: state.totalPrestiges + 1,
      lifetimeEarned: 0,
      lifetimeAllTimeEarned: state.lifetimeAllTimeEarned,
      totalClicks: state.totalClicks,
      playTimeSeconds: state.playTimeSeconds,
      lastSave: now,
      businesses: createEmptyBusinesses(),
      upgrades: createEmptyUpgrades(),
      managers: createEmptyManagers(),
      offlineEarnings: 0,
      researchPoints: 0,
      staff: createEmptyStaff(),
      research: createEmptyResearch(),
      regions: createInitialRegions(),
      treasuryInvested: 0,
      rivalsDefeated: { ...state.rivalsDefeated },
      loanPrincipal: 0,
      totalLoansRepaid: state.totalLoansRepaid ?? 0,
      achievements: { ...state.achievements },
      rivalsAcquired: createEmptyRivals(),
      activeEvent: null,
      eventCooldownSeconds: MARKET_EVENT_COOLDOWN_SECONDS,
      businessModernization: createEmptyModernization(),
      assetPortfolio: createEmptyAssetPortfolio(),
      settings: { ...state.settings },
      aiCompetition: createInitialAICompetitionState(state.aiCompetition?.difficulty ?? 'normal'),
      globalExpansion: createInitialGlobalExpansionState(),
    },
  };
}

export function formatMoney(n: number): string {
  if (Number.isNaN(n) || n <= 0) return '$0';
  if (!Number.isFinite(n)) return '$∞';
  if (n < 1) return '$' + n.toFixed(2);
  if (n < 1000) return '$' + Math.floor(n).toString();
  const tiers = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  let i = Math.max(0, Math.min(tiers.length - 1, Math.floor(Math.log10(n) / 3 + 1e-12)));
  let val = n / Math.pow(1000, i);
  if (val < 1 && i > 0) {
    i--;
    val = n / Math.pow(1000, i);
  }
  const initialDecimals = val < 10 ? 2 : val < 100 ? 1 : 0;
  if (Number(val.toFixed(initialDecimals)) >= 1000) {
    if (i < tiers.length - 1) {
      i++;
      val = n / Math.pow(1000, i);
    } else {
      return '$' + n.toExponential(2);
    }
  }
  const decimals = val < 10 ? 2 : val < 100 ? 1 : 0;
  return '$' + val.toFixed(decimals) + tiers[i];
}

export function formatRate(n: number): string {
  if (Number.isNaN(n) || n <= 0) return '$0/s';
  if (!Number.isFinite(n)) return '$∞/s';
  if (n < 10) return '$' + n.toFixed(2) + '/s';
  return formatMoney(n) + '/s';
}

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}
