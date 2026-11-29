export type BusinessId =
  | 'lemonade'
  | 'newsstand'
  | 'carwash'
  | 'pizza'
  | 'gym'
  | 'movie'
  | 'bank'
  | 'space'
  | 'ai';

export type UpgradeId =
  | 'clicker1'
  | 'clicker2'
  | 'multi1'
  | 'multi2'
  | 'auto1'
  | 'auto2'
  | 'mega1';

export type ResearchId =
  | 'supply_chain'
  | 'lean_ops'
  | 'automation_ai'
  | 'quant_finance'
  | 'global_logistics'
  | 'autonomous_core';

export type RegionId =
  | 'north_america'
  | 'europe'
  | 'asia_pacific'
  | 'south_america'
  | 'middle_east_africa'
  | 'oceania';

export type RivalId = 'vertex' | 'apex' | 'global_corp' | 'titan';

export type StaffRole = 'workers' | 'researchers' | 'executives';

export type AchievementId =
  | 'first_dollar'
  | 'click_centurion'
  | 'portfolio_builder'
  | 'manager_network'
  | 'staff_director'
  | 'tech_pioneer'
  | 'bondholder'
  | 'debt_free_tycoon'
  | 'global_footprint'
  | 'rival_slayer'
  | 'millionaire_club'
  | 'prestige_ascendant';

export type MarketEventId =
  | 'retail_boom'
  | 'tech_rally'
  | 'bull_market'
  | 'click_frenzy'
  | 'efficiency_wave';

export type NavTab =
  | 'dashboard'
  | 'businesses'
  | 'employees'
  | 'finance'
  | 'research'
  | 'global'
  | 'upgrades'
  | 'achievements'
  | 'stats';

export interface BusinessConfig {
  id: BusinessId;
  name: string;
  sector: string;
  baseCost: number;
  basePS: number;
  desc: string;
}

export interface BusinessState {
  owned: number;
  level: number;
}

export type UpgradeEffectType = 'click' | 'multi' | 'autoMult' | 'globalMult';

export interface UpgradeConfig {
  id: UpgradeId;
  name: string;
  cost: number;
  desc: string;
  unlockHint: string;
  type: UpgradeEffectType;
  value: number;
}

export interface StaffState {
  workers: number;
  researchers: number;
  executives: number;
  trainingLevel: number;
}

export interface StaffRoleConfig {
  id: StaffRole;
  name: string;
  title: string;
  baseCost: number;
  costGrowth: number;
  maxCount: number;
  effectDesc: string;
}

export interface ResearchConfig {
  id: ResearchId;
  name: string;
  costRP: number;
  requires: ResearchId[];
  desc: string;
  incomeMultiplier: number;
  clickMultiplier?: number;
  managerBonusMultiplier?: number;
  offlineRateOverride?: number;
  expansionDiscount?: number;
  researchRateMultiplier?: number;
  tier: number;
}

export interface RegionConfig {
  id: RegionId;
  name: string;
  unlockCostCash: number;
  unlockCostRP: number;
  stepCostCash: number;
  stepCostRP: number;
  bonusPerUnlock: number;
  bonusAtFull: number;
  desc: string;
}

export interface RivalConfig {
  id: RivalId;
  name: string;
  sector: string;
  targetNetWorth: number;
  rewardCash: number;
  rewardRP: number;
}

export interface AchievementConfig {
  id: AchievementId;
  name: string;
  desc: string;
  rewardCash: number;
  rewardRP: number;
  category: 'Operations' | 'Finance' | 'Expansion' | 'Empire';
}

export interface MarketEventConfig {
  id: MarketEventId;
  name: string;
  desc: string;
  durationSeconds: number;
  affectedSectors: string[];
  sectorIncomeMultiplier?: number;
  globalIncomeMultiplier?: number;
  clickMultiplier?: number;
  treasuryMultiplier?: number;
  researchRateMultiplier?: number;
}

export interface ActiveMarketEvent {
  id: MarketEventId;
  remainingSeconds: number;
}

export interface GameState {
  saveVersion: number;
  money: number;
  prestigePoints: number;
  totalPrestiges: number;
  lifetimeEarned: number;
  lifetimeAllTimeEarned: number;
  totalClicks: number;
  playTimeSeconds: number;
  lastSave: number;
  businesses: Record<BusinessId, BusinessState>;
  upgrades: Record<UpgradeId, boolean>;
  managers: Record<BusinessId, boolean>;
  offlineEarnings: number;
  // Milestone 2 fields
  researchPoints: number;
  staff: StaffState;
  research: Record<ResearchId, boolean>;
  regions: Record<RegionId, number>;
  treasuryInvested: number;
  rivalsDefeated: Record<RivalId, boolean>;
  // Milestone 3 fields
  loanPrincipal: number;
  totalLoansRepaid: number;
  achievements: Record<AchievementId, boolean>;
  rivalsAcquired: Record<RivalId, boolean>;
  activeEvent: ActiveMarketEvent | null;
  eventCooldownSeconds: number;
}

export interface MultiplierBreakdown {
  prestigeMultiplier: number;
  staffMultiplier: number;
  researchMultiplier: number;
  regionMultiplier: number;
  achievementMultiplier: number;
  acquisitionMultiplier: number;
  upgradeMultipliers: Array<{ id: UpgradeId; name: string; factor: number }>;
  totalMultiplier: number;
}

export interface PrestigePreview {
  currentPoints: number;
  gainablePoints: number;
  projectedTotalPoints: number;
  currentMultiplier: number;
  projectedMultiplier: number;
  nextPointLifetimeRequired: number;
  progressToNextPoint: number;
  canPrestige: boolean;
}

export interface EmpireLevelInfo {
  level: number;
  progress: number;
  currentXp: number;
  nextLevelXp: number;
  title: string;
}

export interface FinancePoint {
  timestamp: number;
  netWorth: number;
  perSecond: number;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type SaveLoadStatus =
  | 'fresh'
  | 'loaded'
  | 'migrated'
  | 'recovered_from_backup'
  | 'corrupted';

export interface SaveLoadResult {
  state: GameState;
  status: SaveLoadStatus;
  message: string | null;
  offlineEarned: number;
  offlineSeconds: number;
  allowAutoPersist: boolean;
}
