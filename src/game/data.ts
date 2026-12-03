import type {
  AchievementConfig,
  AchievementId,
  AssetClassConfig,
  AssetClassId,
  BusinessConfig,
  BusinessId,
  CountryEventConfig,
  CountryEventId,
  GameState,
  IntlResearchConfig,
  IntlResearchId,
  MarketEventConfig,
  MarketEventId,
  RegionConfig,
  RegionId,
  ResearchConfig,
  ResearchId,
  RivalConfig,
  RivalId,
  StaffRole,
  StaffRoleConfig,
  UpgradeConfig,
  UpgradeId,
} from './types';

export const SAVE_STORAGE_KEY = 'bizempire_v1';
export const SAVE_BACKUP_KEY = 'bizempire_v1_backup';
export const SAVE_OFFLINE_CHECKPOINT_KEY = 'bizempire_v1_offline_checkpoint';
export const CURRENT_SAVE_VERSION = 8;
export const SUPPORTED_SAVE_VERSIONS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8];
export const COST_GROWTH_RATE = 1.15;
export const MANAGER_INCOME_MULTIPLIER = 1.25;
export const MANAGER_UPGRADED_MULTIPLIER = 1.35;
export const MANAGER_BONUS_PERCENT = 25;
export const OFFLINE_CAP_SECONDS = 8 * 3600;
export const OFFLINE_RATE_FACTOR = 0.5;
export const OFFLINE_QUANT_RATE_FACTOR = 0.6;
export const PRESTIGE_DIVISOR = 1e12;
export const PRESTIGE_BONUS_PER_POINT = 0.25;
// 0.005%/sec (0.30%/min, 18%/hr) safe fixed yield so bonds complement operations without exponential compounding exploits
export const TREASURY_YIELD_RATE = 0.00005;
// 0.008%/sec (0.48%/min) corporate loan interest rate — strictly higher than Treasury and Portfolio asset yields to prevent risk-free arbitrage
export const LOAN_INTEREST_RATE = 0.00008;
export const ACHIEVEMENT_BONUS_PER_UNLOCK = 0.03;
export const RIVAL_ACQUISITION_BONUS = 0.15;
export const MARKET_EVENT_COOLDOWN_SECONDS = 45;
export const MAX_STAFF_TRAINING_LEVEL = 5;
export const MAX_BUSINESS_MODERNIZATION_TIER = 5;
export const MODERNIZATION_BONUS_PER_TIER = 0.3;
export const ASSET_LIQUIDATION_RATE = 0.95;
export const MAX_COUNTRY_BRANCH_LEVEL = 5;
export const MAX_BRANCH_OPERATING_LEVEL = 5;
export const MAX_LOCAL_TRAINING_LEVEL = 5;
export const MAX_LOCAL_WORKERS_PER_COUNTRY = 40;
export const MAX_LOCAL_SPECIALISTS_PER_COUNTRY = 15;
export const MAX_LOCAL_MANAGERS_PER_COUNTRY = 10;
export const MIN_LOCAL_SALARY_MULTIPLIER = 0.75;
export const MAX_LOCAL_SALARY_MULTIPLIER = 1.5;
export const MIN_BRANCH_PRICE_MULTIPLIER = 0.8;
export const MAX_BRANCH_PRICE_MULTIPLIER = 1.3;
export const COUNTRY_EVENT_COOLDOWN_SECONDS = 50;
export const MAX_ACTIVE_COUNTRY_EVENTS = 2;
export const MAX_EXPANSION_INVESTMENT_HISTORY = 40;
export const MAX_INTL_HISTORY_POINTS = 36;

