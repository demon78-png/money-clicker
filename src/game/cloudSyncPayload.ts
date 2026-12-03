import { BUSINESSES } from './data';
import { calcEmpireLevel, calcNetWorth, sanitizeLoadedState } from './engine';
import type { GameState } from './types';

export interface CloudEmpireSummary {
  money: number;
  netWorth: number;
  prestigePoints: number;
  empireLevel: number;
  playTimeSeconds: number;
  countriesEntered: number;
  branchesCount: number;
  lastSavedAt: number;
}

export interface EmpireSaveDocumentData {
  ownerId: string;
  saveVersion: number;
  money: number;
  prestigePoints: number;
  empireLevel: number;
  netWorth: number;
  playTimeSeconds: number;
  gameState: GameState;
}

export const ALLOWED_GAME_STATE_KEYS = [
  'saveVersion',
  'money',
  'prestigePoints',
  'totalPrestiges',
  'lifetimeEarned',
  'lifetimeAllTimeEarned',
  'totalClicks',
  'playTimeSeconds',
  'lastSave',
  'businesses',
  'upgrades',
  'managers',
  'offlineEarnings',
  'researchPoints',
  'staff',
  'research',
  'regions',
  'treasuryInvested',
  'rivalsDefeated',
  'loanPrincipal',
  'totalLoansRepaid',
  'achievements',
  'rivalsAcquired',
  'activeEvent',
  'eventCooldownSeconds',
  'businessModernization',
  'assetPortfolio',
  'settings',
  'aiCompetition',
  'globalExpansion',
] as const;

export const ALLOWED_EMPIRE_TOP_KEYS = [
  'ownerId',
  'saveVersion',
  'money',
  'prestigePoints',
  'empireLevel',
  'netWorth',
  'playTimeSeconds',
  'gameState',
  'createdAt',
  'updatedAt',
] as const;

export const ALLOWED_EMPIRE_UPDATE_KEYS = [
  'saveVersion',
  'money',
  'prestigePoints',
  'empireLevel',
  'netWorth',
  'playTimeSeconds',
  'gameState',
  'updatedAt',
] as const;

function sanitizeForFirestoreValue(val: unknown): unknown {
  if (val === null || typeof val === 'boolean' || typeof val === 'string') {
    return val;
  }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return 0;
    return val < 0 ? 0 : val;
  }
  if (Array.isArray(val)) {
    return val
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestoreValue(item));
  }
  if (typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v === undefined) continue;
      out[k] = sanitizeForFirestoreValue(v);
    }
    return out;
  }
  return null;
}

export function prepareSanitizedGameStateForCloud(
  state: GameState,
  now = Date.now()
): GameState {
  const sanitized = sanitizeLoadedState(state, now).state;
  const boundedGlobal = {
    ...sanitized.globalExpansion,
    investmentHistory: (sanitized.globalExpansion.investmentHistory ?? []).slice(0, 50),
    intlHistory: (sanitized.globalExpansion.intlHistory ?? []).slice(-60),
    activeCountryEvents: (sanitized.globalExpansion.activeCountryEvents ?? []).slice(0, 10),
    branches: (sanitized.globalExpansion.branches ?? []).slice(0, 120),
  };

  const withTimestamp: GameState = {
    ...sanitized,
    lastSave: now,
    globalExpansion: boundedGlobal,
  };

  // Pick only exact GameState keys and strip any undefined fields cleanly for Firestore maps
  const exactMap: Record<string, unknown> = {};
  for (const key of ALLOWED_GAME_STATE_KEYS) {
    exactMap[key] = sanitizeForFirestoreValue(
      withTimestamp[key as keyof GameState]
    );
  }
  return exactMap as unknown as GameState;
}

