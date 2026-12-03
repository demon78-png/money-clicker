import {
  BUSINESSES,
  BUSINESS_MAP,
  COUNTRY_EVENTS,
  COUNTRY_EVENT_MAP,
  COUNTRY_EVENT_COOLDOWN_SECONDS,
  INTERNATIONAL_RESEARCH_NODES,
  INTL_RESEARCH_MAP,
  MAX_ACTIVE_COUNTRY_EVENTS,
  MAX_BRANCH_OPERATING_LEVEL,
  MAX_BRANCH_PRICE_MULTIPLIER,
  MAX_COUNTRY_BRANCH_LEVEL,
  MAX_EXPANSION_INVESTMENT_HISTORY,
  MAX_INTL_HISTORY_POINTS,
  MAX_LOCAL_MANAGERS_PER_COUNTRY,
  MAX_LOCAL_SPECIALISTS_PER_COUNTRY,
  MAX_LOCAL_TRAINING_LEVEL,
  MAX_LOCAL_WORKERS_PER_COUNTRY,
  MIN_BRANCH_PRICE_MULTIPLIER,
  MIN_LOCAL_SALARY_MULTIPLIER,
  MAX_LOCAL_SALARY_MULTIPLIER,
  REGIONS,
  REGION_MAP,
  RESEARCH_MAP,
  RESEARCH_NODES,
} from './data';
import {
  calcExpansionDiscountShared,
  calcResearchMultiplierShared,
  calcRegionMultiplierShared,
  calcStaffProductionMultiplierShared,
  calcModernizationMultiplierShared,
  clampFiniteMoney,
} from './economyMath';
import { COUNTRY_MARKETS, COUNTRY_MARKET_MAP } from './globalData';
import type {
  ActiveCountryEvent,
  BusinessId,
  BusinessState,
  CompetitorCompany,
  CountryBranchBreakdown,
  CountryEventId,
  CountryExpansionPreview,
  CountryId,
  CountryOperationState,
  CountryRankingRow,
  ExpansionInvestmentRecord,
  GameState,
  GlobalExpansionState,
  GlobalRankingMetric,
  InternationalBranch,
  InternationalBranchBreakdown,
  IntlHistoryPoint,
  IntlResearchId,
  LocalStaffRole,
  LocalStaffState,
  RegionalPerformanceSummary,
  RiskLevel,
  WorkforceComparisonRow,
} from './types';

function createEmptyLocalStaff(): LocalStaffState {
  return {
    workers: 0,
    specialists: 0,
    managers: 0,
    salaryMultiplier: 1,
    trainingLevel: 0,
  };
}

function createEmptyCountriesMap(): Record<CountryId, CountryOperationState> {
  const countries = {} as Record<CountryId, CountryOperationState>;
  for (const m of COUNTRY_MARKETS) {
    countries[m.id] = {
      entered: false,
      enteredAt: 0,
      investedCash: 0,
      investedRP: 0,
      localStaff: createEmptyLocalStaff(),
    };
  }
  return countries;
}

function createEmptyIntlResearchMap(): Record<IntlResearchId, boolean> {
  const research = {} as Record<IntlResearchId, boolean>;
  for (const r of INTERNATIONAL_RESEARCH_NODES) {
    research[r.id] = false;
  }
  return research;
}

export function createInitialGlobalExpansionState(): GlobalExpansionState {
  return {
    countries: createEmptyCountriesMap(),
    branches: [],
    research: createEmptyIntlResearchMap(),
    activeCountryEvents: [],
    countryEventCooldownSeconds: COUNTRY_EVENT_COOLDOWN_SECONDS,
    investmentHistory: [],
    intlHistory: [],
  };
}

function safeNonNeg(val: unknown, fallback = 0): number {
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) return fallback;
  return val;
}

export function clampBranchPrice(val: number): number {
  if (!Number.isFinite(val)) return 1;
  return (
    Math.round(
      Math.min(MAX_BRANCH_PRICE_MULTIPLIER, Math.max(MIN_BRANCH_PRICE_MULTIPLIER, val)) * 100
    ) / 100
  );
}

export function clampSalaryMultiplier(val: number): number {
  if (!Number.isFinite(val)) return 1;
  return (
    Math.round(
      Math.min(MAX_LOCAL_SALARY_MULTIPLIER, Math.max(MIN_LOCAL_SALARY_MULTIPLIER, val)) * 100
    ) / 100
  );
}

export function makeBranchId(countryId: CountryId, businessId: BusinessId): string {
  return `${countryId}:${businessId}`;
}

export function calcEmpireLevelFromState(state: GameState): number {
  const unlockedRegions = REGIONS.filter((r) => (state.regions?.[r.id] ?? 0) > 0).length;
  const researchCount = RESEARCH_NODES.filter((r) => state.research?.[r.id]).length;
  const staffCount =
    (state.staff?.workers ?? 0) +
    (state.staff?.researchers ?? 0) +
    (state.staff?.executives ?? 0);
  const earnedScore =
    state.lifetimeAllTimeEarned > 0 ? Math.log10(1 + state.lifetimeAllTimeEarned) * 140 : 0;
  const currentXp = Math.floor(
    earnedScore + unlockedRegions * 80 + researchCount * 110 + staffCount * 20
  );
  return Math.max(1, Math.min(100, 1 + Math.floor(currentXp / 250)));
}

export function sanitizeGlobalExpansionState(
  raw: unknown,
  businesses: Record<BusinessId, BusinessState>,
  sourceVersion = 8
): GlobalExpansionState {
  const fresh = createInitialGlobalExpansionState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fresh;
  }

  const record = raw as Record<string, unknown>;

  // Handle legacy v7 shape: { branches: Record<CountryId, { opened, level, assignedBusinessId }> }
  if (
    record.branches &&
    typeof record.branches === 'object' &&
    !Array.isArray(record.branches) &&
    record.countries === undefined
  ) {
    const legacyBranches = record.branches as Record<string, unknown>;
    for (const market of COUNTRY_MARKETS) {
      const entry = legacyBranches[market.id];
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const b = entry as Record<string, unknown>;
      const opened = b.opened === true;
      if (!opened) continue;
      const rawLevel =
        typeof b.level === 'number' && Number.isFinite(b.level) ? Math.floor(b.level) : 1;
      const level = Math.min(MAX_COUNTRY_BRANCH_LEVEL, Math.max(1, rawLevel));
      fresh.countries[market.id] = {
        entered: true,
        enteredAt: 0,
        investedCash: market.openCostCash,
        investedRP: market.openCostRP,
        localStaff: createEmptyLocalStaff(),
      };
      if (
        typeof b.assignedBusinessId === 'string' &&
        b.assignedBusinessId in BUSINESS_MAP &&
        (businesses[b.assignedBusinessId as BusinessId]?.owned ?? 0) > 0
      ) {
        const bizId = b.assignedBusinessId as BusinessId;
        const bizCfg = BUSINESS_MAP[bizId];
        fresh.branches.push({
          id: makeBranchId(market.id, bizId),
          countryId: market.id,
          businessId: bizId,
          name: `${market.name} ${bizCfg.name}`,
          operatingLevel: 1,
          upgradeLevel: level,
          priceMultiplier: 1,
          assignedWorkers: 0,
          status: 'active',
          createdAt: 0,
        });
      }
    }
    return fresh;
  }

  // Modern v8 sanitization
  const rawCountries =
    record.countries && typeof record.countries === 'object' && !Array.isArray(record.countries)
      ? (record.countries as Record<string, unknown>)
      : {};

  for (const market of COUNTRY_MARKETS) {
    const entry = rawCountries[market.id];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const c = entry as Record<string, unknown>;
    const entered = c.entered === true;
    const rawStaff =
      c.localStaff && typeof c.localStaff === 'object' && !Array.isArray(c.localStaff)
        ? (c.localStaff as Record<string, unknown>)
        : {};
    fresh.countries[market.id] = {
      entered,
      enteredAt: safeNonNeg(c.enteredAt, 0),
      investedCash: clampFiniteMoney(safeNonNeg(c.investedCash, 0)),
      investedRP: clampFiniteMoney(safeNonNeg(c.investedRP, 0)),
      localStaff: entered
        ? {
            workers: Math.min(
              MAX_LOCAL_WORKERS_PER_COUNTRY,
              Math.floor(safeNonNeg(rawStaff.workers, 0))
            ),
            specialists: Math.min(
              MAX_LOCAL_SPECIALISTS_PER_COUNTRY,
              Math.floor(safeNonNeg(rawStaff.specialists, 0))
            ),
            managers: Math.min(
              MAX_LOCAL_MANAGERS_PER_COUNTRY,
              Math.floor(safeNonNeg(rawStaff.managers, 0))
            ),
            salaryMultiplier: clampSalaryMultiplier(
              typeof rawStaff.salaryMultiplier === 'number' ? rawStaff.salaryMultiplier : 1
            ),
            trainingLevel: Math.min(
              MAX_LOCAL_TRAINING_LEVEL,
              Math.floor(safeNonNeg(rawStaff.trainingLevel, 0))
            ),
          }
        : createEmptyLocalStaff(),
    };
  }

  const seenPair = new Set<string>();
  const workerAssignedByCountry: Record<string, number> = {};
  if (Array.isArray(record.branches)) {
    for (const rawB of record.branches) {
      if (!rawB || typeof rawB !== 'object' || Array.isArray(rawB)) continue;
      const b = rawB as Record<string, unknown>;
      if (
        typeof b.countryId !== 'string' ||
        !(b.countryId in COUNTRY_MARKET_MAP) ||
        typeof b.businessId !== 'string' ||
        !(b.businessId in BUSINESS_MAP)
      ) {
        if (sourceVersion < 8) continue;
        continue;
      }
      const countryId = b.countryId as CountryId;
      const businessId = b.businessId as BusinessId;
      if (!fresh.countries[countryId].entered) continue;
      const pairKey = makeBranchId(countryId, businessId);
      if (seenPair.has(pairKey)) continue;
      seenPair.add(pairKey);

      const maxWorkers = fresh.countries[countryId].localStaff.workers;
      const alreadyAssigned = workerAssignedByCountry[countryId] ?? 0;
      const available = Math.max(0, maxWorkers - alreadyAssigned);
      const requestedWorkers = Math.floor(safeNonNeg(b.assignedWorkers, 0));
      const assignedWorkers = Math.min(available, requestedWorkers);
      workerAssignedByCountry[countryId] = alreadyAssigned + assignedWorkers;

      const bizCfg = BUSINESS_MAP[businessId];
      const marketCfg = COUNTRY_MARKET_MAP[countryId];
      fresh.branches.push({
        id: typeof b.id === 'string' && b.id.length > 0 ? b.id : pairKey,
        countryId,
        businessId,
        name:
          typeof b.name === 'string' && b.name.trim().length > 0
            ? b.name.trim().slice(0, 64)
            : `${marketCfg.name} ${bizCfg.name}`,
        operatingLevel: Math.min(
          MAX_BRANCH_OPERATING_LEVEL,
          Math.max(1, Math.floor(safeNonNeg(b.operatingLevel, 1)))
        ),
        upgradeLevel: Math.min(
          MAX_COUNTRY_BRANCH_LEVEL,
          Math.max(1, Math.floor(safeNonNeg(b.upgradeLevel, 1)))
        ),
        priceMultiplier: clampBranchPrice(
          typeof b.priceMultiplier === 'number' ? b.priceMultiplier : 1
        ),
        assignedWorkers,
        status: b.status === 'paused' ? 'paused' : 'active',
        createdAt: safeNonNeg(b.createdAt, 0),
      });
    }
  }

  if (record.research && typeof record.research === 'object' && !Array.isArray(record.research)) {
    const rawRes = record.research as Record<string, unknown>;
    for (const node of INTERNATIONAL_RESEARCH_NODES) {
      fresh.research[node.id] = rawRes[node.id] === true;
    }
  }

  if (Array.isArray(record.activeCountryEvents)) {
    for (const rawEv of record.activeCountryEvents.slice(0, MAX_ACTIVE_COUNTRY_EVENTS)) {
      if (!rawEv || typeof rawEv !== 'object' || Array.isArray(rawEv)) continue;
      const ev = rawEv as Record<string, unknown>;
      if (
        typeof ev.id === 'string' &&
        ev.id in COUNTRY_EVENT_MAP &&
        typeof ev.countryId === 'string' &&
        ev.countryId in COUNTRY_MARKET_MAP &&
        typeof ev.remainingSeconds === 'number' &&
        Number.isFinite(ev.remainingSeconds) &&
        ev.remainingSeconds > 0
      ) {
        const cfg = COUNTRY_EVENT_MAP[ev.id as CountryEventId];
        fresh.activeCountryEvents.push({
          id: ev.id as CountryEventId,
          countryId: ev.countryId as CountryId,
          remainingSeconds: Math.min(cfg.durationSeconds, ev.remainingSeconds),
        });
      }
    }
  }

  fresh.countryEventCooldownSeconds = safeNonNeg(
    record.countryEventCooldownSeconds,
    COUNTRY_EVENT_COOLDOWN_SECONDS
  );

  if (Array.isArray(record.investmentHistory)) {
    for (const rawItem of record.investmentHistory.slice(0, MAX_EXPANSION_INVESTMENT_HISTORY)) {
      if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) continue;
      const item = rawItem as Record<string, unknown>;
      if (
        typeof item.id === 'string' &&
        typeof item.countryId === 'string' &&
        item.countryId in COUNTRY_MARKET_MAP &&
        typeof item.label === 'string'
      ) {
        fresh.investmentHistory.push({
          id: item.id,
          countryId: item.countryId as CountryId,
          type:
            item.type === 'open_branch' ||
            item.type === 'upgrade_branch' ||
            item.type === 'staff_training' ||
            item.type === 'intl_research'
              ? item.type
              : 'country_entry',
          label: item.label,
          cashSpent: clampFiniteMoney(safeNonNeg(item.cashSpent, 0)),
          rpSpent: clampFiniteMoney(safeNonNeg(item.rpSpent, 0)),
          timestamp: safeNonNeg(item.timestamp, 0),
        });
      }
    }
  }

  if (Array.isArray(record.intlHistory)) {
    for (const rawPt of record.intlHistory.slice(-MAX_INTL_HISTORY_POINTS)) {
      if (!rawPt || typeof rawPt !== 'object' || Array.isArray(rawPt)) continue;
      const pt = rawPt as Record<string, unknown>;
      fresh.intlHistory.push({
        timestamp: safeNonNeg(pt.timestamp, 0),
        grossRevenuePerSec: clampFiniteMoney(safeNonNeg(pt.grossRevenuePerSec, 0)),
        expensesPerSec: clampFiniteMoney(safeNonNeg(pt.expensesPerSec, 0)),
        netProfitPerSec: Number.isFinite(pt.netProfitPerSec)
          ? (pt.netProfitPerSec as number)
          : 0,
        countriesEntered: Math.floor(safeNonNeg(pt.countriesEntered, 0)),
        branchCount: Math.floor(safeNonNeg(pt.branchCount, 0)),
      });
    }
  }

  return fresh;
}