export const BUSINESSES: readonly BusinessConfig[] = [
  {
    id: 'lemonade',
    name: 'Lemonade Stand',
    sector: 'Retail',
    baseCost: 15,
    basePS: 0.1,
    desc: 'Fresh squeezed profits.',
  },
  {
    id: 'newsstand',
    name: 'Newsstand',
    sector: 'Media',
    baseCost: 100,
    basePS: 1,
    desc: 'Hot off the press.',
  },
  {
    id: 'carwash',
    name: 'Car Wash',
    sector: 'Services',
    baseCost: 1000,
    basePS: 12,
    desc: 'Clean cars, cleaner money.',
  },
  {
    id: 'pizza',
    name: 'Pizza Parlor',
    sector: 'Hospitality',
    baseCost: 12000,
    basePS: 140,
    desc: 'Everyone loves pizza.',
  },
  {
    id: 'gym',
    name: 'Fitness Gym',
    sector: 'Wellness',
    baseCost: 160000,
    basePS: 1900,
    desc: 'Sweat equity at scale.',
  },
  {
    id: 'movie',
    name: 'Movie Theater',
    sector: 'Entertainment',
    baseCost: 2200000,
    basePS: 25000,
    desc: 'Blockbuster box office earnings.',
  },
  {
    id: 'bank',
    name: 'Commercial Bank',
    sector: 'Finance',
    baseCost: 33000000,
    basePS: 340000,
    desc: 'Capital compounding around the clock.',
  },
  {
    id: 'space',
    name: 'Space Tourism',
    sector: 'Aerospace',
    baseCost: 520000000,
    basePS: 5400000,
    desc: 'Orbital charters out of this world.',
  },
  {
    id: 'ai',
    name: 'AI Research Lab',
    sector: 'Technology',
    baseCost: 8500000000,
    basePS: 88000000,
    desc: 'Autonomous intelligence at global scale.',
  },
] as const;

export const BUSINESS_MAP: Record<BusinessId, BusinessConfig> = BUSINESSES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<BusinessId, BusinessConfig>
);

export const UPGRADES: readonly UpgradeConfig[] = [
  {
    id: 'clicker1',
    name: 'Firm Handshake',
    cost: 250,
    desc: '+$1 base per click',
    unlockHint: 'Available from start',
    type: 'click',
    value: 1,
  },
  {
    id: 'clicker2',
    name: 'Double Tap',
    cost: 1200,
    desc: '+$2 base per click',
    unlockHint: 'Requires Firm Handshake',
    type: 'click',
    value: 2,
  },
  {
    id: 'multi1',
    name: 'Office Space',
    cost: 5000,
    desc: '2x income from all operations',
    unlockHint: 'Own at least 1 Pizza Parlor',
    type: 'multi',
    value: 2,
  },
  {
    id: 'multi2',
    name: 'Franchise',
    cost: 50000,
    desc: '3x income from all operations',
    unlockHint: 'Requires Office Space',
    type: 'multi',
    value: 3,
  },
  {
    id: 'auto1',
    name: 'Regional Manager',
    cost: 75000,
    desc: '1.5x income from all operations',
    unlockHint: 'Own at least 1 Movie Theater',
    type: 'autoMult',
    value: 1.5,
  },
  {
    id: 'auto2',
    name: 'Corporate VP',
    cost: 1500000,
    desc: '2x income from all operations',
    unlockHint: 'Requires Regional Manager',
    type: 'autoMult',
    value: 2,
  },
  {
    id: 'mega1',
    name: 'IPO',
    cost: 50000000,
    desc: '5x global income multiplier',
    unlockHint: 'Own at least 1 Space Tourism',
    type: 'globalMult',
    value: 5,
  },
] as const;

export const UPGRADE_MAP: Record<UpgradeId, UpgradeConfig> = UPGRADES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<UpgradeId, UpgradeConfig>
);

export const STAFF_ROLES: readonly StaffRoleConfig[] = [
  {
    id: 'workers',
    name: 'Operations Workers',
    title: 'Frontline Output',
    baseCost: 150,
    costGrowth: 1.35,
    maxCount: 50,
    effectDesc: '+2% global revenue per worker (scaled by staff training)',
  },
  {
    id: 'researchers',
    name: 'R&D Researchers',
    title: 'Innovation Lab',
    baseCost: 600,
    costGrowth: 1.4,
    maxCount: 25,
    effectDesc: '+3.0 RP/min passive research generation per researcher',
  },
  {
    id: 'executives',
    name: 'Market Executives',
    title: 'Capital Strategy',
    baseCost: 2500,
    costGrowth: 1.45,
    maxCount: 25,
    effectDesc: '+5% click value & -1% global expansion cost per executive (max 25%)',
  },
] as const;

export const STAFF_ROLE_MAP: Record<StaffRole, StaffRoleConfig> = STAFF_ROLES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<StaffRole, StaffRoleConfig>
);

