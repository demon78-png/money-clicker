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

export type IntlResearchId =
  | 'global_market_intel'
  | 'intl_logistics'
  | 'cross_border_mgmt'
  | 'global_brand'
  | 'intl_tax_opt'
  | 'adv_market_analytics';

export type RegionId =
  | 'north_america'
  | 'europe'
  | 'asia_pacific'
  | 'south_america'
  | 'middle_east_africa'
  | 'oceania';

export type CountryId =
  | 'us'
  | 'uk'
  | 'gh'
  | 'ca'
  | 'de'
  | 'fr'
  | 'jp'
  | 'cn'
  | 'in'
  | 'au'
  | 'br'
  | 'za'
  | 'ng'
  | 'ae'
  | 'sg'
  | 'kr'
  | 'ch'
  | 'nl'
  | 'mx'
  | 'sa';

export type MarketCondition = 'Booming' | 'Steady' | 'Competitive' | 'Emerging';
export type EconomicDevelopment = 'Developed' | 'Industrialized' | 'Emerging' | 'Frontier';
export type ExpansionDifficulty = 'Low' | 'Moderate' | 'High' | 'Very High';
export type RiskLevel = 'Low' | 'Moderate' | 'Elevated' | 'High';

export type CountryEventId =
  | 'economic_boom'
  | 'market_slowdown'
  | 'tax_reform'
  | 'cost_surge'
  | 'demand_spike'
  | 'sector_wave'
  | 'trade_disruption';

export type GlobalRankingMetric =
  | 'revenue'
  | 'profit'
  | 'marketShare'
  | 'branches'
  | 'growth'
  | 'efficiency';

export type RivalId = 'vertex' | 'apex' | 'global_corp' | 'titan';

export type StaffRole = 'workers' | 'researchers' | 'executives';

export type LocalStaffRole = 'workers' | 'specialists' | 'managers';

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
  | 'enter_country'
  | 'open_intl_branch'
  | 'upgrade_intl_branch'
  | 'hire_intl_staff'
  | 'adjust_intl_price'
  | 'adjust_price'
  | 'invest_reserve'
  | 'repay_debt'
  | 'acquire_business'
  | 'save_capital';

export type CompetitorEventType =
  | 'expansion'
  | 'region_entry'
  | 'country_entry'
  | 'intl_branch'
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

export interface CompetitorIntlBranch {
  id: string;
  countryId: CountryId;
  businessId: BusinessId;
  upgradeLevel: number;
  priceMultiplier: number;
  status: 'active' | 'paused';
}

