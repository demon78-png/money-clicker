import {
  AI_DIFFICULTIES,
  AI_DIFFICULTY_MAP,
  AI_PERSONALITIES,
  AI_PERSONALITY_MAP,
  COMPETITORS,
  COMPETITOR_MAP,
  MAX_ACQUISITION_HISTORY_ENTRIES,
  MAX_ACTIVITY_FEED_ENTRIES,
  MAX_EXPANSION_HISTORY_ENTRIES,
  MAX_PRICE_HISTORY_ENTRIES,
  MAX_PRICE_MULTIPLIER,
  MAX_PRICE_STEP_DELTA,
  MIN_PRICE_MULTIPLIER,
  PRICE_CHANGE_COOLDOWN_SECONDS,
  PRICE_DEMAND_ELASTICITY,
  RIVAL_STAFF_UPKEEP_PER_SEC,
  RIVAL_UNIT_MAINTENANCE_RATIO,
} from './competitionData';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_BONUS_PER_UNLOCK,
  BUSINESSES,
  BUSINESS_MAP,
  LOAN_INTEREST_RATE,
  MARKET_EVENT_MAP,
  MAX_BUSINESS_MODERNIZATION_TIER,
  MAX_STAFF_TRAINING_LEVEL,
  OFFLINE_CAP_SECONDS,
  PRESTIGE_BONUS_PER_POINT,
  REGIONS,
  RESEARCH_MAP,
  RESEARCH_NODES,
  RIVALS,
  RIVAL_ACQUISITION_BONUS,
  STAFF_ROLE_MAP,
  TREASURY_YIELD_RATE,
} from './data';
import {
  calcExpansionDiscountShared,
  MAX_SAFE_FINITE_MONEY,
  calcBusinessAssetsValueShared,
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
  clampFiniteMoney,
  getActiveEventBusinessMultiplierShared,
  getRegionNextCostShared,
} from './economyMath';
import {
  MAX_COUNTRY_BRANCH_LEVEL,
  MAX_LOCAL_WORKERS_PER_COUNTRY,
} from './data';
import { COUNTRY_MARKETS, COUNTRY_MARKET_MAP } from './globalData';
import {
  calcCompetitorBranchEconomy,
  calcCompetitorCountryGrossRevenue,
  calcTotalGlobalBranchesExpensesPerSecond,
  calcTotalGlobalBranchesGrossPerSecond,
  clampBranchPrice,
  clampSalaryMultiplier,
  getLocalStaffHireCost,
  makeBranchId,
} from './globalEngine';
import type {
  AIActionCandidate,
  AICompetitionState,
  AIDifficulty,
  AIPersonality,
  AcquisitionHistoryEntry,
  ActiveCountryEvent,
  ActiveMarketEvent,
  BusinessAcquisitionOffer,
  BusinessId,
  BusinessState,
  CompanyFinancialSnapshot,
  CompanyRankMetric,
  CompetitorActivityEntry,
  CompetitorCompany,
  CompetitorConfig,
  CompetitorCountryState,
  CompetitorEventType,
  CompetitorId,
  CompetitorIntlBranch,
  CountryId,
  GameState,
  MarketShareBreakdown,
  PriceSetting,
  RegionId,
  ResearchId,
  StaffRole,
  StaffState,
} from './types';

function createEmptyBusinessMap(): Record<BusinessId, BusinessState> {
  const map = {} as Record<BusinessId, BusinessState>;
  for (const b of BUSINESSES) {
    map[b.id] = { owned: 0, level: 1 };
  }
  return map;
}

function createEmptyModMap(): Record<BusinessId, number> {
  const map = {} as Record<BusinessId, number>;
  for (const b of BUSINESSES) {
    map[b.id] = 0;
  }
  return map;
}

function createDefaultPriceMap(): Record<BusinessId, PriceSetting> {
  const map = {} as Record<BusinessId, PriceSetting>;
  for (const b of BUSINESSES) {
    map[b.id] = {
      multiplier: 1,
      lastChangedAt: -PRICE_CHANGE_COOLDOWN_SECONDS,
      lastDelta: 0,
      history: [{ timestamp: 0, multiplier: 1 }],
    };
  }
  return map;
}

function createEmptyResearchMap(): Record<ResearchId, boolean> {
  const map = {} as Record<ResearchId, boolean>;
  for (const r of RESEARCH_NODES) {
    map[r.id] = false;
  }
  return map;
}

function createInitialRegionsMap(): Record<RegionId, number> {
  const map = {} as Record<RegionId, number>;
  for (const reg of REGIONS) {
    map[reg.id] = reg.id === 'north_america' ? 100 : 0;
  }
  return map;
}

function createEmptyCompetitorCountriesMap(): Record<CountryId, CompetitorCountryState> {
  const map = {} as Record<CountryId, CompetitorCountryState>;
  for (const market of COUNTRY_MARKETS) {
    map[market.id] = {
      entered: false,
      localWorkers: 0,
      salaryMultiplier: 1,
    };
  }
  return map;
}

export function createInitialCompetitor(cfg: CompetitorConfig): CompetitorCompany {
  return {
    id: cfg.id,
    name: cfg.name,
    description: cfg.description,
    ceoName: cfg.ceoName,
    ceoTitle: cfg.ceoTitle,
    monogram: cfg.monogram,
    accentColor: cfg.accentColor,
    personality: cfg.personality,
    startingCapital: cfg.startingCapital,
    cash: cfg.startingCapital,
    treasuryReserve: 0,
    liabilities: 0,
    reputation: 50,
    ageSeconds: 0,
    decisionCooldownSeconds: cfg.staggerOffsetSeconds,
    businesses: createEmptyBusinessMap(),
    modernization: createEmptyModMap(),
    prices: createDefaultPriceMap(),
    staff: { workers: 0, researchers: 0, executives: 0, trainingLevel: 0 },
    researchPoints: 0,
    research: createEmptyResearchMap(),
    regions: createInitialRegionsMap(),
    countriesEntered: createEmptyCompetitorCountriesMap(),
    intlBranches: [],
    expansionHistory: [],
    acquiredByPlayer: false,
    lastActionSummary: 'Capitalized & surveying domestic market',
  };
}

export function createInitialAICompetitionState(
  difficulty: AIDifficulty = 'normal'
): AICompetitionState {
  const competitors = {} as Record<CompetitorId, CompetitorCompany>;
  for (const cfg of COMPETITORS) {
    competitors[cfg.id] = createInitialCompetitor(cfg);
  }
  return {
    difficulty,
    simClockSeconds: 0,
    lastLeaderId: null,
    competitors,
    playerPrices: createDefaultPriceMap(),
    playerReputation: 50,
    activityFeed: [],
    acquisitionHistory: [],
  };
}

function safeNonNeg(val: unknown, fallback = 0): number {
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) return fallback;
  return val;
}

function clampPriceMultiplier(val: number): number {
  if (!Number.isFinite(val)) return 1;
  return Math.min(MAX_PRICE_MULTIPLIER, Math.max(MIN_PRICE_MULTIPLIER, Math.round(val * 100) / 100));
}

function sanitizePriceMap(raw: unknown): Record<BusinessId, PriceSetting> {
  const out = createDefaultPriceMap();
  if (!raw || typeof raw !== 'object') return out;
  const record = raw as Record<string, unknown>;
  for (const b of BUSINESSES) {
    const entry = record[b.id];
    if (entry && typeof entry === 'object') {
      const e = entry as Record<string, unknown>;
      const mult = clampPriceMultiplier(typeof e.multiplier === 'number' ? e.multiplier : 1);
      const lastChangedAt =
        typeof e.lastChangedAt === 'number' && Number.isFinite(e.lastChangedAt)
          ? e.lastChangedAt
          : -PRICE_CHANGE_COOLDOWN_SECONDS;
      const lastDelta =
        typeof e.lastDelta === 'number' && Number.isFinite(e.lastDelta)
          ? Math.max(-MAX_PRICE_STEP_DELTA, Math.min(MAX_PRICE_STEP_DELTA, e.lastDelta))
          : 0;
      const history: Array<{ timestamp: number; multiplier: number }> = [];
      if (Array.isArray(e.history)) {
        for (const h of e.history.slice(-MAX_PRICE_HISTORY_ENTRIES)) {
          if (h && typeof h === 'object') {
            const pt = h as Record<string, unknown>;
            if (typeof pt.timestamp === 'number' && Number.isFinite(pt.timestamp)) {
              history.push({
                timestamp: Math.max(0, pt.timestamp),
                multiplier: clampPriceMultiplier(typeof pt.multiplier === 'number' ? pt.multiplier : 1),
              });
            }
          }
        }
      }
      out[b.id] = {
        multiplier: mult,
        lastChangedAt,
        lastDelta,
        history: history.length > 0 ? history : [{ timestamp: 0, multiplier: mult }],
      };
    }
  }
  return out;
}

