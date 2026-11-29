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

export type AssetClassId =
  | 'gov_index'
  | 'commercial_reit'
  | 'logistics_fleet'
  | 'frontier_vc';

export type NavTab =
  | 'dashboard'
  | 'businesses'
  | 'employees'
  | 'finance'
  | 'research'
  | 'global'
  | 'competition'
  | 'upgrades'
  | 'achievements'
  | 'stats';

export type AIDifficulty = 'beginner' | 'easy' | 'normal' | 'hard' | 'expert';

export type AIPersonality =
  | 'aggressive_expander'
  | 'conservative_investor'
  | 'technology_leader'
  | 'market_dominator'
  | 'diversified_conglomerate';

export type CompetitorId = RivalId | 'meridian';

export type AIActionType =
  | 'buy_business'
  | 'upgrade_business'
  | 'hire_staff'
  | 'research_tech'
  | 'expand_region'
  | 'adjust_price'
  | 'invest_reserve'
  | 'repay_debt'
  | 'acquire_business'
  | 'save_capital';

export type CompetitorEventType =
  | 'expansion'
  | 'region_entry'
  | 'research'
  | 'pricing'
  | 'hiring'
  | 'acquisition'
  | 'financial_distress'
  | 'leadership_change';

export type CompanyRankMetric = 'netWorth' | 'revenue' | 'profit' | 'portfolio';

export interface PriceHistoryPoint {
  timestamp: number;
  multiplier: number;
}

export interface PriceSetting {
  multiplier: number;
  lastChangedAt: number;
  lastDelta: number;
  history: PriceHistoryPoint[];
}

export interface CompetitorConfig {
  id: CompetitorId;
  name: string;
  description: string;
  ceoName: string;
  ceoTitle: string;
  monogram: string;
  accentColor: string;
  personality: AIPersonality;
  startingCapital: number;
  focusSectors: string[];
  preferredRegions: RegionId[];
  staggerOffsetSeconds: number;
}

export interface DifficultyConfig {
  id: AIDifficulty;
  label: string;
  decisionIntervalSeconds: number;
  planningHorizonFactor: number;
  expansionPace: number;
  riskTolerance: number;
  decisionNoise: number;
  description: string;
}

export interface PersonalityConfig {
  id: AIPersonality;
  label: string;
  summary: string;
  reserveRatio: number;
  expansionWeight: number;
  researchWeight: number;
  regionWeight: number;
  pricingWeight: number;
  acquisitionWeight: number;
}

export interface CompetitorCompany {
  id: CompetitorId;
  name: string;
  description: string;
  ceoName: string;
  ceoTitle: string;
  monogram: string;
  accentColor: string;
  personality: AIPersonality;
  startingCapital: number;
  cash: number;
  treasuryReserve: number;
  liabilities: number;
  reputation: number;
  ageSeconds: number;
  decisionCooldownSeconds: number;
  businesses: Record<BusinessId, BusinessState>;
  modernization: Record<BusinessId, number>;
  prices: Record<BusinessId, PriceSetting>;
  staff: StaffState;
  researchPoints: number;
  research: Record<ResearchId, boolean>;
  regions: Record<RegionId, number>;
  expansionHistory: string[];
  acquiredByPlayer: boolean;
  lastActionSummary: string;
}

export interface CompetitorActivityEntry {
  id: string;
  competitorId: CompetitorId | 'player';
  companyName: string;
  eventType: CompetitorEventType;
  description: string;
  financialImpact?: number;
  simTimestamp: number;
}

export interface AcquisitionHistoryEntry {
  id: string;
  buyerId: CompetitorId | 'player';
  sellerId: CompetitorId;
  businessId: BusinessId | 'full_company';
  unitsTransferred: number;
  staffTransferred: number;
  pricePaid: number;
  simTimestamp: number;
}

export interface AICompetitionState {
  difficulty: AIDifficulty;
  simClockSeconds: number;
  lastLeaderId: string | null;
  competitors: Record<CompetitorId, CompetitorCompany>;
  playerPrices: Record<BusinessId, PriceSetting>;
  playerReputation: number;
  activityFeed: CompetitorActivityEntry[];
  acquisitionHistory: AcquisitionHistoryEntry[];
}

export interface CompanyFinancialSnapshot {
  id: CompetitorId | 'player';
  name: string;
  isPlayer: boolean;
  cash: number;
  assets: number;
  liabilities: number;
  netWorth: number;
  revenuePerSec: number;
  expensesPerSec: number;
  profitPerSec: number;
  totalUnits: number;
  totalEmployees: number;
  researchCount: number;
  regionsCount: number;
  reputation: number;
  overallMarketShare: number;
  personality?: AIPersonality;
  difficulty: AIDifficulty;
  acquiredByPlayer?: boolean;
}

export interface MarketShareBreakdown {
  totalMarketRevenuePerSec: number;
  overallShares: Record<string, number>;
  sectorShares: Record<string, Record<string, number>>;
  regionShares: Record<RegionId, Record<string, number>>;
}

export interface BusinessAcquisitionOffer {
  offerId: string;
  sellerId: CompetitorId;
  sellerName: string;
  businessId: BusinessId;
  businessName: string;
  sector: string;
  unitsOffered: number;
  staffIncluded: number;
  price: number;
  estimatedPlayerRevenueGainPerSec: number;
  sellerRevenueDeltaPerSec: number;
  isDistressedSale: boolean;
}

export interface AIActionCandidate {
  type: AIActionType;
  businessId?: BusinessId;
  researchId?: ResearchId;
  regionId?: RegionId;
  staffRole?: StaffRole;
  targetPriceMultiplier?: number;
  targetSellerId?: CompetitorId;
  cost: number;
  expectedProfitability: number;
  strategicValue: number;
  marketOpportunity: number;
  researchBenefits: number;
  financialRisk: number;
  investmentCostScore: number;
  operatingBurden: number;
  totalScore: number;
  label: string;
}

export interface AssetClassConfig {
  id: AssetClassId;
  name: string;
  category: string;
  desc: string;
  unitPrice: number;
  yieldRatePerSec: number;
}

export interface GameSettings {
  soundMuted: boolean;
  showParticles: boolean;
  confirmPrestige: boolean;
}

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
  // Milestone 4 fields
  businessModernization: Record<BusinessId, number>;
  assetPortfolio: Record<AssetClassId, number>;
  settings: GameSettings;
  // Milestone 4 AI Competition fields (Save v6)
  aiCompetition: AICompetitionState;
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