// ==========================================
// Shared Country & Branch Economy Calculations
// ==========================================

export function getEnteredCountriesCount(state: GameState): number {
  const countries = state.globalExpansion?.countries;
  if (!countries) return 0;
  return COUNTRY_MARKETS.filter((m) => countries[m.id]?.entered).length;
}

export function getCountryExpansionDiscountFactor(state: GameState): number {
  const baseDiscount = calcExpansionDiscountShared(
    state.staff?.executives ?? 0,
    Boolean(state.research?.global_logistics)
  );
  const intelDiscount = state.globalExpansion?.research?.global_market_intel ? 0.15 : 0;
  return Math.min(0.45, baseDiscount + intelDiscount);
}

export function getCountryEntryCost(
  state: GameState,
  countryId: CountryId
): { cash: number; rp: number } | null {
  const cfg = COUNTRY_MARKET_MAP[countryId];
  if (!cfg) return null;
  if (state.globalExpansion?.countries?.[countryId]?.entered) return null;

  const discountMult = 1 - getCountryExpansionDiscountFactor(state);
  const cash = Math.max(
    0,
    Math.floor(cfg.openCostCash * cfg.acquisitionCostMultiplier * discountMult)
  );
  const rp = cfg.openCostRP <= 0 ? 0 : Math.max(1, Math.floor(cfg.openCostRP * discountMult));
  return { cash, rp };
}

export function getBranchOpenCost(
  state: GameState,
  countryId: CountryId,
  businessId: BusinessId
): { cash: number; rp: number } | null {
  const cfg = COUNTRY_MARKET_MAP[countryId];
  const bizCfg = BUSINESS_MAP[businessId];
  if (!cfg || !bizCfg) return null;
  if (!state.globalExpansion?.countries?.[countryId]?.entered) return null;
  const existing = state.globalExpansion.branches.find(
    (b) => b.countryId === countryId && b.businessId === businessId
  );
  if (existing) return null;

  const discountMult = 1 - getCountryExpansionDiscountFactor(state);
  const existingCountInCountry = state.globalExpansion.branches.filter(
    (b) => b.countryId === countryId
  ).length;
  const scaleFactor = Math.pow(1.45, existingCountInCountry);
  const cash = Math.max(
    100,
    Math.floor(cfg.branchBaseCostCash * cfg.acquisitionCostMultiplier * scaleFactor * discountMult)
  );
  const rp =
    cfg.branchBaseCostRP <= 0
      ? 0
      : Math.max(1, Math.floor(cfg.branchBaseCostRP * (1 + existingCountInCountry * 0.5) * discountMult));
  return { cash, rp };
}

export function getBranchUpgradeCost(
  state: GameState,
  branchId: string
): { cash: number; rp: number; nextLevel: number } | null {
  const branch = state.globalExpansion?.branches?.find((b) => b.id === branchId);
  if (!branch) return null;
  const cfg = COUNTRY_MARKET_MAP[branch.countryId];
  if (!cfg) return null;
  if (branch.upgradeLevel >= MAX_COUNTRY_BRANCH_LEVEL) return null;

  const discountMult = 1 - getCountryExpansionDiscountFactor(state);
  const tierOffset = Math.max(0, branch.upgradeLevel - 1);
  const cash = Math.max(
    1,
    Math.floor(
      cfg.upgradeBaseCostCash * cfg.acquisitionCostMultiplier * Math.pow(2.3, tierOffset) * discountMult
    )
  );
  const rp =
    cfg.upgradeBaseCostRP <= 0
      ? 0
      : Math.max(1, Math.floor(cfg.upgradeBaseCostRP * Math.pow(1.6, tierOffset) * discountMult));
  return {
    cash,
    rp,
    nextLevel: branch.upgradeLevel + 1,
  };
}

export function getBranchOperatingLevelCost(
  state: GameState,
  branchId: string
): { cash: number; nextOperatingLevel: number } | null {
  const branch = state.globalExpansion?.branches?.find((b) => b.id === branchId);
  if (!branch) return null;
  const cfg = COUNTRY_MARKET_MAP[branch.countryId];
  if (!cfg || branch.operatingLevel >= MAX_BRANCH_OPERATING_LEVEL) return null;

  const discountMult = 1 - getCountryExpansionDiscountFactor(state);
  const cash = Math.max(
    1,
    Math.floor(
      cfg.branchBaseCostCash *
        0.75 *
        cfg.acquisitionCostMultiplier *
        Math.pow(2.1, branch.operatingLevel - 1) *
        discountMult
    )
  );
  return {
    cash,
    nextOperatingLevel: branch.operatingLevel + 1,
  };
}

// Legacy wrappers keyed by countryId for compatibility with single-country upgrade flows
export function getCountryBranchOpenCost(
  state: GameState,
  countryId: CountryId
): { cash: number; rp: number } | null {
  return getCountryEntryCost(state, countryId);
}

export function getCountryBranchUpgradeCost(
  state: GameState,
  countryId: CountryId
): { cash: number; rp: number; nextLevel: number } | null {
  const primary = state.globalExpansion?.branches?.find((b) => b.countryId === countryId);
  if (!primary) return null;
  return getBranchUpgradeCost(state, primary.id);
}

export function isCountryMarketEligible(
  state: GameState,
  countryId: CountryId
): { eligible: boolean; reasons: string[] } {
  const cfg = COUNTRY_MARKET_MAP[countryId];
  if (!cfg) return { eligible: false, reasons: ['Unknown country market'] };

  const reasons: string[] = [];
  const regCfg = REGION_MAP[cfg.regionId];
  const presence = state.regions?.[cfg.regionId] ?? 0;
  if (presence < cfg.minRegionPresence) {
    reasons.push(
      `Requires ${cfg.minRegionPresence}% ${regCfg?.name ?? cfg.regionId} presence (now ${presence}%)`
    );
  }

  const totalUnits = BUSINESSES.reduce((sum, b) => sum + (state.businesses[b.id]?.owned ?? 0), 0);
  if (totalUnits < cfg.minOwnedUnits) {
    reasons.push(`Requires ${cfg.minOwnedUnits} total business units (now ${totalUnits})`);
  }

  const empLevel = calcEmpireLevelFromState(state);
  if (empLevel < cfg.minEmpireLevel) {
    reasons.push(`Requires Empire Level ${cfg.minEmpireLevel} (now Lv.${empLevel})`);
  }

  for (const reqResearch of cfg.requiredResearch) {
    if (!state.research?.[reqResearch]) {
      const rName = RESEARCH_MAP[reqResearch]?.name ?? reqResearch;
      reasons.push(`Requires research: ${rName}`);
    }
  }

  return {
    eligible: reasons.length === 0,
    reasons,
  };
}