export function sanitizeAICompetitionState(
  raw: unknown,
  rivalsAcquired?: Record<string, boolean>
): AICompetitionState {
  const fresh = createInitialAICompetitionState('normal');
  if (!raw || typeof raw !== 'object') {
    if (rivalsAcquired) {
      for (const cfg of COMPETITORS) {
        if (rivalsAcquired[cfg.id]) {
          fresh.competitors[cfg.id].acquiredByPlayer = true;
        }
      }
    }
    return fresh;
  }

  const record = raw as Record<string, unknown>;
  const difficulty: AIDifficulty =
    typeof record.difficulty === 'string' && record.difficulty in AI_DIFFICULTY_MAP
      ? (record.difficulty as AIDifficulty)
      : 'normal';
  const simClockSeconds = safeNonNeg(record.simClockSeconds, 0);
  const rawPlayerRep =
    typeof record.playerReputation === 'number' && Number.isFinite(record.playerReputation)
      ? record.playerReputation
      : 50;
  const playerReputation = Math.round(Math.min(100, Math.max(10, rawPlayerRep)) * 100) / 100;
  const lastLeaderId = typeof record.lastLeaderId === 'string' ? record.lastLeaderId : null;

  const rawCompetitors =
    record.competitors && typeof record.competitors === 'object'
      ? (record.competitors as Record<string, unknown>)
      : {};
  const competitors = {} as Record<CompetitorId, CompetitorCompany>;

  for (const cfg of COMPETITORS) {
    const base = createInitialCompetitor(cfg);
    const entry = rawCompetitors[cfg.id];
    if (!entry || typeof entry !== 'object') {
      if (rivalsAcquired?.[cfg.id]) base.acquiredByPlayer = true;
      competitors[cfg.id] = base;
      continue;
    }
    const c = entry as Record<string, unknown>;
    const businesses = createEmptyBusinessMap();
    const rawBiz =
      c.businesses && typeof c.businesses === 'object'
        ? (c.businesses as Record<string, unknown>)
        : {};
    for (const b of BUSINESSES) {
      const bEntry = rawBiz[b.id];
      if (bEntry && typeof bEntry === 'object') {
        const owned = Math.floor(safeNonNeg((bEntry as Record<string, unknown>).owned, 0));
        businesses[b.id] = { owned, level: 1 + Math.floor(owned / 10) };
      }
    }

    const modernization = createEmptyModMap();
    const rawMod =
      c.modernization && typeof c.modernization === 'object'
        ? (c.modernization as Record<string, unknown>)
        : {};
    for (const b of BUSINESSES) {
      if (businesses[b.id].owned > 0) {
        modernization[b.id] = Math.min(
          MAX_BUSINESS_MODERNIZATION_TIER,
          Math.floor(safeNonNeg(rawMod[b.id], 0))
        );
      }
    }

    const rawStaff =
      c.staff && typeof c.staff === 'object' ? (c.staff as Record<string, unknown>) : {};
    const staff: StaffState = {
      workers: Math.min(
        STAFF_ROLE_MAP.workers.maxCount,
        Math.floor(safeNonNeg(rawStaff.workers, 0))
      ),
      researchers: Math.min(
        STAFF_ROLE_MAP.researchers.maxCount,
        Math.floor(safeNonNeg(rawStaff.researchers, 0))
      ),
      executives: Math.min(
        STAFF_ROLE_MAP.executives.maxCount,
        Math.floor(safeNonNeg(rawStaff.executives, 0))
      ),
      trainingLevel: Math.min(
        MAX_STAFF_TRAINING_LEVEL,
        Math.floor(safeNonNeg(rawStaff.trainingLevel, 0))
      ),
    };

    const research = createEmptyResearchMap();
    const rawRes =
      c.research && typeof c.research === 'object' ? (c.research as Record<string, unknown>) : {};
    for (const r of RESEARCH_NODES) {
      research[r.id] = rawRes[r.id] === true;
    }

    const regions = createInitialRegionsMap();
    const rawReg =
      c.regions && typeof c.regions === 'object' ? (c.regions as Record<string, unknown>) : {};
    for (const reg of REGIONS) {
      if (reg.id === 'north_america') {
        regions[reg.id] = 100;
      } else {
        const pct = Math.min(100, Math.floor(safeNonNeg(rawReg[reg.id], 0)));
        regions[reg.id] = Math.floor(pct / 25) * 25;
      }
    }

    const personality: AIPersonality =
      typeof c.personality === 'string' && c.personality in AI_PERSONALITY_MAP
        ? (c.personality as AIPersonality)
        : cfg.personality;

    const acquiredByPlayer = rivalsAcquired
      ? Boolean(rivalsAcquired[cfg.id])
      : c.acquiredByPlayer === true;
    const rawCompRep =
      typeof c.reputation === 'number' && Number.isFinite(c.reputation) ? c.reputation : 50;

    const countriesEntered = createEmptyCompetitorCountriesMap();
    const rawCountries =
      c.countriesEntered && typeof c.countriesEntered === 'object'
        ? (c.countriesEntered as Record<string, unknown>)
        : {};
    for (const market of COUNTRY_MARKETS) {
      const ce = rawCountries[market.id];
      if (ce && typeof ce === 'object' && !Array.isArray(ce)) {
        const entryObj = ce as Record<string, unknown>;
        const entered = entryObj.entered === true;
        countriesEntered[market.id] = {
          entered,
          localWorkers: entered
            ? Math.min(
                MAX_LOCAL_WORKERS_PER_COUNTRY,
                Math.floor(safeNonNeg(entryObj.localWorkers, 0))
              )
            : 0,
          salaryMultiplier: entered
            ? clampSalaryMultiplier(
                typeof entryObj.salaryMultiplier === 'number' ? entryObj.salaryMultiplier : 1
              )
            : 1,
        };
      }
    }

    const intlBranches: CompetitorIntlBranch[] = [];
    const seenPairs = new Set<string>();
    if (Array.isArray(c.intlBranches)) {
      for (const rawBr of c.intlBranches) {
        if (!rawBr || typeof rawBr !== 'object' || Array.isArray(rawBr)) continue;
        const br = rawBr as Record<string, unknown>;
        if (
          typeof br.countryId !== 'string' ||
          !(br.countryId in COUNTRY_MARKET_MAP) ||
          typeof br.businessId !== 'string' ||
          !(br.businessId in BUSINESS_MAP)
        ) {
          continue;
        }
        const countryId = br.countryId as CountryId;
        const businessId = br.businessId as BusinessId;
        if (!countriesEntered[countryId].entered) continue;
        const pairKey = makeBranchId(countryId, businessId);
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);

        intlBranches.push({
          id: typeof br.id === 'string' && br.id.length > 0 ? br.id : pairKey,
          countryId,
          businessId,
          upgradeLevel: Math.min(
            MAX_COUNTRY_BRANCH_LEVEL,
            Math.max(1, Math.floor(safeNonNeg(br.upgradeLevel, 1)))
          ),
          priceMultiplier: clampBranchPrice(
            typeof br.priceMultiplier === 'number' ? br.priceMultiplier : 1
          ),
          status: br.status === 'paused' ? 'paused' : 'active',
        });
      }
    }

    competitors[cfg.id] = {
      ...base,
      personality,
      cash: clampFiniteMoney(safeNonNeg(c.cash, cfg.startingCapital)),
      treasuryReserve: clampFiniteMoney(safeNonNeg(c.treasuryReserve, 0)),
      liabilities: clampFiniteMoney(safeNonNeg(c.liabilities, 0)),
      reputation: Math.round(Math.min(100, Math.max(10, rawCompRep)) * 100) / 100,
      ageSeconds: safeNonNeg(c.ageSeconds, 0),
      decisionCooldownSeconds: safeNonNeg(c.decisionCooldownSeconds, cfg.staggerOffsetSeconds),
      businesses,
      modernization,
      prices: sanitizePriceMap(c.prices),
      staff,
      researchPoints: clampFiniteMoney(safeNonNeg(c.researchPoints, 0)),
      research,
      regions,
      countriesEntered,
      intlBranches,
      expansionHistory: Array.isArray(c.expansionHistory)
        ? c.expansionHistory
            .filter((x): x is string => typeof x === 'string')
            .slice(-MAX_EXPANSION_HISTORY_ENTRIES)
        : [],
      acquiredByPlayer,
      lastActionSummary:
        typeof c.lastActionSummary === 'string' && c.lastActionSummary.length > 0
          ? c.lastActionSummary
          : base.lastActionSummary,
    };
  }

  const activityFeed: CompetitorActivityEntry[] = [];
  if (Array.isArray(record.activityFeed)) {
    for (const item of record.activityFeed.slice(0, MAX_ACTIVITY_FEED_ENTRIES)) {
      if (item && typeof item === 'object') {
        const e = item as Record<string, unknown>;
        if (
          typeof e.id === 'string' &&
          typeof e.competitorId === 'string' &&
          typeof e.companyName === 'string' &&
          typeof e.eventType === 'string' &&
          typeof e.description === 'string' &&
          typeof e.simTimestamp === 'number' &&
          Number.isFinite(e.simTimestamp)
        ) {
          activityFeed.push({
            id: e.id,
            competitorId: e.competitorId as CompetitorId | 'player',
            companyName: e.companyName,
            eventType: e.eventType as CompetitorEventType,
            description: e.description,
            financialImpact:
              typeof e.financialImpact === 'number' && Number.isFinite(e.financialImpact)
                ? e.financialImpact
                : undefined,
            simTimestamp: Math.max(0, e.simTimestamp),
          });
        }
      }
    }
  }

  const acquisitionHistory: AcquisitionHistoryEntry[] = [];
  if (Array.isArray(record.acquisitionHistory)) {
    for (const item of record.acquisitionHistory.slice(0, MAX_ACQUISITION_HISTORY_ENTRIES)) {
      if (item && typeof item === 'object') {
        const e = item as Record<string, unknown>;
        if (
          typeof e.id === 'string' &&
          typeof e.buyerId === 'string' &&
          typeof e.sellerId === 'string' &&
          typeof e.businessId === 'string' &&
          typeof e.unitsTransferred === 'number' &&
          Number.isFinite(e.unitsTransferred) &&
          e.unitsTransferred >= 0 &&
          typeof e.pricePaid === 'number' &&
          Number.isFinite(e.pricePaid) &&
          e.pricePaid >= 0
        ) {
          acquisitionHistory.push({
            id: e.id,
            buyerId: e.buyerId as CompetitorId | 'player',
            sellerId: e.sellerId as CompetitorId,
            businessId: e.businessId as BusinessId | 'full_company',
            unitsTransferred: Math.floor(e.unitsTransferred),
            staffTransferred: Math.floor(safeNonNeg(e.staffTransferred, 0)),
            pricePaid: e.pricePaid,
            simTimestamp: safeNonNeg(e.simTimestamp, 0),
          });
        }
      }
    }
  }

  return {
    difficulty,
    simClockSeconds,
    lastLeaderId,
    competitors,
    playerPrices: sanitizePriceMap(record.playerPrices),
    playerReputation,
    activityFeed,
    acquisitionHistory,
  };
}

// ==========================================
// Shared Competitor Economy Calculations
// ==========================================

export function calcCompetitorGlobalMultiplier(comp: CompetitorCompany): number {
  return (
    calcStaffProductionMultiplierShared(comp.staff) *
    calcResearchMultiplierShared(comp.research) *
    calcRegionMultiplierShared(comp.regions)
  );
}

export function calcCompetitorBusinessBasePerSecond(
  comp: CompetitorCompany,
  businessId: BusinessId,
  activeEvent: ActiveMarketEvent | null | undefined
): number {
  if (comp.acquiredByPlayer) return 0;
  const cfg = BUSINESS_MAP[businessId];
  const st = comp.businesses[businessId];
  if (!cfg || !st || st.owned <= 0) return 0;

  const modMult = calcModernizationMultiplierShared(comp.modernization[businessId] ?? 0);
  const priceMult = comp.prices[businessId]?.multiplier ?? 1;
  const eventMult = getActiveEventBusinessMultiplierShared(activeEvent, businessId);
  return st.owned * cfg.basePS * st.level * modMult * priceMult * eventMult;
}

export function calcCompetitorBusinessPerSecond(
  comp: CompetitorCompany,
  businessId: BusinessId,
  activeEvent: ActiveMarketEvent | null | undefined
): number {
  return (
    calcCompetitorBusinessBasePerSecond(comp, businessId, activeEvent) *
    calcCompetitorGlobalMultiplier(comp)
  );
}

export function calcCompetitorTreasuryPerSecond(
  comp: CompetitorCompany,
  activeEvent: ActiveMarketEvent | null | undefined
): number {
  if (comp.acquiredByPlayer || comp.treasuryReserve <= 0) return 0;
  const boost = comp.research.quant_finance ? 1.25 : 1;
  const eventBoost =
    activeEvent && activeEvent.remainingSeconds > 0
      ? MARKET_EVENT_MAP[activeEvent.id]?.treasuryMultiplier ?? 1
      : 1;
  const rate = comp.treasuryReserve * TREASURY_YIELD_RATE * boost * eventBoost;
  return Number.isFinite(rate) ? rate : MAX_SAFE_FINITE_MONEY;
}

export function calcCompetitorIntlRevenuePerSecond(
  comp: CompetitorCompany,
  state?: GameState
): number {
  if (comp.acquiredByPlayer) return 0;
  let total = 0;
  for (const branch of comp.intlBranches ?? []) {
    if (branch.status !== 'active') continue;
    total += calcCompetitorBranchEconomy(comp, branch, state).grossPerSec;
  }
  return clampFiniteMoney(total);
}

export function calcCompetitorIntlExpensesPerSecond(
  comp: CompetitorCompany,
  state?: GameState
): number {
  if (comp.acquiredByPlayer) return 0;
  let total = 0;
  for (const branch of comp.intlBranches ?? []) {
    if (branch.status !== 'active') continue;
    total += calcCompetitorBranchEconomy(comp, branch, state).totalExpensesPerSec;
  }
  return clampFiniteMoney(total);
}

export function calcCompetitorRevenuePerSecond(
  comp: CompetitorCompany,
  activeEvent: ActiveMarketEvent | null | undefined,
  state?: GameState
): number {
  if (comp.acquiredByPlayer) return 0;
  let bizBase = 0;
  for (const b of BUSINESSES) {
    bizBase += calcCompetitorBusinessBasePerSecond(comp, b.id, activeEvent);
  }
  const total =
    bizBase * calcCompetitorGlobalMultiplier(comp) +
    calcCompetitorTreasuryPerSecond(comp, activeEvent) +
    calcCompetitorIntlRevenuePerSecond(comp, state);
  return clampFiniteMoney(total);
}

export function calcCompetitorExpensesPerSecond(
  comp: CompetitorCompany,
  state?: GameState
): number {
  if (comp.acquiredByPlayer) return 0;
  const staffCost =
    comp.staff.workers * RIVAL_STAFF_UPKEEP_PER_SEC.workers +
    comp.staff.researchers * RIVAL_STAFF_UPKEEP_PER_SEC.researchers +
    comp.staff.executives * RIVAL_STAFF_UPKEEP_PER_SEC.executives;

  let maintenance = 0;
  for (const b of BUSINESSES) {
    const owned = comp.businesses[b.id]?.owned ?? 0;
    if (owned > 0) {
      maintenance += owned * b.basePS * RIVAL_UNIT_MAINTENANCE_RATIO;
    }
  }
  const interest = comp.liabilities * LOAN_INTEREST_RATE;
  const intlExpenses = calcCompetitorIntlExpensesPerSecond(comp, state);
  return clampFiniteMoney(staffCost + maintenance + interest + intlExpenses);
}

export function calcCompetitorAssets(comp: CompetitorCompany): number {
  if (comp.acquiredByPlayer) return 0;
  return clampFiniteMoney(
    calcBusinessAssetsValueShared(comp.businesses) + comp.treasuryReserve
  );
}

export function calcCompetitorNetWorth(comp: CompetitorCompany): number {
  if (comp.acquiredByPlayer) return 0;
  const raw = comp.cash + calcCompetitorAssets(comp) - comp.liabilities;
  return Number.isFinite(raw) ? Math.max(0, raw) : MAX_SAFE_FINITE_MONEY;
}

export function calcCompetitorTotalUnits(comp: CompetitorCompany): number {
  let total = 0;
  for (const b of BUSINESSES) {
    total += comp.businesses[b.id]?.owned ?? 0;
  }
  return total;
}

export function calcCompetitorTotalEmployees(comp: CompetitorCompany): number {
  let localWorkers = 0;
  if (comp.countriesEntered) {
    for (const st of Object.values(comp.countriesEntered)) {
      if (st?.entered) localWorkers += st.localWorkers ?? 0;
    }
  }
  return comp.staff.workers + comp.staff.researchers + comp.staff.executives + localWorkers;
}

/**
 * Shared competitive economy pressure on a business.
 * Returns exactly 1.0 when no active rival competes in the same business/sector and player price is 1.0,
 * preserving zero-impact on isolated unit scenarios while dynamically reflecting price & reputation competition
 * when rivals operate in the same market.
 */