export const RESEARCH_NODES: readonly ResearchConfig[] = [
  {
    id: 'supply_chain',
    name: 'Supply Chain Logistics',
    costRP: 10,
    requires: [],
    desc: '+15% global business and click revenue across all operations.',
    incomeMultiplier: 1.15,
    tier: 1,
  },
  {
    id: 'lean_ops',
    name: 'Lean Operations',
    costRP: 25,
    requires: ['supply_chain'],
    desc: '+20% global revenue and +10% additional click output.',
    incomeMultiplier: 1.2,
    clickMultiplier: 1.1,
    tier: 2,
  },
  {
    id: 'quant_finance',
    name: 'Algorithmic Treasury',
    costRP: 45,
    requires: ['supply_chain'],
    desc: '+20% global revenue, +25% Treasury bond yield, and boosts offline earnings from 50% to 60%.',
    incomeMultiplier: 1.2,
    offlineRateOverride: OFFLINE_QUANT_RATE_FACTOR,
    tier: 2,
  },
  {
    id: 'automation_ai',
    name: 'Advanced Automation',
    costRP: 75,
    requires: ['lean_ops'],
    desc: '+25% global revenue and upgrades all active Managers from +25% to +35%.',
    incomeMultiplier: 1.25,
    managerBonusMultiplier: MANAGER_UPGRADED_MULTIPLIER,
    tier: 3,
  },
  {
    id: 'global_logistics',
    name: 'Global Trade Network',
    costRP: 120,
    requires: ['automation_ai', 'quant_finance'],
    desc: '+35% global revenue and reduces Global Expansion costs by 10%.',
    incomeMultiplier: 1.35,
    expansionDiscount: 0.1,
    tier: 4,
  },
  {
    id: 'autonomous_core',
    name: 'Autonomous Enterprise',
    costRP: 220,
    requires: ['global_logistics'],
    desc: '+50% global revenue and doubles Research Point generation.',
    incomeMultiplier: 1.5,
    researchRateMultiplier: 2,
    tier: 5,
  },
] as const;

export const RESEARCH_MAP: Record<ResearchId, ResearchConfig> = RESEARCH_NODES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ResearchId, ResearchConfig>
);

export const REGIONS: readonly RegionConfig[] = [
  {
    id: 'north_america',
    name: 'North America',
    unlockCostCash: 0,
    unlockCostRP: 0,
    stepCostCash: 0,
    stepCostRP: 0,
    bonusPerUnlock: 0,
    bonusAtFull: 0,
    desc: 'Domestic headquarters and primary operating market.',
  },
  {
    id: 'europe',
    name: 'Europe',
    unlockCostCash: 15000,
    unlockCostRP: 8,
    stepCostCash: 25000,
    stepCostRP: 5,
    bonusPerUnlock: 0.1,
    bonusAtFull: 0.15,
    desc: 'High-density commercial hubs and industrial partnerships.',
  },
  {
    id: 'asia_pacific',
    name: 'Asia-Pacific',
    unlockCostCash: 180000,
    unlockCostRP: 20,
    stepCostCash: 280000,
    stepCostRP: 10,
    bonusPerUnlock: 0.15,
    bonusAtFull: 0.2,
    desc: 'Fast-scaling manufacturing corridors and consumer megacities.',
  },
  {
    id: 'south_america',
    name: 'South America',
    unlockCostCash: 1800000,
    unlockCostRP: 40,
    stepCostCash: 2600000,
    stepCostRP: 18,
    bonusPerUnlock: 0.15,
    bonusAtFull: 0.2,
    desc: 'Emerging resource logistics and hospitality networks.',
  },
  {
    id: 'middle_east_africa',
    name: 'Middle East & Africa',
    unlockCostCash: 22000000,
    unlockCostRP: 75,
    stepCostCash: 35000000,
    stepCostRP: 30,
    bonusPerUnlock: 0.2,
    bonusAtFull: 0.25,
    desc: 'Strategic energy corridors, aviation hubs, and financial centers.',
  },
  {
    id: 'oceania',
    name: 'Oceania',
    unlockCostCash: 350000000,
    unlockCostRP: 130,
    stepCostCash: 500000000,
    stepCostRP: 45,
    bonusPerUnlock: 0.25,
    bonusAtFull: 0.35,
    desc: 'Pacific maritime trade and aerospace launch corridors.',
  },
] as const;

export const REGION_MAP: Record<RegionId, RegionConfig> = REGIONS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<RegionId, RegionConfig>
);