export function getActiveCountryEventForCountry(
  events: ActiveCountryEvent[] | undefined,
  countryId: CountryId
): ActiveCountryEvent | null {
  if (!events || events.length === 0) return null;
  return events.find((e) => e.countryId === countryId && e.remainingSeconds > 0) ?? null;
}

export function calcLocalStaffProductivityFactor(
  localStaff: LocalStaffState | undefined,
  hasCrossBorderMgmt: boolean
): number {
  const trainingScale = 1 + (localStaff?.trainingLevel ?? 0) * 0.14;
  const salaryMult = clampSalaryMultiplier(localStaff?.salaryMultiplier ?? 1);
  // Paying above 1.0x boosts productivity; underpaying lowers morale & productivity
  const salaryProductivity = salaryMult >= 1 ? 1 + (salaryMult - 1) * 0.5 : Math.max(0.7, 1 - (1 - salaryMult) * 0.8);
  const mgmtBonus = hasCrossBorderMgmt ? 1.25 : 1;
  return trainingScale * salaryProductivity * mgmtBonus;
}

export function calcBranchIntlResearchMultiplier(
  state: GameState,
  upgradeLevel: number
): number {
  const res = state.globalExpansion?.research;
  if (!res) return 1;
  let mult = 1;
  for (const node of INTERNATIONAL_RESEARCH_NODES) {
    if (!res[node.id]) continue;
    if (node.id === 'global_market_intel') {
      mult *= upgradeLevel <= 2 ? 1.15 : node.branchRevenueMultiplier;
    } else {
      mult *= node.branchRevenueMultiplier;
    }
  }
  return mult;
}

export function getCompetitorsOperatingInCountry(
  state: GameState,
  countryId: CountryId
): Array<{ comp: CompetitorCompany; branchCount: number; avgPrice: number; totalShareWeight: number }> {
  const competitors = state.aiCompetition?.competitors;
  if (!competitors) return [];
  const list: Array<{
    comp: CompetitorCompany;
    branchCount: number;
    avgPrice: number;
    totalShareWeight: number;
  }> = [];
  for (const comp of Object.values(competitors)) {
    if (!comp || comp.acquiredByPlayer) continue;
    const branches = (comp.intlBranches ?? []).filter(
      (b) => b.countryId === countryId && b.status === 'active'
    );
    if (branches.length > 0 || comp.countriesEntered?.[countryId]?.entered) {
      const avgPrice =
        branches.length > 0
          ? branches.reduce((s, b) => s + b.priceMultiplier, 0) / branches.length
          : 1;
      const weight = branches.reduce((s, b) => s + b.upgradeLevel, 0) + (comp.countriesEntered?.[countryId]?.entered ? 0.5 : 0);
      list.push({
        comp,
        branchCount: branches.length,
        avgPrice,
        totalShareWeight: weight,
      });
    }
  }
  return list;
}

export function calcCountryMarketShares(
  state: GameState,
  countryId: CountryId,
  getBusinessPerSecond: (s: GameState, businessId: BusinessId) => number
): {
  totalCountryRevenuePerSec: number;
  playerShare: number;
  competitorShares: Record<string, number>;
} {
  const playerCountryBranches = (state.globalExpansion?.branches ?? []).filter(
    (b) => b.countryId === countryId && b.status === 'active'
  );
  let playerRev = 0;
  for (const branch of playerCountryBranches) {
    playerRev += calcInternationalBranchBreakdown(state, branch, getBusinessPerSecond)
      .grossRevenuePerSec;
  }

  const competitorShares: Record<string, number> = {};
  let aiTotal = 0;
  const competitors = state.aiCompetition?.competitors;
  if (competitors) {
    for (const comp of Object.values(competitors)) {
      if (!comp || comp.acquiredByPlayer) {
        if (comp) competitorShares[comp.id] = 0;
        continue;
      }
      const compRev = calcCompetitorCountryGrossRevenue(comp, countryId, state);
      competitorShares[comp.id] = compRev;
      aiTotal += compRev;
    }
  }

  const total = playerRev + aiTotal;
  if (total <= 0) {
    return {
      totalCountryRevenuePerSec: 0,
      playerShare: 0,
      competitorShares,
    };
  }

  const normalizedCompetitors: Record<string, number> = {};
  for (const [k, v] of Object.entries(competitorShares)) {
    normalizedCompetitors[k] = Math.min(1, Math.max(0, v / total));
  }

  return {
    totalCountryRevenuePerSec: clampFiniteMoney(total),
    playerShare: Math.min(1, Math.max(0, playerRev / total)),
    competitorShares: normalizedCompetitors,
  };
}

export function calcCompetitorGlobalMultForIntl(comp: CompetitorCompany): number {
  return (
    calcStaffProductionMultiplierShared(comp.staff) *
    calcResearchMultiplierShared(comp.research) *
    calcRegionMultiplierShared(comp.regions)
  );
}

export function calcCompetitorBranchEconomy(
  comp: CompetitorCompany,
  branch: {
    countryId: CountryId;
    businessId: BusinessId;
    upgradeLevel: number;
    priceMultiplier: number;
    status: 'active' | 'paused';
  },
  state?: GameState
): {
  grossPerSec: number;
  salariesPerSec: number;
  opexPerSec: number;
  maintenancePerSec: number;
  taxPerSec: number;
  totalExpensesPerSec: number;
  netPerSec: number;
} {
  if (comp.acquiredByPlayer || branch.status !== 'active') {
    return {
      grossPerSec: 0,
      salariesPerSec: 0,
      opexPerSec: 0,
      maintenancePerSec: 0,
      taxPerSec: 0,
      totalExpensesPerSec: 0,
      netPerSec: 0,
    };
  }
  const cfg = COUNTRY_MARKET_MAP[branch.countryId];
  const bizCfg = BUSINESS_MAP[branch.businessId];
  const bizSt = comp.businesses[branch.businessId];
  if (!cfg || !bizCfg || !bizSt || bizSt.owned <= 0) {
    return {
      grossPerSec: 0,
      salariesPerSec: 0,
      opexPerSec: 0,
      maintenancePerSec: 0,
      taxPerSec: 0,
      totalExpensesPerSec: 0,
      netPerSec: 0,
    };
  }

  const baseBizRate =
    bizSt.owned *
    bizCfg.basePS *
    bizSt.level *
    calcModernizationMultiplierShared(comp.modernization[branch.businessId] ?? 0) *
    calcCompetitorGlobalMultForIntl(comp);

  if (!Number.isFinite(baseBizRate) || baseBizRate <= 0) {
    return {
      grossPerSec: 0,
      salariesPerSec: 0,
      opexPerSec: 0,
      maintenancePerSec: 0,
      taxPerSec: 0,
      totalExpensesPerSec: 0,
      netPerSec: 0,
    };
  }

  const opp = cfg.opportunities.find((o) => o.sector === bizCfg.sector);
  const sectorSynergy = opp ? 1 + opp.bonusPct / 100 : cfg.specialtySectors.includes(bizCfg.sector) ? 1.15 : 1;
  const levelScale = 0.18 * (1 + (branch.upgradeLevel - 1) * 0.25);
  const growthMultiplier = 1 + cfg.growthRate * branch.upgradeLevel;
  const priceMult = clampBranchPrice(branch.priceMultiplier);
  const priceElasticity = priceMult * Math.pow(1 / priceMult, 0.45);
  const countryState = comp.countriesEntered?.[branch.countryId];
  const workers = countryState?.localWorkers ?? 0;
  const localBoost = 1 + Math.min(0.4, workers * 0.03);

  const activeEv = getActiveCountryEventForCountry(
    state?.globalExpansion?.activeCountryEvents,
    branch.countryId
  );
  const evCfg = activeEv ? COUNTRY_EVENT_MAP[activeEv.id] : null;
  const evDemandMult = evCfg
    ? evCfg.demandMultiplier * (opp || cfg.specialtySectors.includes(bizCfg.sector) ? evCfg.specialtySectorMultiplier : 1)
    : 1;
  const evOpexMult = evCfg ? evCfg.operatingCostMultiplier : 1;
  const evTaxDelta = evCfg ? evCfg.taxRateDelta : 0;

  const grossPerSec = clampFiniteMoney(
    baseBizRate *
      levelScale *
      cfg.demandIndex *
      sectorSynergy *
      growthMultiplier *
      priceElasticity *
      localBoost *
      evDemandMult
  );

  const salariesPerSec = clampFiniteMoney(
    workers * Math.max(0.015, grossPerSec * 0.015) * cfg.salaryIndex * (countryState?.salaryMultiplier ?? 1)
  );
  const opCostRatio = Math.min(0.62, 0.24 * cfg.operatingCostFactor * evOpexMult);
  const opexPerSec = clampFiniteMoney(grossPerSec * opCostRatio);
  const maintenancePerSec = clampFiniteMoney(grossPerSec * (0.04 + (branch.upgradeLevel - 1) * 0.01));
  const taxable = Math.max(0, grossPerSec - salariesPerSec - opexPerSec - maintenancePerSec);
  const effTax = Math.max(0.02, cfg.taxRate + evTaxDelta);
  const taxPerSec = clampFiniteMoney(taxable * effTax);
  const totalExpensesPerSec = clampFiniteMoney(salariesPerSec + opexPerSec + maintenancePerSec + taxPerSec);
  const netPerSec = grossPerSec - totalExpensesPerSec;

  return {
    grossPerSec,
    salariesPerSec,
    opexPerSec,
    maintenancePerSec,
    taxPerSec,
    totalExpensesPerSec,
    netPerSec,
  };
}

export function calcCompetitorCountryGrossRevenue(
  comp: CompetitorCompany,
  countryId: CountryId,
  state?: GameState
): number {
  if (comp.acquiredByPlayer) return 0;
  let sum = 0;
  for (const branch of comp.intlBranches ?? []) {
    if (branch.countryId === countryId && branch.status === 'active') {
      sum += calcCompetitorBranchEconomy(comp, branch, state).grossPerSec;
    }
  }
  return clampFiniteMoney(sum);
}