export function calcCompetitionPressureModifier(
  aiCompetition: AICompetitionState | undefined,
  businessId: BusinessId,
  playerOwned: number
): number {
  if (!aiCompetition || playerOwned <= 0) return 1;
  const playerPrice = clampPriceMultiplier(
    aiCompetition.playerPrices?.[businessId]?.multiplier ?? 1
  );
  const targetCfg = BUSINESS_MAP[businessId];
  if (!targetCfg) return 1;

  let rivalPriceSum = 0;
  let rivalRepSum = 0;
  let activeRivalsInSector = 0;

  for (const cfg of COMPETITORS) {
    const comp = aiCompetition.competitors[cfg.id];
    if (!comp || comp.acquiredByPlayer) continue;
    const ownsInSector = BUSINESSES.some(
      (b) => b.sector === targetCfg.sector && (comp.businesses[b.id]?.owned ?? 0) > 0
    );
    if (ownsInSector) {
      activeRivalsInSector++;
      rivalPriceSum += comp.prices[businessId]?.multiplier ?? 1;
      rivalRepSum += comp.reputation;
    }
  }

  // No active competition in sector and standard 1.0x price -> completely neutral
  if (activeRivalsInSector === 0 && Math.abs(playerPrice - 1) < 1e-6) {
    return 1;
  }

  const avgRivalPrice =
    activeRivalsInSector > 0 ? rivalPriceSum / activeRivalsInSector : 1;
  const avgRivalRep =
    activeRivalsInSector > 0 ? rivalRepSum / activeRivalsInSector : 50;

  // Higher price yields more per unit up to elasticity damping when rivals undercut
  const relativePriceRatio = avgRivalPrice / Math.max(MIN_PRICE_MULTIPLIER, playerPrice);
  const demandCapture = Math.pow(relativePriceRatio, PRICE_DEMAND_ELASTICITY);
  const repFactor = 1 + ((aiCompetition.playerReputation - avgRivalRep) / 100) * 0.12;
  const rawCombined = playerPrice * demandCapture * repFactor;

  if (!Number.isFinite(rawCombined)) return 1;
  return Math.min(1.18, Math.max(0.85, rawCombined));
}

// ==========================================
// Dynamic Pricing Controls (Player & AI)
// ==========================================

export function canAdjustPriceSetting(
  setting: PriceSetting,
  simClockSeconds: number,
  targetMultiplier: number
): { ok: boolean; clampedTarget: number; reason?: string } {
  const clampedTarget = clampPriceMultiplier(targetMultiplier);
  const current = clampPriceMultiplier(setting.multiplier);
  const delta = Math.round((clampedTarget - current) * 100) / 100;

  if (Math.abs(delta) < 0.005) {
    return { ok: false, clampedTarget, reason: 'Price unchanged' };
  }
  if (Math.abs(delta) > MAX_PRICE_STEP_DELTA + 1e-6) {
    return {
      ok: false,
      clampedTarget,
      reason: `Max ±${Math.round(MAX_PRICE_STEP_DELTA * 100)}% per adjustment`,
    };
  }
  const elapsed = simClockSeconds - setting.lastChangedAt;
  if (elapsed < PRICE_CHANGE_COOLDOWN_SECONDS) {
    return {
      ok: false,
      clampedTarget,
      reason: `Cooldown ${Math.ceil(PRICE_CHANGE_COOLDOWN_SECONDS - elapsed)}s remaining`,
    };
  }
  // Prevent oscillation: disallow immediate reversal within 2x cooldown
  if (
    setting.lastDelta !== 0 &&
    Math.sign(delta) !== Math.sign(setting.lastDelta) &&
    elapsed < PRICE_CHANGE_COOLDOWN_SECONDS * 2
  ) {
    return {
      ok: false,
      clampedTarget,
      reason: 'Anti-oscillation lock active',
    };
  }
  return { ok: true, clampedTarget };
}

function applyPriceChange(
  setting: PriceSetting,
  simClockSeconds: number,
  nextMultiplier: number
): PriceSetting {
  const clamped = clampPriceMultiplier(nextMultiplier);
  const delta = Math.round((clamped - setting.multiplier) * 100) / 100;
  const history = [
    ...setting.history,
    { timestamp: Math.round(simClockSeconds * 10) / 10, multiplier: clamped },
  ].slice(-MAX_PRICE_HISTORY_ENTRIES);

  return {
    multiplier: clamped,
    lastChangedAt: simClockSeconds,
    lastDelta: delta,
    history,
  };
}

export function adjustPlayerBusinessPrice(
  state: GameState,
  businessId: BusinessId,
  targetMultiplier: number
): GameState | null {
  if (!BUSINESS_MAP[businessId]) return null;
  if ((state.businesses[businessId]?.owned ?? 0) <= 0) return null;
  const ai = state.aiCompetition;
  const currentSetting = ai.playerPrices[businessId];
  if (!currentSetting) return null;

  const check = canAdjustPriceSetting(currentSetting, ai.simClockSeconds, targetMultiplier);
  if (!check.ok) return null;

  const updatedSetting = applyPriceChange(currentSetting, ai.simClockSeconds, check.clampedTarget);
  // Reputation shifts gently toward fair pricing
  const repDelta =
    check.clampedTarget <= 0.95 ? 1.5 : check.clampedTarget >= 1.25 ? -1.5 : 0.25;
  const nextRep = Math.round(Math.min(100, Math.max(10, ai.playerReputation + repDelta)) * 100) / 100;

  return {
    ...state,
    aiCompetition: {
      ...ai,
      playerPrices: {
        ...ai.playerPrices,
        [businessId]: updatedSetting,
      },
      playerReputation: nextRep,
    },
  };
}

export function setAIDifficulty(state: GameState, difficulty: AIDifficulty): GameState {
  if (!(difficulty in AI_DIFFICULTY_MAP)) return state;
  return {
    ...state,
    aiCompetition: {
      ...state.aiCompetition,
      difficulty,
    },
  };
}

// ==========================================
// Activity Feed Helper (Bounded, Non-Spammy)
// ==========================================

function pushActivity(
  feed: CompetitorActivityEntry[],
  entry: Omit<CompetitorActivityEntry, 'id'>
): CompetitorActivityEntry[] {
  // Suppress noisy identical rapid repeats within 8 seconds
  const duplicateRecent = feed.find(
    (item) =>
      item.competitorId === entry.competitorId &&
      item.eventType === entry.eventType &&
      Math.abs(entry.simTimestamp - item.simTimestamp) < 8 &&
      item.description === entry.description
  );
  if (duplicateRecent) return feed;

  const id = `${entry.competitorId}-${entry.eventType}-${Math.round(entry.simTimestamp * 10)}-${feed.length}`;
  return [{ ...entry, id }, ...feed].slice(0, MAX_ACTIVITY_FEED_ENTRIES);
}

function isRivalAcquiredByPlayer(
  state: GameState,
  compId: CompetitorId,
  comp?: CompetitorCompany
): boolean {
  if (comp?.acquiredByPlayer) return true;
  if (compId === 'meridian') return false;
  return Boolean(state.rivalsAcquired?.[compId]);
}

// ==========================================
// Market Shares & Financial Rankings
// ==========================================

function calcPlayerRevenueExcludingYields(
  state: GameState,
  activeEvent: ActiveMarketEvent | null | undefined
): Record<BusinessId, number> {
  const out = {} as Record<BusinessId, number>;
  let globalMult =
    (1 + state.prestigePoints * PRESTIGE_BONUS_PER_POINT) *
    calcStaffProductionMultiplierShared(state.staff) *
    calcResearchMultiplierShared(state.research) *
    calcRegionMultiplierShared(state.regions);

  const acquiredCount = RIVALS.filter((rv) => state.rivalsAcquired?.[rv.id]).length;
  globalMult *= 1 + acquiredCount * RIVAL_ACQUISITION_BONUS;

  const achCount = ACHIEVEMENTS.filter((ach) => state.achievements?.[ach.id]).length;
  globalMult *= 1 + achCount * ACHIEVEMENT_BONUS_PER_UNLOCK;
  if (state.upgrades.multi1) globalMult *= 2;
  if (state.upgrades.multi2) globalMult *= 3;
  if (state.upgrades.auto1) globalMult *= 1.5;
  if (state.upgrades.auto2) globalMult *= 2;
  if (state.upgrades.mega1) globalMult *= 5;

  const mgrMult = state.research.automation_ai ? 1.35 : 1.25;

  for (const b of BUSINESSES) {
    const st = state.businesses[b.id];
    if (!st || st.owned <= 0) {
      out[b.id] = 0;
      continue;
    }
    const modMult = calcModernizationMultiplierShared(state.businessModernization?.[b.id] ?? 0);
    const activeMgr = state.managers[b.id] ? mgrMult : 1;
    const evMult = getActiveEventBusinessMultiplierShared(activeEvent, b.id);
    const compMult = calcCompetitionPressureModifier(state.aiCompetition, b.id, st.owned);
    const rate = st.owned * b.basePS * st.level * modMult * activeMgr * evMult * compMult * globalMult;
    out[b.id] = clampFiniteMoney(rate);
  }
  return out;
}

export function calcMarketShares(state: GameState): MarketShareBreakdown {
  const ai = state.aiCompetition;
  const playerBizRates = calcPlayerRevenueExcludingYields(
    state,
    ai?.simClockSeconds !== undefined ? state.activeEvent : null
  );
  const playerDomesticBizRate = Object.values(playerBizRates).reduce((s, v) => s + v, 0);
  const playerIntlRate = calcTotalGlobalBranchesGrossPerSecond(
    state,
    (_s, bizId) => playerBizRates[bizId] ?? 0
  );
  const playerTotalBizRate = playerDomesticBizRate + playerIntlRate;

  const entityTotalRev: Record<string, number> = { player: playerTotalBizRate };
  const sectorEntityRev: Record<string, Record<string, number>> = {};

  for (const b of BUSINESSES) {
    if (!sectorEntityRev[b.sector]) sectorEntityRev[b.sector] = {};
    sectorEntityRev[b.sector].player = (sectorEntityRev[b.sector].player ?? 0) + playerBizRates[b.id];
  }

  for (const cfg of COMPETITORS) {
    const comp = ai.competitors[cfg.id];
    if (!comp || isRivalAcquiredByPlayer(state, cfg.id, comp)) {
      entityTotalRev[cfg.id] = 0;
      continue;
    }
    let compBizTotal = 0;
    for (const b of BUSINESSES) {
      const r = calcCompetitorBusinessPerSecond(comp, b.id, state.activeEvent);
      compBizTotal += r;
      sectorEntityRev[b.sector][cfg.id] = (sectorEntityRev[b.sector][cfg.id] ?? 0) + r;
    }
    const compIntl = calcCompetitorIntlRevenuePerSecond(comp, state);
    entityTotalRev[cfg.id] = compBizTotal + compIntl;
  }

  const totalMarketRevenuePerSec = Object.values(entityTotalRev).reduce((s, v) => s + v, 0);
  const overallShares: Record<string, number> = {};
  for (const [id, rev] of Object.entries(entityTotalRev)) {
    overallShares[id] =
      totalMarketRevenuePerSec > 0
        ? Math.min(1, Math.max(0, rev / totalMarketRevenuePerSec))
        : 0;
  }

  const sectorShares: Record<string, Record<string, number>> = {};
  for (const [sector, map] of Object.entries(sectorEntityRev)) {
    const sectorSum = Object.values(map).reduce((s, v) => s + v, 0);
    sectorShares[sector] = {};
    for (const [id, rev] of Object.entries(map)) {
      sectorShares[sector][id] =
        sectorSum > 0 ? Math.min(1, Math.max(0, rev / sectorSum)) : 0;
    }
  }

  const regionShares = {} as Record<RegionId, Record<string, number>>;
  for (const reg of REGIONS) {
    const weighted: Record<string, number> = {};
    const playerPresence = (state.regions[reg.id] ?? 0) / 100;
    weighted.player = playerPresence * playerTotalBizRate;
    for (const cfg of COMPETITORS) {
      const comp = ai.competitors[cfg.id];
      const isAcquired = !comp || isRivalAcquiredByPlayer(state, cfg.id, comp);
      const presence = !isAcquired ? (comp.regions[reg.id] ?? 0) / 100 : 0;
      weighted[cfg.id] = presence * (entityTotalRev[cfg.id] ?? 0);
    }
    const regSum = Object.values(weighted).reduce((s, v) => s + v, 0);
    regionShares[reg.id] = {};
    for (const [id, val] of Object.entries(weighted)) {
      regionShares[reg.id][id] = regSum > 0 ? Math.min(1, Math.max(0, val / regSum)) : 0;
    }
  }

  const countryShares = {} as Record<CountryId, Record<string, number>>;
  for (const market of COUNTRY_MARKETS) {
    const countryEntityRev: Record<string, number> = {};
    const playerCountryBranches = (state.globalExpansion?.branches ?? []).filter(
      (b) => b.countryId === market.id && b.status === 'active'
    );
    let pCountryRev = 0;
    for (const b of playerCountryBranches) {
      const single = calcTotalGlobalBranchesGrossPerSecond(
        {
          ...state,
          globalExpansion: {
            ...state.globalExpansion,
            branches: [b],
          },
        },
        (_s, bizId) => playerBizRates[bizId] ?? 0
      );
      pCountryRev += single;
    }
    countryEntityRev.player = pCountryRev;

    for (const cfg of COMPETITORS) {
      const comp = ai.competitors[cfg.id];
      const isAcquired = !comp || isRivalAcquiredByPlayer(state, cfg.id, comp);
      countryEntityRev[cfg.id] = isAcquired
        ? 0
        : calcCompetitorCountryGrossRevenue(comp, market.id, state);
    }

    const countrySum = Object.values(countryEntityRev).reduce((s, v) => s + v, 0);
    countryShares[market.id] = {};
    for (const [id, val] of Object.entries(countryEntityRev)) {
      countryShares[market.id][id] =
        countrySum > 0 ? Math.min(1, Math.max(0, val / countrySum)) : 0;
    }
  }

  return {
    totalMarketRevenuePerSec,
    overallShares,
    sectorShares,
    regionShares,
    countryShares,
  };
}