export const RIVALS: readonly RivalConfig[] = [
  {
    id: 'vertex',
    name: 'Vertex Group',
    sector: 'Regional Retail',
    targetNetWorth: 25000,
    rewardCash: 5000,
    rewardRP: 12,
  },
  {
    id: 'apex',
    name: 'Apex Holdings',
    sector: 'Commercial Services',
    targetNetWorth: 1500000,
    rewardCash: 250000,
    rewardRP: 30,
  },
  {
    id: 'global_corp',
    name: 'Global Corp',
    sector: 'Multinational Conglomerate',
    targetNetWorth: 120000000,
    rewardCash: 15000000,
    rewardRP: 70,
  },
  {
    id: 'titan',
    name: 'Titan Industries',
    sector: 'Aerospace & AI Hegemon',
    targetNetWorth: 15000000000,
    rewardCash: 1500000000,
    rewardRP: 160,
  },
] as const;

export const RIVAL_MAP: Record<RivalId, RivalConfig> = RIVALS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<RivalId, RivalConfig>
);

export const ACHIEVEMENTS: readonly AchievementConfig[] = [
  {
    id: 'first_dollar',
    name: 'First Venture',
    desc: 'Earn $100 all-time revenue across your empire.',
    rewardCash: 100,
    rewardRP: 2,
    category: 'Operations',
  },
  {
    id: 'click_centurion',
    name: 'Hands-On Founder',
    desc: 'Perform 100 manual empire clicks.',
    rewardCash: 250,
    rewardRP: 3,
    category: 'Operations',
  },
  {
    id: 'portfolio_builder',
    name: 'Diversified Portfolio',
    desc: 'Own 50 total business units simultaneously.',
    rewardCash: 2500,
    rewardRP: 5,
    category: 'Operations',
  },
  {
    id: 'manager_network',
    name: 'Delegation Mastery',
    desc: 'Assign 5 active Venture Managers at once.',
    rewardCash: 5000,
    rewardRP: 8,
    category: 'Operations',
  },
  {
    id: 'staff_director',
    name: 'Corporate Employer',
    desc: 'Hire 10 corporate team members across departments.',
    rewardCash: 10000,
    rewardRP: 10,
    category: 'Empire',
  },
  {
    id: 'tech_pioneer',
    name: 'R&D Pioneer',
    desc: 'Complete 3 Research technologies in a single run.',
    rewardCash: 25000,
    rewardRP: 15,
    category: 'Empire',
  },
  {
    id: 'bondholder',
    name: 'Treasury Steward',
    desc: 'Hold at least $10,000 invested in Treasury Bonds.',
    rewardCash: 2000,
    rewardRP: 6,
    category: 'Finance',
  },
  {
    id: 'debt_free_tycoon',
    name: 'Creditworthy Capitalist',
    desc: 'Borrow and repay a corporate credit facility in full.',
    rewardCash: 5000,
    rewardRP: 10,
    category: 'Finance',
  },
  {
    id: 'global_footprint',
    name: 'Multinational Operator',
    desc: 'Establish presence in at least 3 global regions.',
    rewardCash: 50000,
    rewardRP: 20,
    category: 'Expansion',
  },
  {
    id: 'rival_slayer',
    name: 'Market Consolidator',
    desc: 'Surpass 2 Rival Takeover Milestones.',
    rewardCash: 250000,
    rewardRP: 35,
    category: 'Expansion',
  },
  {
    id: 'millionaire_club',
    name: 'Seven-Figure Empire',
    desc: 'Reach $1,000,000 net worth.',
    rewardCash: 100000,
    rewardRP: 25,
    category: 'Finance',
  },
  {
    id: 'prestige_ascendant',
    name: 'Prestige Ascendant',
    desc: 'Complete at least 1 Prestige reset.',
    rewardCash: 1000,
    rewardRP: 15,
    category: 'Empire',
  },
] as const;

export const ACHIEVEMENT_MAP: Record<AchievementId, AchievementConfig> = ACHIEVEMENTS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<AchievementId, AchievementConfig>
);

export const MARKET_EVENTS: readonly MarketEventConfig[] = [
  {
    id: 'retail_boom',
    name: 'Consumer Demand Surge',
    desc: '+50% output for Retail, Hospitality, and Services ventures.',
    durationSeconds: 45,
    affectedSectors: ['Retail', 'Hospitality', 'Services'],
    sectorIncomeMultiplier: 1.5,
  },
  {
    id: 'tech_rally',
    name: 'AI & Aerospace Rally',
    desc: '+60% output for Technology & Aerospace + 1.5x RP generation.',
    durationSeconds: 45,
    affectedSectors: ['Technology', 'Aerospace'],
    sectorIncomeMultiplier: 1.6,
    researchRateMultiplier: 1.5,
  },
  {
    id: 'bull_market',
    name: 'Capital Bull Run',
    desc: '+40% Finance & Entertainment income + 1.5x Treasury bond yield.',
    durationSeconds: 45,
    affectedSectors: ['Finance', 'Entertainment'],
    sectorIncomeMultiplier: 1.4,
    treasuryMultiplier: 1.5,
  },
  {
    id: 'click_frenzy',
    name: 'Investor Roadshow',
    desc: '2.5x manual click revenue for 30 seconds.',
    durationSeconds: 30,
    affectedSectors: [],
    clickMultiplier: 2.5,
  },
  {
    id: 'efficiency_wave',
    name: 'Global Logistics Boom',
    desc: '+25% revenue across all business operations.',
    durationSeconds: 45,
    affectedSectors: [],
    globalIncomeMultiplier: 1.25,
  },
] as const;

