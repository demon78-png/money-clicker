import { AI_DIFFICULTY_MAP } from './competitionData';
import {
  advanceOfflineAICompetition,
  sanitizeAICompetitionState,
} from './competitionEngine';
import {
  ACHIEVEMENTS,
  ASSET_CLASSES,
  BUSINESSES,
  BUSINESS_MAP,
  COUNTRY_EVENT_MAP,
  CURRENT_SAVE_VERSION,
  INTL_RESEARCH_MAP,
  LOAN_INTEREST_RATE,
  MARKET_EVENT_COOLDOWN_SECONDS,
  MARKET_EVENT_MAP,
  MAX_BRANCH_OPERATING_LEVEL,
  MAX_BUSINESS_MODERNIZATION_TIER,
  MAX_COUNTRY_BRANCH_LEVEL,
  MAX_STAFF_TRAINING_LEVEL,
  OFFLINE_CAP_SECONDS,
  REGIONS,
  RESEARCH_NODES,
  RIVALS,
  SAVE_BACKUP_KEY,
  SAVE_OFFLINE_CHECKPOINT_KEY,
  SAVE_STORAGE_KEY,
  STAFF_ROLE_MAP,
  SUPPORTED_SAVE_VERSIONS,
  UPGRADES,
} from './data';
import { MAX_SAFE_FINITE_MONEY } from './economyMath';
import {
  calcOfflineProgressTotals,
  calcResearchPerSecond,
  calcTotalPerSecond,
  createEmptyAchievements,
  createEmptyAssetPortfolio,
  createEmptyModernization,
  createEmptyRivals,
  createInitialGameState,
  getOfflineRateFactor,
} from './engine';
import { COUNTRY_MARKET_MAP } from './globalData';
import { sanitizeGlobalExpansionState } from './globalEngine';
import type {
  ActiveMarketEvent,
  BusinessId,
  BusinessState,
  GameSettings,
  GameState,
  MarketEventId,
  RegionId,
  ResearchId,
  SaveLoadResult,
  StaffState,
  StorageLike,
  UpgradeId,
} from './types';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidNonNegNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function safeOptionalNonNegNumber(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return fallback;
  }
  return value;
}

function readOfflineCheckpoint(storage: StorageLike, now: number): number {
  try {
    const raw = storage.getItem(SAVE_OFFLINE_CHECKPOINT_KEY);
    if (!raw) return 0;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return 0;
    }
    return parsed > now ? now : parsed;
  } catch {
    return 0;
  }
}

function writeOfflineCheckpoint(storage: StorageLike, claimedAt: number, now: number): void {
  try {
    const existing = readOfflineCheckpoint(storage, now);
    const next = Math.max(existing, Math.min(claimedAt, now));
    if (Number.isFinite(next) && next >= 0) {
      storage.setItem(SAVE_OFFLINE_CHECKPOINT_KEY, String(next));
    }
  } catch {
    // Ignore storage checkpoint write failure
  }
}

export type SaveParseResult =
  | {
      ok: true;
      sourceVersion: number;
      state: GameState;
      offlineEarned: number;
      offlineSeconds: number;
    }
  | {
      ok: false;
      reason: 'corrupt_json' | 'invalid_shape' | 'unsupported_version' | 'corrupt_fields';
    };