export function buildMarketRankings(
  state: GameState,
  sortBy: CompanyRankMetric = 'netWorth'
): CompanyFinancialSnapshot[] {
  const ai = state.aiCompetition;
  const shares = calcMarketShares(state);

  const playerBizRates = calcPlayerRevenueExcludingYields(state, state.activeEvent);
  const playerBizRateSum = Object.values(playerBizRates).reduce((s, v) => s + v, 0);
  const playerTreasuryYield =
    state.treasuryInvested > 0
      ? state.treasuryInvested *
        TREASURY_YIELD_RATE *
        (state.research.quant_finance ? 1.25 : 1) *
        (state.activeEvent && state.activeEvent.remainingSeconds > 0
          ? MARKET_EVENT_MAP[state.activeEvent.id]?.treasuryMultiplier ?? 1
          : 1)
      : 0;
  const playerPortfolioYield = calcTotalPortfolioPerSecondShared(state.assetPortfolio);
  const playerPortfolioVal = calcPortfolioValuationShared(state.assetPortfolio);
  const playerGlobalBranchesGross = calcTotalGlobalBranchesGrossPerSecond(
    state,
    (_s, bizId) => playerBizRates[bizId] ?? 0
  );
  const playerGlobalBranchesExp = calcTotalGlobalBranchesExpensesPerSecond(
    state,
    (_s, bizId) => playerBizRates[bizId] ?? 0
  );
  const playerRev = clampFiniteMoney(
    playerBizRateSum + playerTreasuryYield + playerPortfolioYield + playerGlobalBranchesGross
  );
  const playerExp = clampFiniteMoney(
    (state.loanPrincipal ?? 0) * LOAN_INTEREST_RATE + playerGlobalBranchesExp
  );
  const playerAssets = clampFiniteMoney(
    calcBusinessAssetsValueShared(state.businesses) + (state.treasuryInvested ?? 0) + playerPortfolioVal
  );
  const playerNetWorth = Math.max(0, state.money + playerAssets - (state.loanPrincipal ?? 0));
  const playerUnits = BUSINESSES.reduce((s, b) => s + (state.businesses[b.id]?.owned ?? 0), 0);
  let playerLocalEmployees = 0;
  for (const m of COUNTRY_MARKETS) {
    const op = state.globalExpansion?.countries?.[m.id];
    if (op?.entered) {
      playerLocalEmployees +=
        op.localStaff.workers + op.localStaff.specialists + op.localStaff.managers;
    }
  }
  const playerEmployees =
    state.staff.workers + state.staff.researchers + state.staff.executives + playerLocalEmployees;
  const playerCountriesCount = COUNTRY_MARKETS.filter(
    (m) => state.globalExpansion?.countries?.[m.id]?.entered
  ).length;
  const playerIntlBranchesCount = (state.globalExpansion?.branches ?? []).length;

  const entries: CompanyFinancialSnapshot[] = [
    {
      id: 'player',
      name: 'Your Empire',
      isPlayer: true,
      cash: state.money,
      assets: playerAssets,
      liabilities: state.loanPrincipal,
      netWorth: playerNetWorth,
      revenuePerSec: playerRev,
      expensesPerSec: playerExp,
      profitPerSec: playerRev - playerExp,
      totalUnits: playerUnits,
      totalEmployees: playerEmployees,
      researchCount: RESEARCH_NODES.filter((n) => state.research[n.id]).length,
      regionsCount: REGIONS.filter((r) => (state.regions[r.id] ?? 0) > 0).length,
      countriesCount: playerCountriesCount,
      intlBranchesCount: playerIntlBranchesCount,
      reputation: ai.playerReputation,
      overallMarketShare: shares.overallShares.player ?? 0,
      difficulty: ai.difficulty,
    },
  ];

  for (const cfg of COMPETITORS) {
    const comp = ai.competitors[cfg.id];
    const isAcquired = isRivalAcquiredByPlayer(state, cfg.id, comp);
    const effectiveComp = isAcquired && !comp.acquiredByPlayer ? { ...comp, acquiredByPlayer: true } : comp;
    const rev = calcCompetitorRevenuePerSecond(effectiveComp, state.activeEvent, state);
    const exp = calcCompetitorExpensesPerSecond(effectiveComp, state);
    const assets = calcCompetitorAssets(effectiveComp);
    const nw = calcCompetitorNetWorth(effectiveComp);
    const compCountriesCount = isAcquired
      ? 0
      : COUNTRY_MARKETS.filter((m) => comp.countriesEntered?.[m.id]?.entered).length;
    const compIntlBranchesCount = isAcquired ? 0 : (comp.intlBranches ?? []).length;

    entries.push({
      id: comp.id,
      name: comp.name,
      isPlayer: false,
      cash: isAcquired ? 0 : comp.cash,
      assets,
      liabilities: isAcquired ? 0 : comp.liabilities,
      netWorth: nw,
      revenuePerSec: rev,
      expensesPerSec: exp,
      profitPerSec: rev - exp,
      totalUnits: calcCompetitorTotalUnits(comp),
      totalEmployees: calcCompetitorTotalEmployees(comp),
      researchCount: RESEARCH_NODES.filter((n) => comp.research[n.id]).length,
      regionsCount: REGIONS.filter((r) => (comp.regions[r.id] ?? 0) > 0).length,
      countriesCount: compCountriesCount,
      intlBranchesCount: compIntlBranchesCount,
      reputation: comp.reputation,
      overallMarketShare: shares.overallShares[comp.id] ?? 0,
      personality: comp.personality,
      difficulty: ai.difficulty,
      acquiredByPlayer: isAcquired,
    });
  }

  entries.sort((a, b) => {
    if (sortBy === 'revenue') return b.revenuePerSec - a.revenuePerSec || b.netWorth - a.netWorth;
    if (sortBy === 'profit') return b.profitPerSec - a.profitPerSec || b.netWorth - a.netWorth;
    if (sortBy === 'portfolio') return b.totalUnits - a.totalUnits || b.netWorth - a.netWorth;
    return b.netWorth - a.netWorth || b.revenuePerSec - a.revenuePerSec;
  });

  return entries;
}

// ==========================================
// AI Decision Engine (Bounded Scoring)
// ==========================================

function deterministicNoise(compId: CompetitorId, simClock: number, salt: string): number {
  let hash = 2166136261;
  const seed = `${compId}:${Math.floor(simClock * 10)}:${salt}`;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 1000) / 1000; // [0, 1)
}

