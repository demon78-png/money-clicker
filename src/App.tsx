import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';
import { AchievementsPanel } from './components/AchievementsPanel';
import { BusinessGrid } from './components/BusinessGrid';
import { CloudSyncModal } from './components/CloudSyncModal';
import { CompetitionPanel } from './components/CompetitionPanel';
import { EmployeesPanel } from './components/EmployeesPanel';
import { EmpireHero } from './components/EmpireHero';
import { FinancePanel } from './components/FinancePanel';
import { GlobalPanel } from './components/GlobalPanel';
import {
  BusinessUpgradeModal,
  PrestigeModal,
  ResetConfirmModal,
  SettingsModal,
  ToastBanner,
} from './components/Modals';
import { ParticleCanvas, type ParticleCanvasHandle } from './components/ParticleCanvas';
import { ResearchPanel } from './components/ResearchPanel';
import { SidebarNav } from './components/SidebarNav';
import { StatsPanel } from './components/StatsPanel';
import { TopHud, type CloudSyncStatus } from './components/TopHud';
import { UpgradesPanel } from './components/UpgradesPanel';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_MAP,
  ASSET_CLASS_MAP,
  BUSINESSES,
  BUSINESS_MAP,
  INTL_RESEARCH_MAP,
  REGIONS,
  REGION_MAP,
  RESEARCH_MAP,
  RIVAL_MAP,
  STAFF_ROLE_MAP,
  UPGRADES,
  UPGRADE_MAP,
} from './game/data';
import {
  acquireRival,
  adjustBranchPrice,
  adjustCountrySalary,
  applyClick,
  assignWorkersToBranch,
  borrowLoan,
  buyBusiness,
  buyIntlResearch,
  buyPortfolioAsset,
  buyResearch,
  buyUpgrade,
  calcClickValue,
  calcEmpireLevel,
  calcNetWorth,
  calcTotalPerSecond,
  claimAchievement,
  claimAllEligibleAchievements,
  claimRivalMilestone,
  createInitialGameState,
  enterCountry,
  expandRegion,
  formatMoney,
  getGlobalMultiplier,
  hireStaff,
  investTreasury,
  isAchievementEligible,
  isUpgradeUnlocked,
  modernizeBusiness,
  openInternationalBranch,
  performPrestige,
  previewPrestige,
  recruitAndAssignBranchWorker,
  recruitLocalEmployee,
  repayLoan,
  sanitizeLoadedState,
  sellPortfolioAsset,
  tickGame,
  toggleInternationalBranchStatus,
  toggleManager,
  trainStaff,
  updateSettings,
  upgradeBranchOperatingLevel,
  upgradeInternationalBranch,
  upgradeLocalStaffTraining,
  withdrawTreasury,
} from './game/engine';
import {
  adjustPlayerBusinessPrice,
  buildMarketRankings,
  executeCompetitorBusinessAcquisition,
  setAIDifficulty,
} from './game/competitionEngine';
import {
  fetchCloudEmpire,
  saveCloudEmpire,
  signInWithGoogleCloud,
  signOutFromCloud,
} from './game/cloudSync';
import {
  type CloudEmpireSummary,
  decideCloudSignInAction,
  isFreshLocalEmpire,
} from './game/cloudSyncPayload';
import { COUNTRY_MARKETS, COUNTRY_MARKET_MAP } from './game/globalData';
import { soundEngine } from './game/sound';
import {
  importSaveToStorage,
  loadSaveFromStorage,
  resetGameStorage,
  saveGameToStorage,
  serializeSave,
} from './game/storage';
import type {
  AIDifficulty,
  AchievementId,
  AssetClassId,
  BusinessId,
  CompetitorId,
  CountryId,
  FinancePoint,
  GameSettings,
  GameState,
  IntlResearchId,
  LocalStaffRole,
  NavTab,
  RegionId,
  ResearchId,
  RivalId,
  SaveLoadStatus,
  StaffRole,
  UpgradeId,
} from './game/types';

interface CloudUserAccount {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
}

interface CloudConflictPrompt {
  localSummary: CloudEmpireSummary;
  cloudSummary: CloudEmpireSummary;
  hydratedCloudState: GameState;
  offlineEarned: number;
  offlineSeconds: number;
}

const QUOTA_UPGRADE_URL =
  'https://console.firebase.google.com/project/money-clicker-9a547/firestore/databases/-default-/data?openUpgradeDialog=true';

function extractCloudErrorMessage(err: unknown): {
  isPermission: boolean;
  message: string;
} {
  const raw = err instanceof Error ? err.message : String(err);
  let inner = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed && typeof parsed.error === 'string') {
      inner = parsed.error;
    }
  } catch {
    // Non-JSON error string
  }

  if (
    inner.includes('Missing or insufficient permissions') ||
    inner.includes('permission-denied')
  ) {
    return { isPermission: true, message: inner };
  }
  if (inner.includes("Quota exceeded for quota metric 'Free daily read units")) {
    return {
      isPermission: false,
      message: `Quota exceeded. Upgrade at ${QUOTA_UPGRADE_URL}`,
    };
  }
  if (inner.includes('Quota exceeded')) {
    return {
      isPermission: false,
      message: 'Quota exceeded for today. Your progress remains safely saved locally.',
    };
  }
  return {
    isPermission: false,
    message: inner || 'Cloud sync failed. Progress remains saved locally.',
  };
}

function loadInitialEmpire(): {
  state: GameState;
  offlineBanner: { earned: number; seconds: number } | null;
  saveStatusBanner: { status: SaveLoadStatus; message: string } | null;
  allowAutoPersist: boolean;
} {
  if (typeof window === 'undefined') {
    return {
      state: createInitialGameState(),
      offlineBanner: null,
      saveStatusBanner: null,
      allowAutoPersist: true,
    };
  }
  const result = loadSaveFromStorage(window.localStorage, Date.now());
  return {
    state: result.state,
    offlineBanner:
      result.offlineEarned >= 0.01
        ? { earned: result.offlineEarned, seconds: result.offlineSeconds }
        : null,
    saveStatusBanner:
      result.message &&
      (result.status === 'recovered_from_backup' ||
        result.status === 'corrupted' ||
        result.status === 'migrated')
        ? { status: result.status, message: result.message }
        : null,
    allowAutoPersist: result.allowAutoPersist,
  };
}