export function parseAndValidateSave(
  rawJson: string,
  now = Date.now(),
  minClaimTimestamp = 0
): SaveParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, reason: 'corrupt_json' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, reason: 'invalid_shape' };
  }

  let sourceVersion = 1;
  if (parsed.saveVersion !== undefined) {
    if (
      typeof parsed.saveVersion !== 'number' ||
      !Number.isInteger(parsed.saveVersion) ||
      !SUPPORTED_SAVE_VERSIONS.includes(parsed.saveVersion)
    ) {
      return { ok: false, reason: 'unsupported_version' };
    }
    sourceVersion = parsed.saveVersion;
  } else {
    const hasCoreSignature =
      'money' in parsed ||
      'businesses' in parsed ||
      'prestigePoints' in parsed ||
      'lifetimeEarned' in parsed;
    if (!hasCoreSignature) {
      return { ok: false, reason: 'invalid_shape' };
    }
  }

  if (parsed.money !== undefined && !isValidNonNegNumber(parsed.money)) {
    return { ok: false, reason: 'corrupt_fields' };
  }
  if (parsed.prestigePoints !== undefined && !isValidNonNegNumber(parsed.prestigePoints)) {
    return { ok: false, reason: 'corrupt_fields' };
  }
  if (parsed.lifetimeEarned !== undefined && !isValidNonNegNumber(parsed.lifetimeEarned)) {
    return { ok: false, reason: 'corrupt_fields' };
  }
  if (parsed.businesses !== undefined && !isPlainObject(parsed.businesses)) {
    return { ok: false, reason: 'corrupt_fields' };
  }
  if (parsed.upgrades !== undefined && !isPlainObject(parsed.upgrades)) {
    return { ok: false, reason: 'corrupt_fields' };
  }
  if (parsed.managers !== undefined && !isPlainObject(parsed.managers)) {
    return { ok: false, reason: 'corrupt_fields' };
  }
  if (parsed.researchPoints !== undefined && !isValidNonNegNumber(parsed.researchPoints)) {
    return { ok: false, reason: 'corrupt_fields' };
  }
  if (parsed.treasuryInvested !== undefined && !isValidNonNegNumber(parsed.treasuryInvested)) {
    return { ok: false, reason: 'corrupt_fields' };
  }
  if (parsed.staff !== undefined && !isPlainObject(parsed.staff)) {
    return { ok: false, reason: 'corrupt_fields' };
  }
  if (parsed.research !== undefined && !isPlainObject(parsed.research)) {
    return { ok: false, reason: 'corrupt_fields' };
  }
  if (parsed.regions !== undefined && !isPlainObject(parsed.regions)) {
    return { ok: false, reason: 'corrupt_fields' };
  }
  if (parsed.rivalsDefeated !== undefined && !isPlainObject(parsed.rivalsDefeated)) {
    return { ok: false, reason: 'corrupt_fields' };
  }
  if (parsed.loanPrincipal !== undefined && !isValidNonNegNumber(parsed.loanPrincipal)) {
    return { ok: false, reason: 'corrupt_fields' };
  }
  if (parsed.totalLoansRepaid !== undefined && !isValidNonNegNumber(parsed.totalLoansRepaid)) {
    return { ok: false, reason: 'corrupt_fields' };
  }
  if (parsed.achievements !== undefined && !isPlainObject(parsed.achievements)) {
    return { ok: false, reason: 'corrupt_fields' };
  }
  if (parsed.rivalsAcquired !== undefined && !isPlainObject(parsed.rivalsAcquired)) {
    return { ok: false, reason: 'corrupt_fields' };
  }
  if (
    parsed.eventCooldownSeconds !== undefined &&
    !isValidNonNegNumber(parsed.eventCooldownSeconds)
  ) {
    return { ok: false, reason: 'corrupt_fields' };
  }
  if (parsed.activeEvent !== undefined && parsed.activeEvent !== null) {
    if (!isPlainObject(parsed.activeEvent)) {
      return { ok: false, reason: 'corrupt_fields' };
    }
    const evId = parsed.activeEvent.id;
    const rem = parsed.activeEvent.remainingSeconds;
    if (
      typeof evId !== 'string' ||
      !(evId in MARKET_EVENT_MAP) ||
      typeof rem !== 'number' ||
      !Number.isFinite(rem) ||
      rem < 0
    ) {
      return { ok: false, reason: 'corrupt_fields' };
    }
  }
  if (parsed.businessModernization !== undefined) {
    if (!isPlainObject(parsed.businessModernization)) {
      return { ok: false, reason: 'corrupt_fields' };
    }
    for (const b of BUSINESSES) {
      const val = parsed.businessModernization[b.id];
      if (val !== undefined && (!isValidNonNegNumber(val) || val > MAX_BUSINESS_MODERNIZATION_TIER)) {
        return { ok: false, reason: 'corrupt_fields' };
      }
    }
  }
  if (parsed.assetPortfolio !== undefined) {
    if (!isPlainObject(parsed.assetPortfolio)) {
      return { ok: false, reason: 'corrupt_fields' };
    }
    for (const asset of ASSET_CLASSES) {
      const val = parsed.assetPortfolio[asset.id];
      if (val !== undefined && !isValidNonNegNumber(val)) {
        return { ok: false, reason: 'corrupt_fields' };
      }
    }
  }
  if (parsed.settings !== undefined) {
    if (!isPlainObject(parsed.settings)) {
      return { ok: false, reason: 'corrupt_fields' };
    }
    for (const key of ['soundMuted', 'showParticles', 'confirmPrestige'] as const) {
      if (parsed.settings[key] !== undefined && typeof parsed.settings[key] !== 'boolean') {
        return { ok: false, reason: 'corrupt_fields' };
      }
    }
  }
  if (parsed.aiCompetition !== undefined) {
    if (!isPlainObject(parsed.aiCompetition)) {
      return { ok: false, reason: 'corrupt_fields' };
    }
    const rawAi = parsed.aiCompetition;
    if (
      rawAi.difficulty !== undefined &&
      (typeof rawAi.difficulty !== 'string' || !(rawAi.difficulty in AI_DIFFICULTY_MAP))
    ) {
      return { ok: false, reason: 'corrupt_fields' };
    }
    if (rawAi.simClockSeconds !== undefined && !isValidNonNegNumber(rawAi.simClockSeconds)) {
      return { ok: false, reason: 'corrupt_fields' };
    }
    if (rawAi.playerReputation !== undefined && !isValidNonNegNumber(rawAi.playerReputation)) {
      return { ok: false, reason: 'corrupt_fields' };
    }
    if (rawAi.competitors !== undefined && !isPlainObject(rawAi.competitors)) {
      return { ok: false, reason: 'corrupt_fields' };
    }
    if (rawAi.playerPrices !== undefined && !isPlainObject(rawAi.playerPrices)) {
      return { ok: false, reason: 'corrupt_fields' };
    }
    if (rawAi.activityFeed !== undefined && !Array.isArray(rawAi.activityFeed)) {
      return { ok: false, reason: 'corrupt_fields' };
    }
    if (rawAi.acquisitionHistory !== undefined && !Array.isArray(rawAi.acquisitionHistory)) {
      return { ok: false, reason: 'corrupt_fields' };
    }
  }
  if (parsed.globalExpansion !== undefined) {
    if (!isPlainObject(parsed.globalExpansion)) {
      return { ok: false, reason: 'corrupt_fields' };
    }
    const rawGlobal = parsed.globalExpansion;
    const isLegacyV7Shape =
      rawGlobal.countries === undefined &&
      rawGlobal.branches !== undefined &&
      isPlainObject(rawGlobal.branches);

    if (isLegacyV7Shape) {
      for (const [countryKey, branchVal] of Object.entries(
        rawGlobal.branches as Record<string, unknown>
      )) {
        if (!(countryKey in COUNTRY_MARKET_MAP) || !isPlainObject(branchVal)) {
          return { ok: false, reason: 'corrupt_fields' };
        }
        if (branchVal.opened !== undefined && typeof branchVal.opened !== 'boolean') {
          return { ok: false, reason: 'corrupt_fields' };
        }
        if (
          branchVal.level !== undefined &&
          (!isValidNonNegNumber(branchVal.level) || branchVal.level > MAX_COUNTRY_BRANCH_LEVEL)
        ) {
          return { ok: false, reason: 'corrupt_fields' };
        }
        if (
          branchVal.opened === false &&
          typeof branchVal.level === 'number' &&
          branchVal.level > 0
        ) {
          return { ok: false, reason: 'corrupt_fields' };
        }
        if (
          branchVal.assignedBusinessId !== undefined &&
          branchVal.assignedBusinessId !== null &&
          (typeof branchVal.assignedBusinessId !== 'string' ||
            !(branchVal.assignedBusinessId in BUSINESS_MAP))
        ) {
          return { ok: false, reason: 'corrupt_fields' };
        }
      }
    } else {
      if (rawGlobal.countries !== undefined) {
        if (!isPlainObject(rawGlobal.countries)) {
          return { ok: false, reason: 'corrupt_fields' };
        }
        for (const [countryKey, cVal] of Object.entries(rawGlobal.countries)) {
          if (!(countryKey in COUNTRY_MARKET_MAP) || !isPlainObject(cVal)) {
            return { ok: false, reason: 'corrupt_fields' };
          }
          if (cVal.entered !== undefined && typeof cVal.entered !== 'boolean') {
            return { ok: false, reason: 'corrupt_fields' };
          }
          if (cVal.enteredAt !== undefined && !isValidNonNegNumber(cVal.enteredAt)) {
            return { ok: false, reason: 'corrupt_fields' };
          }
          if (cVal.investedCash !== undefined && !isValidNonNegNumber(cVal.investedCash)) {
            return { ok: false, reason: 'corrupt_fields' };
          }
          if (cVal.investedRP !== undefined && !isValidNonNegNumber(cVal.investedRP)) {
            return { ok: false, reason: 'corrupt_fields' };
          }
          if (cVal.localStaff !== undefined) {
            if (!isPlainObject(cVal.localStaff)) {
              return { ok: false, reason: 'corrupt_fields' };
            }
            for (const key of ['workers', 'specialists', 'managers', 'trainingLevel'] as const) {
              if (cVal.localStaff[key] !== undefined && !isValidNonNegNumber(cVal.localStaff[key])) {
                return { ok: false, reason: 'corrupt_fields' };
              }
            }
            if (
              cVal.localStaff.salaryMultiplier !== undefined &&
              (!isValidNonNegNumber(cVal.localStaff.salaryMultiplier) ||
                cVal.localStaff.salaryMultiplier <= 0)
            ) {
              return { ok: false, reason: 'corrupt_fields' };
            }
          }
        }
      }

      if (rawGlobal.branches !== undefined) {
        if (!Array.isArray(rawGlobal.branches)) {
          return { ok: false, reason: 'corrupt_fields' };
        }
        for (const item of rawGlobal.branches) {
          if (!isPlainObject(item)) {
            return { ok: false, reason: 'corrupt_fields' };
          }
          if (typeof item.countryId !== 'string' || !(item.countryId in COUNTRY_MARKET_MAP)) {
            return { ok: false, reason: 'corrupt_fields' };
          }
          if (typeof item.businessId !== 'string' || !(item.businessId in BUSINESS_MAP)) {
            return { ok: false, reason: 'corrupt_fields' };
          }
          if (
            item.operatingLevel !== undefined &&
            (!isValidNonNegNumber(item.operatingLevel) ||
              item.operatingLevel > MAX_BRANCH_OPERATING_LEVEL)
          ) {
            return { ok: false, reason: 'corrupt_fields' };
          }
          if (
            item.upgradeLevel !== undefined &&
            (!isValidNonNegNumber(item.upgradeLevel) ||
              item.upgradeLevel > MAX_COUNTRY_BRANCH_LEVEL)
          ) {
            return { ok: false, reason: 'corrupt_fields' };
          }
          if (
            item.priceMultiplier !== undefined &&
            (!isValidNonNegNumber(item.priceMultiplier) || item.priceMultiplier <= 0)
          ) {
            return { ok: false, reason: 'corrupt_fields' };
          }
          if (item.assignedWorkers !== undefined && !isValidNonNegNumber(item.assignedWorkers)) {
            return { ok: false, reason: 'corrupt_fields' };
          }
          if (
            item.status !== undefined &&
            item.status !== 'active' &&
            item.status !== 'paused'
          ) {
            return { ok: false, reason: 'corrupt_fields' };
          }
        }
      }

      if (rawGlobal.research !== undefined) {
        if (!isPlainObject(rawGlobal.research)) {
          return { ok: false, reason: 'corrupt_fields' };
        }
        for (const [rKey, rVal] of Object.entries(rawGlobal.research)) {
          if (!(rKey in INTL_RESEARCH_MAP) || typeof rVal !== 'boolean') {
            return { ok: false, reason: 'corrupt_fields' };
          }
        }
      }

      if (rawGlobal.activeCountryEvents !== undefined) {
        if (!Array.isArray(rawGlobal.activeCountryEvents)) {
          return { ok: false, reason: 'corrupt_fields' };
        }
        for (const ev of rawGlobal.activeCountryEvents) {
          if (!isPlainObject(ev)) {
            return { ok: false, reason: 'corrupt_fields' };
          }
          if (typeof ev.id !== 'string' || !(ev.id in COUNTRY_EVENT_MAP)) {
            return { ok: false, reason: 'corrupt_fields' };
          }
          if (typeof ev.countryId !== 'string' || !(ev.countryId in COUNTRY_MARKET_MAP)) {
            return { ok: false, reason: 'corrupt_fields' };
          }
          if (ev.remainingSeconds !== undefined && !isValidNonNegNumber(ev.remainingSeconds)) {
            return { ok: false, reason: 'corrupt_fields' };
          }
        }
      }

      if (
        rawGlobal.countryEventCooldownSeconds !== undefined &&
        !isValidNonNegNumber(rawGlobal.countryEventCooldownSeconds)
      ) {
        return { ok: false, reason: 'corrupt_fields' };
      }
      if (rawGlobal.investmentHistory !== undefined && !Array.isArray(rawGlobal.investmentHistory)) {
        return { ok: false, reason: 'corrupt_fields' };
      }
      if (rawGlobal.intlHistory !== undefined && !Array.isArray(rawGlobal.intlHistory)) {
        return { ok: false, reason: 'corrupt_fields' };
      }
    }
  }
  const businesses = {} as Record<BusinessId, BusinessState>;
  const rawBiz = isPlainObject(parsed.businesses) ? parsed.businesses : {};

  for (const b of BUSINESSES) {
    const entry = rawBiz[b.id];
    if (entry !== undefined) {
      if (!isPlainObject(entry)) {
        return { ok: false, reason: 'corrupt_fields' };
      }
      if (entry.owned !== undefined && !isValidNonNegNumber(entry.owned)) {
        return { ok: false, reason: 'corrupt_fields' };
      }
      const owned = Math.floor(safeOptionalNonNegNumber(entry.owned, 0));
      businesses[b.id] = {
        owned,
        level: 1 + Math.floor(owned / 10),
      };
    } else {
      businesses[b.id] = { owned: 0, level: 1 };
    }
  }

  const upgrades = {} as Record<UpgradeId, boolean>;
  const rawUpg = isPlainObject(parsed.upgrades) ? parsed.upgrades : {};
  for (const u of UPGRADES) {
    upgrades[u.id] = rawUpg[u.id] === true;
  }

  const managers = {} as Record<BusinessId, boolean>;
  const rawMgr = isPlainObject(parsed.managers) ? parsed.managers : {};
  for (const b of BUSINESSES) {
    managers[b.id] = businesses[b.id].owned > 0 && rawMgr[b.id] === true;
  }

  const rawStaff = isPlainObject(parsed.staff) ? parsed.staff : {};
  for (const key of ['workers', 'researchers', 'executives', 'trainingLevel'] as const) {
    if (rawStaff[key] !== undefined && !isValidNonNegNumber(rawStaff[key])) {
      return { ok: false, reason: 'corrupt_fields' };
    }
  }
  const staff: StaffState = {
    workers: Math.min(
      STAFF_ROLE_MAP.workers.maxCount,
      Math.floor(safeOptionalNonNegNumber(rawStaff.workers, 0))
    ),
    researchers: Math.min(
      STAFF_ROLE_MAP.researchers.maxCount,
      Math.floor(safeOptionalNonNegNumber(rawStaff.researchers, 0))
    ),
    executives: Math.min(
      STAFF_ROLE_MAP.executives.maxCount,
      Math.floor(safeOptionalNonNegNumber(rawStaff.executives, 0))
    ),
    trainingLevel: Math.min(
      MAX_STAFF_TRAINING_LEVEL,
      Math.floor(safeOptionalNonNegNumber(rawStaff.trainingLevel, 0))
    ),
  };

  const research = {} as Record<ResearchId, boolean>;
  const rawResearch = isPlainObject(parsed.research) ? parsed.research : {};
  for (const r of RESEARCH_NODES) {
    research[r.id] = rawResearch[r.id] === true;
  }

  const regions = {} as Record<RegionId, number>;
  const rawRegions = isPlainObject(parsed.regions) ? parsed.regions : {};
  for (const reg of REGIONS) {
    if (reg.id === 'north_america') {
      regions[reg.id] = 100;
    } else if (rawRegions[reg.id] !== undefined) {
      if (!isValidNonNegNumber(rawRegions[reg.id])) {
        return { ok: false, reason: 'corrupt_fields' };
      }
      const pct = Math.min(100, Math.floor(rawRegions[reg.id] as number));
      regions[reg.id] = Math.floor(pct / 25) * 25;
    } else {
      regions[reg.id] = 0;
    }
  }

  const rivalsDefeated = createEmptyRivals();
  const rawRivals = isPlainObject(parsed.rivalsDefeated) ? parsed.rivalsDefeated : {};
  for (const rv of RIVALS) {
    rivalsDefeated[rv.id] = rawRivals[rv.id] === true;
  }

  const rivalsAcquired = createEmptyRivals();
  const rawRivalsAcquired = isPlainObject(parsed.rivalsAcquired) ? parsed.rivalsAcquired : {};
  for (const rv of RIVALS) {
    rivalsAcquired[rv.id] = rivalsDefeated[rv.id] && rawRivalsAcquired[rv.id] === true;
  }

  const achievements = createEmptyAchievements();
  const rawAchievements = isPlainObject(parsed.achievements) ? parsed.achievements : {};
  for (const ach of ACHIEVEMENTS) {
    achievements[ach.id] = rawAchievements[ach.id] === true;
  }

  let activeEvent: ActiveMarketEvent | null = null;
  if (isPlainObject(parsed.activeEvent)) {
    const evId = parsed.activeEvent.id as MarketEventId;
    const rem = parsed.activeEvent.remainingSeconds as number;
    const cfg = MARKET_EVENT_MAP[evId];
    if (cfg && rem > 0) {
      activeEvent = {
        id: evId,
        remainingSeconds: Math.min(cfg.durationSeconds, rem),
      };
    }
  }

  const money = safeOptionalNonNegNumber(parsed.money, 0);
  const prestigePoints = Math.floor(safeOptionalNonNegNumber(parsed.prestigePoints, 0));
  const totalPrestiges = Math.floor(safeOptionalNonNegNumber(parsed.totalPrestiges, 0));
  const lifetimeEarned = safeOptionalNonNegNumber(parsed.lifetimeEarned, money);
  const lifetimeAllTimeEarned = Math.max(
    lifetimeEarned,
    safeOptionalNonNegNumber(parsed.lifetimeAllTimeEarned, lifetimeEarned)
  );
  const totalClicks = Math.floor(safeOptionalNonNegNumber(parsed.totalClicks, 0));
  const playTimeSeconds = safeOptionalNonNegNumber(parsed.playTimeSeconds, 0);
  const researchPoints = safeOptionalNonNegNumber(parsed.researchPoints, 0);
  const treasuryInvested = safeOptionalNonNegNumber(parsed.treasuryInvested, 0);
  const loanPrincipal = safeOptionalNonNegNumber(parsed.loanPrincipal, 0);
  const totalLoansRepaid = Math.floor(safeOptionalNonNegNumber(parsed.totalLoansRepaid, 0));
  const eventCooldownSeconds = safeOptionalNonNegNumber(
    parsed.eventCooldownSeconds,
    MARKET_EVENT_COOLDOWN_SECONDS
  );

  // Guard against missing, non-numeric, negative, or future timestamps
  const hasValidLastSave =
    typeof parsed.lastSave === 'number' &&
    Number.isFinite(parsed.lastSave) &&
    parsed.lastSave >= 0 &&
    parsed.lastSave <= now;

  const validLastSave = hasValidLastSave ? (parsed.lastSave as number) : now;
  const safeMinClaim =
    Number.isFinite(minClaimTimestamp) && minClaimTimestamp >= 0 && minClaimTimestamp <= now
      ? minClaimTimestamp
      : 0;
  const effectiveLastSave = hasValidLastSave ? Math.max(validLastSave, safeMinClaim) : now;

  const businessModernization = createEmptyModernization();
  const rawMod = isPlainObject(parsed.businessModernization) ? parsed.businessModernization : {};
  for (const b of BUSINESSES) {
    if (businesses[b.id].owned > 0) {
      businessModernization[b.id] = Math.min(
        MAX_BUSINESS_MODERNIZATION_TIER,
        Math.floor(safeOptionalNonNegNumber(rawMod[b.id], 0))
      );
    }
  }

  const assetPortfolio = createEmptyAssetPortfolio();
  const rawPortfolio = isPlainObject(parsed.assetPortfolio) ? parsed.assetPortfolio : {};
  for (const asset of ASSET_CLASSES) {
    assetPortfolio[asset.id] = Math.floor(safeOptionalNonNegNumber(rawPortfolio[asset.id], 0));
  }

  const rawSettings = isPlainObject(parsed.settings) ? parsed.settings : {};
  const settings: GameSettings = {
    soundMuted: rawSettings.soundMuted === true,
    showParticles: rawSettings.showParticles !== false,
    confirmPrestige: rawSettings.confirmPrestige !== false,
  };

  const aiCompetition = sanitizeAICompetitionState(parsed.aiCompetition, rivalsAcquired);
  const globalExpansion = sanitizeGlobalExpansionState(
    parsed.globalExpansion,
    businesses,
    sourceVersion
  );

  const baseState: GameState = {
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
    researchPoints,
    staff,
    research,
    regions,
    treasuryInvested,
    rivalsDefeated,
    loanPrincipal,
    totalLoansRepaid,
    achievements,
    rivalsAcquired,
    activeEvent,
    eventCooldownSeconds,
    businessModernization,
    assetPortfolio,
    settings,
    aiCompetition,
    globalExpansion,
  };

  const diffSeconds = Math.max(0, (now - effectiveLastSave) / 1000);
  const cappedSeconds = Math.min(diffSeconds, OFFLINE_CAP_SECONDS);
  const offlineRate = getOfflineRateFactor(baseState);
  const { netDelta, offlineEarned, offlineRP, decayedCountryEvents } =
    calcOfflineProgressTotals(baseState, cappedSeconds, offlineRate);

  if (netDelta >= 0 && netDelta > 0) {
    baseState.money += netDelta;
    baseState.lifetimeEarned += netDelta;
    baseState.lifetimeAllTimeEarned += netDelta;
    baseState.offlineEarnings = netDelta;
  } else if (netDelta < 0) {
    const shortfall = -netDelta;
    const paidFromCash = Math.min(baseState.money, shortfall);
    baseState.money = Math.max(0, baseState.money - paidFromCash);
    const unpaid = Math.max(0, shortfall - paidFromCash);
    baseState.loanPrincipal = Math.min(MAX_SAFE_FINITE_MONEY, baseState.loanPrincipal + unpaid);
  }
  if (offlineRP > 0) {
    baseState.researchPoints += offlineRP;
  }

  const afterAI =
    cappedSeconds > 0 ? advanceOfflineAICompetition(baseState, cappedSeconds) : baseState;
  const finalState: GameState =
    cappedSeconds > 0 && afterAI.globalExpansion.activeCountryEvents.length > 0
      ? {
          ...afterAI,
          globalExpansion: {
            ...afterAI.globalExpansion,
            activeCountryEvents: decayedCountryEvents,
          },
        }
      : afterAI;

  return {
    ok: true,
    sourceVersion,
    state: finalState,
    offlineEarned,
    offlineSeconds: offlineEarned > 0 ? cappedSeconds : 0,
  };
}