export function evaluateCompetitorCandidates(
  comp: CompetitorCompany,
  state: GameState,
  shares: MarketShareBreakdown
): AIActionCandidate[] {
  const ai = state.aiCompetition;
  const diffCfg = AI_DIFFICULTY_MAP[ai.difficulty];
  const persCfg = AI_PERSONALITY_MAP[comp.personality];
  const compCfg = COMPETITOR_MAP[comp.id];
  const simClock = ai.simClockSeconds;

  const currentRev = calcCompetitorRevenuePerSecond(comp, state.activeEvent, state);
  const currentExp = calcCompetitorExpensesPerSecond(comp, state);
  const currentNetProfit = currentRev - currentExp;
  const minReserve = Math.max(0, comp.cash * persCfg.reserveRatio * (1 - diffCfg.riskTolerance * 0.35));
  const spendableCash = Math.max(0, Math.min(comp.cash * diffCfg.expansionPace, comp.cash - minReserve));
  const activeEv = state.activeEvent ? MARKET_EVENT_MAP[state.activeEvent.id] : null;
  const playerOverallShare = shares.overallShares.player ?? 0;

  const candidates: AIActionCandidate[] = [];

  // Baseline safe action: conserve capital
  const reserveDeficit = comp.cash < 150 || currentNetProfit < 0 ? 18 : 4;
  candidates.push({
    type: 'save_capital',
    cost: 0,
    expectedProfitability: comp.treasuryReserve > 0 ? 2 : 0,
    strategicValue: reserveDeficit * (1 + persCfg.reserveRatio),
    marketOpportunity: 0,
    researchBenefits: 0,
    financialRisk: 0,
    investmentCostScore: 0,
    operatingBurden: 0,
    totalScore: Math.min(100, reserveDeficit * (1 + persCfg.reserveRatio)),
    label: 'Hold cash reserves & monitor markets',
  });

  // 1. Repay liabilities if carrying debt
  if (comp.liabilities > 0 && comp.cash > 50) {
    const repayAmt = Math.min(comp.liabilities, comp.cash * 0.6);
    const interestSaved = repayAmt * LOAN_INTEREST_RATE;
    const score = 26 + interestSaved * 20 + (persCfg.id === 'conservative_investor' ? 14 : 0);
    const repayLabel = repayAmt >= 1 ? `$${Math.floor(repayAmt)}` : `$${repayAmt.toFixed(2)}`;
    candidates.push({
      type: 'repay_debt',
      cost: repayAmt,
      expectedProfitability: Math.min(35, interestSaved * 20),
      strategicValue: persCfg.id === 'conservative_investor' ? 18 : 10,
      marketOpportunity: 0,
      researchBenefits: 0,
      financialRisk: -8, // paying down debt reduces risk
      investmentCostScore: 4,
      operatingBurden: 0,
      totalScore: Math.min(100, score),
      label: `Repay ${repayLabel} debt`,
    });
  }

  // 2. Invest idle cash in conservative Treasury Reserve
  if (comp.cash >= 500 && persCfg.id === 'conservative_investor') {
    const deposit = Math.floor(comp.cash * 0.25);
    const yieldGain = deposit * TREASURY_YIELD_RATE;
    const expectedProfitability = Math.min(25, yieldGain * 35);
    const strategicValue = 16;
    const totalScore = expectedProfitability + strategicValue - 5;
    candidates.push({
      type: 'invest_reserve',
      cost: deposit,
      expectedProfitability,
      strategicValue,
      marketOpportunity: 3,
      researchBenefits: 0,
      financialRisk: 1,
      investmentCostScore: 5,
      operatingBurden: 0,
      totalScore,
      label: `Allocate $${deposit} into Treasury Reserves`,
    });
  }

  // 3. Purchase Business Units (1 or 5)
  const ownedSectorsCount = new Set(
    BUSINESSES.filter((b) => (comp.businesses[b.id]?.owned ?? 0) > 0).map((b) => b.sector)
  ).size;

  for (const b of BUSINESSES) {
    const owned = comp.businesses[b.id]?.owned ?? 0;
    const cost1 = calcBusinessCostShared(b.id, owned, 1);
    if (cost1 <= 0 || cost1 > spendableCash) continue;

    const unitRate =
      b.basePS *
      calcCompetitorGlobalMultiplier(comp) *
      calcModernizationMultiplierShared(comp.modernization[b.id] ?? 0) *
      (comp.prices[b.id]?.multiplier ?? 1);
    const paybackSec = unitRate > 0 ? cost1 / unitRate : 99999;
    const expectedProfitability = Math.min(
      45,
      (160 / Math.max(8, paybackSec)) * diffCfg.planningHorizonFactor * 12
    );

    const isFocus = compCfg.focusSectors.includes(b.sector);
    const isNewSector = owned === 0;
    let strategicValue = 8 * persCfg.expansionWeight;
    if (isFocus) strategicValue += persCfg.id === 'market_dominator' ? 14 : 8;
    if (isNewSector && persCfg.id === 'diversified_conglomerate') {
      strategicValue += Math.max(4, 16 - ownedSectorsCount * 2);
    }

    const sectorSharePlayer = shares.sectorShares[b.sector]?.player ?? 0;
    const eventBoost =
      activeEv && (activeEv.affectedSectors.includes(b.sector) || activeEv.globalIncomeMultiplier)
        ? 14
        : 0;
    const playerReaction =
      sectorSharePlayer > 0.45 || playerOverallShare > 0.5 ? 7 : 0;
    const marketOpportunity = eventBoost + playerReaction;

    const unitMaintenance = b.basePS * RIVAL_UNIT_MAINTENANCE_RATIO;
    const operatingBurden = Math.min(15, (unitMaintenance / Math.max(0.05, unitRate)) * 20);
    const investmentCostScore = Math.min(25, (cost1 / Math.max(1, comp.cash)) * 22);
    const financialRisk = cost1 > comp.cash * 0.55 ? 8 * (1 - diffCfg.riskTolerance) : 2;
    const noise =
      (deterministicNoise(comp.id, simClock, `buy:${b.id}`) - 0.5) * diffCfg.decisionNoise;

    const totalScore =
      expectedProfitability +
      strategicValue +
      marketOpportunity -
      financialRisk -
      investmentCostScore -
      operatingBurden +
      noise;

    candidates.push({
      type: 'buy_business',
      businessId: b.id,
      cost: cost1,
      expectedProfitability,
      strategicValue,
      marketOpportunity,
      researchBenefits: 0,
      financialRisk,
      investmentCostScore,
      operatingBurden,
      totalScore,
      label: `Expand ${b.name} (+1 unit)`,
    });
  }

  // 4. Modernize owned businesses (tier 0..4)
  for (const b of BUSINESSES) {
    const owned = comp.businesses[b.id]?.owned ?? 0;
    const tier = comp.modernization[b.id] ?? 0;
    if (owned <= 0 || tier >= MAX_BUSINESS_MODERNIZATION_TIER) continue;
    const modCost = calcBusinessModernizationCostShared(b.id, tier);
    if (modCost <= 0 || modCost > spendableCash) continue;

    const gainPerSec =
      calcCompetitorBusinessPerSecond(comp, b.id, state.activeEvent) *
      (0.3 / calcModernizationMultiplierShared(tier));
    const paybackSec = gainPerSec > 0 ? modCost / gainPerSec : 99999;
    const expectedProfitability = Math.min(
      42,
      (160 / Math.max(8, paybackSec)) * diffCfg.planningHorizonFactor * 12
    );
    const researchBenefits = persCfg.id === 'technology_leader' ? 12 : 4;
    const investmentCostScore = Math.min(24, (modCost / Math.max(1, comp.cash)) * 20);
    const totalScore = expectedProfitability + 8 + researchBenefits - investmentCostScore;

    candidates.push({
      type: 'upgrade_business',
      businessId: b.id,
      cost: modCost,
      expectedProfitability,
      strategicValue: 8,
      marketOpportunity: 2,
      researchBenefits,
      financialRisk: 2,
      investmentCostScore,
      operatingBurden: 0,
      totalScore,
      label: `Modernize ${b.name} to Tier ${tier + 1}`,
    });
  }

  // 5. Hire Staff (only if net profit comfortably covers additional payroll)
  const roles: StaffRole[] = ['workers', 'researchers', 'executives'];
  for (const role of roles) {
    const roleCfg = STAFF_ROLE_MAP[role];
    const currentCount = comp.staff[role];
    if (currentCount >= roleCfg.maxCount) continue;
    const hireCost = calcStaffHireCostShared(role, currentCount);
    const payrollAdd = RIVAL_STAFF_UPKEEP_PER_SEC[role];
    if (hireCost > spendableCash) continue;
    if (currentNetProfit - payrollAdd <= 0 && comp.cash < hireCost * 4) continue;

    const revGain = role === 'workers' ? currentRev * 0.02 : 0;
    const rpGainScore =
      role === 'researchers' ? 16 * persCfg.researchWeight : 0;
    const expectedProfitability = Math.min(30, revGain * 12 + (role === 'executives' ? 8 : 0));
    const operatingBurden = Math.min(22, (payrollAdd / Math.max(0.2, currentRev)) * 25);
    const investmentCostScore = Math.min(20, (hireCost / Math.max(1, comp.cash)) * 18);
    const totalScore =
      expectedProfitability +
      6 +
      rpGainScore -
      investmentCostScore -
      operatingBurden +
      (deterministicNoise(comp.id, simClock, `hire:${role}`) - 0.5) * diffCfg.decisionNoise;

    candidates.push({
      type: 'hire_staff',
      staffRole: role,
      cost: hireCost,
      expectedProfitability,
      strategicValue: 6,
      marketOpportunity: 0,
      researchBenefits: rpGainScore,
      financialRisk: 2,
      investmentCostScore,
      operatingBurden,
      totalScore,
      label: `Hire ${roleCfg.name}`,
    });
  }

  // 6. Research Technology Nodes
  for (const node of RESEARCH_NODES) {
    if (comp.research[node.id]) continue;
    const prereqsMet = node.requires.every((req) => comp.research[req]);
    if (!prereqsMet || comp.researchPoints < node.costRP) continue;

    const researchBenefits = (node.incomeMultiplier - 1) * 90 * persCfg.researchWeight;
    const totalScore = 14 + researchBenefits;
    candidates.push({
      type: 'research_tech',
      researchId: node.id,
      cost: 0,
      expectedProfitability: Math.min(30, currentRev * (node.incomeMultiplier - 1) * 5),
      strategicValue: 12 * persCfg.researchWeight,
      marketOpportunity: 4,
      researchBenefits,
      financialRisk: 0,
      investmentCostScore: 2,
      operatingBurden: 0,
      totalScore,
      label: `Complete research: ${node.name}`,
    });
  }

  // 7. Expand International Regions
  for (const reg of REGIONS) {
    const nextStep = getRegionNextCostShared(
      comp.regions,
      comp.staff.executives,
      comp.research.global_logistics,
      reg.id
    );
    if (!nextStep) continue;
    if (nextStep.cash > spendableCash || comp.researchPoints < nextStep.rp) continue;

    const isPreferred = compCfg.preferredRegions.includes(reg.id);
    const strategicValue =
      (12 + (isPreferred ? 8 : 0)) * persCfg.regionWeight;
    const expectedProfitability = Math.min(32, currentRev * reg.bonusPerUnlock * 8);
    const investmentCostScore = Math.min(24, (nextStep.cash / Math.max(1, comp.cash)) * 20);
    const totalScore = expectedProfitability + strategicValue - investmentCostScore - 2;

    candidates.push({
      type: 'expand_region',
      regionId: reg.id,
      cost: nextStep.cash,
      expectedProfitability,
      strategicValue,
      marketOpportunity: 10,
      researchBenefits: 0,
      financialRisk: 3,
      investmentCostScore,
      operatingBurden: 0,
      totalScore,
      label: `Expand into ${reg.name} (${nextStep.nextProgress}%)`,
    });
  }

  // 8. Dynamic Price Adjustment
  for (const b of BUSINESSES) {
    if ((comp.businesses[b.id]?.owned ?? 0) <= 0) continue;
    const setting = comp.prices[b.id];
    const playerPrice = ai.playerPrices[b.id]?.multiplier ?? 1;
    const myPrice = setting.multiplier;

    let proposedDelta = 0;
    if (persCfg.id === 'aggressive_expander' || persCfg.id === 'market_dominator') {
      if (myPrice > playerPrice * 0.98 && myPrice > 0.85) {
        proposedDelta = -0.05;
      } else if (comp.reputation >= 60 && myPrice < 1.15) {
        proposedDelta = 0.05;
      }
    } else if (comp.reputation >= 55 && myPrice < 1.1) {
      proposedDelta = 0.05;
    } else if (myPrice > 1.15 && comp.reputation < 48) {
      proposedDelta = -0.05;
    }

    if (proposedDelta !== 0) {
      const target = clampPriceMultiplier(myPrice + proposedDelta);
      const check = canAdjustPriceSetting(setting, simClock, target);
      if (check.ok) {
        const score = 14 * persCfg.pricingWeight + (activeEv ? 4 : 0);
        candidates.push({
          type: 'adjust_price',
          businessId: b.id,
          targetPriceMultiplier: check.clampedTarget,
          cost: 0,
          expectedProfitability: 8,
          strategicValue: 8 * persCfg.pricingWeight,
          marketOpportunity: 6,
          researchBenefits: 0,
          financialRisk: 2,
          investmentCostScore: 0,
          operatingBurden: 0,
          totalScore: score,
          label: `Adjust ${b.name} price to ${check.clampedTarget.toFixed(2)}x`,
        });
      }
    }
  }

  // 9. Evaluate AI-to-AI Business Acquisitions (if Hard/Expert or aggressive/dominator)
  if (
    diffCfg.planningHorizonFactor >= 0.85 ||
    persCfg.acquisitionWeight >= 1.25
  ) {
    for (const sellerCfg of COMPETITORS) {
      if (sellerCfg.id === comp.id) continue;
      const seller = ai.competitors[sellerCfg.id];
      if (!seller || seller.acquiredByPlayer) continue;
      for (const b of BUSINESSES) {
        const sellerOwned = seller.businesses[b.id]?.owned ?? 0;
        if (sellerOwned < 3) continue;
        const price = Math.floor(calcBusinessCostShared(b.id, 0, 1) * 0.9);
        if (price <= 0 || price > spendableCash) continue;
        const myCost = calcBusinessCostShared(b.id, comp.businesses[b.id].owned, 1);
        if (price >= myCost) continue; // only acquire if cheaper than organic build!

        const savingsRatio = (myCost - price) / Math.max(1, myCost);
        const totalScore = 18 * persCfg.acquisitionWeight + savingsRatio * 25;
        candidates.push({
          type: 'acquire_business',
          businessId: b.id,
          targetSellerId: seller.id,
          cost: price,
          expectedProfitability: 20,
          strategicValue: 14 * persCfg.acquisitionWeight,
          marketOpportunity: 8,
          researchBenefits: 0,
          financialRisk: 3,
          investmentCostScore: Math.min(20, (price / Math.max(1, comp.cash)) * 16),
          operatingBurden: 1,
          totalScore,
          label: `Acquire 1x ${b.name} from ${seller.name}`,
        });
      }
    }
  }

  // 10. Enter International Countries (Milestone 5)
  const totalCompUnits = calcCompetitorTotalUnits(comp);
  const compDiscountMult =
    1 - calcExpansionDiscountShared(comp.staff.executives, comp.research.global_logistics);
  const compEmpScore =
    (calcCompetitorNetWorth(comp) > 0
      ? Math.log10(1 + calcCompetitorNetWorth(comp)) * 140
      : 0) +
    REGIONS.filter((r) => (comp.regions[r.id] ?? 0) > 0).length * 80 +
    RESEARCH_NODES.filter((r) => comp.research[r.id]).length * 110 +
    (comp.staff.workers + comp.staff.researchers + comp.staff.executives) * 20;
  const compEmpireLevel = Math.max(1, Math.min(100, 1 + Math.floor(compEmpScore / 250)));

  for (const market of COUNTRY_MARKETS) {
    if (comp.countriesEntered?.[market.id]?.entered) continue;
    if ((comp.regions[market.regionId] ?? 0) < market.minRegionPresence) continue;
    if (totalCompUnits < market.minOwnedUnits) continue;
    if (compEmpireLevel < market.minEmpireLevel) continue;
    if (!market.requiredResearch.every((req) => comp.research[req])) continue;

    const entryCostCash = Math.max(
      0,
      Math.floor(market.openCostCash * market.acquisitionCostMultiplier * compDiscountMult)
    );
    const entryCostRP =
      market.openCostRP <= 0 ? 0 : Math.max(1, Math.floor(market.openCostRP * compDiscountMult));
    if (entryCostCash > spendableCash || comp.researchPoints < entryCostRP) continue;

    const isPreferred = compCfg.preferredRegions.includes(market.regionId);
    const hasOppMatch = market.opportunities.some((o) => compCfg.focusSectors.includes(o.sector));
    const strategicValue =
      (14 + (isPreferred ? 8 : 0) + (hasOppMatch ? 6 : 0)) * persCfg.regionWeight;
    const marketOpportunity = market.demandIndex * (1 + market.growthRate) * 10;
    const financialRisk = market.volatility * 14;
    const investmentCostScore = Math.min(24, (entryCostCash / Math.max(1, comp.cash)) * 20);
    const totalScore =
      strategicValue +
      marketOpportunity -
      financialRisk -
      investmentCostScore +
      (deterministicNoise(comp.id, simClock, `country:${market.id}`) - 0.5) * diffCfg.decisionNoise;

    candidates.push({
      type: 'enter_country',
      countryId: market.id,
      cost: entryCostCash,
      expectedProfitability: market.growthRate * 40,
      strategicValue,
      marketOpportunity,
      researchBenefits: 0,
      financialRisk,
      investmentCostScore,
      operatingBurden: market.operatingCostFactor * 4,
      totalScore,
      label: `Enter ${market.name} market`,
    });
  }

  // 11. Open Additional International Branches in Entered Countries
  for (const market of COUNTRY_MARKETS) {
    if (!comp.countriesEntered?.[market.id]?.entered) continue;
    const existingInCountry = (comp.intlBranches ?? []).filter(
      (br) => br.countryId === market.id
    );
    if (existingInCountry.length >= 3) continue;

    const scaleFactor = Math.pow(1.45, existingInCountry.length);
    const branchCostCash = Math.max(
      100,
      Math.floor(
        market.branchBaseCostCash *
          market.acquisitionCostMultiplier *
          scaleFactor *
          compDiscountMult
      )
    );
    const branchCostRP =
      market.branchBaseCostRP <= 0
        ? 0
        : Math.max(
            1,
            Math.floor(
              market.branchBaseCostRP * (1 + existingInCountry.length * 0.5) * compDiscountMult
            )
          );
    if (branchCostCash > spendableCash || comp.researchPoints < branchCostRP) continue;

    for (const b of BUSINESSES) {
      if ((comp.businesses[b.id]?.owned ?? 0) <= 0) continue;
      if (existingInCountry.some((br) => br.businessId === b.id)) continue;

      const hypEcon = calcCompetitorBranchEconomy(
        comp,
        {
          countryId: market.id,
          businessId: b.id,
          upgradeLevel: 1,
          priceMultiplier: 1,
          status: 'active',
        },
        state
      );
      if (hypEcon.netPerSec <= 0) continue;

      const paybackSec = branchCostCash / hypEcon.netPerSec;
      const expectedProfitability = Math.min(
        45,
        (160 / Math.max(8, paybackSec)) * diffCfg.planningHorizonFactor * 12
      );
      const isFocus = compCfg.focusSectors.includes(b.sector);
      const strategicValue = (10 + (isFocus ? 8 : 0)) * persCfg.expansionWeight;
      const investmentCostScore = Math.min(24, (branchCostCash / Math.max(1, comp.cash)) * 20);
      const totalScore = expectedProfitability + strategicValue + 6 - investmentCostScore;

      candidates.push({
        type: 'open_intl_branch',
        countryId: market.id,
        businessId: b.id,
        cost: branchCostCash,
        expectedProfitability,
        strategicValue,
        marketOpportunity: market.demandIndex * 8,
        researchBenefits: 0,
        financialRisk: market.volatility * 10,
        investmentCostScore,
        operatingBurden: 3,
        totalScore,
        label: `Open ${market.name} ${b.name} branch`,
      });
    }
  }

  // 12. Upgrade Existing International Branches
  for (const branch of comp.intlBranches ?? []) {
    if (branch.status !== 'active' || branch.upgradeLevel >= MAX_COUNTRY_BRANCH_LEVEL) continue;
    const market = COUNTRY_MARKET_MAP[branch.countryId];
    if (!market) continue;
    const tierOffset = Math.max(0, branch.upgradeLevel - 1);
    const upgCash = Math.max(
      1,
      Math.floor(
        market.upgradeBaseCostCash *
          market.acquisitionCostMultiplier *
          Math.pow(2.3, tierOffset) *
          compDiscountMult
      )
    );
    const upgRP =
      market.upgradeBaseCostRP <= 0
        ? 0
        : Math.max(
            1,
            Math.floor(market.upgradeBaseCostRP * Math.pow(1.6, tierOffset) * compDiscountMult)
          );
    if (upgCash > spendableCash || comp.researchPoints < upgRP) continue;

    const curNet = calcCompetitorBranchEconomy(comp, branch, state).netPerSec;
    const nextNet = calcCompetitorBranchEconomy(
      comp,
      { ...branch, upgradeLevel: branch.upgradeLevel + 1 },
      state
    ).netPerSec;
    const gain = Math.max(0.01, nextNet - curNet);
    const paybackSec = upgCash / gain;
    const expectedProfitability = Math.min(
      42,
      (150 / Math.max(8, paybackSec)) * diffCfg.planningHorizonFactor * 12
    );
    const investmentCostScore = Math.min(22, (upgCash / Math.max(1, comp.cash)) * 18);

    candidates.push({
      type: 'upgrade_intl_branch',
      countryId: branch.countryId,
      businessId: branch.businessId,
      branchId: branch.id,
      cost: upgCash,
      expectedProfitability,
      strategicValue: 10 * persCfg.expansionWeight,
      marketOpportunity: 5,
      researchBenefits: 0,
      financialRisk: 2,
      investmentCostScore,
      operatingBurden: 2,
      totalScore: expectedProfitability + 10 * persCfg.expansionWeight - investmentCostScore,
      label: `Upgrade ${market.name} branch to Lv.${branch.upgradeLevel + 1}`,
    });
  }

  // 13. Hire Local Employees in Entered Countries
  for (const market of COUNTRY_MARKETS) {
    const ce = comp.countriesEntered?.[market.id];
    if (!ce?.entered) continue;
    const hasActiveBranch = (comp.intlBranches ?? []).some(
      (br) => br.countryId === market.id && br.status === 'active'
    );
    if (!hasActiveBranch || ce.localWorkers >= Math.min(8, MAX_LOCAL_WORKERS_PER_COUNTRY)) continue;
    const hireCost = getLocalStaffHireCost(market.id, 'workers', ce.localWorkers);
    if (hireCost <= 0 || hireCost > spendableCash || currentNetProfit <= 0) continue;

    const investmentCostScore = Math.min(20, (hireCost / Math.max(1, comp.cash)) * 18);
    const totalScore = 15 + market.demandIndex * 4 - investmentCostScore;
    candidates.push({
      type: 'hire_intl_staff',
      countryId: market.id,
      cost: hireCost,
      expectedProfitability: 14,
      strategicValue: 7,
      marketOpportunity: 3,
      researchBenefits: 0,
      financialRisk: 1,
      investmentCostScore,
      operatingBurden: 2,
      totalScore,
      label: `Hire local staff in ${market.name}`,
    });
  }

  // 14. Adjust International Branch Pricing
  for (const branch of comp.intlBranches ?? []) {
    if (branch.status !== 'active') continue;
    const market = COUNTRY_MARKET_MAP[branch.countryId];
    if (!market) continue;
    const playerInCountry = (state.globalExpansion?.branches ?? []).some(
      (pb) => pb.countryId === branch.countryId && pb.status === 'active'
    );
    let delta = 0;
    if (
      playerInCountry &&
      (persCfg.id === 'aggressive_expander' || persCfg.id === 'market_dominator') &&
      branch.priceMultiplier > 0.85
    ) {
      delta = -0.05;
    } else if (comp.reputation >= 58 && branch.priceMultiplier < 1.15) {
      delta = 0.05;
    }
    if (delta === 0) continue;
    const targetMult = clampBranchPrice(
      Math.min(1.3, Math.max(0.8, branch.priceMultiplier + delta))
    );
    if (Math.abs(targetMult - branch.priceMultiplier) < 0.01) continue;

    candidates.push({
      type: 'adjust_intl_price',
      countryId: branch.countryId,
      businessId: branch.businessId,
      branchId: branch.id,
      targetPriceMultiplier: targetMult,
      cost: 0,
      expectedProfitability: 6,
      strategicValue: 7 * persCfg.pricingWeight,
      marketOpportunity: 4,
      researchBenefits: 0,
      financialRisk: 1,
      investmentCostScore: 0,
      operatingBurden: 0,
      totalScore: 11 * persCfg.pricingWeight,
      label: `Set ${market.name} branch price to ${targetMult.toFixed(2)}x`,
    });
  }

  candidates.sort((a, b) => b.totalScore - a.totalScore);
  return candidates;
}