export const MARKET_EVENT_MAP: Record<MarketEventId, MarketEventConfig> = MARKET_EVENTS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<MarketEventId, MarketEventConfig>
);

export const ASSET_CLASSES: readonly AssetClassConfig[] = [
  {
    id: 'gov_index',
    name: 'Dividend Index ETF',
    category: 'Equities',
    desc: 'Broad blue-chip dividend basket with steady quarterly cash distributions.',
    unitPrice: 2500,
    yieldRatePerSec: 0.000055,
  },
  {
    id: 'commercial_reit',
    name: 'Commercial Real Estate',
    category: 'Property',
    desc: 'Prime urban retail and corporate office towers generating recurring lease income.',
    unitPrice: 25000,
    yieldRatePerSec: 0.00006,
  },
  {
    id: 'logistics_fleet',
    name: 'Global Logistics Fleet',
    category: 'Infrastructure',
    desc: 'Automated freight vessels and regional distribution hubs across key corridors.',
    unitPrice: 250000,
    yieldRatePerSec: 0.000065,
  },
  {
    id: 'frontier_vc',
    name: 'Frontier Tech Syndicate',
    category: 'Venture Capital',
    desc: 'High-conviction equity stakes in emerging aerospace and AI infrastructure.',
    unitPrice: 2500000,
    yieldRatePerSec: 0.00007,
  },
] as const;

export const ASSET_CLASS_MAP: Record<AssetClassId, AssetClassConfig> = ASSET_CLASSES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<AssetClassId, AssetClassConfig>
);

export function checkUpgradeUnlock(state: GameState, id: UpgradeId): boolean {
  switch (id) {
    case 'clicker1':
      return true;
    case 'clicker2':
      return state.upgrades.clicker1;
    case 'multi1':
      return state.businesses.pizza.owned > 0;
    case 'multi2':
      return state.upgrades.multi1;
    case 'auto1':
      return state.businesses.movie.owned > 0;
    case 'auto2':
      return state.upgrades.auto1;
    case 'mega1':
      return state.businesses.space.owned > 0;
    default:
      return false;
  }
}

export const INTERNATIONAL_RESEARCH_NODES: readonly IntlResearchConfig[] = [
  {
    id: 'global_market_intel',
    name: 'Global Market Intelligence',
    costCash: 10000,
    costRP: 15,
    requires: [],
    minCountriesEntered: 1,
    desc: 'Deep international market intelligence improves expansion ROI and accelerates new country launches.',
    effects: ['-15% country expansion cash cost', '+15% revenue in Tier 1–2 branches'],
    branchRevenueMultiplier: 1.08,
    expansionCostDiscount: 0.15,
    tier: 1,
  },
  {
    id: 'intl_logistics',
    name: 'International Logistics',
    costCash: 50000,
    costRP: 35,
    requires: ['global_market_intel'],
    minCountriesEntered: 2,
    desc: 'Cross-border freight routing trims local operating overhead across all overseas branches.',
    effects: ['-15% branch operating costs', '+10% international branch revenue'],
    branchRevenueMultiplier: 1.1,
    operatingCostReduction: 0.15,
    tier: 2,
  },
  {
    id: 'cross_border_mgmt',
    name: 'Cross-Border Management',
    costCash: 150000,
    costRP: 55,
    requires: ['global_market_intel'],
    minCountriesEntered: 2,
    desc: 'Standardized multinational playbooks amplify local employee productivity across every branch.',
    effects: ['+25% local employee productivity', '+8% international branch revenue'],
    branchRevenueMultiplier: 1.08,
    staffProductivityBonus: 0.25,
    tier: 2,
  },
  {
    id: 'global_brand',
    name: 'Global Brand Recognition',
    costCash: 500000,
    costRP: 90,
    requires: ['intl_logistics', 'cross_border_mgmt'],
    minCountriesEntered: 4,
    desc: 'Worldwide brand equity lifts customer willingness-to-pay and expands country market share.',
    effects: ['+20% international branch revenue', '+10% market share competitiveness'],
    branchRevenueMultiplier: 1.2,
    tier: 3,
  },
  {
    id: 'intl_tax_opt',
    name: 'International Tax Optimization',
    costCash: 2000000,
    costRP: 130,
    requires: ['intl_logistics'],
    minCountriesEntered: 4,
    desc: 'Compliant cross-border treasury structuring reduces effective foreign corporate tax rates.',
    effects: ['-20% effective foreign corporate tax rate', '+5% international branch revenue'],
    branchRevenueMultiplier: 1.05,
    taxReduction: 0.2,
    tier: 3,
  },
  {
    id: 'adv_market_analytics',
    name: 'Advanced Market Analytics',
    costCash: 10000000,
    costRP: 180,
    requires: ['global_brand', 'intl_tax_opt'],
    minCountriesEntered: 6,
    desc: 'Predictive local demand modeling maximizes sector synergies and pricing efficiency worldwide.',
    effects: ['+15% international branch revenue', '+10% country sector opportunity synergy'],
    branchRevenueMultiplier: 1.15,
    synergyBonus: 0.1,
    tier: 4,
  },
] as const;