export function serializeSave(state: GameState, now = Date.now()): string {
  const payload: GameState = {
    ...state,
    saveVersion: CURRENT_SAVE_VERSION,
    lastSave: now,
  };
  return JSON.stringify(payload);
}

export function saveGameToStorage(
  storage: StorageLike,
  state: GameState,
  now = Date.now()
): boolean {
  try {
    const serialized = serializeSave(state, now);
    const existing = storage.getItem(SAVE_STORAGE_KEY);
    if (existing) {
      const checkExisting = parseAndValidateSave(existing, now);
      if (checkExisting.ok) {
        storage.setItem(SAVE_BACKUP_KEY, existing);
      }
    }
    storage.setItem(SAVE_STORAGE_KEY, serialized);
    if (!storage.getItem(SAVE_BACKUP_KEY)) {
      storage.setItem(SAVE_BACKUP_KEY, serialized);
    }
    writeOfflineCheckpoint(storage, now, now);
    return true;
  } catch {
    return false;
  }
}

export function resetGameStorage(storage: StorageLike): void {
  try {
    storage.removeItem(SAVE_STORAGE_KEY);
    storage.removeItem(SAVE_BACKUP_KEY);
    storage.removeItem(SAVE_OFFLINE_CHECKPOINT_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export function loadSaveFromStorage(
  storage: StorageLike,
  now = Date.now(),
  options?: { onBeforeMigrateWrite?: (migrated: GameState) => GameState }
): SaveLoadResult {
  let rawPrimary: string | null = null;
  let rawBackup: string | null = null;

  try {
    rawPrimary = storage.getItem(SAVE_STORAGE_KEY);
    rawBackup = storage.getItem(SAVE_BACKUP_KEY);
  } catch {
    return {
      state: createInitialGameState(now),
      status: 'corrupted',
      message: 'Unable to access local storage. Auto-save is paused to protect existing data.',
      offlineEarned: 0,
      offlineSeconds: 0,
      allowAutoPersist: false,
    };
  }

  const offlineCheckpoint = readOfflineCheckpoint(storage, now);

  if (!rawPrimary) {
    if (rawBackup) {
      const backupParsed = parseAndValidateSave(rawBackup, now, offlineCheckpoint);
      if (backupParsed.ok) {
        const serialized = serializeSave(backupParsed.state, now);
        try {
          storage.setItem(SAVE_STORAGE_KEY, serialized);
          writeOfflineCheckpoint(storage, now, now);
        } catch {
          // Proceed in memory even if write fails
        }
        return {
          state: backupParsed.state,
          status: 'recovered_from_backup',
          message: 'Primary save was missing. Progress was recovered from your backup save.',
          offlineEarned: backupParsed.offlineEarned,
          offlineSeconds: backupParsed.offlineSeconds,
          allowAutoPersist: true,
        };
      }
    }

    return {
      state: createInitialGameState(now),
      status: 'fresh',
      message: null,
      offlineEarned: 0,
      offlineSeconds: 0,
      allowAutoPersist: true,
    };
  }

  const parsedPrimary = parseAndValidateSave(rawPrimary, now, offlineCheckpoint);

  if (parsedPrimary.ok) {
    let finalState = parsedPrimary.state;

    if (parsedPrimary.sourceVersion < CURRENT_SAVE_VERSION) {
      // Preserve pre-migration save in backup BEFORE writing migrated state
      try {
        storage.setItem(SAVE_BACKUP_KEY, rawPrimary);
        if (options?.onBeforeMigrateWrite) {
          finalState = options.onBeforeMigrateWrite(finalState);
        }
        storage.setItem(SAVE_STORAGE_KEY, serializeSave(finalState, now));
        writeOfflineCheckpoint(storage, now, now);
      } catch {
        return {
          state: createInitialGameState(now),
          status: 'corrupted',
          message:
            'Save migration failed. Your original save has been preserved untouched and auto-save is paused.',
          offlineEarned: 0,
          offlineSeconds: 0,
          allowAutoPersist: false,
        };
      }

      return {
        state: finalState,
        status: 'migrated',
        message: 'Legacy save migrated safely to the latest save format.',
        offlineEarned: parsedPrimary.offlineEarned,
        offlineSeconds: parsedPrimary.offlineSeconds,
        allowAutoPersist: true,
      };
    }

    // Current version: immediately persist updated timestamp, backup, and offline checkpoint
    try {
      const serialized = serializeSave(finalState, now);
      storage.setItem(SAVE_STORAGE_KEY, serialized);
      storage.setItem(SAVE_BACKUP_KEY, serialized);
      writeOfflineCheckpoint(storage, now, now);
    } catch {
      // Non-fatal if storage quota fails on timestamp refresh
    }

    return {
      state: finalState,
      status: 'loaded',
      message: null,
      offlineEarned: parsedPrimary.offlineEarned,
      offlineSeconds: parsedPrimary.offlineSeconds,
      allowAutoPersist: true,
    };
  }

  // Primary save failed validation or has unsupported version.
  // NEVER overwrite SAVE_STORAGE_KEY with a fresh game.
  if (rawBackup) {
    const parsedBackup = parseAndValidateSave(rawBackup, now, offlineCheckpoint);
    if (parsedBackup.ok) {
      try {
        const serialized = serializeSave(parsedBackup.state, now);
        storage.setItem(SAVE_STORAGE_KEY, serialized);
        storage.setItem(SAVE_BACKUP_KEY, serialized);
        writeOfflineCheckpoint(storage, now, now);
      } catch {
        // Ignore write failure
      }
      return {
        state: parsedBackup.state,
        status: 'recovered_from_backup',
        message:
          'Primary save data was corrupted or unsupported. Progress was recovered from your backup.',
        offlineEarned: parsedBackup.offlineEarned,
        offlineSeconds: parsedBackup.offlineSeconds,
        allowAutoPersist: true,
      };
    }
  }

  return {
    state: createInitialGameState(now),
    status: 'corrupted',
    message:
      'Existing save data is corrupted or uses an unsupported version. Auto-save is paused to avoid overwriting your data.',
    offlineEarned: 0,
    offlineSeconds: 0,
    allowAutoPersist: false,
  };
}

export type SaveImportResult =
  | {
      ok: true;
      state: GameState;
      sourceVersion: number;
      offlineEarned: number;
    }
  | {
      ok: false;
      reason: 'corrupt_json' | 'invalid_shape' | 'unsupported_version' | 'corrupt_fields';
      message: string;
    };

export function importSaveToStorage(
  storage: StorageLike,
  rawJson: string,
  now = Date.now()
): SaveImportResult {
  const parsed = parseAndValidateSave(rawJson, now, 0);
  if (!parsed.ok) {
    const reasonMessages: Record<typeof parsed.reason, string> = {
      corrupt_json: 'Invalid JSON syntax. Please paste a valid Business Empire export.',
      invalid_shape: 'Save data does not match the Business Empire save format.',
      unsupported_version: 'This save file uses an unsupported version.',
      corrupt_fields: 'Save contains invalid or negative values and was rejected.',
    };
    return {
      ok: false,
      reason: parsed.reason,
      message: reasonMessages[parsed.reason],
    };
  }

  try {
    const existing = storage.getItem(SAVE_STORAGE_KEY);
    if (existing) {
      const checkExisting = parseAndValidateSave(existing, now);
      if (checkExisting.ok) {
        storage.setItem(SAVE_BACKUP_KEY, existing);
      }
    }
    const serialized = serializeSave(parsed.state, now);
    storage.setItem(SAVE_STORAGE_KEY, serialized);
    if (!storage.getItem(SAVE_BACKUP_KEY)) {
      storage.setItem(SAVE_BACKUP_KEY, serialized);
    }
    storage.setItem(SAVE_OFFLINE_CHECKPOINT_KEY, String(now));
  } catch {
    // Allow hydration in memory even if storage write hits quota
  }

  return {
    ok: true,
    state: parsed.state,
    sourceVersion: parsed.sourceVersion,
    offlineEarned: parsed.offlineEarned,
  };
}