export interface CompetitorCountryState {
  entered: boolean;
  localWorkers: number;
  salaryMultiplier: number;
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
  countriesEntered: Record<CountryId, CompetitorCountryState>;
  intlBranches: CompetitorIntlBranch[];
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
  countriesCount: number;
  intlBranchesCount: number;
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
  countryShares: Record<CountryId, Record<string, number>>;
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
  countryId?: CountryId;
  branchId?: string;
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

export interface IntlResearchConfig {
  id: IntlResearchId;
  name: string;
  costCash: number;
  costRP: number;
  requires: IntlResearchId[];
  minCountriesEntered: number;
  desc: string;
  effects: string[];
  branchRevenueMultiplier: number;
  expansionCostDiscount?: number;
  operatingCostReduction?: number;
  staffProductivityBonus?: number;
  taxReduction?: number;
  synergyBonus?: number;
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

export interface CountryOpportunity {
  sector: string;
  bonusPct: number;
  label: string;
}

export interface CountryMarketConfig {
  id: CountryId;
  name: string;
  code: string;
  flag: string;
  regionId: RegionId;
  marketSize: number;
  demandIndex: number;
  economicDevelopment: EconomicDevelopment;
  growthRate: number;
  volatility: number;
  competitionIntensity: number;
  taxRate: number;
  salaryIndex: number;
  operatingCostFactor: number;
  acquisitionCostMultiplier: number;
  expansionDifficulty: ExpansionDifficulty;
  openCostCash: number;
  openCostRP: number;
  branchBaseCostCash: number;
  branchBaseCostRP: number;
  upgradeBaseCostCash: number;
  upgradeBaseCostRP: number;
  minEmpireLevel: number;
  requiredResearch: ResearchId[];
  minRegionPresence: number;
  minOwnedUnits: number;
  specialtySectors: string[];
  opportunities: CountryOpportunity[];
  mapCoords: { x: number; y: number };
  conditionLabel: MarketCondition;
  summary: string;
}

export interface CountryEventConfig {
  id: CountryEventId;
  name: string;
  desc: string;
  durationSeconds: number;
  demandMultiplier: number;
  operatingCostMultiplier: number;
  taxRateDelta: number;
  specialtySectorMultiplier: number;
  isPositive: boolean;
}

export interface ActiveCountryEvent {
  id: CountryEventId;
  countryId: CountryId;
  remainingSeconds: number;
}

export interface LocalStaffState {
  workers: number;
  specialists: number;
  managers: number;
  salaryMultiplier: number;
  trainingLevel: number;
}

export interface CountryOperationState {
  entered: boolean;
  enteredAt: number;
  investedCash: number;
  investedRP: number;
  localStaff: LocalStaffState;
}

export interface InternationalBranch {
  id: string;
  countryId: CountryId;
  businessId: BusinessId;
  name: string;
  operatingLevel: number;
  upgradeLevel: number;
  priceMultiplier: number;
  assignedWorkers: number;
  status: 'active' | 'paused';
  createdAt: number;
}

export interface ExpansionInvestmentRecord {
  id: string;
  countryId: CountryId;
  type: 'country_entry' | 'open_branch' | 'upgrade_branch' | 'staff_training' | 'intl_research';
  label: string;
  cashSpent: number;
  rpSpent: number;
  timestamp: number;
}

export interface IntlHistoryPoint {
  timestamp: number;
  grossRevenuePerSec: number;
  expensesPerSec: number;
  netProfitPerSec: number;
  countriesEntered: number;
  branchCount: number;
}

/** Legacy v7 shape kept solely for typed migration helper support */
export interface LegacyCountryBranchState {
  opened: boolean;
  level: number;
  assignedBusinessId: BusinessId | null;
}

export interface GlobalExpansionState {
  countries: Record<CountryId, CountryOperationState>;
  branches: InternationalBranch[];
  research: Record<IntlResearchId, boolean>;
  activeCountryEvents: ActiveCountryEvent[];
  countryEventCooldownSeconds: number;
  investmentHistory: ExpansionInvestmentRecord[];
  intlHistory: IntlHistoryPoint[];
}

export interface InternationalBranchBreakdown {
  branchId: string;
  countryId: CountryId;
  businessId: BusinessId;
  name: string;
  operatingLevel: number;
  upgradeLevel: number;
  priceMultiplier: number;
  assignedWorkers: number;
  status: 'active' | 'paused';
  sectorSynergy: number;
  demandMultiplier: number;
  growthMultiplier: number;
  localStaffMultiplier: number;
  intlResearchMultiplier: number;
  eventMultiplier: number;
  effectiveTaxRate: number;
  marketShare: number;
  grossRevenuePerSec: number;
  salariesPerSec: number;
  operatingCostPerSec: number;
  maintenancePerSec: number;
  taxPerSec: number;
  totalExpensesPerSec: number;
  netProfitPerSec: number;
}

export interface CountryBranchBreakdown {
  countryId: CountryId;
  entered: boolean;
  branchCount: number;
  activeBranchCount: number;
  totalLevels: number;
  totalLocalWorkers: number;
  assignedWorkers: number;
  sectorSynergy: number;
  demandMultiplier: number;
  growthMultiplier: number;
  grossPerSec: number;
  salariesPerSec: number;
  operatingCostPerSec: number;
  maintenancePerSec: number;
  taxPerSec: number;
  totalExpensesPerSec: number;
  netPerSec: number;
  marketShare: number;
  aiCompetitorCount: number;
}

export interface CountryExpansionPreview {
  countryId: CountryId;
  entered: boolean;
  eligible: boolean;
  reasons: string[];
  costCash: number;
  costRP: number;
  discountPct: number;
  riskScore: number;
  riskLevel: RiskLevel;
  riskFactors: string[];
  projectedGrossPerSec: number;
  projectedOpexPerSec: number;
  projectedNetPerSec: number;
  estimatedPaybackSeconds: number | null;
  bestBusinessId: BusinessId | null;
}

export interface CountryRankingRow {
  countryId: CountryId;
  name: string;
  flag: string;
  code: string;
  regionId: RegionId;
  entered: boolean;
  branchCount: number;
  activeBranchCount: number;
  totalWorkers: number;
  grossRevenuePerSec: number;
  expensesPerSec: number;
  netProfitPerSec: number;
  marketShare: number;
  growthRate: number;
  investedCapital: number;
  efficiencyRatio: number;
  aiBranchCount: number;
}

export interface WorkforceComparisonRow {
  countryId: CountryId;
  name: string;
  flag: string;
  code: string;
  workers: number;
  specialists: number;
  managers: number;
  totalHeadcount: number;
  assignedWorkers: number;
  unassignedWorkers: number;
  salaryIndex: number;
  salaryMultiplier: number;
  trainingLevel: number;
  productivityScore: number;
  payrollPerSec: number;
  netProfitPerSec: number;
  profitPerEmployee: number;
}

export interface RegionalPerformanceSummary {
  regionId: RegionId;
  regionName: string;
  presencePct: number;
  totalMarkets: number;
  openedBranches: number;
  activeBranches: number;
  totalBranchLevels: number;
  avgDemandIndex: number;
  avgTaxRate: number;
  grossPerSec: number;
  operatingCostPerSec: number;
  taxPerSec: number;
  netPerSec: number;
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
  // Milestone 5 International Expansion & Global Operations (Save v8)
  globalExpansion: GlobalExpansionState;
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
