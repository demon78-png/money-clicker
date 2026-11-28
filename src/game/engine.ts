import {
  BUSINESSES,
  BUSINESS_MAP,
  COST_GROWTH_RATE,
  CURRENT_SAVE_VERSION,
  MANAGER_INCOME_MULTIPLIER,
  OFFLINE_CAP_SECONDS,
  OFFLINE_RATE_FACTOR,
  PRESTIGE_BONUS_PER_POINT,
  PRESTIGE_DIVISOR,
  UPGRADES,
  UPGRADE_MAP,
  checkUpgradeUnlock,
} from './data';
import type {
  BusinessId,
  BusinessState,
  GameState,
  MultiplierBreakdown,
  PrestigePreview,
  UpgradeId,
} from './types';

function createEmptyBusinesses(): Record<BusinessId, BusinessState> {
  const map = {} as Record<BusinessId, BusinessState>;
  for (const b of BUSINESSES) {
    map[b.id] = { owned: 0, level: 1 };
  }
  return map;
}

function createEmptyUpgrades(): Record<UpgradeId, boolean> {
  const map = {} as Record<UpgradeId, boolean>;
  for (const u of UPGRADES) {
    map[u.id] = false;
  }
  return map;
}

function createEmptyManagers(): Record<BusinessId, boolean> {
  const map = {} as Record<BusinessId, boolean>;
  for (const b of BUSINESSES) {
    map[b.id] = false;
  }
  return map;
}

export function createInitialGameState(now = Date.now()): GameState {
  return {
    saveVersion: CURRENT_SAVE_VERSION,
    money: 0,
    prestigePoints: 0,
    totalPrestiges: 0,
    lifetimeEarned: 0,
    lifetimeAllTimeEarned: 0,
    totalClicks: 0,
    playTimeSeconds: 0,
    lastSave: now,
    businesses: createEmptyBusinesses(),
    upgrades: createEmptyUpgrades(),
    managers: createEmptyManagers(),
    offlineEarnings: 0,
  };
}

function safeNonNegNumber(val: unknown, fallback = 0): number {
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
    return fallback;
  }
  return val;
}

export function sanitizeLoadedState(
  raw: unknown,
  now = Date.now()
): { state: GameState; offlineEarned: number; offlineSeconds: number } {
  const fresh = createInitialGameState(now);
  if (!raw || typeof raw !== 'object') {
    return { state: fresh, offlineEarned: 0, offlineSeconds: 0 };
  }

  const record = raw as Record<string, unknown>;
  const businesses = createEmptyBusinesses();
  const rawBiz = (record.businesses && typeof record.businesses === 'object'
    ? record.businesses
    : {}) as Record<string, unknown>;

  for (const b of BUSINESSES) {
    const entry = rawBiz[b.id];
    if (entry && typeof entry === 'object') {
      const e = entry as Record<string, unknown>;
      const owned = Math.floor(safeNonNegNumber(e.owned, 0));
      businesses[b.id] = {
        owned,
        level: 1 + Math.floor(owned / 10),
      };
    }
  }

  const upgrades = createEmptyUpgrades();
  const rawUpg = (record.upgrades && typeof record.upgrades === 'object'
    ? record.upgrades
    : {}) as Record<string, unknown>;
  for (const u of UPGRADES) {
    upgrades[u.id] = rawUpg[u.id] === true;
  }

  const managers = createEmptyManagers();
  const rawMgr = (record.managers && typeof record.managers === 'object'
    ? record.managers
    : {}) as Record<string, unknown>;
  for (const b of BUSINESSES) {
    managers[b.id] = businesses[b.id].owned > 0 && rawMgr[b.id] === true;
  }

  const money = safeNonNegNumber(record.money, 0);
  const prestigePoints = Math.floor(safeNonNegNumber(record.prestigePoints, 0));
  const totalPrestiges = Math.floor(safeNonNegNumber(record.totalPrestiges, 0));
  const lifetimeEarned = safeNonNegNumber(record.lifetimeEarned, money);
  const lifetimeAllTimeEarned = Math.max(
    lifetimeEarned,
    safeNonNegNumber(record.lifetimeAllTimeEarned, lifetimeEarned)
  );
  const totalClicks = Math.floor(safeNonNegNumber(record.totalClicks, 0));
  const playTimeSeconds = safeNonNegNumber(record.playTimeSeconds, 0);
  const rawLastSave =
    typeof record.lastSave === 'number' &&
    Number.isFinite(record.lastSave) &&
    record.lastSave >= 0 &&
    record.lastSave <= now
      ? record.lastSave
      : now;

  const hydrated: GameState = {
    saveVersion: CURRENT_SAVE_VERSION,
    money,
    prestigePoints,
    totalPrestiges,
    lifetimeEarned,
    lifetimeAllTimeEarned,
    totalClicks,
    playTimeSeconds,
    lastSave: now,
    businesses,
    upgrades,
    managers,
    offlineEarnings: 0,
  };

  const diffSeconds = Math.max(0, (now - rawLastSave) / 1000);
  const cappedSeconds = Math.min(diffSeconds, OFFLINE_CAP_SECONDS);
  const perSecond = calcTotalPerSecond(hydrated);
  const offlineEarned = cappedSeconds * perSecond * OFFLINE_RATE_FACTOR;

  if (offlineEarned > 0) {
    hydrated.money += offlineEarned;
    hydrated.lifetimeEarned += offlineEarned;
    hydrated.lifetimeAllTimeEarned += offlineEarned;
    hydrated.offlineEarnings = offlineEarned;
  }

  return {
    state: hydrated,
    offlineEarned,
    offlineSeconds: offlineEarned > 0 ? cappedSeconds : 0,
  };
}