function executeCompetitorCandidate(
  comp: CompetitorCompany,
  candidate: AIActionCandidate,
  competitors: Record<CompetitorId, CompetitorCompany>,
  simClock: number,
  feed: CompetitorActivityEntry[],
  acqHistory: AcquisitionHistoryEntry[]
): {
  updatedComp: CompetitorCompany;
  updatedCompetitors: Record<CompetitorId, CompetitorCompany>;
  feed: CompetitorActivityEntry[];
  acqHistory: AcquisitionHistoryEntry[];
} {
  let nextComp = { ...comp };
  const nextAll = { ...competitors };
  let nextFeed = feed;
  let nextAcq = acqHistory;

  switch (candidate.type) {
    case 'buy_business': {
      const bId = candidate.businessId;
      if (!bId) break;
      const cur = nextComp.businesses[bId];
      const actualCost = calcBusinessCostShared(bId, cur.owned, 1);
      if (actualCost <= 0 || nextComp.cash < actualCost) break;
      const nextOwned = cur.owned + 1;
      nextComp = {
        ...nextComp,
        cash: Math.max(0, nextComp.cash - actualCost),
        businesses: {
          ...nextComp.businesses,
          [bId]: { owned: nextOwned, level: 1 + Math.floor(nextOwned / 10) },
        },
        expansionHistory: [
          ...nextComp.expansionHistory,
          `Bought ${BUSINESS_MAP[bId].name} (#${nextOwned})`,
        ].slice(-MAX_EXPANSION_HISTORY_ENTRIES),
        lastActionSummary: candidate.label,
      };
      nextFeed = pushActivity(nextFeed, {
        competitorId: nextComp.id,
        companyName: nextComp.name,
        eventType: 'expansion',
        description: `Acquired +1 ${BUSINESS_MAP[bId].name} unit (${nextOwned} total).`,
        financialImpact: -actualCost,
        simTimestamp: simClock,
      });
      break;
    }

    case 'upgrade_business': {
      const bId = candidate.businessId;
      if (!bId || (nextComp.businesses[bId]?.owned ?? 0) <= 0) break;
      const curTier = nextComp.modernization[bId] ?? 0;
      if (curTier >= MAX_BUSINESS_MODERNIZATION_TIER) break;
      const actualCost = calcBusinessModernizationCostShared(bId, curTier);
      if (actualCost <= 0 || nextComp.cash < actualCost) break;
      nextComp = {
        ...nextComp,
        cash: Math.max(0, nextComp.cash - actualCost),
        modernization: {
          ...nextComp.modernization,
          [bId]: curTier + 1,
        },
        reputation: Math.round(Math.min(100, nextComp.reputation + 1.5) * 100) / 100,
        lastActionSummary: candidate.label,
      };
      nextFeed = pushActivity(nextFeed, {
        competitorId: nextComp.id,
        companyName: nextComp.name,
        eventType: 'expansion',
        description: `Modernized ${BUSINESS_MAP[bId].name} operations to Tier ${curTier + 1}.`,
        financialImpact: -actualCost,
        simTimestamp: simClock,
      });
      break;
    }

    case 'hire_staff': {
      const role = candidate.staffRole;
      if (!role) break;
      const curCount = nextComp.staff[role];
      if (curCount >= STAFF_ROLE_MAP[role].maxCount) break;
      const actualCost = calcStaffHireCostShared(role, curCount);
      if (actualCost <= 0 || nextComp.cash < actualCost) break;
      nextComp = {
        ...nextComp,
        cash: Math.max(0, nextComp.cash - actualCost),
        staff: {
          ...nextComp.staff,
          [role]: curCount + 1,
        },
        lastActionSummary: candidate.label,
      };
      nextFeed = pushActivity(nextFeed, {
        competitorId: nextComp.id,
        companyName: nextComp.name,
        eventType: 'hiring',
        description: `Hired ${STAFF_ROLE_MAP[role].name} (${curCount + 1} in department).`,
        financialImpact: -actualCost,
        simTimestamp: simClock,
      });
      break;
    }

    case 'research_tech': {
      const rId = candidate.researchId;
      const cfg = rId ? RESEARCH_MAP[rId] : null;
      if (
        !rId ||
        !cfg ||
        nextComp.research[rId] ||
        !cfg.requires.every((req) => nextComp.research[req]) ||
        nextComp.researchPoints < cfg.costRP
      ) {
        break;
      }
      nextComp = {
        ...nextComp,
        researchPoints: Math.max(0, nextComp.researchPoints - cfg.costRP),
        research: {
          ...nextComp.research,
          [rId]: true,
        },
        reputation: Math.round(Math.min(100, nextComp.reputation + 2) * 100) / 100,
        lastActionSummary: candidate.label,
      };
      nextFeed = pushActivity(nextFeed, {
        competitorId: nextComp.id,
        companyName: nextComp.name,
        eventType: 'research',
        description: `Unlocked ${cfg.name} technology.`,
        simTimestamp: simClock,
      });
      break;
    }

    case 'expand_region': {
      const regId = candidate.regionId;
      if (!regId) break;
      const nextStep = getRegionNextCostShared(
        nextComp.regions,
        nextComp.staff.executives,
        nextComp.research.global_logistics,
        regId
      );
      if (!nextStep || nextComp.cash < nextStep.cash || nextComp.researchPoints < nextStep.rp) {
        break;
      }
      nextComp = {
        ...nextComp,
        cash: Math.max(0, nextComp.cash - nextStep.cash),
        researchPoints: Math.max(0, nextComp.researchPoints - nextStep.rp),
        regions: {
          ...nextComp.regions,
          [regId]: nextStep.nextProgress,
        },
        expansionHistory: [
          ...nextComp.expansionHistory,
          `${regId} (${nextStep.nextProgress}%)`,
        ].slice(-MAX_EXPANSION_HISTORY_ENTRIES),
        lastActionSummary: candidate.label,
      };
      nextFeed = pushActivity(nextFeed, {
        competitorId: nextComp.id,
        companyName: nextComp.name,
        eventType: 'region_entry',
        description: `Expanded regional presence to ${nextStep.nextProgress}% (${regId.replace(/_/g, ' ')}).`,
        financialImpact: -nextStep.cash,
        simTimestamp: simClock,
      });
      break;
    }

    case 'adjust_price': {
      const bId = candidate.businessId;
      const targetMult = candidate.targetPriceMultiplier;
      if (!bId || targetMult === undefined || (nextComp.businesses[bId]?.owned ?? 0) <= 0) break;
      const prevSetting = nextComp.prices[bId];
      const check = canAdjustPriceSetting(prevSetting, simClock, targetMult);
      if (!check.ok) break;
      const nextSetting = applyPriceChange(prevSetting, simClock, check.clampedTarget);
      const repChange =
        nextSetting.multiplier <= 0.95 ? 1.5 : nextSetting.multiplier >= 1.25 ? -1.5 : 0.25;
      nextComp = {
        ...nextComp,
        prices: {
          ...nextComp.prices,
          [bId]: nextSetting,
        },
        reputation: Math.round(Math.min(100, Math.max(10, nextComp.reputation + repChange)) * 100) / 100,
        lastActionSummary: candidate.label,
      };
      nextFeed = pushActivity(nextFeed, {
        competitorId: nextComp.id,
        companyName: nextComp.name,
        eventType: 'pricing',
        description: `Adjusted ${BUSINESS_MAP[bId].name} pricing to ${nextSetting.multiplier.toFixed(2)}x.`,
        simTimestamp: simClock,
      });
      break;
    }

    case 'invest_reserve': {
      const deposit = Math.floor(candidate.cost);
      if (!Number.isFinite(deposit) || deposit <= 0 || nextComp.cash < deposit) break;
      nextComp = {
        ...nextComp,
        cash: Math.max(0, nextComp.cash - deposit),
        treasuryReserve: clampFiniteMoney(nextComp.treasuryReserve + deposit),
        lastActionSummary: candidate.label,
      };
      break;
    }

    case 'repay_debt': {
      if (!Number.isFinite(candidate.cost) || candidate.cost <= 0 || nextComp.cash <= 0 || nextComp.liabilities <= 0) {
        break;
      }
      const pay = Math.min(candidate.cost, nextComp.liabilities, nextComp.cash);
      if (pay <= 0) break;
      const rawRemaining = nextComp.liabilities - pay;
      nextComp = {
        ...nextComp,
        cash: Math.max(0, nextComp.cash - pay),
        liabilities: rawRemaining <= 1e-6 ? 0 : rawRemaining,
        reputation: Math.round(Math.min(100, nextComp.reputation + 1) * 100) / 100,
        lastActionSummary: candidate.label,
      };
      break;
    }

    case 'acquire_business': {
      const bId = candidate.businessId;
      const sellerId = candidate.targetSellerId;
      const seller = sellerId ? nextAll[sellerId] : null;
      if (
        !bId ||
        !seller ||
        seller.id === nextComp.id ||
        seller.acquiredByPlayer ||
        !Number.isFinite(candidate.cost) ||
        candidate.cost <= 0 ||
        seller.businesses[bId].owned < 2 ||
        nextComp.cash < candidate.cost
      ) {
        break;
      }
      const sellerOwned = seller.businesses[bId].owned - 1;
      const buyerOwned = nextComp.businesses[bId].owned + 1;
      nextAll[seller.id] = {
        ...seller,
        cash: clampFiniteMoney(seller.cash + candidate.cost),
        businesses: {
          ...seller.businesses,
          [bId]: { owned: sellerOwned, level: 1 + Math.floor(sellerOwned / 10) },
        },
        modernization:
          sellerOwned <= 0
            ? { ...seller.modernization, [bId]: 0 }
            : seller.modernization,
      };
      nextComp = {
        ...nextComp,
        cash: Math.max(0, nextComp.cash - candidate.cost),
        businesses: {
          ...nextComp.businesses,
          [bId]: { owned: buyerOwned, level: 1 + Math.floor(buyerOwned / 10) },
        },
        expansionHistory: [
          ...nextComp.expansionHistory,
          `Acquired ${BUSINESS_MAP[bId].name} from ${seller.name}`,
        ].slice(-MAX_EXPANSION_HISTORY_ENTRIES),
        lastActionSummary: candidate.label,
      };
      nextAcq = [
        {
          id: `${nextComp.id}-${seller.id}-${bId}-${Math.round(simClock * 10)}`,
          buyerId: nextComp.id,
          sellerId: seller.id,
          businessId: bId,
          unitsTransferred: 1,
          staffTransferred: 0,
          pricePaid: candidate.cost,
          simTimestamp: simClock,
        },
        ...nextAcq,
      ].slice(0, MAX_ACQUISITION_HISTORY_ENTRIES);
      nextFeed = pushActivity(nextFeed, {
        competitorId: nextComp.id,
        companyName: nextComp.name,
        eventType: 'acquisition',
        description: `Acquired 1x ${BUSINESS_MAP[bId].name} from ${seller.name}.`,
        financialImpact: -candidate.cost,
        simTimestamp: simClock,
      });
      break;
    }

    case 'enter_country': {
      const cId = candidate.countryId;
      const market = cId ? COUNTRY_MARKET_MAP[cId] : null;
      if (!cId || !market || nextComp.countriesEntered?.[cId]?.entered) break;
      const discountMult =
        1 - calcExpansionDiscountShared(nextComp.staff.executives, nextComp.research.global_logistics);
      const actualCash = Math.max(
        0,
        Math.floor(market.openCostCash * market.acquisitionCostMultiplier * discountMult)
      );
      const actualRP =
        market.openCostRP <= 0 ? 0 : Math.max(1, Math.floor(market.openCostRP * discountMult));
      if (nextComp.cash < actualCash || nextComp.researchPoints < actualRP) break;

      nextComp = {
        ...nextComp,
        cash: Math.max(0, nextComp.cash - actualCash),
        researchPoints: Math.max(0, nextComp.researchPoints - actualRP),
        countriesEntered: {
          ...nextComp.countriesEntered,
          [cId]: { entered: true, localWorkers: 0, salaryMultiplier: 1 },
        },
        expansionHistory: [
          ...nextComp.expansionHistory,
          `Entered ${market.name}`,
        ].slice(-MAX_EXPANSION_HISTORY_ENTRIES),
        lastActionSummary: candidate.label,
      };
      nextFeed = pushActivity(nextFeed, {
        competitorId: nextComp.id,
        companyName: nextComp.name,
        eventType: 'country_entry',
        description: `Expanded international operations into ${market.name}.`,
        financialImpact: -actualCash,
        simTimestamp: simClock,
      });
      break;
    }

    case 'open_intl_branch': {
      const cId = candidate.countryId;
      const bId = candidate.businessId;
      const market = cId ? COUNTRY_MARKET_MAP[cId] : null;
      if (
        !cId ||
        !bId ||
        !market ||
        !nextComp.countriesEntered?.[cId]?.entered ||
        (nextComp.businesses[bId]?.owned ?? 0) <= 0
      ) {
        break;
      }
      if (nextComp.intlBranches.some((br) => br.countryId === cId && br.businessId === bId)) {
        break;
      }
      const existingCount = nextComp.intlBranches.filter((br) => br.countryId === cId).length;
      const discountMult =
        1 - calcExpansionDiscountShared(nextComp.staff.executives, nextComp.research.global_logistics);
      const actualCash = Math.max(
        100,
        Math.floor(
          market.branchBaseCostCash *
            market.acquisitionCostMultiplier *
            Math.pow(1.45, existingCount) *
            discountMult
        )
      );
      const actualRP =
        market.branchBaseCostRP <= 0
          ? 0
          : Math.max(
              1,
              Math.floor(
                market.branchBaseCostRP * (1 + existingCount * 0.5) * discountMult
              )
            );
      if (nextComp.cash < actualCash || nextComp.researchPoints < actualRP) break;

      const newBranch: CompetitorIntlBranch = {
        id: makeBranchId(cId, bId),
        countryId: cId,
        businessId: bId,
        upgradeLevel: 1,
        priceMultiplier: 1,
        status: 'active',
      };
      nextComp = {
        ...nextComp,
        cash: Math.max(0, nextComp.cash - actualCash),
        researchPoints: Math.max(0, nextComp.researchPoints - actualRP),
        intlBranches: [...nextComp.intlBranches, newBranch],
        expansionHistory: [
          ...nextComp.expansionHistory,
          `Opened ${market.name} ${BUSINESS_MAP[bId].name} branch`,
        ].slice(-MAX_EXPANSION_HISTORY_ENTRIES),
        lastActionSummary: candidate.label,
      };
      nextFeed = pushActivity(nextFeed, {
        competitorId: nextComp.id,
        companyName: nextComp.name,
        eventType: 'intl_branch',
        description: `Opened ${market.name} ${BUSINESS_MAP[bId].name} branch.`,
        financialImpact: -actualCash,
        simTimestamp: simClock,
      });
      break;
    }

    case 'upgrade_intl_branch': {
      const brId = candidate.branchId;
      const idx = brId ? nextComp.intlBranches.findIndex((br) => br.id === brId) : -1;
      if (idx < 0) break;
      const br = nextComp.intlBranches[idx];
      const market = COUNTRY_MARKET_MAP[br.countryId];
      if (!market || br.upgradeLevel >= MAX_COUNTRY_BRANCH_LEVEL) break;
      const discountMult =
        1 - calcExpansionDiscountShared(nextComp.staff.executives, nextComp.research.global_logistics);
      const tierOffset = Math.max(0, br.upgradeLevel - 1);
      const actualCash = Math.max(
        1,
        Math.floor(
          market.upgradeBaseCostCash *
            market.acquisitionCostMultiplier *
            Math.pow(2.3, tierOffset) *
            discountMult
        )
      );
      const actualRP =
        market.upgradeBaseCostRP <= 0
          ? 0
          : Math.max(
              1,
              Math.floor(market.upgradeBaseCostRP * Math.pow(1.6, tierOffset) * discountMult)
            );
      if (nextComp.cash < actualCash || nextComp.researchPoints < actualRP) break;

      const updatedBranches = [...nextComp.intlBranches];
      updatedBranches[idx] = { ...br, upgradeLevel: br.upgradeLevel + 1 };
      nextComp = {
        ...nextComp,
        cash: Math.max(0, nextComp.cash - actualCash),
        researchPoints: Math.max(0, nextComp.researchPoints - actualRP),
        intlBranches: updatedBranches,
        lastActionSummary: candidate.label,
      };
      nextFeed = pushActivity(nextFeed, {
        competitorId: nextComp.id,
        companyName: nextComp.name,
        eventType: 'intl_branch',
        description: `Upgraded ${market.name} branch to Level ${br.upgradeLevel + 1}.`,
        financialImpact: -actualCash,
        simTimestamp: simClock,
      });
      break;
    }

    case 'hire_intl_staff': {
      const cId = candidate.countryId;
      const ce = cId ? nextComp.countriesEntered?.[cId] : null;
      const market = cId ? COUNTRY_MARKET_MAP[cId] : null;
      if (!cId || !ce?.entered || !market || ce.localWorkers >= MAX_LOCAL_WORKERS_PER_COUNTRY) {
        break;
      }
      const actualCost = getLocalStaffHireCost(cId, 'workers', ce.localWorkers);
      if (actualCost <= 0 || nextComp.cash < actualCost) break;
      nextComp = {
        ...nextComp,
        cash: Math.max(0, nextComp.cash - actualCost),
        countriesEntered: {
          ...nextComp.countriesEntered,
          [cId]: {
            ...ce,
            localWorkers: ce.localWorkers + 1,
          },
        },
        lastActionSummary: candidate.label,
      };
      nextFeed = pushActivity(nextFeed, {
        competitorId: nextComp.id,
        companyName: nextComp.name,
        eventType: 'hiring',
        description: `Hired local worker in ${market.name} (${ce.localWorkers + 1} local staff).`,
        financialImpact: -actualCost,
        simTimestamp: simClock,
      });
      break;
    }

    case 'adjust_intl_price': {
      const brId = candidate.branchId;
      const idx = brId ? nextComp.intlBranches.findIndex((br) => br.id === brId) : -1;
      if (idx < 0 || candidate.targetPriceMultiplier === undefined) break;
      const br = nextComp.intlBranches[idx];
      const market = COUNTRY_MARKET_MAP[br.countryId];
      if (!market) break;
      const nextMult = clampBranchPrice(
        Math.min(1.3, Math.max(0.8, candidate.targetPriceMultiplier))
      );
      const updatedBranches = [...nextComp.intlBranches];
      updatedBranches[idx] = { ...br, priceMultiplier: nextMult };
      nextComp = {
        ...nextComp,
        intlBranches: updatedBranches,
        lastActionSummary: candidate.label,
      };
      nextFeed = pushActivity(nextFeed, {
        competitorId: nextComp.id,
        companyName: nextComp.name,
        eventType: 'pricing',
        description: `Adjusted ${market.name} branch pricing to ${nextMult.toFixed(2)}x.`,
        simTimestamp: simClock,
      });
      break;
    }

    case 'save_capital':
    default:
      nextComp = {
        ...nextComp,
        lastActionSummary: candidate.label,
      };
      break;
  }

  nextAll[nextComp.id] = nextComp;
  return {
    updatedComp: nextComp,
    updatedCompetitors: nextAll,
    feed: nextFeed,
    acqHistory: nextAcq,
  };
}