export function calcInternationalBranchBreakdown(
  state: GameState,
  branch: InternationalBranch,
  getBusinessPerSecond: (s: GameState, businessId: BusinessId) => number,
  activeCountryEventsOverride?: ActiveCountryEvent[]
): InternationalBranchBreakdown {
  const cfg = COUNTRY_MARKET_MAP[branch.countryId];
  const bizCfg = BUSINESS_MAP[branch.businessId];
  const owned = state.businesses?.[branch.businessId]?.owned ?? 0;

  if (!cfg || !bizCfg || owned <= 0 || branch.status !== 'active') {
    return {
      branchId: branch.id,
      countryId: branch.countryId,
      businessId: branch.businessId,
      name: branch.name,
      operatingLevel: branch.operatingLevel,
      upgradeLevel: branch.upgradeLevel,
      priceMultiplier: branch.priceMultiplier,
      assignedWorkers: branch.assignedWorkers,
      status: branch.status,
      sectorSynergy: 1,
      demandMultiplier: cfg?.demandIndex ?? 1,
      growthMultiplier: 1,
      localStaffMultiplier: 1,
      intlResearchMultiplier: 1,
      eventMultiplier: 1,
      effectiveTaxRate: cfg?.taxRate ?? 0,
      marketShare: 0,
      grossRevenuePerSec: 0,
      salariesPerSec: 0,
      operatingCostPerSec: 0,
      maintenancePerSec: 0,
      taxPerSec: 0,
      totalExpensesPerSec: 0,
      netProfitPerSec: 0,
    };
  }

  const baseRate = getBusinessPerSecond(state, branch.businessId);
  if (!Number.isFinite(baseRate) || baseRate <= 0) {
    return {
      branchId: branch.id,
      countryId: branch.countryId,
      businessId: branch.businessId,
      name: branch.name,
      operatingLevel: branch.operatingLevel,
      upgradeLevel: branch.upgradeLevel,
      priceMultiplier: branch.priceMultiplier,
      assignedWorkers: branch.assignedWorkers,
      status: branch.status,
      sectorSynergy: 1,
      demandMultiplier: cfg.demandIndex,
      growthMultiplier: 1 + cfg.growthRate * branch.upgradeLevel,
      localStaffMultiplier: 1,
      intlResearchMultiplier: 1,
      eventMultiplier: 1,
      effectiveTaxRate: cfg.taxRate,
      marketShare: 0,
      grossRevenuePerSec: 0,
      salariesPerSec: 0,
      operatingCostPerSec: 0,
      maintenancePerSec: 0,
      taxPerSec: 0,
      totalExpensesPerSec: 0,
      netProfitPerSec: 0,
    };
  }

  const intlRes = state.globalExpansion?.research;
  const opp = cfg.opportunities.find((o) => o.sector === bizCfg.sector);
  const analyticsSynergyBoost = intlRes?.adv_market_analytics ? 0.1 : 0;
  const isSpecialty = Boolean(opp) || cfg.specialtySectors.includes(bizCfg.sector);
  const sectorSynergy = opp
    ? 1 + opp.bonusPct / 100 + analyticsSynergyBoost
    : isSpecialty
    ? 1.15 + analyticsSynergyBoost
    : 1;

  const levelScale =
    0.18 *
    (1 + (branch.upgradeLevel - 1) * 0.25) *
    (1 + (branch.operatingLevel - 1) * 0.2);
  const growthMultiplier = 1 + cfg.growthRate * branch.upgradeLevel;

  // Pricing elasticity + local competition pressure
  const priceMult = clampBranchPrice(branch.priceMultiplier);
  const aiCompetitors = getCompetitorsOperatingInCountry(state, branch.countryId);
  const avgAiPrice =
    aiCompetitors.length > 0
      ? aiCompetitors.reduce((s, item) => s + item.avgPrice, 0) / aiCompetitors.length
      : 1;
  const relativePrice = avgAiPrice / Math.max(MIN_BRANCH_PRICE_MULTIPLIER, priceMult);
  const brandBonus = intlRes?.global_brand ? 1.05 : 1;
  const competitionIntensityDrag =
    aiCompetitors.length > 0 ? Math.max(0.86, 1 - cfg.competitionIntensity * 0.08 * (aiCompetitors.length / 5)) : 1;
  const priceElasticity = Math.min(
    1.22,
    Math.max(0.75, priceMult * Math.pow(relativePrice, 0.45) * brandBonus * competitionIntensityDrag)
  );

  // Local employee productivity
  const countryOp = state.globalExpansion?.countries?.[branch.countryId];
  const localStaff = countryOp?.localStaff;
  const hasCrossBorder = Boolean(intlRes?.cross_border_mgmt);
  const prodFactor = calcLocalStaffProductivityFactor(localStaff, hasCrossBorder);
  const specialistBonus = (localStaff?.specialists ?? 0) * 0.04;
  const workerOutput = branch.assignedWorkers * 0.06 * prodFactor;
  const localStaffMultiplier = 1 + workerOutput + specialistBonus;

  // International research multiplier
  const intlResearchMultiplier = calcBranchIntlResearchMultiplier(state, branch.upgradeLevel);

  // Bounded country events
  const eventsList =
    activeCountryEventsOverride !== undefined
      ? activeCountryEventsOverride
      : state.globalExpansion?.activeCountryEvents;
  const activeEv = getActiveCountryEventForCountry(eventsList, branch.countryId);
  const evCfg = activeEv ? COUNTRY_EVENT_MAP[activeEv.id] : null;
  const eventDemandMult = evCfg
    ? evCfg.demandMultiplier * (isSpecialty ? evCfg.specialtySectorMultiplier : 1)
    : 1;
  const eventOpexMult = evCfg ? evCfg.operatingCostMultiplier : 1;
  const eventTaxDelta = evCfg ? evCfg.taxRateDelta : 0;

  const grossRevenuePerSec = clampFiniteMoney(
    baseRate *
      levelScale *
      cfg.demandIndex *
      sectorSynergy *
      growthMultiplier *
      priceElasticity *
      localStaffMultiplier *
      intlResearchMultiplier *
      eventDemandMult
  );

  // Local employee salaries
  const salaryMult = clampSalaryMultiplier(localStaff?.salaryMultiplier ?? 1);
  const totalWorkersInCountry = Math.max(1, branch.assignedWorkers + (localStaff?.specialists ?? 0) * 0.5);
  const salariesPerSec =
    branch.assignedWorkers > 0 || (localStaff?.specialists ?? 0) > 0
      ? clampFiniteMoney(
          (branch.assignedWorkers * 0.015 + (localStaff?.specialists ?? 0) * 0.008) *
            Math.max(0.25, grossRevenuePerSec) *
            cfg.salaryIndex *
            salaryMult *
            (totalWorkersInCountry > 0 ? 1 : 1)
        )
      : 0;
  // Keep salaries bounded so hiring staff stays a net positive ROI under normal salaries
  const cappedSalariesPerSec = Math.min(grossRevenuePerSec * 0.28, salariesPerSec);

  const logisticsOpexDiscount = intlRes?.intl_logistics ? 0.85 : 1;
  const localManagerOpexDiscount = Math.max(0.75, 1 - (localStaff?.managers ?? 0) * 0.025);
  const opCostRatio = Math.min(
    0.62,
    0.24 * cfg.operatingCostFactor * logisticsOpexDiscount * localManagerOpexDiscount * eventOpexMult
  );
  const operatingCostPerSec = clampFiniteMoney(grossRevenuePerSec * opCostRatio);
  const maintenancePerSec = clampFiniteMoney(
    grossRevenuePerSec * (0.04 + (branch.upgradeLevel - 1) * 0.01)
  );

  const taxableProfit = Math.max(
    0,
    grossRevenuePerSec - cappedSalariesPerSec - operatingCostPerSec - maintenancePerSec
  );
  const taxOptMult = intlRes?.intl_tax_opt ? 0.8 : 1;
  const effectiveTaxRate = Math.max(0.02, (cfg.taxRate + eventTaxDelta) * taxOptMult);
  const taxPerSec = clampFiniteMoney(taxableProfit * effectiveTaxRate);
  const totalExpensesPerSec = clampFiniteMoney(
    cappedSalariesPerSec + operatingCostPerSec + maintenancePerSec + taxPerSec
  );
  const netProfitPerSec = grossRevenuePerSec - totalExpensesPerSec;

  // Compute branch share against country total
  let aiCountryRev = 0;
  const competitors = state.aiCompetition?.competitors;
  if (competitors) {
    for (const comp of Object.values(competitors)) {
      if (comp && !comp.acquiredByPlayer) {
        aiCountryRev += calcCompetitorCountryGrossRevenue(comp, branch.countryId, state);
      }
    }
  }
  const denom = grossRevenuePerSec + aiCountryRev;
  const marketShare = denom > 0 ? Math.min(1, Math.max(0, grossRevenuePerSec / denom)) : 0;

  return {
    branchId: branch.id,
    countryId: branch.countryId,
    businessId: branch.businessId,
    name: branch.name,
    operatingLevel: branch.operatingLevel,
    upgradeLevel: branch.upgradeLevel,
    priceMultiplier: priceMult,
    assignedWorkers: branch.assignedWorkers,
    status: branch.status,
    sectorSynergy,
    demandMultiplier: cfg.demandIndex,
    growthMultiplier,
    localStaffMultiplier,
    intlResearchMultiplier,
    eventMultiplier: eventDemandMult,
    effectiveTaxRate,
    marketShare,
    grossRevenuePerSec,
    salariesPerSec: cappedSalariesPerSec,
    operatingCostPerSec,
    maintenancePerSec,
    taxPerSec,
    totalExpensesPerSec,
    netProfitPerSec,
  };
}

export function calcCountryBranchBreakdown(
  state: GameState,
  countryId: CountryId,
  getBusinessPerSecond: (s: GameState, businessId: BusinessId) => number
): CountryBranchBreakdown {
  const cfg = COUNTRY_MARKET_MAP[countryId];
  const countryOp = state.globalExpansion?.countries?.[countryId];
  const entered = Boolean(countryOp?.entered);
  const branches = (state.globalExpansion?.branches ?? []).filter(
    (b) => b.countryId === countryId
  );

  const aiCompetitors = getCompetitorsOperatingInCountry(state, countryId);

  if (!cfg || !entered) {
    return {
      countryId,
      entered: false,
      branchCount: 0,
      activeBranchCount: 0,
      totalLevels: 0,
      totalLocalWorkers: 0,
      assignedWorkers: 0,
      sectorSynergy: 1,
      demandMultiplier: cfg?.demandIndex ?? 1,
      growthMultiplier: 1,
      grossPerSec: 0,
      salariesPerSec: 0,
      operatingCostPerSec: 0,
      maintenancePerSec: 0,
      taxPerSec: 0,
      totalExpensesPerSec: 0,
      netPerSec: 0,
      marketShare: 0,
      aiCompetitorCount: aiCompetitors.length,
    };
  }

  let activeBranchCount = 0;
  let totalLevels = 0;
  let assignedWorkers = 0;
  let grossPerSec = 0;
  let salariesPerSec = 0;
  let operatingCostPerSec = 0;
  let maintenancePerSec = 0;
  let taxPerSec = 0;
  let totalExpensesPerSec = 0;
  let netPerSec = 0;
  let maxSynergy = 1;

  for (const branch of branches) {
    totalLevels += branch.upgradeLevel;
    assignedWorkers += branch.assignedWorkers;
    const bd = calcInternationalBranchBreakdown(state, branch, getBusinessPerSecond);
    if (branch.status === 'active' && bd.grossRevenuePerSec > 0) {
      activeBranchCount++;
    }
    if (bd.sectorSynergy > maxSynergy) maxSynergy = bd.sectorSynergy;
    grossPerSec += bd.grossRevenuePerSec;
    salariesPerSec += bd.salariesPerSec;
    operatingCostPerSec += bd.operatingCostPerSec;
    maintenancePerSec += bd.maintenancePerSec;
    taxPerSec += bd.taxPerSec;
    totalExpensesPerSec += bd.totalExpensesPerSec;
    netPerSec += bd.netProfitPerSec;
  }

  const shareInfo = calcCountryMarketShares(state, countryId, getBusinessPerSecond);

  return {
    countryId,
    entered: true,
    branchCount: branches.length,
    activeBranchCount,
    totalLevels,
    totalLocalWorkers: countryOp.localStaff.workers,
    assignedWorkers,
    sectorSynergy: maxSynergy,
    demandMultiplier: cfg.demandIndex,
    growthMultiplier: 1 + cfg.growthRate,
    grossPerSec: clampFiniteMoney(grossPerSec),
    salariesPerSec: clampFiniteMoney(salariesPerSec),
    operatingCostPerSec: clampFiniteMoney(operatingCostPerSec),
    maintenancePerSec: clampFiniteMoney(maintenancePerSec),
    taxPerSec: clampFiniteMoney(taxPerSec),
    totalExpensesPerSec: clampFiniteMoney(totalExpensesPerSec),
    netPerSec: Number.isFinite(netPerSec) ? netPerSec : 0,
    marketShare: shareInfo.playerShare,
    aiCompetitorCount: aiCompetitors.length,
  };
}

