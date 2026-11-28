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

export type NavTab = 'dashboard' | 'businesses' | 'upgrades' | 'stats';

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
}

export interface MultiplierBreakdown {
  prestigeMultiplier: number;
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