export function getMultiplierBreakdown(state: GameState): MultiplierBreakdown {
  const prestigeMultiplier = 1 + state.prestigePoints * PRESTIGE_BONUS_PER_POINT;
  const upgradeMultipliers: Array<{ id: UpgradeId; name: string; factor: number }> = [];
  let totalMultiplier = prestigeMultiplier;

  for (const u of UPGRADES) {
    if (state.upgrades[u.id] && u.type !== 'click') {
      upgradeMultipliers.push({ id: u.id, name: u.name, factor: u.value });
      totalMultiplier *= u.value;
    }
  }

  return {
    prestigeMultiplier,
    upgradeMultipliers,
    totalMultiplier,
  };
}

export function getGlobalMultiplier(state: GameState): number {
  return getMultiplierBreakdown(state).totalMultiplier;
}

export function getBusinessManagerMultiplier(
  state: GameState,
  businessId: BusinessId
): number {
  const st = state.businesses[businessId];
  if (!st || st.owned <= 0) return 1;
  return state.managers[businessId] ? MANAGER_INCOME_MULTIPLIER : 1;
}

export function calcBusinessBasePerSecond(state: GameState, businessId: BusinessId): number {
  const cfg = BUSINESS_MAP[businessId];
  const st = state.businesses[businessId];
  if (!cfg || !st || st.owned <= 0) return 0;
  return st.owned * cfg.basePS * st.level * getBusinessManagerMultiplier(state, businessId);
}

export function calcBusinessPerSecond(state: GameState, businessId: BusinessId): number {
  return calcBusinessBasePerSecond(state, businessId) * getGlobalMultiplier(state);
}

export function calcTotalPerSecond(state: GameState): number {
  let baseTotal = 0;
  for (const b of BUSINESSES) {
    baseTotal += calcBusinessBasePerSecond(state, b.id);
  }
  return baseTotal * getGlobalMultiplier(state);
}

export function calcClickValue(state: GameState): number {
  let baseClick = 1;
  if (state.upgrades.clicker1) baseClick += UPGRADE_MAP.clicker1.value;
  if (state.upgrades.clicker2) baseClick += UPGRADE_MAP.clicker2.value;
  return baseClick * getGlobalMultiplier(state);
}

export function calcBusinessCost(
  businessId: BusinessId,
  currentOwned: number,
  quantity: number
): number {
  const cfg = BUSINESS_MAP[businessId];
  if (!cfg || quantity <= 0) return 0;
  let total = 0;
  for (let i = 0; i < quantity; i++) {
    total += Math.floor(cfg.baseCost * Math.pow(COST_GROWTH_RATE, currentOwned + i));
  }
  return total;
}

export function calcMaxAffordableQuantity(
  businessId: BusinessId,
  currentOwned: number,
  money: number,
  maxCap = 100
): { quantity: number; cost: number } {
  const cfg = BUSINESS_MAP[businessId];
  if (!cfg || money <= 0) return { quantity: 0, cost: 0 };

  let quantity = 0;
  let totalCost = 0;
  while (quantity < maxCap) {
    const nextCost = Math.floor(
      cfg.baseCost * Math.pow(COST_GROWTH_RATE, currentOwned + quantity)
    );
    if (totalCost + nextCost > money) break;
    totalCost += nextCost;
    quantity++;
  }

  return { quantity, cost: totalCost };
}

export function isBusinessUnlocked(state: GameState, businessId: BusinessId): boolean {
  if (businessId === 'lemonade') return true;
  const st = state.businesses[businessId];
  if (st && st.owned > 0) return true;
  const cfg = BUSINESS_MAP[businessId];
  if (!cfg) return false;
  return state.money >= cfg.baseCost || state.lifetimeEarned >= cfg.baseCost;
}

export function isUpgradeUnlocked(state: GameState, upgradeId: UpgradeId): boolean {
  return checkUpgradeUnlock(state, upgradeId);
}

export function applyClick(state: GameState): { state: GameState; earned: number } {
  const earned = calcClickValue(state);
  return {
    earned,
    state: {
      ...state,
      money: state.money + earned,
      lifetimeEarned: state.lifetimeEarned + earned,
      lifetimeAllTimeEarned: state.lifetimeAllTimeEarned + earned,
      totalClicks: state.totalClicks + 1,
    },
  };
}