export function calcTotalGlobalBranchesGrossPerSecond(
  state: GameState,
  getBusinessPerSecond: (s: GameState, businessId: BusinessId) => number,
  activeCountryEventsOverride?: ActiveCountryEvent[]
): number {
  const branches = state.globalExpansion?.branches;
  if (!branches || branches.length === 0) return 0;
  let total = 0;
  for (const branch of branches) {
    if (branch.status !== 'active') continue;
    total += calcInternationalBranchBreakdown(
      state,
      branch,
      getBusinessPerSecond,
      activeCountryEventsOverride
    ).grossRevenuePerSec;
  }
  return clampFiniteMoney(total);
}

export function calcTotalGlobalBranchesExpensesPerSecond(
  state: GameState,
  getBusinessPerSecond: (s: GameState, businessId: BusinessId) => number,
  activeCountryEventsOverride?: ActiveCountryEvent[]
): number {
  const branches = state.globalExpansion?.branches;
  if (!branches || branches.length === 0) return 0;
  let total = 0;
  for (const branch of branches) {
    if (branch.status !== 'active') continue;
    total += calcInternationalBranchBreakdown(
      state,
      branch,
      getBusinessPerSecond,
      activeCountryEventsOverride
    ).totalExpensesPerSec;
  }
  return clampFiniteMoney(total);
}

export function calcTotalGlobalBranchesPerSecond(
  state: GameState,
  getBusinessPerSecond: (s: GameState, businessId: BusinessId) => number
): number {
  const gross = calcTotalGlobalBranchesGrossPerSecond(state, getBusinessPerSecond);
  const exp = calcTotalGlobalBranchesExpensesPerSecond(state, getBusinessPerSecond);
  return Number.isFinite(gross - exp) ? gross - exp : 0;
}

export function calcGlobalBranchesSummary(
  state: GameState,
  getBusinessPerSecond: (s: GameState, businessId: BusinessId) => number
): {
  totalMarkets: number;
  countriesEntered: number;
  openedCount: number;
  activeCount: number;
  totalLevels: number;
  totalLocalWorkforce: number;
  grossPerSec: number;
  salariesPerSec: number;
  operatingCostPerSec: number;
  maintenancePerSec: number;
  taxPerSec: number;
  totalExpensesPerSec: number;
  netPerSec: number;
  globalMarketShare: number;
  bestCountryId: CountryId | null;
  worstCountryId: CountryId | null;
} {
  let countriesEntered = 0;
  let openedCount = 0;
  let activeCount = 0;
  let totalLevels = 0;
  let totalLocalWorkforce = 0;
  let grossPerSec = 0;
  let salariesPerSec = 0;
  let operatingCostPerSec = 0;
  let maintenancePerSec = 0;
  let taxPerSec = 0;
  let totalExpensesPerSec = 0;
  let netPerSec = 0;

  let bestCountryId: CountryId | null = null;
  let bestNet = -Infinity;
  let worstCountryId: CountryId | null = null;
  let worstNet = Infinity;

  let aiTotalRev = 0;
  const competitors = state.aiCompetition?.competitors;
  if (competitors) {
    for (const comp of Object.values(competitors)) {
      if (!comp || comp.acquiredByPlayer) continue;
      for (const b of comp.intlBranches ?? []) {
        if (b.status === 'active') {
          aiTotalRev += calcCompetitorBranchEconomy(comp, b, state).grossPerSec;
        }
      }
    }
  }

  for (const market of COUNTRY_MARKETS) {
    const op = state.globalExpansion?.countries?.[market.id];
    if (op?.entered) {
      countriesEntered++;
      totalLocalWorkforce +=
        op.localStaff.workers + op.localStaff.specialists + op.localStaff.managers;
      const bd = calcCountryBranchBreakdown(state, market.id, getBusinessPerSecond);
      openedCount += bd.branchCount;
      activeCount += bd.activeBranchCount;
      totalLevels += bd.totalLevels;
      grossPerSec += bd.grossPerSec;
      salariesPerSec += bd.salariesPerSec;
      operatingCostPerSec += bd.operatingCostPerSec;
      maintenancePerSec += bd.maintenancePerSec;
      taxPerSec += bd.taxPerSec;
      totalExpensesPerSec += bd.totalExpensesPerSec;
      netPerSec += bd.netPerSec;

      if (bd.branchCount > 0) {
        if (bd.netPerSec > bestNet) {
          bestNet = bd.netPerSec;
          bestCountryId = market.id;
        }
        if (bd.netPerSec < worstNet) {
          worstNet = bd.netPerSec;
          worstCountryId = market.id;
        }
      }
    }
  }

  const totalIntlMarket = grossPerSec + aiTotalRev;
  const globalMarketShare =
    totalIntlMarket > 0 ? Math.min(1, Math.max(0, grossPerSec / totalIntlMarket)) : 0;

  return {
    totalMarkets: COUNTRY_MARKETS.length,
    countriesEntered,
    openedCount,
    activeCount,
    totalLevels,
    totalLocalWorkforce,
    grossPerSec: clampFiniteMoney(grossPerSec),
    salariesPerSec: clampFiniteMoney(salariesPerSec),
    operatingCostPerSec: clampFiniteMoney(operatingCostPerSec),
    maintenancePerSec: clampFiniteMoney(maintenancePerSec),
    taxPerSec: clampFiniteMoney(taxPerSec),
    totalExpensesPerSec: clampFiniteMoney(totalExpensesPerSec),
    netPerSec: Number.isFinite(netPerSec) ? netPerSec : 0,
    globalMarketShare,
    bestCountryId,
    worstCountryId,
  };
}

export function calcRegionalPerformance(
  state: GameState,
  getBusinessPerSecond: (s: GameState, businessId: BusinessId) => number
): RegionalPerformanceSummary[] {
  return REGIONS.map((reg) => {
    const markets = COUNTRY_MARKETS.filter((m) => m.regionId === reg.id);
    let openedBranches = 0;
    let activeBranches = 0;
    let totalBranchLevels = 0;
    let grossPerSec = 0;
    let operatingCostPerSec = 0;
    let taxPerSec = 0;
    let netPerSec = 0;
    let demandSum = 0;
    let taxRateSum = 0;

    for (const m of markets) {
      demandSum += m.demandIndex;
      taxRateSum += m.taxRate;
      const bd = calcCountryBranchBreakdown(state, m.id, getBusinessPerSecond);
      if (bd.entered) {
        openedBranches += bd.branchCount;
        activeBranches += bd.activeBranchCount;
        totalBranchLevels += bd.totalLevels;
        grossPerSec += bd.grossPerSec;
        operatingCostPerSec += bd.operatingCostPerSec + bd.salariesPerSec + bd.maintenancePerSec;
        taxPerSec += bd.taxPerSec;
        netPerSec += bd.netPerSec;
      }
    }

    return {
      regionId: reg.id,
      regionName: reg.name,
      presencePct: state.regions?.[reg.id] ?? 0,
      totalMarkets: markets.length,
      openedBranches,
      activeBranches,
      totalBranchLevels,
      avgDemandIndex: markets.length > 0 ? demandSum / markets.length : 1,
      avgTaxRate: markets.length > 0 ? taxRateSum / markets.length : 0,
      grossPerSec: clampFiniteMoney(grossPerSec),
      operatingCostPerSec: clampFiniteMoney(operatingCostPerSec),
      taxPerSec: clampFiniteMoney(taxPerSec),
      netPerSec: Number.isFinite(netPerSec) ? netPerSec : 0,
    };
  });
}

// ==========================================
// Expansion Preview, Risk & Payback Period
// ==========================================

export function findBestOwnedBusinessForMarket(
  state: GameState,
  countryId: CountryId,
  getBusinessPerSecond: (s: GameState, businessId: BusinessId) => number
): BusinessId | null {
  const cfg = COUNTRY_MARKET_MAP[countryId];
  if (!cfg) return null;
  let bestId: BusinessId | null = null;
  let bestScore = -1;

  for (const b of BUSINESSES) {
    const owned = state.businesses[b.id]?.owned ?? 0;
    if (owned <= 0) continue;
    const opp = cfg.opportunities.find((o) => o.sector === b.sector);
    const synergy = opp ? 1 + opp.bonusPct / 100 : cfg.specialtySectors.includes(b.sector) ? 1.15 : 1;
    const score = getBusinessPerSecond(state, b.id) * synergy;
    if (score > bestScore) {
      bestScore = score;
      bestId = b.id;
    }
  }
  return bestId;
}

