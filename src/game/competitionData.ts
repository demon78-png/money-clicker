import type {
  AIDifficulty,
  AIPersonality,
  CompetitorConfig,
  CompetitorId,
  DifficultyConfig,
  PersonalityConfig,
} from './types';

export const MAX_ACTIVITY_FEED_ENTRIES = 40;
export const MAX_ACQUISITION_HISTORY_ENTRIES = 30;
export const MAX_EXPANSION_HISTORY_ENTRIES = 20;
export const MAX_PRICE_HISTORY_ENTRIES = 12;

// Dynamic pricing bounds & anti-oscillation guardrails
export const MIN_PRICE_MULTIPLIER = 0.65;
export const MAX_PRICE_MULTIPLIER = 1.65;
export const MAX_PRICE_STEP_DELTA = 0.1;
export const PRICE_CHANGE_COOLDOWN_SECONDS = 30;
export const PRICE_DEMAND_ELASTICITY = 0.65;

// AI operating expenses (payroll & maintenance) so rivals obey real P&L constraints
export const RIVAL_STAFF_UPKEEP_PER_SEC = {
  workers: 0.18,
  researchers: 0.45,
  executives: 1.1,
} as const;
export const RIVAL_UNIT_MAINTENANCE_RATIO = 0.12; // 12% of basePS operating overhead

export const AI_DIFFICULTIES: readonly DifficultyConfig[] = [
  {
    id: 'beginner',
    label: 'Beginner',
    decisionIntervalSeconds: 18,
    planningHorizonFactor: 0.55,
    expansionPace: 0.3,
    riskTolerance: 0.15,
    decisionNoise: 12,
    description:
      'Slow 18s decision cadence, short planning horizon, and conservative capital pace with higher strategic noise. Fair economy rules apply.',
  },
  {
    id: 'easy',
    label: 'Easy',
    decisionIntervalSeconds: 12,
    planningHorizonFactor: 0.7,
    expansionPace: 0.4,
    riskTolerance: 0.25,
    decisionNoise: 7,
    description:
      '12s decision cadence with moderate lookahead and cautious expansion. No hidden revenue bonuses.',
  },
  {
    id: 'normal',
    label: 'Normal',
    decisionIntervalSeconds: 7,
    planningHorizonFactor: 0.85,
    expansionPace: 0.52,
    riskTolerance: 0.4,
    decisionNoise: 3.5,
    description:
      'Balanced 7s cadence, solid ROI forecasting, active pricing adjustments, and responsive sector competition.',
  },
  {
    id: 'hard',
    label: 'Hard',
    decisionIntervalSeconds: 4.5,
    planningHorizonFactor: 0.95,
    expansionPace: 0.62,
    riskTolerance: 0.52,
    decisionNoise: 1.5,
    description:
      'Rapid 4.5s cadence, disciplined ROI & research prioritization, opportunistic pricing, and proactive acquisitions.',
  },
  {
    id: 'expert',
    label: 'Expert',
    decisionIntervalSeconds: 3,
    planningHorizonFactor: 1.0,
    expansionPace: 0.72,
    riskTolerance: 0.65,
    decisionNoise: 0.4,
    description:
      'Sharp 3s cadence, full-horizon capital efficiency, agile market-event reactions, and ruthless share defense. Strictly fair costs and funds.',
  },
] as const;

export const AI_DIFFICULTY_MAP: Record<AIDifficulty, DifficultyConfig> = AI_DIFFICULTIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<AIDifficulty, DifficultyConfig>
);