export function buyBusiness(
  state: GameState,
  businessId: BusinessId,
  quantity: number
): { state: GameState; bought: number; cost: number } | null {
  if (quantity <= 0) return null;
  if (!isBusinessUnlocked(state, businessId)) return null;

  const current = state.businesses[businessId];
  if (!current) return null;

  const cost = calcBusinessCost(businessId, current.owned, quantity);
  if (state.money < cost) return null;

  const nextOwned = current.owned + quantity;
  const nextLevel = 1 + Math.floor(nextOwned / 10);

  return {
    bought: quantity,
    cost,
    state: {
      ...state,
      money: state.money - cost,
      businesses: {
        ...state.businesses,
        [businessId]: {
          owned: nextOwned,
          level: nextLevel,
        },
      },
    },
  };
}

export function buyUpgrade(state: GameState, upgradeId: UpgradeId): GameState | null {
  const cfg = UPGRADE_MAP[upgradeId];
  if (!cfg) return null;
  if (state.upgrades[upgradeId]) return null;
  if (!isUpgradeUnlocked(state, upgradeId)) return null;
  if (state.money < cfg.cost) return null;

  return {
    ...state,
    money: state.money - cfg.cost,
    upgrades: {
      ...state.upgrades,
      [upgradeId]: true,
    },
  };
}

export function toggleManager(state: GameState, businessId: BusinessId): GameState | null {
  const current = state.businesses[businessId];
  if (!current || current.owned <= 0) return null;

  return {
    ...state,
    managers: {
      ...state.managers,
      [businessId]: !state.managers[businessId],
    },
  };
}

export function tickGame(state: GameState, dtSeconds: number): GameState {
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return state;
  const clampedDt = Math.min(dtSeconds, 60);
  const earned = calcTotalPerSecond(state) * clampedDt;

  return {
    ...state,
    money: state.money + earned,
    lifetimeEarned: state.lifetimeEarned + earned,
    lifetimeAllTimeEarned: state.lifetimeAllTimeEarned + earned,
    playTimeSeconds: state.playTimeSeconds + clampedDt,
  };
}

export function previewPrestige(state: GameState): PrestigePreview {
  const earnedRatio = Math.max(0, state.lifetimeEarned) / PRESTIGE_DIVISOR;
  const gainablePoints = Math.floor(Math.sqrt(earnedRatio));
  const currentPoints = state.prestigePoints;
  const projectedTotalPoints = currentPoints + gainablePoints;
  const nextPointIndex = gainablePoints + 1;
  const nextPointLifetimeRequired = nextPointIndex * nextPointIndex * PRESTIGE_DIVISOR;
  const prevThreshold = gainablePoints * gainablePoints * PRESTIGE_DIVISOR;
  const span = Math.max(1, nextPointLifetimeRequired - prevThreshold);
  const progressToNextPoint = Math.min(
    1,
    Math.max(0, (state.lifetimeEarned - prevThreshold) / span)
  );

  return {
    currentPoints,
    gainablePoints,
    projectedTotalPoints,
    currentMultiplier: 1 + currentPoints * PRESTIGE_BONUS_PER_POINT,
    projectedMultiplier: 1 + projectedTotalPoints * PRESTIGE_BONUS_PER_POINT,
    nextPointLifetimeRequired,
    progressToNextPoint,
    canPrestige: gainablePoints > 0,
  };
}

export function performPrestige(
  state: GameState,
  now = Date.now()
): { state: GameState; gained: number } | null {
  const preview = previewPrestige(state);
  if (!preview.canPrestige) return null;

  return {
    gained: preview.gainablePoints,
    state: {
      saveVersion: CURRENT_SAVE_VERSION,
      money: 0,
      prestigePoints: preview.projectedTotalPoints,
      totalPrestiges: state.totalPrestiges + 1,
      lifetimeEarned: 0,
      lifetimeAllTimeEarned: state.lifetimeAllTimeEarned,
      totalClicks: state.totalClicks,
      playTimeSeconds: state.playTimeSeconds,
      lastSave: now,
      businesses: createEmptyBusinesses(),
      upgrades: createEmptyUpgrades(),
      managers: createEmptyManagers(),
      offlineEarnings: 0,
    },
  };
}

export function formatMoney(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '$0';
  if (n < 1) return '$' + n.toFixed(2);
  if (n < 1000) return '$' + Math.floor(n).toString();
  const tiers = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc'];
  let val = n;
  let i = 0;
  while (val >= 1000 && i < tiers.length - 1) {
    val /= 1000;
    i++;
  }
  const decimals = val < 10 ? 2 : val < 100 ? 1 : 0;
  return '$' + val.toFixed(decimals) + tiers[i];
}

export function formatRate(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '$0/s';
  if (n < 10) return '$' + n.toFixed(2) + '/s';
  return formatMoney(n) + '/s';
}

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}