export function getCountryExpansionPreview(
  state: GameState,
  countryId: CountryId,
  getBusinessPerSecond: (s: GameState, businessId: BusinessId) => number,
  preferredBusinessId?: BusinessId | null
): CountryExpansionPreview | null {
  const cfg = COUNTRY_MARKET_MAP[countryId];
  if (!cfg) return null;
  const entered = Boolean(state.globalExpansion?.countries?.[countryId]?.entered);
  const eligibility = isCountryMarketEligible(state, countryId);
  const entryCost = getCountryEntryCost(state, countryId);
  const costCash = entryCost?.cash ?? 0;
  const costRP = entryCost?.rp ?? 0;
  const discountPct = Math.round(getCountryExpansionDiscountFactor(state) * 100);

  // Risk assessment
  const riskFactors: string[] = [];
  if (cfg.volatility >= 0.25) riskFactors.push('Elevated market volatility');
  if (cfg.competitionIntensity >= 0.72) riskFactors.push('Intense incumbent competition');
  if (cfg.operatingCostFactor >= 1.15) riskFactors.push('High local lease & wage overhead');
  if (cfg.taxRate >= 0.23) riskFactors.push('Above-average corporate tax rate');
  if (costCash > state.money * 0.65 && state.money > 0) riskFactors.push('Heavy capital commitment');
  if (riskFactors.length === 0) riskFactors.push('Balanced macro fundamentals');

  const rawRisk =
    cfg.volatility * 120 +
    cfg.competitionIntensity * 35 +
    Math.max(0, cfg.operatingCostFactor - 0.8) * 30;
  const riskScore = Math.min(98, Math.max(12, Math.round(rawRisk)));
  const riskLevel: RiskLevel =
    riskScore >= 70 ? 'High' : riskScore >= 52 ? 'Elevated' : riskScore >= 34 ? 'Moderate' : 'Low';

  const bestBiz =
    preferredBusinessId && (state.businesses[preferredBusinessId]?.owned ?? 0) > 0
      ? preferredBusinessId
      : findBestOwnedBusinessForMarket(state, countryId, getBusinessPerSecond);

  let projectedGrossPerSec = 0;
  let projectedOpexPerSec = 0;
  let projectedNetPerSec = 0;

  if (bestBiz) {
    const hypotheticalBranch: InternationalBranch = {
      id: makeBranchId(countryId, bestBiz),
      countryId,
      businessId: bestBiz,
      name: `${cfg.name} ${BUSINESS_MAP[bestBiz].name}`,
      operatingLevel: 1,
      upgradeLevel: 1,
      priceMultiplier: 1,
      assignedWorkers: 0,
      status: 'active',
      createdAt: state.playTimeSeconds,
    };
    const bd = calcInternationalBranchBreakdown(state, hypotheticalBranch, getBusinessPerSecond);
    projectedGrossPerSec = bd.grossRevenuePerSec;
    projectedOpexPerSec = bd.totalExpensesPerSec;
    projectedNetPerSec = bd.netProfitPerSec;
  }

  const estimatedPaybackSeconds =
    projectedNetPerSec > 0 && costCash > 0 ? costCash / projectedNetPerSec : null;

  return {
    countryId,
    entered,
    eligible: eligibility.eligible,
    reasons: eligibility.reasons,
    costCash,
    costRP,
    discountPct,
    riskScore,
    riskLevel,
    riskFactors,
    projectedGrossPerSec,
    projectedOpexPerSec,
    projectedNetPerSec,
    estimatedPaybackSeconds,
    bestBusinessId: bestBiz,
  };
}

// ==========================================
// Player Actions: Expansion, Branches, Staff, Research
// ==========================================

function appendInvestmentHistory(
  history: ExpansionInvestmentRecord[],
  record: ExpansionInvestmentRecord
): ExpansionInvestmentRecord[] {
  return [record, ...history].slice(0, MAX_EXPANSION_INVESTMENT_HISTORY);
}

export function enterCountry(
  state: GameState,
  countryId: CountryId,
  getBusinessPerSecond: (s: GameState, businessId: BusinessId) => number,
  preferredBusinessId?: BusinessId | null
): GameState | null {
  const cfg = COUNTRY_MARKET_MAP[countryId];
  if (!cfg) return null;
  if (state.globalExpansion?.countries?.[countryId]?.entered) return null;

  const eligibility = isCountryMarketEligible(state, countryId);
  if (!eligibility.eligible) return null;

  const cost = getCountryEntryCost(state, countryId);
  if (!cost) return null;
  if (!Number.isFinite(cost.cash) || !Number.isFinite(cost.rp)) return null;
  if (state.money < cost.cash || state.researchPoints < cost.rp) return null;

  let chosenBiz: BusinessId | null = null;
  if (
    preferredBusinessId &&
    preferredBusinessId in BUSINESS_MAP &&
    (state.businesses[preferredBusinessId]?.owned ?? 0) > 0
  ) {
    chosenBiz = preferredBusinessId;
  } else {
    chosenBiz = findBestOwnedBusinessForMarket(state, countryId, getBusinessPerSecond);
  }

  const nextCountries = {
    ...state.globalExpansion.countries,
    [countryId]: {
      entered: true,
      enteredAt: state.playTimeSeconds,
      investedCash: cost.cash,
      investedRP: cost.rp,
      localStaff: createEmptyLocalStaff(),
    },
  };

  let nextBranches = [...state.globalExpansion.branches];
  if (chosenBiz) {
    const bizCfg = BUSINESS_MAP[chosenBiz];
    nextBranches = [
      ...nextBranches,
      {
        id: makeBranchId(countryId, chosenBiz),
        countryId,
        businessId: chosenBiz,
        name: `${cfg.name} ${bizCfg.name}`,
        operatingLevel: 1,
        upgradeLevel: 1,
        priceMultiplier: 1,
        assignedWorkers: 0,
        status: 'active',
        createdAt: state.playTimeSeconds,
      },
    ];
  }

  const historyItem: ExpansionInvestmentRecord = {
    id: `entry-${countryId}-${Math.round(state.playTimeSeconds * 10)}-${state.globalExpansion.investmentHistory.length}`,
    countryId,
    type: 'country_entry',
    label: `Entered ${cfg.name}${chosenBiz ? ` + ${BUSINESS_MAP[chosenBiz].name} HQ` : ''}`,
    cashSpent: cost.cash,
    rpSpent: cost.rp,
    timestamp: state.playTimeSeconds,
  };

  return {
    ...state,
    money: Math.max(0, state.money - cost.cash),
    researchPoints: Math.max(0, state.researchPoints - cost.rp),
    globalExpansion: {
      ...state.globalExpansion,
      countries: nextCountries,
      branches: nextBranches,
      investmentHistory: appendInvestmentHistory(
        state.globalExpansion.investmentHistory,
        historyItem
      ),
    },
  };
}

export function openInternationalBranch(
  state: GameState,
  countryId: CountryId,
  businessId: BusinessId,
  customName?: string
): GameState | null {
  const cfg = COUNTRY_MARKET_MAP[countryId];
  const bizCfg = BUSINESS_MAP[businessId];
  if (!cfg || !bizCfg) return null;
  if (!state.globalExpansion?.countries?.[countryId]?.entered) return null;
  if ((state.businesses[businessId]?.owned ?? 0) <= 0) return null;

  const cost = getBranchOpenCost(state, countryId, businessId);
  if (!cost) return null;
  if (state.money < cost.cash || state.researchPoints < cost.rp) return null;

  const branchId = makeBranchId(countryId, businessId);
  if (state.globalExpansion.branches.some((b) => b.id === branchId)) return null;

  const newBranch: InternationalBranch = {
    id: branchId,
    countryId,
    businessId,
    name: customName && customName.trim().length > 0 ? customName.trim().slice(0, 64) : `${cfg.name} ${bizCfg.name}`,
    operatingLevel: 1,
    upgradeLevel: 1,
    priceMultiplier: 1,
    assignedWorkers: 0,
    status: 'active',
    createdAt: state.playTimeSeconds,
  };

  const countryOp = state.globalExpansion.countries[countryId];
  const historyItem: ExpansionInvestmentRecord = {
    id: `branch-${branchId}-${Math.round(state.playTimeSeconds * 10)}-${state.globalExpansion.investmentHistory.length}`,
    countryId,
    type: 'open_branch',
    label: `Opened ${newBranch.name} branch`,
    cashSpent: cost.cash,
    rpSpent: cost.rp,
    timestamp: state.playTimeSeconds,
  };

  return {
    ...state,
    money: Math.max(0, state.money - cost.cash),
    researchPoints: Math.max(0, state.researchPoints - cost.rp),
    globalExpansion: {
      ...state.globalExpansion,
      countries: {
        ...state.globalExpansion.countries,
        [countryId]: {
          ...countryOp,
          investedCash: clampFiniteMoney(countryOp.investedCash + cost.cash),
          investedRP: clampFiniteMoney(countryOp.investedRP + cost.rp),
        },
      },
      branches: [...state.globalExpansion.branches, newBranch],
      investmentHistory: appendInvestmentHistory(
        state.globalExpansion.investmentHistory,
        historyItem
      ),
    },
  };
}

export function upgradeInternationalBranch(state: GameState, branchId: string): GameState | null {
  const idx = state.globalExpansion?.branches?.findIndex((b) => b.id === branchId) ?? -1;
  if (idx < 0) return null;
  const branch = state.globalExpansion.branches[idx];
  const cost = getBranchUpgradeCost(state, branchId);
  if (!cost) return null;
  if (state.money < cost.cash || state.researchPoints < cost.rp) return null;

  const nextBranches = [...state.globalExpansion.branches];
  nextBranches[idx] = { ...branch, upgradeLevel: cost.nextLevel };
  const countryOp = state.globalExpansion.countries[branch.countryId];
  const historyItem: ExpansionInvestmentRecord = {
    id: `upg-${branchId}-${cost.nextLevel}-${Math.round(state.playTimeSeconds * 10)}`,
    countryId: branch.countryId,
    type: 'upgrade_branch',
    label: `Upgraded ${branch.name} to Tier ${cost.nextLevel}`,
    cashSpent: cost.cash,
    rpSpent: cost.rp,
    timestamp: state.playTimeSeconds,
  };

  return {
    ...state,
    money: Math.max(0, state.money - cost.cash),
    researchPoints: Math.max(0, state.researchPoints - cost.rp),
    globalExpansion: {
      ...state.globalExpansion,
      countries: {
        ...state.globalExpansion.countries,
        [branch.countryId]: {
          ...countryOp,
          investedCash: clampFiniteMoney(countryOp.investedCash + cost.cash),
          investedRP: clampFiniteMoney(countryOp.investedRP + cost.rp),
        },
      },
      branches: nextBranches,
      investmentHistory: appendInvestmentHistory(
        state.globalExpansion.investmentHistory,
        historyItem
      ),
    },
  };
}

export function upgradeBranchOperatingLevel(state: GameState, branchId: string): GameState | null {
  const idx = state.globalExpansion?.branches?.findIndex((b) => b.id === branchId) ?? -1;
  if (idx < 0) return null;
  const branch = state.globalExpansion.branches[idx];
  const cost = getBranchOperatingLevelCost(state, branchId);
  if (!cost) return null;
  if (state.money < cost.cash) return null;

  const nextBranches = [...state.globalExpansion.branches];
  nextBranches[idx] = { ...branch, operatingLevel: cost.nextOperatingLevel };
  const countryOp = state.globalExpansion.countries[branch.countryId];

  return {
    ...state,
    money: Math.max(0, state.money - cost.cash),
    globalExpansion: {
      ...state.globalExpansion,
      countries: {
        ...state.globalExpansion.countries,
        [branch.countryId]: {
          ...countryOp,
          investedCash: clampFiniteMoney(countryOp.investedCash + cost.cash),
        },
      },
      branches: nextBranches,
    },
  };
}