export const AI_PERSONALITIES: readonly PersonalityConfig[] = [
  {
    id: 'aggressive_expander',
    label: 'Aggressive Expander',
    summary:
      'Prioritizes rapid unit growth, high expansion pace, competitive undercutting, and regional market share capture over cash reserves.',
    reserveRatio: 0.08,
    expansionWeight: 1.35,
    researchWeight: 0.85,
    regionWeight: 1.2,
    pricingWeight: 1.15,
    acquisitionWeight: 1.3,
  },
  {
    id: 'conservative_investor',
    label: 'Conservative Investor',
    summary:
      'Maintains deep cash and Treasury reserves, pays down debt aggressively, and selects only low-risk, high-stability ventures.',
    reserveRatio: 0.35,
    expansionWeight: 0.8,
    researchWeight: 0.95,
    regionWeight: 0.85,
    pricingWeight: 0.85,
    acquisitionWeight: 0.7,
  },
  {
    id: 'technology_leader',
    label: 'Technology Leader',
    summary:
      'Heavy R&D focus: prioritizes hiring researchers, unlocking automation & quant technologies, and modernizing existing ventures.',
    reserveRatio: 0.16,
    expansionWeight: 0.95,
    researchWeight: 1.45,
    regionWeight: 1.0,
    pricingWeight: 1.0,
    acquisitionWeight: 0.95,
  },
  {
    id: 'market_dominator',
    label: 'Market Dominator',
    summary:
      'Concentrates capital in core sectors, adjusts pricing tactically to squeeze rival margins, and defends #1 sector leadership.',
    reserveRatio: 0.14,
    expansionWeight: 1.2,
    researchWeight: 1.05,
    regionWeight: 0.95,
    pricingWeight: 1.4,
    acquisitionWeight: 1.35,
  },
  {
    id: 'diversified_conglomerate',
    label: 'Diversified Conglomerate',
    summary:
      'Spreads capital across multiple industries and international regions simultaneously to build resilient, multi-market cash flows.',
    reserveRatio: 0.18,
    expansionWeight: 1.1,
    researchWeight: 1.1,
    regionWeight: 1.4,
    pricingWeight: 1.0,
    acquisitionWeight: 1.15,
  },
] as const;

export const AI_PERSONALITY_MAP: Record<AIPersonality, PersonalityConfig> = AI_PERSONALITIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<AIPersonality, PersonalityConfig>
);

export const COMPETITORS: readonly CompetitorConfig[] = [
  {
    id: 'vertex',
    name: 'Vertex Group',
    description:
      'Lean regional retail & local services operator pushing aggressive unit volume across neighborhoods.',
    ceoName: 'Elena Vance',
    ceoTitle: 'Founder & CEO',
    monogram: 'VG',
    accentColor: '#F59E0B',
    personality: 'aggressive_expander',
    startingCapital: 600,
    focusSectors: ['Retail', 'Media', 'Services'],
    preferredRegions: ['north_america', 'europe'],
    staggerOffsetSeconds: 2.5,
  },
  {
    id: 'meridian',
    name: 'Meridian Capital',
    description:
      'Disciplined value holding company balancing steady cash reserves, treasury bonds, and low-leverage yield.',
    ceoName: 'Arthur Sterling',
    ceoTitle: 'Managing Partner',
    monogram: 'MC',
    accentColor: '#10B981',
    personality: 'conservative_investor',
    startingCapital: 1200,
    focusSectors: ['Retail', 'Hospitality', 'Finance'],
    preferredRegions: ['north_america', 'europe'],
    staggerOffsetSeconds: 3.1,
  },
  {
    id: 'apex',
    name: 'Apex Holdings',
    description:
      'Automation-driven enterprise investing heavily in R&D laboratories, staff training, and modernized facilities.',
    ceoName: 'Dr. Kenji Sato',
    ceoTitle: 'Chief Innovation Officer',
    monogram: 'AH',
    accentColor: '#38BDF8',
    personality: 'technology_leader',
    startingCapital: 2400,
    focusSectors: ['Services', 'Entertainment', 'Technology'],
    preferredRegions: ['north_america', 'asia_pacific', 'europe'],
    staggerOffsetSeconds: 3.7,
  },
  {
    id: 'global_corp',
    name: 'Global Corp',
    description:
      'Multinational conglomerate establishing early footholds across all continents and balanced industry verticals.',
    ceoName: 'Sofia Al-Mansoor',
    ceoTitle: 'Executive Chair',
    monogram: 'GC',
    accentColor: '#A855F7',
    personality: 'diversified_conglomerate',
    startingCapital: 4200,
    focusSectors: ['Hospitality', 'Wellness', 'Finance', 'Entertainment'],
    preferredRegions: ['north_america', 'europe', 'asia_pacific', 'middle_east_africa'],
    staggerOffsetSeconds: 4.3,
  },
  {
    id: 'titan',
    name: 'Titan Industries',
    description:
      'High-conviction market power focused on vertical dominance, tactical pricing, and strategic acquisitions.',
    ceoName: 'Marcus Thorne',
    ceoTitle: 'Chief Executive',
    monogram: 'TI',
    accentColor: '#F43F5E',
    personality: 'market_dominator',
    startingCapital: 7500,
    focusSectors: ['Finance', 'Aerospace', 'Technology', 'Wellness'],
    preferredRegions: ['north_america', 'asia_pacific', 'oceania'],
    staggerOffsetSeconds: 4.9,
  },
] as const;

export const COMPETITOR_MAP: Record<CompetitorId, CompetitorConfig> = COMPETITORS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CompetitorId, CompetitorConfig>
);