export function buildEmpireSavePayload(
  uid: string,
  state: GameState,
  now = Date.now()
): EmpireSaveDocumentData {
  const cleanGameState = prepareSanitizedGameStateForCloud(state, now);
  const level = Math.max(1, Math.min(1000, Math.floor(calcEmpireLevel(cleanGameState).level)));
  const netWorth = Math.max(0, calcNetWorth(cleanGameState));
  const money = Math.max(0, cleanGameState.money);
  const prestigePoints = Math.max(0, Math.floor(cleanGameState.prestigePoints));
  const playTimeSeconds = Math.max(0, cleanGameState.playTimeSeconds);
  const saveVersion = Math.max(1, Math.min(20, Math.floor(cleanGameState.saveVersion)));

  return {
    ownerId: uid,
    saveVersion,
    money: Number.isFinite(money) ? money : 0,
    prestigePoints,
    empireLevel: level,
    netWorth: Number.isFinite(netWorth) ? netWorth : 0,
    playTimeSeconds: Number.isFinite(playTimeSeconds) ? playTimeSeconds : 0,
    gameState: cleanGameState,
  };
}

export function summarizeEmpireState(state: GameState, lastSavedAt = state.lastSave): CloudEmpireSummary {
  const countriesEntered = Object.values(state.globalExpansion?.countries ?? {}).filter(
    (c) => c?.entered
  ).length;
  const branchesCount = state.globalExpansion?.branches?.length ?? 0;

  return {
    money: state.money,
    netWorth: calcNetWorth(state),
    prestigePoints: state.prestigePoints,
    empireLevel: calcEmpireLevel(state).level,
    playTimeSeconds: state.playTimeSeconds,
    countriesEntered,
    branchesCount,
    lastSavedAt,
  };
}

export function isFreshLocalEmpire(state: GameState): boolean {
  if (state.totalClicks > 0 || state.lifetimeAllTimeEarned > 0 || state.money > 0 || state.prestigePoints > 0) {
    return false;
  }
  const hasAnyBusiness = BUSINESSES.some((b) => (state.businesses[b.id]?.owned ?? 0) > 0);
  const hasAnyCountry = Object.values(state.globalExpansion?.countries ?? {}).some((c) => c?.entered);
  return !hasAnyBusiness && !hasAnyCountry;
}

export type CloudSignInDecision =
  | { action: 'ready_empty' }
  | { action: 'upload_local' }
  | {
      action: 'load_cloud';
      hydratedState: GameState;
      offlineEarned: number;
      offlineSeconds: number;
    }
  | {
      action: 'prompt_conflict';
      hydratedCloudState: GameState;
      offlineEarned: number;
      offlineSeconds: number;
      localSummary: CloudEmpireSummary;
      cloudSummary: CloudEmpireSummary;
    };

export function decideCloudSignInAction(
  localState: GameState,
  rawCloudGameState: unknown | null,
  cloudUpdatedAtMs: number | null,
  now = Date.now()
): CloudSignInDecision {
  const localFresh = isFreshLocalEmpire(localState);

  if (!rawCloudGameState || typeof rawCloudGameState !== 'object') {
    return localFresh ? { action: 'ready_empty' } : { action: 'upload_local' };
  }

  const hydrated = sanitizeLoadedState(rawCloudGameState, now);

  if (localFresh) {
    return {
      action: 'load_cloud',
      hydratedState: hydrated.state,
      offlineEarned: hydrated.offlineEarned,
      offlineSeconds: hydrated.offlineSeconds,
    };
  }

  const cloudSummary = summarizeEmpireState(
    hydrated.state,
    cloudUpdatedAtMs ?? hydrated.state.lastSave ?? now
  );
  const localSummary = summarizeEmpireState(localState, localState.lastSave || now);

  // If local and cloud are effectively the same save (within 2s and negligible lifetime difference), load cloud seamlessly
  const timeDiff = Math.abs((localState.lastSave || 0) - (hydrated.state.lastSave || 0));
  const lifetimeDiff = Math.abs(
    localState.lifetimeAllTimeEarned - hydrated.state.lifetimeAllTimeEarned
  );
  if (timeDiff <= 2500 && lifetimeDiff <= 1) {
    return {
      action: 'load_cloud',
      hydratedState: hydrated.state,
      offlineEarned: hydrated.offlineEarned,
      offlineSeconds: hydrated.offlineSeconds,
    };
  }

  return {
    action: 'prompt_conflict',
    hydratedCloudState: hydrated.state,
    offlineEarned: hydrated.offlineEarned,
    offlineSeconds: hydrated.offlineSeconds,
    localSummary,
    cloudSummary,
  };
}
