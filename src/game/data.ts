import type { BusinessConfig, BusinessId, GameState, UpgradeConfig, UpgradeId } from './types';

export const SAVE_STORAGE_KEY = 'bizempire_v1';
export const SAVE_BACKUP_KEY = 'bizempire_v1_backup';
export const SAVE_OFFLINE_CHECKPOINT_KEY = 'bizempire_v1_offline_checkpoint';
export const CURRENT_SAVE_VERSION = 2;
export const SUPPORTED_SAVE_VERSIONS: readonly number[] = [1, 2];
export const COST_GROWTH_RATE = 1.15;
export const MANAGER_INCOME_MULTIPLIER = 1.25;
export const MANAGER_BONUS_PERCENT = 25;
export const OFFLINE_CAP_SECONDS = 8 * 3600;
export const OFFLINE_RATE_FACTOR = 0.5;
export const PRESTIGE_DIVISOR = 1e12;
export const PRESTIGE_BONUS_PER_POINT = 0.25;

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