export function toggleInternationalBranchStatus(state: GameState, branchId: string): GameState | null {
  const idx = state.globalExpansion?.branches?.findIndex((b) => b.id === branchId) ?? -1;
  if (idx < 0) return null;
  const branch = state.globalExpansion.branches[idx];
  const nextBranches = [...state.globalExpansion.branches];
  nextBranches[idx] = {
    ...branch,
    status: branch.status === 'active' ? 'paused' : 'active',
  };
  return {
    ...state,
    globalExpansion: {
      ...state.globalExpansion,
      branches: nextBranches,
    },
  };
}

export function adjustBranchPrice(
  state: GameState,
  branchId: string,
  targetMultiplier: number
): GameState | null {
  if (!Number.isFinite(targetMultiplier)) return null;
  const idx = state.globalExpansion?.branches?.findIndex((b) => b.id === branchId) ?? -1;
  if (idx < 0) return null;
  const branch = state.globalExpansion.branches[idx];
  const nextMult = clampBranchPrice(targetMultiplier);
  if (Math.abs(nextMult - branch.priceMultiplier) < 0.005) return state;

  const nextBranches = [...state.globalExpansion.branches];
  nextBranches[idx] = { ...branch, priceMultiplier: nextMult };
  return {
    ...state,
    globalExpansion: {
      ...state.globalExpansion,
      branches: nextBranches,
    },
  };
}

export function getCountryUnassignedWorkers(state: GameState, countryId: CountryId): number {
  const total = state.globalExpansion?.countries?.[countryId]?.localStaff?.workers ?? 0;
  const assigned = (state.globalExpansion?.branches ?? [])
    .filter((b) => b.countryId === countryId)
    .reduce((s, b) => s + b.assignedWorkers, 0);
  return Math.max(0, total - assigned);
}

export function assignWorkersToBranch(
  state: GameState,
  branchId: string,
  workerCount: number
): GameState | null {
  if (!Number.isInteger(workerCount) || workerCount < 0) return null;
  const idx = state.globalExpansion?.branches?.findIndex((b) => b.id === branchId) ?? -1;
  if (idx < 0) return null;
  const branch = state.globalExpansion.branches[idx];
  const unassigned = getCountryUnassignedWorkers(state, branch.countryId);
  const maxForBranch = branch.assignedWorkers + unassigned;
  if (workerCount > maxForBranch) return null;

  const nextBranches = [...state.globalExpansion.branches];
  nextBranches[idx] = { ...branch, assignedWorkers: workerCount };
  return {
    ...state,
    globalExpansion: {
      ...state.globalExpansion,
      branches: nextBranches,
    },
  };
}

// ==========================================
// Local Employees Actions
// ==========================================

export function getLocalStaffHireCost(
  countryId: CountryId,
  role: LocalStaffRole,
  currentCount: number
): number {
  const cfg = COUNTRY_MARKET_MAP[countryId];
  if (!cfg || !Number.isFinite(currentCount) || currentCount < 0) return 0;
  const baseByRole: Record<LocalStaffRole, number> = {
    workers: 300,
    specialists: 1200,
    managers: 3200,
  };
  const scaleFactor = Math.max(1, Math.pow(cfg.openCostCash / 2500, 0.35));
  const cost =
    baseByRole[role] *
    scaleFactor *
    cfg.salaryIndex *
    Math.pow(1.28, Math.floor(currentCount));
  return Math.max(50, Math.floor(cost));
}

export function getLocalTrainingCost(countryId: CountryId, currentLevel: number): number {
  const cfg = COUNTRY_MARKET_MAP[countryId];
  if (!cfg || currentLevel < 0 || currentLevel >= MAX_LOCAL_TRAINING_LEVEL) return 0;
  const scaleFactor = Math.max(1, Math.pow(cfg.openCostCash / 2500, 0.35));
  return Math.floor(2000 * scaleFactor * Math.pow(3.2, currentLevel));
}

export function recruitLocalEmployee(
  state: GameState,
  countryId: CountryId,
  role: LocalStaffRole
): GameState | null {
  const op = state.globalExpansion?.countries?.[countryId];
  if (!op || !op.entered) return null;

  const caps: Record<LocalStaffRole, number> = {
    workers: MAX_LOCAL_WORKERS_PER_COUNTRY,
    specialists: MAX_LOCAL_SPECIALISTS_PER_COUNTRY,
    managers: MAX_LOCAL_MANAGERS_PER_COUNTRY,
  };
  const cur = op.localStaff[role];
  if (cur >= caps[role]) return null;

  const cost = getLocalStaffHireCost(countryId, role, cur);
  if (cost <= 0 || state.money < cost) return null;

  // Auto-assign newly hired worker to first active branch in this country if available
  const nextBranches = [...state.globalExpansion.branches];
  if (role === 'workers') {
    const firstActiveIdx = nextBranches.findIndex(
      (b) => b.countryId === countryId && b.status === 'active'
    );
    if (firstActiveIdx >= 0) {
      nextBranches[firstActiveIdx] = {
        ...nextBranches[firstActiveIdx],
        assignedWorkers: nextBranches[firstActiveIdx].assignedWorkers + 1,
      };
    }
  }

  return {
    ...state,
    money: Math.max(0, state.money - cost),
    globalExpansion: {
      ...state.globalExpansion,
      countries: {
        ...state.globalExpansion.countries,
        [countryId]: {
          ...op,
          localStaff: {
            ...op.localStaff,
            [role]: cur + 1,
          },
        },
      },
      branches: nextBranches,
    },
  };
}

export function recruitAndAssignBranchWorker(
  state: GameState,
  branchId: string
): GameState | null {
  const idx = state.globalExpansion?.branches?.findIndex((b) => b.id === branchId) ?? -1;
  if (idx < 0) return null;
  const branch = state.globalExpansion.branches[idx];
  const op = state.globalExpansion?.countries?.[branch.countryId];
  if (!op || !op.entered) return null;

  const curWorkers = op.localStaff.workers;
  if (curWorkers >= MAX_LOCAL_WORKERS_PER_COUNTRY) return null;

  const cost = getLocalStaffHireCost(branch.countryId, 'workers', curWorkers);
  if (cost <= 0 || state.money < cost) return null;

  const nextBranches = [...state.globalExpansion.branches];
  nextBranches[idx] = {
    ...branch,
    assignedWorkers: branch.assignedWorkers + 1,
  };

  return {
    ...state,
    money: Math.max(0, state.money - cost),
    globalExpansion: {
      ...state.globalExpansion,
      countries: {
        ...state.globalExpansion.countries,
        [branch.countryId]: {
          ...op,
          localStaff: {
            ...op.localStaff,
            workers: curWorkers + 1,
          },
        },
      },
      branches: nextBranches,
    },
  };
}

export function adjustCountrySalary(
  state: GameState,
  countryId: CountryId,
  salaryMultiplier: number
): GameState | null {
  if (!Number.isFinite(salaryMultiplier)) return null;
  const op = state.globalExpansion?.countries?.[countryId];
  if (!op || !op.entered) return null;
  const clamped = clampSalaryMultiplier(salaryMultiplier);

  return {
    ...state,
    globalExpansion: {
      ...state.globalExpansion,
      countries: {
        ...state.globalExpansion.countries,
        [countryId]: {
          ...op,
          localStaff: {
            ...op.localStaff,
            salaryMultiplier: clamped,
          },
        },
      },
    },
  };
}

export function upgradeLocalStaffTraining(
  state: GameState,
  countryId: CountryId
): GameState | null {
  const op = state.globalExpansion?.countries?.[countryId];
  if (!op || !op.entered) return null;
  const totalHeadcount =
    op.localStaff.workers + op.localStaff.specialists + op.localStaff.managers;
  if (totalHeadcount <= 0) return null;
  if (op.localStaff.trainingLevel >= MAX_LOCAL_TRAINING_LEVEL) return null;

  const cost = getLocalTrainingCost(countryId, op.localStaff.trainingLevel);
  if (cost <= 0 || state.money < cost) return null;

  const historyItem: ExpansionInvestmentRecord = {
    id: `train-${countryId}-${op.localStaff.trainingLevel + 1}-${Math.round(state.playTimeSeconds * 10)}`,
    countryId,
    type: 'staff_training',
    label: `${COUNTRY_MARKET_MAP[countryId].name} Staff Training Tier ${op.localStaff.trainingLevel + 1}`,
    cashSpent: cost,
    rpSpent: 0,
    timestamp: state.playTimeSeconds,
  };

  return {
    ...state,
    money: Math.max(0, state.money - cost),
    globalExpansion: {
      ...state.globalExpansion,
      countries: {
        ...state.globalExpansion.countries,
        [countryId]: {
          ...op,
          localStaff: {
            ...op.localStaff,
            trainingLevel: op.localStaff.trainingLevel + 1,
          },
        },
      },
      investmentHistory: appendInvestmentHistory(
        state.globalExpansion.investmentHistory,
        historyItem
      ),
    },
  };
}

export function calcWorkforceComparison(
  state: GameState,
  getBusinessPerSecond: (s: GameState, businessId: BusinessId) => number
): WorkforceComparisonRow[] {
  const rows: WorkforceComparisonRow[] = [];
  const hasCrossBorder = Boolean(state.globalExpansion?.research?.cross_border_mgmt);

  for (const market of COUNTRY_MARKETS) {
    const op = state.globalExpansion?.countries?.[market.id];
    if (!op || !op.entered) continue;
    const bd = calcCountryBranchBreakdown(state, market.id, getBusinessPerSecond);
    const totalHeadcount =
      op.localStaff.workers + op.localStaff.specialists + op.localStaff.managers;
    const prod = calcLocalStaffProductivityFactor(op.localStaff, hasCrossBorder);
    rows.push({
      countryId: market.id,
      name: market.name,
      flag: market.flag,
      code: market.code,
      workers: op.localStaff.workers,
      specialists: op.localStaff.specialists,
      managers: op.localStaff.managers,
      totalHeadcount,
      assignedWorkers: bd.assignedWorkers,
      unassignedWorkers: getCountryUnassignedWorkers(state, market.id),
      salaryIndex: market.salaryIndex,
      salaryMultiplier: op.localStaff.salaryMultiplier,
      trainingLevel: op.localStaff.trainingLevel,
      productivityScore: Math.round(prod * 100),
      payrollPerSec: bd.salariesPerSec,
      netProfitPerSec: bd.netPerSec,
      profitPerEmployee: totalHeadcount > 0 ? bd.netPerSec / totalHeadcount : 0,
    });
  }

  return rows;
}

