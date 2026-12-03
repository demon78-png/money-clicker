import {
  ASSET_CLASSES,
  ASSET_CLASS_MAP,
  BUSINESSES,
  BUSINESS_MAP,
  COST_GROWTH_RATE,
  MARKET_EVENT_MAP,
  MAX_BUSINESS_MODERNIZATION_TIER,
  MODERNIZATION_BONUS_PER_TIER,
  REGIONS,
  REGION_MAP,
  RESEARCH_NODES,
  STAFF_ROLE_MAP,
} from './data';
import type {
  ActiveMarketEvent,
  AssetClassId,
  BusinessId,
  BusinessState,
  RegionId,
  ResearchId,
  StaffRole,
  StaffState,
} from './types';

export const MAX_SAFE_FINITE_MONEY = 1e300;

export function clampFiniteMoney(v: number): number {
  if (!Number.isFinite(v)) return MAX_SAFE_FINITE_MONEY;
  return Math.min(MAX_SAFE_FINITE_MONEY, Math.max(0, v));
}

export function calcBusinessCostShared(
  businessId: BusinessId,
  currentOwned: number,
  quantity: number
): number {
  const cfg = BUSINESS_MAP[businessId];
  if (!cfg || !Number.isFinite(currentOwned) || !Number.isFinite(quantity) || quantity <= 0) {
    return 0;
  }
  const start = Math.max(0, Math.floor(currentOwned));
  const count = Math.floor(quantity);
  if (count <= 100) {
    let total = 0;
    for (let i = 0; i < count; i++) {
      const unitCost = cfg.baseCost * Math.pow(COST_GROWTH_RATE, start + i);
      if (!Number.isFinite(unitCost) || total + unitCost > MAX_SAFE_FINITE_MONEY) {
        return MAX_SAFE_FINITE_MONEY;
      }
      total += Math.floor(unitCost);
    }
    return total;
  }
  const firstTerm = cfg.baseCost * Math.pow(COST_GROWTH_RATE, start);
  const growthPow = Math.pow(COST_GROWTH_RATE, count);
  if (!Number.isFinite(firstTerm) || !Number.isFinite(growthPow)) {
    return MAX_SAFE_FINITE_MONEY;
  }
  const total = firstTerm * ((growthPow - 1) / (COST_GROWTH_RATE - 1));
  if (!Number.isFinite(total) || total > MAX_SAFE_FINITE_MONEY) {
    return MAX_SAFE_FINITE_MONEY;
  }
  return Math.floor(total);
}

export function calcStaffHireCostShared(role: StaffRole, currentCount: number): number {
  const cfg = STAFF_ROLE_MAP[role];
  if (!cfg || !Number.isFinite(currentCount) || currentCount < 0) return 0;
  const cost = cfg.baseCost * Math.pow(cfg.costGrowth, Math.floor(currentCount));
  if (!Number.isFinite(cost) || cost > MAX_SAFE_FINITE_MONEY) return MAX_SAFE_FINITE_MONEY;
  return Math.floor(cost);
}

export function calcStaffProductionMultiplierShared(staff: StaffState | undefined): number {
  const workers = staff?.workers ?? 0;
  const training = staff?.trainingLevel ?? 0;
  if (workers <= 0) return 1;
  const trainingScale = 1 + training * 0.15;
  return 1 + workers * 0.02 * trainingScale;
}

export function calcResearchMultiplierShared(
  research: Record<ResearchId, boolean> | undefined
): number {
  let mult = 1;
  for (const node of RESEARCH_NODES) {
    if (research?.[node.id]) {
      mult *= node.incomeMultiplier;
    }
  }
  return mult;
}

export function calcRegionMultiplierShared(
  regions: Record<RegionId, number> | undefined
): number {
  let bonus = 0;
  for (const reg of REGIONS) {
    const progress = regions?.[reg.id] ?? 0;
    if (progress > 0 && reg.id !== 'north_america') {
      bonus += reg.bonusPerUnlock;
      if (progress >= 100) {
        bonus += reg.bonusAtFull;
      }
    }
  }
  return 1 + bonus;
}

export function calcExpansionDiscountShared(
  executives: number,
  hasGlobalLogistics: boolean
): number {
  const execDiscount = Math.min(0.25, Math.max(0, executives) * 0.01);
  const researchDiscount = hasGlobalLogistics ? 0.1 : 0;
  return Math.min(0.35, execDiscount + researchDiscount);
}