export const INTL_RESEARCH_MAP: Record<IntlResearchId, IntlResearchConfig> =
  INTERNATIONAL_RESEARCH_NODES.reduce((acc, item) => {
    acc[item.id] = item;
    return acc;
  }, {} as Record<IntlResearchId, IntlResearchConfig>);

export const COUNTRY_EVENTS: readonly CountryEventConfig[] = [
  {
    id: 'economic_boom',
    name: 'Economic Boom',
    desc: '+30% local demand across all branches in the affected country.',
    durationSeconds: 60,
    demandMultiplier: 1.3,
    operatingCostMultiplier: 1,
    taxRateDelta: 0,
    specialtySectorMultiplier: 1,
    isPositive: true,
  },
  {
    id: 'market_slowdown',
    name: 'Market Slowdown',
    desc: '-20% local consumer demand temporarily cools branch revenue.',
    durationSeconds: 45,
    demandMultiplier: 0.8,
    operatingCostMultiplier: 1,
    taxRateDelta: 0,
    specialtySectorMultiplier: 1,
    isPositive: false,
  },
  {
    id: 'tax_reform',
    name: 'Corporate Tax Reform',
    desc: '-5pp effective corporate tax rate for branches operating locally.',
    durationSeconds: 60,
    demandMultiplier: 1,
    operatingCostMultiplier: 1,
    taxRateDelta: -0.05,
    specialtySectorMultiplier: 1,
    isPositive: true,
  },
  {
    id: 'cost_surge',
    name: 'Operating Cost Surge',
    desc: '+25% local utility & lease operating cost factor temporarily.',
    durationSeconds: 45,
    demandMultiplier: 1,
    operatingCostMultiplier: 1.25,
    taxRateDelta: 0,
    specialtySectorMultiplier: 1,
    isPositive: false,
  },
  {
    id: 'demand_spike',
    name: 'Consumer Demand Spike',
    desc: '+35% surging local demand across active consumer & enterprise lines.',
    durationSeconds: 50,
    demandMultiplier: 1.35,
    operatingCostMultiplier: 1,
    taxRateDelta: 0,
    specialtySectorMultiplier: 1,
    isPositive: true,
  },
  {
    id: 'sector_wave',
    name: 'Industry Growth Wave',
    desc: '+35% specialty sector output boost for priority industries in this country.',
    durationSeconds: 55,
    demandMultiplier: 1.05,
    operatingCostMultiplier: 1,
    taxRateDelta: 0,
    specialtySectorMultiplier: 1.35,
    isPositive: true,
  },
  {
    id: 'trade_disruption',
    name: 'Regional Trade Disruption',
    desc: '-15% local demand and +15% freight operating overhead.',
    durationSeconds: 40,
    demandMultiplier: 0.85,
    operatingCostMultiplier: 1.15,
    taxRateDelta: 0,
    specialtySectorMultiplier: 1,
    isPositive: false,
  },
] as const;

export const COUNTRY_EVENT_MAP: Record<CountryEventId, CountryEventConfig> = COUNTRY_EVENTS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CountryEventId, CountryEventConfig>
);