// ==========================================
// Player Business Acquisition Offers & Execution
// ==========================================

export function getEligibleBusinessAcquisitions(state: GameState): BusinessAcquisitionOffer[] {
  const ai = state.aiCompetition;
  const offers: BusinessAcquisitionOffer[] = [];

  for (const cfg of COMPETITORS) {
    const seller = ai.competitors[cfg.id];
    if (!seller || isRivalAcquiredByPlayer(state, cfg.id, seller)) continue;
    const isDistressed =
      seller.liabilities > seller.cash + 100 ||
      calcCompetitorRevenuePerSecond(seller, state.activeEvent, state) <
        calcCompetitorExpensesPerSecond(seller, state);

    for (const b of BUSINESSES) {
      const owned = seller.businesses[b.id]?.owned ?? 0;
      if (owned < 2) continue;

      const unitsOffered = Math.max(1, Math.min(3, Math.floor(owned * 0.25)));
      const discount = isDistressed ? 0.72 : 0.9;
      const replacementCost = calcBusinessCostShared(b.id, 0, unitsOffered);
      const price = Math.max(10, Math.floor(replacementCost * discount));
      const staffIncluded =
        seller.staff.workers > 0
          ? Math.min(
              seller.staff.workers,
              Math.max(0, Math.floor((unitsOffered / Math.max(1, calcCompetitorTotalUnits(seller))) * seller.staff.workers))
            )
          : 0;

      const estimatedPlayerRevenueGainPerSec =
        unitsOffered * b.basePS * calcResearchMultiplierShared(state.research);
      const sellerRevBefore = calcCompetitorBusinessPerSecond(seller, b.id, state.activeEvent);
      const sellerRatio = unitsOffered / Math.max(1, owned);
      const sellerRevenueDeltaPerSec = sellerRevBefore * sellerRatio;

      offers.push({
        offerId: `${seller.id}:${b.id}`,
        sellerId: seller.id,
        sellerName: seller.name,
        businessId: b.id,
        businessName: b.name,
        sector: b.sector,
        unitsOffered,
        staffIncluded,
        price,
        estimatedPlayerRevenueGainPerSec,
        sellerRevenueDeltaPerSec,
        isDistressedSale: isDistressed,
      });
    }
  }

  return offers;
}