export function getRegionNextCostShared(
  regions: Record<RegionId, number>,
  executives: number,
  hasGlobalLogistics: boolean,
  regionId: RegionId
): { cash: number; rp: number; nextProgress: number; isUnlock: boolean } | null {
  const cfg = REGION_MAP[regionId];
  if (!cfg) return null;
  const current = regions[regionId] ?? 0;
  if (current >= 100) return null;

  const discount = 1 - calcExpansionDiscountShared(executives, hasGlobalLogistics);
  const isUnlock = current === 0;
  const rawCash = isUnlock ? cfg.unlockCostCash : cfg.stepCostCash;
  const rawRP = isUnlock ? cfg.unlockCostRP : cfg.stepCostRP;

  return {
    cash: Math.floor(rawCash * discount),
    rp: Math.max(1, Math.floor(rawRP * discount)),
    nextProgress: Math.min(100, current + 25),
    isUnlock,
  };
}

export function getActiveEventBusinessMultiplierShared(
  active: ActiveMarketEvent | null | undefined,
  businessId: BusinessId
): number {
  if (!active || active.remainingSeconds <= 0) return 1;
  const cfg = MARKET_EVENT_MAP[active.id];
  if (!cfg) return 1;
  let mult = cfg.globalIncomeMultiplier ?? 1;
  const biz = BUSINESS_MAP[businessId];
  if (biz && cfg.sectorIncomeMultiplier && cfg.affectedSectors.includes(biz.sector)) {
    mult *= cfg.sectorIncomeMultiplier;
  }
  return mult;
}

export function calcResearchPerSecondShared(
  hasAnyBusiness: boolean,
  staff: StaffState,
  research: Record<ResearchId, boolean>,
  activeEvent: ActiveMarketEvent | null | undefined
): number {
  const researchers = staff?.researchers ?? 0;
  if (!hasAnyBusiness && researchers <= 0) return 0;
  const trainingScale = 1 + (staff?.trainingLevel ?? 0) * 0.15;
  const baseFromBusinesses = hasAnyBusiness ? 0.01 : 0;
  const fromResearchers = researchers * 0.05 * trainingScale;
  const researchBoost = research?.autonomous_core ? 2 : 1;
  const eventMult =
    activeEvent && activeEvent.remainingSeconds > 0
      ? MARKET_EVENT_MAP[activeEvent.id]?.researchRateMultiplier ?? 1
      : 1;
  return (baseFromBusinesses + fromResearchers) * researchBoost * eventMult;
}

export function calcBusinessAssetsValueShared(
  businesses: Record<BusinessId, BusinessState>
): number {
  let businessAssets = 0;
  for (const b of BUSINESSES) {
    const owned = businesses[b.id]?.owned ?? 0;
    if (owned > 0) {
      const part = calcBusinessCostShared(b.id, 0, owned) * 0.7;
      if (Number.isFinite(part)) {
        businessAssets += part;
      }
    }
  }
  return clampFiniteMoney(businessAssets);
}

export function calcBusinessModernizationCostShared(
  businessId: BusinessId,
  currentTier: number
): number {
  const cfg = BUSINESS_MAP[businessId];
  if (!cfg || !Number.isFinite(currentTier) || currentTier < 0) return 0;
  const tier = Math.floor(currentTier);
  if (tier >= MAX_BUSINESS_MODERNIZATION_TIER) return 0;
  const cost = cfg.baseCost * 10 * Math.pow(4, tier);
  if (!Number.isFinite(cost) || cost > MAX_SAFE_FINITE_MONEY) {
    return MAX_SAFE_FINITE_MONEY;
  }
  return Math.floor(cost);
}

export function calcModernizationMultiplierShared(tier: number): number {
  if (!Number.isFinite(tier) || tier <= 0) return 1;
  const clampedTier = Math.min(MAX_BUSINESS_MODERNIZATION_TIER, Math.floor(tier));
  return 1 + clampedTier * MODERNIZATION_BONUS_PER_TIER;
}

export function calcPortfolioValuationShared(
  assetPortfolio: Record<AssetClassId, number> | undefined
): number {
  if (!assetPortfolio) return 0;
  let total = 0;
  for (const asset of ASSET_CLASSES) {
    const qty = Math.max(0, Math.floor(assetPortfolio[asset.id] ?? 0));
    if (qty > 0) {
      total += qty * asset.unitPrice;
    }
  }
  return clampFiniteMoney(total);
}

export function calcTotalPortfolioPerSecondShared(
  assetPortfolio: Record<AssetClassId, number> | undefined
): number {
  if (!assetPortfolio) return 0;
  let total = 0;
  for (const asset of ASSET_CLASSES) {
    const cfg = ASSET_CLASS_MAP[asset.id];
    const qty = Math.max(0, Math.floor(assetPortfolio[asset.id] ?? 0));
    if (cfg && qty > 0) {
      total += qty * cfg.unitPrice * cfg.yieldRatePerSec;
    }
  }
  return clampFiniteMoney(total);
}