// ==========================================
// International Research
// ==========================================

export function isIntlResearchUnlocked(state: GameState, id: IntlResearchId): boolean {
  const cfg = INTL_RESEARCH_MAP[id];
  if (!cfg) return false;
  const entered = getEnteredCountriesCount(state);
  if (entered < cfg.minCountriesEntered) return false;
  return cfg.requires.every((req) => state.globalExpansion?.research?.[req]);
}

export function buyIntlResearch(state: GameState, id: IntlResearchId): GameState | null {
  const cfg = INTL_RESEARCH_MAP[id];
  if (!cfg) return null;
  if (state.globalExpansion?.research?.[id]) return null;
  if (!isIntlResearchUnlocked(state, id)) return null;
  if (state.money < cfg.costCash || state.researchPoints < cfg.costRP) return null;

  const firstEntered =
    COUNTRY_MARKETS.find((m) => state.globalExpansion?.countries?.[m.id]?.entered)?.id ?? 'us';
  const historyItem: ExpansionInvestmentRecord = {
    id: `intlres-${id}-${Math.round(state.playTimeSeconds * 10)}`,
    countryId: firstEntered,
    type: 'intl_research',
    label: `Researched ${cfg.name}`,
    cashSpent: cfg.costCash,
    rpSpent: cfg.costRP,
    timestamp: state.playTimeSeconds,
  };

  return {
    ...state,
    money: Math.max(0, state.money - cfg.costCash),
    researchPoints: Math.max(0, state.researchPoints - cfg.costRP),
    globalExpansion: {
      ...state.globalExpansion,
      research: {
        ...state.globalExpansion.research,
        [id]: true,
      },
      investmentHistory: appendInvestmentHistory(
        state.globalExpansion.investmentHistory,
        historyItem
      ),
    },
  };
}

// ==========================================
// Country Events & Global Tick
// ==========================================

export function triggerCountryEvent(
  state: GameState,
  countryId: CountryId,
  eventId: CountryEventId
): GameState | null {
  const countryCfg = COUNTRY_MARKET_MAP[countryId];
  const evCfg = COUNTRY_EVENT_MAP[eventId];
  if (!countryCfg || !evCfg) return null;

  const existingWithoutCountry = (state.globalExpansion?.activeCountryEvents ?? []).filter(
    (e) => e.countryId !== countryId
  );
  const nextEvents: ActiveCountryEvent[] = [
    {
      id: eventId,
      countryId,
      remainingSeconds: evCfg.durationSeconds,
    },
    ...existingWithoutCountry,
  ].slice(0, MAX_ACTIVE_COUNTRY_EVENTS);

  return {
    ...state,
    globalExpansion: {
      ...state.globalExpansion,
      activeCountryEvents: nextEvents,
      countryEventCooldownSeconds: COUNTRY_EVENT_COOLDOWN_SECONDS,
    },
  };
}

export function tickGlobalExpansion(
  state: GameState,
  dtSeconds: number,
  getBusinessPerSecond: (s: GameState, businessId: BusinessId) => number
): GameState {
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return state;
  const g = state.globalExpansion;
  if (!g) return state;

  // Decay active country events
  const updatedEvents: ActiveCountryEvent[] = [];
  for (const ev of g.activeCountryEvents ?? []) {
    const rem = ev.remainingSeconds - dtSeconds;
    if (rem > 0) {
      updatedEvents.push({ ...ev, remainingSeconds: rem });
    }
  }

  let nextCooldown = g.countryEventCooldownSeconds ?? COUNTRY_EVENT_COOLDOWN_SECONDS;
  const enteredCountries = COUNTRY_MARKETS.filter((m) => g.countries?.[m.id]?.entered);

  if (enteredCountries.length > 0 && updatedEvents.length < MAX_ACTIVE_COUNTRY_EVENTS) {
    nextCooldown -= dtSeconds;
    if (nextCooldown <= 0) {
      const cIdx = Math.floor(state.playTimeSeconds / 11) % enteredCountries.length;
      const targetCountry = enteredCountries[cIdx];
      if (!updatedEvents.some((e) => e.countryId === targetCountry.id)) {
        const eIdx =
          Math.floor((state.playTimeSeconds + targetCountry.name.length * 7) / 13) %
          COUNTRY_EVENTS.length;
        const evCfg = COUNTRY_EVENTS[eIdx];
        updatedEvents.push({
          id: evCfg.id,
          countryId: targetCountry.id,
          remainingSeconds: evCfg.durationSeconds,
        });
      }
      nextCooldown = COUNTRY_EVENT_COOLDOWN_SECONDS;
    }
  }

  // Record intlHistory snapshot every 10s of playtime when international operations exist
  let nextHistory: IntlHistoryPoint[] = g.intlHistory ?? [];
  const lastPoint = nextHistory[nextHistory.length - 1];
  const nextPlayTime = state.playTimeSeconds + dtSeconds;
  if (
    enteredCountries.length > 0 &&
    (!lastPoint || nextPlayTime - lastPoint.timestamp >= 10)
  ) {
    const summary = calcGlobalBranchesSummary(state, getBusinessPerSecond);
    nextHistory = [
      ...nextHistory,
      {
        timestamp: Math.round(nextPlayTime),
        grossRevenuePerSec: summary.grossPerSec,
        expensesPerSec: summary.totalExpensesPerSec,
        netProfitPerSec: summary.netPerSec,
        countriesEntered: summary.countriesEntered,
        branchCount: summary.openedCount,
      },
    ].slice(-MAX_INTL_HISTORY_POINTS);
  }

  return {
    ...state,
    globalExpansion: {
      ...g,
      activeCountryEvents: updatedEvents,
      countryEventCooldownSeconds: nextCooldown,
      intlHistory: nextHistory,
    },
  };
}

// ==========================================
// Country Rankings
// ==========================================

export function calcCountryRankings(
  state: GameState,
  metric: GlobalRankingMetric,
  getBusinessPerSecond: (s: GameState, businessId: BusinessId) => number
): CountryRankingRow[] {
  const rows: CountryRankingRow[] = COUNTRY_MARKETS.map((market) => {
    const op = state.globalExpansion?.countries?.[market.id];
    const entered = Boolean(op?.entered);
    const bd = calcCountryBranchBreakdown(state, market.id, getBusinessPerSecond);
    const investedCapital = op?.investedCash ?? 0;
    const efficiencyRatio =
      investedCapital > 0 ? bd.netPerSec / investedCapital : bd.netPerSec > 0 ? 1 : 0;

    let aiBranchCount = 0;
    const competitors = state.aiCompetition?.competitors;
    if (competitors) {
      for (const comp of Object.values(competitors)) {
        if (!comp || comp.acquiredByPlayer) continue;
        aiBranchCount += (comp.intlBranches ?? []).filter(
          (b) => b.countryId === market.id && b.status === 'active'
        ).length;
      }
    }

    return {
      countryId: market.id,
      name: market.name,
      flag: market.flag,
      code: market.code,
      regionId: market.regionId,
      entered,
      branchCount: bd.branchCount,
      activeBranchCount: bd.activeBranchCount,
      totalWorkers:
        (op?.localStaff?.workers ?? 0) +
        (op?.localStaff?.specialists ?? 0) +
        (op?.localStaff?.managers ?? 0),
      grossRevenuePerSec: bd.grossPerSec,
      expensesPerSec: bd.totalExpensesPerSec,
      netProfitPerSec: bd.netPerSec,
      marketShare: bd.marketShare,
      growthRate: market.growthRate,
      investedCapital,
      efficiencyRatio,
      aiBranchCount,
    };
  });

  rows.sort((a, b) => {
    switch (metric) {
      case 'profit':
        return (
          b.netProfitPerSec - a.netProfitPerSec ||
          b.grossRevenuePerSec - a.grossRevenuePerSec
        );
      case 'marketShare':
        return b.marketShare - a.marketShare || b.grossRevenuePerSec - a.grossRevenuePerSec;
      case 'branches':
        return b.branchCount - a.branchCount || b.netProfitPerSec - a.netProfitPerSec;
      case 'growth':
        return b.growthRate - a.growthRate || b.grossRevenuePerSec - a.grossRevenuePerSec;
      case 'efficiency':
        return b.efficiencyRatio - a.efficiencyRatio || b.netProfitPerSec - a.netProfitPerSec;
      case 'revenue':
      default:
        return (
          b.grossRevenuePerSec - a.grossRevenuePerSec ||
          Number(b.entered) - Number(a.entered) ||
          b.growthRate - a.growthRate
        );
    }
  });

  return rows;
}

// ==========================================
// Legacy M5 Wrappers (Preserved for Seamless API Compatibility)
// ==========================================

export function openCountryBranch(
  state: GameState,
  countryId: CountryId,
  getBusinessPerSecond: (s: GameState, businessId: BusinessId) => number,
  preferredBusinessId?: BusinessId | null
): GameState | null {
  return enterCountry(state, countryId, getBusinessPerSecond, preferredBusinessId);
}

export function upgradeCountryBranch(state: GameState, countryId: CountryId): GameState | null {
  const primary = state.globalExpansion?.branches?.find((b) => b.countryId === countryId);
  if (!primary) return null;
  return upgradeInternationalBranch(state, primary.id);
}

export function assignBranchBusiness(
  state: GameState,
  countryId: CountryId,
  businessId: BusinessId | null
): GameState | null {
  const op = state.globalExpansion?.countries?.[countryId];
  if (!op || !op.entered) return null;
  const idx = state.globalExpansion.branches.findIndex((b) => b.countryId === countryId);
  if (idx < 0) {
    if (businessId === null) return state;
    return openInternationalBranch(state, countryId, businessId);
  }
  const branch = state.globalExpansion.branches[idx];
  if (businessId === null) {
    const nextBranches = [...state.globalExpansion.branches];
    nextBranches[idx] = { ...branch, status: 'paused' };
    return {
      ...state,
      globalExpansion: {
        ...state.globalExpansion,
        branches: nextBranches,
      },
    };
  }
  if (!(businessId in BUSINESS_MAP) || (state.businesses[businessId]?.owned ?? 0) <= 0) {
    return null;
  }
  if (branch.businessId === businessId) return state;
  const dup = state.globalExpansion.branches.some(
    (b, i) => i !== idx && b.countryId === countryId && b.businessId === businessId
  );
  if (dup) return null;

  const marketCfg = COUNTRY_MARKET_MAP[countryId];
  const bizCfg = BUSINESS_MAP[businessId];
  const nextBranches = [...state.globalExpansion.branches];
  nextBranches[idx] = {
    ...branch,
    id: makeBranchId(countryId, businessId),
    businessId,
    name: `${marketCfg.name} ${bizCfg.name}`,
    status: 'active',
  };
  return {
    ...state,
    globalExpansion: {
      ...state.globalExpansion,
      branches: nextBranches,
    },
  };
}