export function executeCompetitorBusinessAcquisition(
  state: GameState,
  sellerId: CompetitorId,
  businessId: BusinessId
): { state: GameState; offer: BusinessAcquisitionOffer } | null {
  const offers = getEligibleBusinessAcquisitions(state);
  const offer = offers.find((o) => o.sellerId === sellerId && o.businessId === businessId);
  if (!offer) return null;
  if (!Number.isFinite(offer.price) || offer.price <= 0 || state.money < offer.price) {
    return null;
  }

  const ai = state.aiCompetition;
  const seller = ai.competitors[sellerId];
  if (!seller || isRivalAcquiredByPlayer(state, sellerId, seller)) return null;
  const sellerBiz = seller.businesses[businessId];
  if (!sellerBiz || sellerBiz.owned < offer.unitsOffered) return null;

  const nextSellerOwned = sellerBiz.owned - offer.unitsOffered;
  const nextPlayerOwned = (state.businesses[businessId]?.owned ?? 0) + offer.unitsOffered;
  const transferableStaff = Math.min(
    offer.staffIncluded,
    seller.staff.workers,
    Math.max(0, STAFF_ROLE_MAP.workers.maxCount - state.staff.workers)
  );

  const nextSeller: CompetitorCompany = {
    ...seller,
    cash: clampFiniteMoney(seller.cash + offer.price),
    businesses: {
      ...seller.businesses,
      [businessId]: {
        owned: nextSellerOwned,
        level: 1 + Math.floor(nextSellerOwned / 10),
      },
    },
    modernization:
      nextSellerOwned <= 0
        ? { ...seller.modernization, [businessId]: 0 }
        : seller.modernization,
    staff: {
      ...seller.staff,
      workers: Math.max(0, seller.staff.workers - transferableStaff),
    },
    lastActionSummary: `Divested ${offer.unitsOffered}x ${offer.businessName} to Your Empire`,
  };

  const simTimestamp = ai.simClockSeconds;
  const nextAcq: AcquisitionHistoryEntry = {
    id: `player-${sellerId}-${businessId}-${Math.round(simTimestamp * 10)}-${ai.acquisitionHistory.length}`,
    buyerId: 'player',
    sellerId,
    businessId,
    unitsTransferred: offer.unitsOffered,
    staffTransferred: transferableStaff,
    pricePaid: offer.price,
    simTimestamp,
  };

  const nextFeed = pushActivity(ai.activityFeed, {
    competitorId: sellerId,
    companyName: seller.name,
    eventType: 'acquisition',
    description: `Your Empire acquired ${offer.unitsOffered}x ${offer.businessName} from ${seller.name}${
      transferableStaff > 0 ? ` (+${transferableStaff} staff)` : ''
    }.`,
    financialImpact: -offer.price,
    simTimestamp,
  });

  return {
    offer,
    state: {
      ...state,
      money: Math.max(0, state.money - offer.price),
      businesses: {
        ...state.businesses,
        [businessId]: {
          owned: nextPlayerOwned,
          level: 1 + Math.floor(nextPlayerOwned / 10),
        },
      },
      staff: {
        ...state.staff,
        workers: state.staff.workers + transferableStaff,
      },
      aiCompetition: {
        ...ai,
        competitors: {
          ...ai.competitors,
          [sellerId]: nextSeller,
        },
        activityFeed: nextFeed,
        acquisitionHistory: [nextAcq, ...ai.acquisitionHistory].slice(
          0,
          MAX_ACQUISITION_HISTORY_ENTRIES
        ),
      },
    },
  };
}

export function syncFullCompetitorAcquisition(
  state: GameState,
  rivalId: CompetitorId,
  cost: number
): GameState {
  const ai = state.aiCompetition;
  const comp = ai.competitors[rivalId];
  if (!comp) return state;

  const simTimestamp = ai.simClockSeconds;
  const nextComp: CompetitorCompany = {
    ...comp,
    acquiredByPlayer: true,
    lastActionSummary: 'Corporate brand & stake acquired (+15% output)',
  };

  const nextFeed = pushActivity(ai.activityFeed, {
    competitorId: rivalId,
    companyName: comp.name,
    eventType: 'acquisition',
    description: `Your Empire completed a corporate equity & brand buyout of ${comp.name} (+15% global output)!`,
    financialImpact: -cost,
    simTimestamp,
  });

  const nextAcq: AcquisitionHistoryEntry = {
    id: `buyout-${rivalId}-${Math.round(simTimestamp * 10)}-${ai.acquisitionHistory.length}`,
    buyerId: 'player',
    sellerId: rivalId,
    businessId: 'full_company',
    unitsTransferred: 0,
    staffTransferred: 0,
    pricePaid: cost,
    simTimestamp,
  };

  return {
    ...state,
    aiCompetition: {
      ...ai,
      competitors: {
        ...ai.competitors,
        [rivalId]: nextComp,
      },
      activityFeed: nextFeed,
      acquisitionHistory: [nextAcq, ...ai.acquisitionHistory].slice(
        0,
        MAX_ACQUISITION_HISTORY_ENTRIES
      ),
    },
  };
}

// ==========================================
// Main AI Competition Simulation Tick
// ==========================================

function tickAICompetitionStep(
  state: GameState,
  dt: number,
  simEvent: ActiveMarketEvent | null | undefined,
  eventFraction = 1
): GameState {
  if (!Number.isFinite(dt) || dt <= 0) return state;
  const ai = state.aiCompetition;
  const diffCfg = AI_DIFFICULTY_MAP[ai.difficulty] ?? AI_DIFFICULTY_MAP.normal;
  const nextClock = ai.simClockSeconds + dt;
  const clampedFraction = Math.min(1, Math.max(0, eventFraction));
  const activeEvForDecisions = clampedFraction > 0 ? simEvent ?? null : null;

  let competitors = { ...ai.competitors };
  let feed = ai.activityFeed;
  let acqHistory = ai.acquisitionHistory;

  // 1. Advance financials & research for each active competitor
  for (const cfg of COMPETITORS) {
    const comp = competitors[cfg.id];
    if (!comp || isRivalAcquiredByPlayer(state, cfg.id, comp)) continue;

    let revPerSec: number;
    if (simEvent && clampedFraction > 0 && clampedFraction < 1) {
      const evRev = calcCompetitorRevenuePerSecond(comp, simEvent, state);
      const baseRev = calcCompetitorRevenuePerSecond(comp, null, state);
      revPerSec = evRev * clampedFraction + baseRev * (1 - clampedFraction);
    } else {
      revPerSec = calcCompetitorRevenuePerSecond(comp, activeEvForDecisions, state);
    }

    const expPerSec = calcCompetitorExpensesPerSecond(comp, state);
    const netDelta = (revPerSec - expPerSec) * dt;

    let nextCash = comp.cash;
    let nextLiabilities = comp.liabilities;
    if (netDelta >= 0) {
      nextCash = clampFiniteMoney(nextCash + netDelta);
    } else {
      const shortfall = -netDelta;
      const paid = Math.min(nextCash, shortfall);
      nextCash = Math.max(0, nextCash - paid);
      const unpaid = Math.max(0, shortfall - paid);
      if (unpaid > 0) {
        nextLiabilities = clampFiniteMoney(nextLiabilities + unpaid);
        if (nextLiabilities > nextCash + 250) {
          feed = pushActivity(feed, {
            competitorId: comp.id,
            companyName: comp.name,
            eventType: 'financial_distress',
            description: `${comp.name} is experiencing cash-flow strain from operating liabilities.`,
            financialImpact: -unpaid,
            simTimestamp: nextClock,
          });
        }
      }
    }

    const hasAnyBiz = BUSINESSES.some((b) => comp.businesses[b.id].owned > 0);
    let rpPerSec: number;
    if (simEvent && clampedFraction > 0 && clampedFraction < 1) {
      const evRP = calcResearchPerSecondShared(hasAnyBiz, comp.staff, comp.research, simEvent);
      const baseRP = calcResearchPerSecondShared(hasAnyBiz, comp.staff, comp.research, null);
      rpPerSec = evRP * clampedFraction + baseRP * (1 - clampedFraction);
    } else {
      rpPerSec = calcResearchPerSecondShared(
        hasAnyBiz,
        comp.staff,
        comp.research,
        activeEvForDecisions
      );
    }
    const rpEarned = rpPerSec * dt;

    competitors[cfg.id] = {
      ...comp,
      cash: nextCash,
      liabilities: nextLiabilities,
      researchPoints: clampFiniteMoney(comp.researchPoints + rpEarned),
      ageSeconds: comp.ageSeconds + dt,
      decisionCooldownSeconds: comp.decisionCooldownSeconds - dt,
    };
  }

  // 2. Run at most 1 decision per competitor when cooldown <= 0
  const baseEvalState: GameState = {
    ...state,
    activeEvent: activeEvForDecisions,
    aiCompetition: {
      ...ai,
      simClockSeconds: nextClock,
      competitors,
    },
  };
  const shares = calcMarketShares(baseEvalState);

  for (const cfg of COMPETITORS) {
    const comp = competitors[cfg.id];
    if (
      !comp ||
      isRivalAcquiredByPlayer(state, cfg.id, comp) ||
      comp.decisionCooldownSeconds > 0
    ) {
      continue;
    }

    const liveEvalState: GameState = {
      ...baseEvalState,
      aiCompetition: {
        ...baseEvalState.aiCompetition,
        competitors,
      },
    };
    const candidates = evaluateCompetitorCandidates(comp, liveEvalState, shares);
    const top = candidates[0];
    if (top) {
      const result = executeCompetitorCandidate(
        {
          ...comp,
          decisionCooldownSeconds: diffCfg.decisionIntervalSeconds,
        },
        top,
        competitors,
        nextClock,
        feed,
        acqHistory
      );
      competitors = result.updatedCompetitors;
      feed = result.feed;
      acqHistory = result.acqHistory;
    } else {
      competitors[cfg.id] = {
        ...comp,
        decisionCooldownSeconds: diffCfg.decisionIntervalSeconds,
      };
    }
  }

  // 3. Detect market leadership change (skip initial null -> initial leader spam on tick 1 unless revenue > 0)
  let nextLeaderId = ai.lastLeaderId;
  const postState: GameState = {
    ...state,
    aiCompetition: {
      ...ai,
      simClockSeconds: nextClock,
      competitors,
      activityFeed: feed,
      acquisitionHistory: acqHistory,
    },
  };
  const rankings = buildMarketRankings(postState, 'netWorth');
  const leader = rankings[0];
  if (leader && leader.netWorth > 0) {
    if (ai.lastLeaderId !== null && leader.id !== ai.lastLeaderId) {
      feed = pushActivity(feed, {
        competitorId: leader.id,
        companyName: leader.name,
        eventType: 'leadership_change',
        description: `${leader.name} claimed #1 Market Leadership (${leader.netWorth.toFixed(0)} NW)!`,
        simTimestamp: nextClock,
      });
    }
    nextLeaderId = leader.id;
  }

  return {
    ...postState,
    aiCompetition: {
      ...postState.aiCompetition,
      lastLeaderId: nextLeaderId,
      activityFeed: feed,
    },
  };
}

export function tickAICompetition(state: GameState, dtSeconds: number): GameState {
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return state;
  const dt = Math.min(dtSeconds, 60);
  return tickAICompetitionStep(state, dt, state.activeEvent, 1);
}

const MAX_OFFLINE_AI_STEPS = 60;

export function advanceOfflineAICompetition(
  state: GameState,
  elapsedSeconds: number
): GameState {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds <= 0) return state;
  const capped = Math.min(elapsedSeconds, OFFLINE_CAP_SECONDS);
  if (capped <= 0) return state;

  const steps = Math.min(MAX_OFFLINE_AI_STEPS, Math.max(1, Math.ceil(capped / 30)));
  const chunkDt = capped / steps;

  let current = state;
  let simEvent: ActiveMarketEvent | null =
    state.activeEvent && state.activeEvent.remainingSeconds > 0
      ? { ...state.activeEvent }
      : null;
  let simCountryEvents: ActiveCountryEvent[] = (
    state.globalExpansion?.activeCountryEvents ?? []
  )
    .filter((ev) => ev.remainingSeconds > 0)
    .map((ev) => ({ ...ev }));

  for (let i = 0; i < steps; i++) {
    let eventFraction = 0;
    if (simEvent && simEvent.remainingSeconds > 0) {
      eventFraction = Math.min(1, simEvent.remainingSeconds / chunkDt);
    }

    const stepInput: GameState =
      current.globalExpansion
        ? {
            ...current,
            globalExpansion: {
              ...current.globalExpansion,
              activeCountryEvents: simCountryEvents,
            },
          }
        : current;

    const stepped = tickAICompetitionStep(stepInput, chunkDt, simEvent, eventFraction);
    current = state.globalExpansion
      ? {
          ...stepped,
          globalExpansion: state.globalExpansion,
        }
      : stepped;

    if (simEvent) {
      const rem = simEvent.remainingSeconds - chunkDt;
      simEvent = rem > 0 ? { ...simEvent, remainingSeconds: rem } : null;
    }
    if (simCountryEvents.length > 0) {
      simCountryEvents = simCountryEvents
        .map((ev) => ({ ...ev, remainingSeconds: ev.remainingSeconds - chunkDt }))
        .filter((ev) => ev.remainingSeconds > 0);
    }
  }

  return current;
}