export default function App() {
  const initialRef = useRef<ReturnType<typeof loadInitialEmpire> | null>(null);
  if (!initialRef.current) {
    initialRef.current = loadInitialEmpire();
  }

  const [gameState, setGameState] = useState<GameState>(initialRef.current.state);
  const [offlineBanner, setOfflineBanner] = useState<{ earned: number; seconds: number } | null>(
    initialRef.current.offlineBanner
  );
  const [saveStatusBanner, setSaveStatusBanner] = useState<{
    status: SaveLoadStatus;
    message: string;
  } | null>(initialRef.current.saveStatusBanner);
  const [allowAutoPersist, setAllowAutoPersist] = useState<boolean>(
    initialRef.current.allowAutoPersist
  );
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [prestigeOpen, setPrestigeOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [inspectedBusinessId, setInspectedBusinessId] = useState<BusinessId | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [cloudUser, setCloudUser] = useState<CloudUserAccount | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('idle');
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<number | null>(null);
  const [cloudConflict, setCloudConflict] = useState<CloudConflictPrompt | null>(null);
  const [cloudModalBusy, setCloudModalBusy] = useState(false);
  const [cloudFatalError, setCloudFatalError] = useState<Error | null>(null);
  const [financeHistory, setFinanceHistory] = useState<FinancePoint[]>(() => [
    {
      timestamp: Date.now(),
      netWorth: calcNetWorth(initialRef.current!.state),
      perSecond: calcTotalPerSecond(initialRef.current!.state),
    },
  ]);

  if (cloudFatalError) {
    throw cloudFatalError;
  }

  const particleRef = useRef<ParticleCanvasHandle | null>(null);
  const latestStateRef = useRef<GameState>(gameState);
  latestStateRef.current = gameState;
  const allowAutoPersistRef = useRef<boolean>(allowAutoPersist);
  allowAutoPersistRef.current = allowAutoPersist;

  const cloudUserRef = useRef<CloudUserAccount | null>(cloudUser);
  cloudUserRef.current = cloudUser;
  const cloudDocExistsRef = useRef<boolean>(false);
  const cloudConflictRef = useRef<CloudConflictPrompt | null>(cloudConflict);
  cloudConflictRef.current = cloudConflict;
  const cloudSyncBusyRef = useRef<boolean>(false);
  const cloudAutoSyncPausedRef = useRef<boolean>(false);

  const toastTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2200);
  }, []);

  const applyCloudEmpireState = useCallback(
    (
      hydratedState: GameState,
      offlineEarned: number,
      offlineSeconds: number,
      toastText?: string
    ) => {
      allowAutoPersistRef.current = true;
      setAllowAutoPersist(true);
      setSaveStatusBanner(null);
      saveGameToStorage(window.localStorage, hydratedState, Date.now());
      setGameState(hydratedState);
      setOfflineBanner(
        offlineEarned >= 0.01 ? { earned: offlineEarned, seconds: offlineSeconds } : null
      );
      setFinanceHistory([
        {
          timestamp: Date.now(),
          netWorth: calcNetWorth(hydratedState),
          perSecond: calcTotalPerSecond(hydratedState),
        },
      ]);
      if (toastText) {
        showToast(toastText);
      }
    },
    [showToast]
  );

  const syncStateToCloud = useCallback(
    async (
      stateToSave: GameState,
      notify = false,
      forceEvenIfFresh = false
    ): Promise<boolean> => {
      const user = cloudUserRef.current;
      if (!user || !user.emailVerified) return false;
      if (cloudConflictRef.current) return false;
      if (!forceEvenIfFresh && !allowAutoPersistRef.current) return false;
      if (cloudSyncBusyRef.current) return false;

      cloudSyncBusyRef.current = true;
      setCloudSyncStatus('syncing');
      setCloudSyncError(null);
      try {
        await saveCloudEmpire(user.uid, stateToSave, cloudDocExistsRef.current, Date.now());
        cloudDocExistsRef.current = true;
        cloudAutoSyncPausedRef.current = false;
        setCloudSyncStatus('synced');
        setLastCloudSyncAt(Date.now());
        if (notify) {
          showToast('Empire synced to Cloud Saves');
        }
        return true;
      } catch (err) {
        const classified = extractCloudErrorMessage(err);
        if (classified.isPermission) {
          setCloudFatalError(err instanceof Error ? err : new Error(String(err)));
          return false;
        }
        setCloudSyncStatus('error');
        setCloudSyncError(classified.message);
        if (notify) {
          showToast('Cloud sync failed — progress saved locally');
        }
        return false;
      } finally {
        cloudSyncBusyRef.current = false;
      }
    },
    [showToast]
  );

  const persistState = useCallback(
    (stateToSave: GameState, notify = false, forceManual = false) => {
      if (!forceManual && !allowAutoPersistRef.current) {
        return;
      }
      const ok = saveGameToStorage(window.localStorage, stateToSave, Date.now());
      if (ok) {
        if (forceManual && !allowAutoPersistRef.current) {
          allowAutoPersistRef.current = true;
          setAllowAutoPersist(true);
          setSaveStatusBanner(null);
        }
        if (notify) {
          setSavedNotice(true);
          if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = window.setTimeout(() => setSavedNotice(false), 1600);
          showToast('Empire progress saved');
        }
      } else if (notify) {
        showToast('Unable to save to local storage');
      }
    },
    [showToast]
  );

  const handleManualSave = useCallback(() => {
    persistState(latestStateRef.current, true, true);
    if (cloudUserRef.current && !cloudConflictRef.current) {
      cloudAutoSyncPausedRef.current = false;
      void syncStateToCloud(latestStateRef.current, false, true);
    }
  }, [persistState, syncStateToCloud]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  // Listen for Firebase Google Sign-In state & resolve cloud vs local saves
  useEffect(() => {
    let cancelled = false;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (cancelled) return;
      if (!user) {
        cloudUserRef.current = null;
        cloudDocExistsRef.current = false;
        cloudConflictRef.current = null;
        cloudAutoSyncPausedRef.current = false;
        setCloudUser(null);
        setCloudConflict(null);
        setCloudSyncStatus('idle');
        setCloudSyncError(null);
        setLastCloudSyncAt(null);
        return;
      }

      const nextUser: CloudUserAccount = {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        emailVerified: user.emailVerified,
      };
      cloudUserRef.current = nextUser;
      setCloudUser(nextUser);
      cloudAutoSyncPausedRef.current = false;

      if (!user.emailVerified) {
        setCloudSyncStatus('error');
        setCloudSyncError('Verified email is required for Cloud Saves.');
        return;
      }

      setCloudSyncStatus('syncing');
      setCloudSyncError(null);

      void (async () => {
        try {
          const fetched = await fetchCloudEmpire(user.uid);
          if (cancelled) return;
          cloudDocExistsRef.current = fetched.exists;
          const decision = decideCloudSignInAction(
            latestStateRef.current,
            fetched.gameState,
            fetched.updatedAtMs,
            Date.now()
          );

          if (decision.action === 'ready_empty') {
            setCloudSyncStatus('synced');
            showToast('Cloud Saves ready — your progress will sync automatically');
            return;
          }

          if (decision.action === 'upload_local') {
            const ok = await syncStateToCloud(latestStateRef.current, false, true);
            if (!cancelled && ok) {
              showToast('Local empire synced to Cloud Saves');
            }
            return;
          }

          if (decision.action === 'load_cloud') {
            applyCloudEmpireState(
              decision.hydratedState,
              decision.offlineEarned,
              decision.offlineSeconds,
              'Cloud empire loaded'
            );
            setCloudSyncStatus('synced');
            setLastCloudSyncAt(fetched.updatedAtMs ?? Date.now());
            return;
          }

          setCloudConflict({
            localSummary: decision.localSummary,
            cloudSummary: decision.cloudSummary,
            hydratedCloudState: decision.hydratedCloudState,
            offlineEarned: decision.offlineEarned,
            offlineSeconds: decision.offlineSeconds,
          });
          setCloudSyncStatus('idle');
        } catch (err) {
          if (cancelled) return;
          const classified = extractCloudErrorMessage(err);
          if (classified.isPermission) {
            setCloudFatalError(err instanceof Error ? err : new Error(String(err)));
            return;
          }
          setCloudSyncStatus('error');
          setCloudSyncError(classified.message);
        }
      })();
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [applyCloudEmpireState, syncStateToCloud, showToast]);

  // Sync audio mute engine with persisted settings
  useEffect(() => {
    soundEngine.setMuted(gameState.settings.soundMuted);
  }, [gameState.settings.soundMuted]);

  // Set game state attribute for accessibility/testability
  useEffect(() => {
    const anyModal =
      prestigeOpen ||
      resetOpen ||
      settingsOpen ||
      inspectedBusinessId !== null ||
      cloudConflict !== null;
    document.body.dataset.state = anyModal ? 'paused' : 'playing';
  }, [prestigeOpen, resetOpen, settingsOpen, inspectedBusinessId, cloudConflict]);

  // Simulation tick loop (10Hz state updates using exact elapsed time)
  useEffect(() => {
    let lastTick = performance.now();
    const interval = window.setInterval(() => {
      const now = performance.now();
      const dtSec = (now - lastTick) / 1000;
      lastTick = now;
      setGameState((prev) => tickGame(prev, dtSec));
    }, 100);

    const historySample = window.setInterval(() => {
      const cur = latestStateRef.current;
      setFinanceHistory((prev) => {
        const next: FinancePoint = {
          timestamp: Date.now(),
          netWorth: calcNetWorth(cur),
          perSecond: calcTotalPerSecond(cur),
        };
        const merged = [...prev, next];
        return merged.length > 60 ? merged.slice(merged.length - 60) : merged;
      });
    }, 2000);

    const autoSave = window.setInterval(() => {
      persistState(latestStateRef.current, false);
    }, 15000);

    const cloudAutoSave = window.setInterval(() => {
      if (
        cloudUserRef.current &&
        !cloudAutoSyncPausedRef.current &&
        !cloudConflictRef.current &&
        !isFreshLocalEmpire(latestStateRef.current)
      ) {
        void syncStateToCloud(latestStateRef.current, false, false);
      }
    }, 20000);

    const onBeforeUnload = () => {
      persistState(latestStateRef.current, false);
    };

    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.clearInterval(interval);
      window.clearInterval(historySample);
      window.clearInterval(autoSave);
      window.clearInterval(cloudAutoSave);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [persistState, syncStateToCloud]);

  const spawnBurst = useCallback((x: number | undefined, y: number | undefined, count: number, color: string) => {
    if (latestStateRef.current.settings.showParticles) {
      particleRef.current?.spawnBurst(x, y, count, color);
    }
  }, []);

  const handleClickEmpire = useCallback(
    (clientX?: number, clientY?: number) => {
      setGameState((prev) => applyClick(prev).state);
      soundEngine.playClick();
      spawnBurst(clientX, clientY, 8, '#FBBF24');
    },
    [spawnBurst]
  );

  // Keyboard shortcut 'E' to earn when no modal is open
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        prestigeOpen ||
        resetOpen ||
        settingsOpen ||
        inspectedBusinessId !== null ||
        cloudConflict !== null
      ) {
        return;
      }
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'e' || e.key === 'E') {
        handleClickEmpire();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [prestigeOpen, resetOpen, settingsOpen, inspectedBusinessId, cloudConflict, handleClickEmpire]);

  const handleBuyBusiness = useCallback(
    (id: BusinessId, quantity: number) => {
      const cfg = BUSINESS_MAP[id];
      const result = buyBusiness(latestStateRef.current, id, quantity);
      if (!result) return;
      setGameState(result.state);
      soundEngine.playBuy();
      spawnBurst(undefined, undefined, 10, '#38BDF8');
      showToast(`Acquired ${result.bought}x ${cfg.name} for ${formatMoney(result.cost)}`);
    },
    [showToast, spawnBurst]
  );

  const handleModernizeBusiness = useCallback(
    (id: BusinessId) => {
      const cfg = BUSINESS_MAP[id];
      const next = modernizeBusiness(latestStateRef.current, id);
      if (!next) return;
      setGameState(next);
      soundEngine.playUpgrade();
      spawnBurst(undefined, undefined, 14, '#38BDF8');
      showToast(`${cfg.name} modernized to Tier ${next.businessModernization[id]}!`);
    },
    [showToast, spawnBurst]
  );

  const handleToggleManager = useCallback(
    (id: BusinessId) => {
      const cfg = BUSINESS_MAP[id];
      const next = toggleManager(latestStateRef.current, id);
      if (!next) return;
      setGameState(next);
      soundEngine.playBuy();
      const enabled = next.managers[id];
      showToast(
        enabled ? `Auto manager assigned to ${cfg.name}` : `Auto manager paused for ${cfg.name}`
      );
    },
    [showToast]
  );

  const handleBuyUpgrade = useCallback(
    (id: UpgradeId) => {
      const cfg = UPGRADE_MAP[id];
      const next = buyUpgrade(latestStateRef.current, id);
      if (!next) return;
      setGameState(next);
      soundEngine.playUpgrade();
      spawnBurst(undefined, undefined, 14, '#22C55E');
      showToast(`Researched ${cfg.name}`);
    },
    [showToast, spawnBurst]
  );

  const handleHireStaff = useCallback(
    (role: StaffRole) => {
      const cfg = STAFF_ROLE_MAP[role];
      const next = hireStaff(latestStateRef.current, role);
      if (!next) return;
      setGameState(next);
      soundEngine.playBuy();
      showToast(`Hired ${cfg.name} (${next.staff[role]}/${cfg.maxCount})`);
    },
    [showToast]
  );

  const handleTrainStaff = useCallback(() => {
    const next = trainStaff(latestStateRef.current);
    if (!next) return;
    setGameState(next);
    soundEngine.playUpgrade();
    showToast(`Executive Training upgraded to Tier ${next.staff.trainingLevel}`);
  }, [showToast]);

  const handleBuyResearch = useCallback(
    (id: ResearchId) => {
      const cfg = RESEARCH_MAP[id];
      const next = buyResearch(latestStateRef.current, id);
      if (!next) return;
      setGameState(next);
      soundEngine.playUpgrade();
      spawnBurst(undefined, undefined, 16, '#38BDF8');
      showToast(`Research completed: ${cfg.name}`);
    },
    [showToast, spawnBurst]
  );

  const handleExpandRegion = useCallback(
    (id: RegionId) => {
      const cfg = REGION_MAP[id];
      const next = expandRegion(latestStateRef.current, id);
      if (!next) return;
      setGameState(next);
      soundEngine.playUpgrade();
      showToast(`${cfg.name} presence expanded to ${next.regions[id]}%`);
    },
    [showToast]
  );

  const handleEnterCountry = useCallback(
    (countryId: CountryId, preferredBusinessId?: BusinessId | null) => {
      const cfg = COUNTRY_MARKET_MAP[countryId];
      const next = enterCountry(latestStateRef.current, countryId, preferredBusinessId);
      if (!next) return;
      setGameState(next);
      soundEngine.playPrestige();
      spawnBurst(undefined, undefined, 20, '#10B981');
      showToast(`Expanded operations into ${cfg.name}!`);
    },
    [showToast, spawnBurst]
  );

  const handleOpenInternationalBranch = useCallback(
    (countryId: CountryId, businessId: BusinessId) => {
      const cfg = COUNTRY_MARKET_MAP[countryId];
      const bizCfg = BUSINESS_MAP[businessId];
      const next = openInternationalBranch(latestStateRef.current, countryId, businessId);
      if (!next) return;
      setGameState(next);
      soundEngine.playUpgrade();
      spawnBurst(undefined, undefined, 14, '#38BDF8');
      showToast(`Opened ${bizCfg.name} branch in ${cfg.name}`);
    },
    [showToast, spawnBurst]
  );

  const handleUpgradeInternationalBranch = useCallback(
    (branchId: string) => {
      const next = upgradeInternationalBranch(latestStateRef.current, branchId);
      if (!next) return;
      setGameState(next);
      soundEngine.playUpgrade();
      spawnBurst(undefined, undefined, 14, '#22C55E');
      const upgraded = next.globalExpansion.branches.find((b) => b.id === branchId);
      if (upgraded) {
        showToast(`${upgraded.name} upgraded to Tier ${upgraded.upgradeLevel}`);
      }
    },
    [showToast, spawnBurst]
  );

  const handleUpgradeBranchOperatingLevel = useCallback(
    (branchId: string) => {
      const next = upgradeBranchOperatingLevel(latestStateRef.current, branchId);
      if (!next) return;
      setGameState(next);
      soundEngine.playUpgrade();
      spawnBurst(undefined, undefined, 12, '#38BDF8');
      const upgraded = next.globalExpansion.branches.find((b) => b.id === branchId);
      if (upgraded) {
        showToast(`${upgraded.name} scaled to Operating Lv ${upgraded.operatingLevel}`);
      }
    },
    [showToast, spawnBurst]
  );

  const handleToggleBranchStatus = useCallback(
    (branchId: string) => {
      const next = toggleInternationalBranchStatus(latestStateRef.current, branchId);
      if (!next) return;
      setGameState(next);
      soundEngine.playClick();
      const updated = next.globalExpansion.branches.find((b) => b.id === branchId);
      if (updated) {
        showToast(
          updated.status === 'active'
            ? `${updated.name} resumed operations`
            : `${updated.name} paused`
        );
      }
    },
    [showToast]
  );

  const handleAdjustBranchPrice = useCallback(
    (branchId: string, targetMultiplier: number) => {
      const next = adjustBranchPrice(latestStateRef.current, branchId, targetMultiplier);
      if (!next) return;
      setGameState(next);
      soundEngine.playClick();
      const updated = next.globalExpansion.branches.find((b) => b.id === branchId);
      if (updated) {
        showToast(`${updated.name} pricing set to ${updated.priceMultiplier.toFixed(2)}x`);
      }
    },
    [showToast]
  );

  const handleAssignBranchWorkers = useCallback(
    (branchId: string, workerCount: number) => {
      const next = assignWorkersToBranch(latestStateRef.current, branchId, workerCount);
      if (!next) return;
      setGameState(next);
      soundEngine.playClick();
      const updated = next.globalExpansion.branches.find((b) => b.id === branchId);
      if (updated) {
        showToast(`${updated.name}: ${updated.assignedWorkers} local workers assigned`);
      }
    },
    [showToast]
  );

  const handleRecruitLocalEmployee = useCallback(
    (countryId: CountryId, role: LocalStaffRole) => {
      const cfg = COUNTRY_MARKET_MAP[countryId];
      const next = recruitLocalEmployee(latestStateRef.current, countryId, role);
      if (!next) return;
      setGameState(next);
      soundEngine.playBuy();
      const label = role === 'workers' ? 'Worker' : role === 'specialists' ? 'Specialist' : 'Manager';
      showToast(`Recruited local ${label} in ${cfg.name}`);
    },
    [showToast]
  );

  const handleHireWorkerForBranch = useCallback(
    (branchId: string) => {
      const next = recruitAndAssignBranchWorker(latestStateRef.current, branchId);
      if (!next) return;
      setGameState(next);
      soundEngine.playBuy();
      const updated = next.globalExpansion.branches.find((b) => b.id === branchId);
      if (updated) {
        showToast(`Hired & assigned worker to ${updated.name} (${updated.assignedWorkers})`);
      }
    },
    [showToast]
  );

  const handleAdjustCountrySalary = useCallback(
    (countryId: CountryId, salaryMultiplier: number) => {
      const cfg = COUNTRY_MARKET_MAP[countryId];
      const next = adjustCountrySalary(latestStateRef.current, countryId, salaryMultiplier);
      if (!next) return;
      setGameState(next);
      soundEngine.playClick();
      const mult = next.globalExpansion.countries[countryId].localStaff.salaryMultiplier;
      showToast(`${cfg.name} local wages set to ${Math.round(mult * 100)}%`);
    },
    [showToast]
  );

  const handleUpgradeLocalTraining = useCallback(
    (countryId: CountryId) => {
      const cfg = COUNTRY_MARKET_MAP[countryId];
      const next = upgradeLocalStaffTraining(latestStateRef.current, countryId);
      if (!next) return;
      setGameState(next);
      soundEngine.playUpgrade();
      const tier = next.globalExpansion.countries[countryId].localStaff.trainingLevel;
      showToast(`${cfg.name} local staff training upgraded to Tier ${tier}`);
    },
    [showToast]
  );

  const handleBuyIntlResearch = useCallback(
    (id: IntlResearchId) => {
      const cfg = INTL_RESEARCH_MAP[id];
      const next = buyIntlResearch(latestStateRef.current, id);
      if (!next) return;
      setGameState(next);
      soundEngine.playUpgrade();
      spawnBurst(undefined, undefined, 16, '#38BDF8');
      showToast(`Global Research unlocked: ${cfg.name}`);
    },
    [showToast, spawnBurst]
  );

  const handleInvestTreasury = useCallback(
    (amount: number) => {
      const next = investTreasury(latestStateRef.current, amount);
      if (!next) return;
      const invested = next.treasuryInvested - latestStateRef.current.treasuryInvested;
      setGameState(next);
      soundEngine.playBuy();
      showToast(`Deposited ${formatMoney(invested)} into Treasury Bonds`);
    },
    [showToast]
  );

  const handleWithdrawTreasury = useCallback(
    (amount: number) => {
      const next = withdrawTreasury(latestStateRef.current, amount);
      if (!next) return;
      const withdrawn = latestStateRef.current.treasuryInvested - next.treasuryInvested;
      setGameState(next);
      soundEngine.playClick();
      showToast(`Redeemed ${formatMoney(withdrawn)} from Treasury Bonds`);
    },
    [showToast]
  );

  const handleClaimRival = useCallback(
    (id: RivalId) => {
      const cfg = RIVAL_MAP[id];
      const next = claimRivalMilestone(latestStateRef.current, id);
      if (!next) return;
      setGameState(next);
      soundEngine.playPrestige();
      spawnBurst(undefined, undefined, 22, '#FBBF24');
      showToast(`Surpassed ${cfg.name}! +${formatMoney(cfg.rewardCash)} & +${cfg.rewardRP} RP`);
    },
    [showToast, spawnBurst]
  );

  const handleAcquireRival = useCallback(
    (id: RivalId) => {
      const cfg = RIVAL_MAP[id];
      const next = acquireRival(latestStateRef.current, id);
      if (!next) return;
      setGameState(next);
      soundEngine.playPrestige();
      spawnBurst(undefined, undefined, 24, '#38BDF8');
      showToast(`Acquired ${cfg.name}! +15% permanent global output`);
    },
    [showToast, spawnBurst]
  );

  const handleSetAIDifficulty = useCallback(
    (difficulty: AIDifficulty) => {
      setGameState((prev) => setAIDifficulty(prev, difficulty));
      showToast(`AI competition difficulty set to ${difficulty.toUpperCase()}`);
    },
    [showToast]
  );

  const handleAdjustPlayerPrice = useCallback(
    (businessId: BusinessId, targetMultiplier: number) => {
      const next = adjustPlayerBusinessPrice(latestStateRef.current, businessId, targetMultiplier);
      if (!next) return;
      setGameState(next);
      soundEngine.playClick();
      const mult = next.aiCompetition.playerPrices[businessId].multiplier;
      showToast(`${BUSINESS_MAP[businessId].name} price set to ${mult.toFixed(2)}x`);
    },
    [showToast]
  );

  const handleAcquireCompetitorBusiness = useCallback(
    (sellerId: CompetitorId, businessId: BusinessId) => {
      const res = executeCompetitorBusinessAcquisition(latestStateRef.current, sellerId, businessId);
      if (!res) return;
      setGameState(res.state);
      soundEngine.playPrestige();
      spawnBurst(undefined, undefined, 18, '#22C55E');
      showToast(
        `Acquired ${res.offer.unitsOffered}x ${res.offer.businessName} from ${res.offer.sellerName}`
      );
    },
    [showToast, spawnBurst]
  );

  const handleBorrowLoan = useCallback(
    (amount: number) => {
      const next = borrowLoan(latestStateRef.current, amount);
      if (!next) return;
      const borrowed = next.loanPrincipal - latestStateRef.current.loanPrincipal;
      setGameState(next);
      soundEngine.playBuy();
      showToast(`Borrowed ${formatMoney(borrowed)} from Credit Facility`);
    },
    [showToast]
  );

  const handleRepayLoan = useCallback(
    (amount: number) => {
      const prevLoan = latestStateRef.current.loanPrincipal;
      const next = repayLoan(latestStateRef.current, amount);
      if (!next) return;
      const repaid = prevLoan - next.loanPrincipal;
      setGameState(next);
      soundEngine.playUpgrade();
      showToast(
        next.loanPrincipal === 0
          ? `Loan repaid in full (${formatMoney(repaid)})!`
          : `Repaid ${formatMoney(repaid)} toward corporate loan`
      );
    },
    [showToast]
  );

  const handleClaimAchievement = useCallback(
    (id: AchievementId) => {
      const cfg = ACHIEVEMENT_MAP[id];
      const next = claimAchievement(latestStateRef.current, id);
      if (!next) return;
      setGameState(next);
      soundEngine.playUpgrade();
      spawnBurst(undefined, undefined, 16, '#FBBF24');
      showToast(`Achievement unlocked: ${cfg.name} (+3% global output)`);
    },
    [showToast, spawnBurst]
  );

  const handleClaimAllAchievements = useCallback(() => {
    const res = claimAllEligibleAchievements(latestStateRef.current);
    if (!res) return;
    setGameState(res.state);
    soundEngine.playPrestige();
    spawnBurst(undefined, undefined, 24, '#FBBF24');
    showToast(
      `Claimed ${res.claimed.length} achievement${res.claimed.length > 1 ? 's' : ''}!`
    );
  }, [showToast, spawnBurst]);

  const handleBuyAsset = useCallback(
    (assetId: AssetClassId, quantity: number) => {
      const cfg = ASSET_CLASS_MAP[assetId];
      const next = buyPortfolioAsset(latestStateRef.current, assetId, quantity);
      if (!next) return;
      setGameState(next);
      soundEngine.playBuy();
      showToast(`Acquired ${quantity}x ${cfg.name}`);
    },
    [showToast]
  );

  const handleSellAsset = useCallback(
    (assetId: AssetClassId, quantity: number) => {
      const cfg = ASSET_CLASS_MAP[assetId];
      const next = sellPortfolioAsset(latestStateRef.current, assetId, quantity);
      if (!next) return;
      setGameState(next);
      soundEngine.playClick();
      showToast(`Liquidated ${quantity}x ${cfg.name}`);
    },
    [showToast]
  );

  const handleUpdateSettings = useCallback((partial: Partial<GameSettings>) => {
    setGameState((prev) => {
      const next = updateSettings(prev, partial);
      if (allowAutoPersistRef.current) {
        saveGameToStorage(window.localStorage, next, Date.now());
      }
      return next;
    });
  }, []);

  const handleImportSave = useCallback(
    (rawJson: string): { ok: boolean; message: string } => {
      const res = importSaveToStorage(window.localStorage, rawJson, Date.now());
      if (!res.ok) {
        return { ok: false, message: res.message };
      }
      allowAutoPersistRef.current = true;
      setAllowAutoPersist(true);
      setSaveStatusBanner(null);
      setGameState(res.state);
      setOfflineBanner(null);
      setFinanceHistory([
        {
          timestamp: Date.now(),
          netWorth: calcNetWorth(res.state),
          perSecond: calcTotalPerSecond(res.state),
        },
      ]);
      if (cloudUserRef.current) {
        cloudAutoSyncPausedRef.current = false;
        cloudConflictRef.current = null;
        setCloudConflict(null);
        void syncStateToCloud(res.state, false, true);
      }
      soundEngine.playUpgrade();
      showToast(`Imported save (from v${res.sourceVersion}) successfully!`);
      return {
        ok: true,
        message: `Save imported cleanly (migrated from v${res.sourceVersion}).`,
      };
    },
    [showToast, syncStateToCloud]
  );

  const handleConfirmPrestige = useCallback(() => {
    const res = performPrestige(latestStateRef.current, Date.now());
    if (!res) return;
    setGameState(res.state);
    setPrestigeOpen(false);
    setOfflineBanner(null);
    persistState(res.state, false, true);
    if (cloudUserRef.current && !cloudConflictRef.current) {
      cloudAutoSyncPausedRef.current = false;
      void syncStateToCloud(res.state, false, true);
    }
    soundEngine.playPrestige();
    spawnBurst(undefined, undefined, 26, '#FBBF24');
    showToast(`Prestiged! Gained +${res.gained} Prestige Points`);
  }, [persistState, showToast, spawnBurst, syncStateToCloud]);

  const handleOpenPrestigeOrExecute = useCallback(() => {
    const cur = latestStateRef.current;
    const preview = previewPrestige(cur);
    if (!cur.settings.confirmPrestige && preview.canPrestige) {
      handleConfirmPrestige();
      return;
    }
    setPrestigeOpen(true);
  }, [handleConfirmPrestige]);

  const handleConfirmReset = useCallback(() => {
    const fresh = createInitialGameState(Date.now());
    resetGameStorage(window.localStorage);
    allowAutoPersistRef.current = true;
    setAllowAutoPersist(true);
    setSaveStatusBanner(null);
    setGameState(fresh);
    setFinanceHistory([{ timestamp: Date.now(), netWorth: 0, perSecond: 0 }]);
    setOfflineBanner(null);
    setResetOpen(false);
    setActiveTab('dashboard');
    if (cloudUserRef.current && !cloudConflictRef.current) {
      cloudAutoSyncPausedRef.current = false;
      void syncStateToCloud(fresh, false, true);
    }
    showToast('Empire reset to fresh start');
  }, [showToast, syncStateToCloud]);

  const handleToggleMute = useCallback(() => {
    handleUpdateSettings({ soundMuted: !latestStateRef.current.settings.soundMuted });
  }, [handleUpdateSettings]);

  const handleCloudSignIn = useCallback(async () => {
    setCloudSyncError(null);
    try {
      await signInWithGoogleCloud();
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      if (code === 'auth/popup-blocked') {
        const msg = 'Sign-in popup was blocked by your browser. Allow popups and try again.';
        setCloudSyncError(msg);
        showToast(msg);
        return;
      }
      const classified = extractCloudErrorMessage(err);
      setCloudSyncError(classified.message);
      showToast('Google Sign-In did not complete');
    }
  }, [showToast]);

  const handleCloudSignOut = useCallback(async () => {
    try {
      await signOutFromCloud();
      showToast('Signed out of Cloud Saves');
    } catch (err) {
      const classified = extractCloudErrorMessage(err);
      setCloudSyncError(classified.message);
    }
  }, [showToast]);

  const handleCloudSyncNow = useCallback(async () => {
    cloudAutoSyncPausedRef.current = false;
    cloudConflictRef.current = null;
    setCloudConflict(null);
    await syncStateToCloud(latestStateRef.current, true, true);
  }, [syncStateToCloud]);

  const handleCloudPullNow = useCallback(async () => {
    const user = cloudUserRef.current;
    if (!user || !user.emailVerified) return;
    setCloudSyncStatus('syncing');
    setCloudSyncError(null);
    try {
      const fetched = await fetchCloudEmpire(user.uid);
      cloudDocExistsRef.current = fetched.exists;
      if (!fetched.exists || !fetched.gameState || typeof fetched.gameState !== 'object') {
        setCloudSyncStatus('synced');
        showToast('No cloud save found yet — click Sync Now to upload');
        return;
      }
      const hydrated = sanitizeLoadedState(fetched.gameState, Date.now());
      cloudAutoSyncPausedRef.current = false;
      cloudConflictRef.current = null;
      setCloudConflict(null);
      applyCloudEmpireState(
        hydrated.state,
        hydrated.offlineEarned,
        hydrated.offlineSeconds,
        'Loaded empire from Cloud Saves'
      );
      setCloudSyncStatus('synced');
      setLastCloudSyncAt(fetched.updatedAtMs ?? Date.now());
    } catch (err) {
      const classified = extractCloudErrorMessage(err);
      if (classified.isPermission) {
        setCloudFatalError(err instanceof Error ? err : new Error(String(err)));
        return;
      }
      setCloudSyncStatus('error');
      setCloudSyncError(classified.message);
    }
  }, [applyCloudEmpireState, showToast]);

  const handleChooseCloudSave = useCallback(() => {
    const conflict = cloudConflictRef.current;
    if (!conflict) return;
    cloudAutoSyncPausedRef.current = false;
    cloudConflictRef.current = null;
    setCloudConflict(null);
    applyCloudEmpireState(
      conflict.hydratedCloudState,
      conflict.offlineEarned,
      conflict.offlineSeconds,
      'Loaded Cloud Save'
    );
    setCloudSyncStatus('synced');
    setLastCloudSyncAt(Date.now());
  }, [applyCloudEmpireState]);

  const handleChooseLocalSave = useCallback(async () => {
    setCloudModalBusy(true);
    cloudAutoSyncPausedRef.current = false;
    cloudConflictRef.current = null;
    setCloudConflict(null);
    try {
      await syncStateToCloud(latestStateRef.current, true, true);
    } finally {
      setCloudModalBusy(false);
    }
  }, [syncStateToCloud]);

  const handleCancelCloudChoice = useCallback(() => {
    cloudAutoSyncPausedRef.current = true;
    cloudConflictRef.current = null;
    setCloudConflict(null);
    setCloudSyncStatus('idle');
    setCloudSyncError('Auto-sync paused until you pick Sync Now or Load From Cloud in Settings.');
    showToast('Cloud sync paused — local progress kept');
  }, [showToast]);

  const perSecond = useMemo(() => calcTotalPerSecond(gameState), [gameState]);
  const clickValue = useMemo(() => calcClickValue(gameState), [gameState]);
  const globalMultiplier = useMemo(() => getGlobalMultiplier(gameState), [gameState]);
  const prestigePreview = useMemo(() => previewPrestige(gameState), [gameState]);
  const empireLevelInfo = useMemo(() => calcEmpireLevel(gameState), [gameState]);

  const totalBusinessesOwned = useMemo(
    () => BUSINESSES.reduce((sum, b) => sum + gameState.businesses[b.id].owned, 0),
    [gameState.businesses]
  );
  const boughtUpgradesCount = useMemo(
    () => UPGRADES.filter((u) => gameState.upgrades[u.id]).length,
    [gameState.upgrades]
  );
  const affordableUpgradesCount = useMemo(
    () =>
      UPGRADES.filter(
        (u) =>
          !gameState.upgrades[u.id] &&
          isUpgradeUnlocked(gameState, u.id) &&
          gameState.money >= u.cost
      ).length,
    [gameState]
  );
  const totalStaffCount =
    gameState.staff.workers + gameState.staff.researchers + gameState.staff.executives;
  const unlockedRegionsCount = useMemo(
    () => REGIONS.filter((r) => (gameState.regions[r.id] ?? 0) > 0).length,
    [gameState.regions]
  );
  const enteredCountriesCount = useMemo(
    () =>
      COUNTRY_MARKETS.filter((m) => gameState.globalExpansion?.countries?.[m.id]?.entered).length,
    [gameState.globalExpansion?.countries]
  );
  const achievementsClaimedCount = useMemo(
    () => ACHIEVEMENTS.filter((a) => gameState.achievements[a.id]).length,
    [gameState.achievements]
  );
  const readyAchievementsCount = useMemo(
    () =>
      ACHIEVEMENTS.filter(
        (a) => !gameState.achievements[a.id] && isAchievementEligible(gameState, a.id)
      ).length,
    [gameState]
  );
  const playerMarketRank = useMemo(() => {
    const rankings = buildMarketRankings(gameState, 'netWorth');
    const idx = rankings.findIndex((r) => r.isPlayer);
    return idx >= 0 ? idx + 1 : 6;
  }, [gameState]);

  return (
    <div className="min-h-screen flex flex-col bg-[#070D19] text-slate-100">
      <ParticleCanvas ref={particleRef} />

      <TopHud
        money={gameState.money}
        perSecond={perSecond}
        offlineEarnings={gameState.offlineEarnings}
        prestigePoints={gameState.prestigePoints}
        globalMultiplier={globalMultiplier}
        researchPoints={gameState.researchPoints}
        empireLevel={empireLevelInfo.level}
        canPrestige={prestigePreview.canPrestige}
        muted={gameState.settings.soundMuted}
        savedNotice={savedNotice}
        cloudUserEmail={cloudUser?.email ?? null}
        cloudSyncStatus={cloudSyncStatus}
        onToggleMute={handleToggleMute}
        onOpenPrestige={handleOpenPrestigeOrExecute}
        onSave={handleManualSave}
        onCloudAction={() => (cloudUser ? setSettingsOpen(true) : void handleCloudSignIn())}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenReset={() => setResetOpen(true)}
      />

      <div className="flex-1 flex max-w-[1440px] w-full mx-auto pb-20 lg:pb-0">
        <SidebarNav
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          totalBusinessesOwned={totalBusinessesOwned}
          affordableUpgradesCount={affordableUpgradesCount}
          boughtUpgradesCount={boughtUpgradesCount}
          totalUpgradesCount={UPGRADES.length}
          researchPoints={gameState.researchPoints}
          staffCount={totalStaffCount}
          unlockedRegionsCount={unlockedRegionsCount}
          enteredCountriesCount={enteredCountriesCount}
          readyAchievementsCount={readyAchievementsCount}
          achievementsClaimedCount={achievementsClaimedCount}
          totalAchievementsCount={ACHIEVEMENTS.length}
          playerMarketRank={playerMarketRank}
        />

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-8">
          {saveStatusBanner && (
            <div
              role="alert"
              data-testid="save-recovery-banner"
              className={`flex items-center justify-between gap-4 px-4 py-3 rounded-xl border text-sm ${
                saveStatusBanner.status === 'corrupted'
                  ? 'bg-rose-950/70 border-rose-500/45 text-rose-100'
                  : saveStatusBanner.status === 'recovered_from_backup'
                  ? 'bg-amber-950/60 border-amber-500/45 text-amber-100'
                  : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-100'
              }`}
            >
              <span>{saveStatusBanner.message}</span>
              <button
                type="button"
                onClick={() => setSaveStatusBanner(null)}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-900/70 hover:bg-slate-800 text-slate-200 shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <>
              <EmpireHero
                state={gameState}
                clickValue={clickValue}
                perSecond={perSecond}
                globalMultiplier={globalMultiplier}
                offlineBanner={offlineBanner}
                onDismissOfflineBanner={() => setOfflineBanner(null)}
                onClickEmpire={handleClickEmpire}
                onOpenPrestige={handleOpenPrestigeOrExecute}
                onNavigate={setActiveTab}
              />

              <UpgradesPanel
                state={gameState}
                onBuyUpgrade={handleBuyUpgrade}
                compact
                onViewAll={() => setActiveTab('upgrades')}
              />

              <BusinessGrid
                state={gameState}
                onBuy={handleBuyBusiness}
                onToggleManager={handleToggleManager}
                onInspectBusiness={setInspectedBusinessId}
                compact
                onViewAll={() => setActiveTab('businesses')}
              />
            </>
          )}

          {activeTab === 'businesses' && (
            <BusinessGrid
              state={gameState}
              onBuy={handleBuyBusiness}
              onToggleManager={handleToggleManager}
              onInspectBusiness={setInspectedBusinessId}
            />
          )}

          {activeTab === 'employees' && (
            <EmployeesPanel
              state={gameState}
              onHireStaff={handleHireStaff}
              onTrainStaff={handleTrainStaff}
              onToggleManager={handleToggleManager}
            />
          )}

          {activeTab === 'finance' && (
            <FinancePanel
              state={gameState}
              history={financeHistory}
              onInvestTreasury={handleInvestTreasury}
              onWithdrawTreasury={handleWithdrawTreasury}
              onBuyAsset={handleBuyAsset}
              onSellAsset={handleSellAsset}
              onBorrowLoan={handleBorrowLoan}
              onRepayLoan={handleRepayLoan}
            />
          )}

          {activeTab === 'research' && (
            <ResearchPanel
              state={gameState}
              onBuyResearch={handleBuyResearch}
              onBuyIntlResearch={handleBuyIntlResearch}
            />
          )}

          {activeTab === 'global' && (
            <GlobalPanel
              state={gameState}
              onExpandRegion={handleExpandRegion}
              onEnterCountry={handleEnterCountry}
              onOpenInternationalBranch={handleOpenInternationalBranch}
              onUpgradeInternationalBranch={handleUpgradeInternationalBranch}
              onUpgradeBranchOperatingLevel={handleUpgradeBranchOperatingLevel}
              onToggleBranchStatus={handleToggleBranchStatus}
              onAdjustBranchPrice={handleAdjustBranchPrice}
              onAssignBranchWorkers={handleAssignBranchWorkers}
              onHireWorkerForBranch={handleHireWorkerForBranch}
              onRecruitLocalEmployee={handleRecruitLocalEmployee}
              onAdjustCountrySalary={handleAdjustCountrySalary}
              onUpgradeLocalTraining={handleUpgradeLocalTraining}
              onBuyIntlResearch={handleBuyIntlResearch}
              onClaimRival={handleClaimRival}
              onAcquireRival={handleAcquireRival}
              onOpenCompetition={() => setActiveTab('competition')}
            />
          )}

          {activeTab === 'competition' && (
            <CompetitionPanel
              state={gameState}
              onSetDifficulty={handleSetAIDifficulty}
              onAdjustPrice={handleAdjustPlayerPrice}
              onAcquireCompetitorBusiness={handleAcquireCompetitorBusiness}
              onClaimRival={handleClaimRival}
              onAcquireRival={handleAcquireRival}
            />
          )}

          {activeTab === 'upgrades' && (
            <UpgradesPanel state={gameState} onBuyUpgrade={handleBuyUpgrade} />
          )}

          {activeTab === 'achievements' && (
            <AchievementsPanel
              state={gameState}
              onClaimAchievement={handleClaimAchievement}
              onClaimAllAchievements={handleClaimAllAchievements}
            />
          )}

          {activeTab === 'stats' && <StatsPanel state={gameState} />}
        </main>
      </div>

      <PrestigeModal
        open={prestigeOpen}
        state={gameState}
        preview={prestigePreview}
        onClose={() => setPrestigeOpen(false)}
        onConfirmPrestige={handleConfirmPrestige}
      />

      <ResetConfirmModal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirmReset={handleConfirmReset}
      />

      <BusinessUpgradeModal
        businessId={inspectedBusinessId}
        state={gameState}
        onClose={() => setInspectedBusinessId(null)}
        onModernize={handleModernizeBusiness}
        onBuyUnit={handleBuyBusiness}
      />

      <SettingsModal
        open={settingsOpen}
        state={gameState}
        exportJson={settingsOpen ? serializeSave(gameState, Date.now()) : ''}
        cloudUser={cloudUser}
        cloudSyncStatus={cloudSyncStatus}
        cloudSyncError={cloudSyncError}
        lastCloudSyncAt={lastCloudSyncAt}
        onCloudSignIn={() => void handleCloudSignIn()}
        onCloudSignOut={() => void handleCloudSignOut()}
        onCloudSyncNow={() => void handleCloudSyncNow()}
        onCloudPullNow={() => void handleCloudPullNow()}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onImportSave={handleImportSave}
      />

      <CloudSyncModal
        open={cloudConflict !== null}
        userEmail={cloudUser?.email ?? null}
        localSummary={cloudConflict?.localSummary ?? null}
        cloudSummary={cloudConflict?.cloudSummary ?? null}
        busy={cloudModalBusy}
        onChooseCloud={handleChooseCloudSave}
        onChooseLocal={() => void handleChooseLocalSave()}
        onCancel={handleCancelCloudChoice}
      />

      <ToastBanner message={toastMsg} />
    </div>
  );
}
