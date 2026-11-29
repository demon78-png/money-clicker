import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AchievementsPanel } from './components/AchievementsPanel';
import { BusinessGrid } from './components/BusinessGrid';
import { EmployeesPanel } from './components/EmployeesPanel';
import { EmpireHero } from './components/EmpireHero';
import { FinancePanel } from './components/FinancePanel';
import { GlobalPanel } from './components/GlobalPanel';
import { PrestigeModal, ResetConfirmModal, ToastBanner } from './components/Modals';
import { ParticleCanvas, type ParticleCanvasHandle } from './components/ParticleCanvas';
import { ResearchPanel } from './components/ResearchPanel';
import { SidebarNav } from './components/SidebarNav';
import { StatsPanel } from './components/StatsPanel';
import { TopHud } from './components/TopHud';
import { UpgradesPanel } from './components/UpgradesPanel';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_MAP,
  BUSINESSES,
  BUSINESS_MAP,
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
  applyClick,
  borrowLoan,
  buyBusiness,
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
  expandRegion,
  formatMoney,
  getGlobalMultiplier,
  hireStaff,
  investTreasury,
  isAchievementEligible,
  isUpgradeUnlocked,
  performPrestige,
  previewPrestige,
  repayLoan,
  tickGame,
  toggleManager,
  trainStaff,
  withdrawTreasury,
} from './game/engine';
import { soundEngine } from './game/sound';
import { loadSaveFromStorage, resetGameStorage, saveGameToStorage } from './game/storage';
import type {
  AchievementId,
  BusinessId,
  FinancePoint,
  GameState,
  NavTab,
  RegionId,
  ResearchId,
  RivalId,
  SaveLoadStatus,
  StaffRole,
  UpgradeId,
} from './game/types';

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
  const [muted, setMuted] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [financeHistory, setFinanceHistory] = useState<FinancePoint[]>(() => [
    {
      timestamp: Date.now(),
      netWorth: calcNetWorth(initialRef.current!.state),
      perSecond: calcTotalPerSecond(initialRef.current!.state),
    },
  ]);

  const particleRef = useRef<ParticleCanvasHandle | null>(null);
  const latestStateRef = useRef<GameState>(gameState);
  latestStateRef.current = gameState;
  const allowAutoPersistRef = useRef<boolean>(allowAutoPersist);
  allowAutoPersistRef.current = allowAutoPersist;

  const toastTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2200);
  }, []);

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
  }, [persistState]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  // Set game state attribute for accessibility/testability
  useEffect(() => {
    document.body.dataset.state = prestigeOpen || resetOpen ? 'paused' : 'playing';
  }, [prestigeOpen, resetOpen]);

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

    const onBeforeUnload = () => {
      persistState(latestStateRef.current, false);
    };

    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.clearInterval(interval);
      window.clearInterval(historySample);
      window.clearInterval(autoSave);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [persistState]);

  const handleClickEmpire = useCallback((clientX?: number, clientY?: number) => {
    setGameState((prev) => applyClick(prev).state);
    soundEngine.playClick();
    particleRef.current?.spawnBurst(clientX, clientY, 8, '#FBBF24');
  }, []);

  // Keyboard shortcut 'E' to earn when no modal is open
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (prestigeOpen || resetOpen) return;
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'e' || e.key === 'E') {
        handleClickEmpire();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [prestigeOpen, resetOpen, handleClickEmpire]);

  const handleBuyBusiness = useCallback(
    (id: BusinessId, quantity: number) => {
      const cfg = BUSINESS_MAP[id];
      const result = buyBusiness(latestStateRef.current, id, quantity);
      if (!result) return;
      setGameState(result.state);
      soundEngine.playBuy();
      particleRef.current?.spawnBurst(undefined, undefined, 10, '#38BDF8');
      showToast(`Acquired ${result.bought}x ${cfg.name} for ${formatMoney(result.cost)}`);
    },
    [showToast]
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
      particleRef.current?.spawnBurst(undefined, undefined, 14, '#22C55E');
      showToast(`Researched ${cfg.name}`);
    },
    [showToast]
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
      particleRef.current?.spawnBurst(undefined, undefined, 16, '#38BDF8');
      showToast(`Research completed: ${cfg.name}`);
    },
    [showToast]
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
      particleRef.current?.spawnBurst(undefined, undefined, 22, '#FBBF24');
      showToast(`Surpassed ${cfg.name}! +${formatMoney(cfg.rewardCash)} & +${cfg.rewardRP} RP`);
    },
    [showToast]
  );

  const handleAcquireRival = useCallback(
    (id: RivalId) => {
      const cfg = RIVAL_MAP[id];
      const next = acquireRival(latestStateRef.current, id);
      if (!next) return;
      setGameState(next);
      soundEngine.playPrestige();
      particleRef.current?.spawnBurst(undefined, undefined, 24, '#38BDF8');
      showToast(`Acquired ${cfg.name}! +15% permanent global output`);
    },
    [showToast]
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
      particleRef.current?.spawnBurst(undefined, undefined, 16, '#FBBF24');
      showToast(`Achievement unlocked: ${cfg.name} (+3% global output)`);
    },
    [showToast]
  );

  const handleClaimAllAchievements = useCallback(() => {
    const res = claimAllEligibleAchievements(latestStateRef.current);
    if (!res) return;
    setGameState(res.state);
    soundEngine.playPrestige();
    particleRef.current?.spawnBurst(undefined, undefined, 24, '#FBBF24');
    showToast(
      `Claimed ${res.claimed.length} achievement${res.claimed.length > 1 ? 's' : ''}!`
    );
  }, [showToast]);

  const handleConfirmPrestige = useCallback(() => {
    const res = performPrestige(latestStateRef.current, Date.now());
    if (!res) return;
    setGameState(res.state);
    setPrestigeOpen(false);
    setOfflineBanner(null);
    persistState(res.state, false, true);
    soundEngine.playPrestige();
    particleRef.current?.spawnBurst(undefined, undefined, 26, '#FBBF24');
    showToast(`Prestiged! Gained +${res.gained} Prestige Points`);
  }, [persistState, showToast]);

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
    showToast('Empire reset to fresh start');
  }, [showToast]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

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
        muted={muted}
        savedNotice={savedNotice}
        onToggleMute={handleToggleMute}
        onOpenPrestige={() => setPrestigeOpen(true)}
        onSave={handleManualSave}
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
          readyAchievementsCount={readyAchievementsCount}
          achievementsClaimedCount={achievementsClaimedCount}
          totalAchievementsCount={ACHIEVEMENTS.length}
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
                onOpenPrestige={() => setPrestigeOpen(true)}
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
              onBorrowLoan={handleBorrowLoan}
              onRepayLoan={handleRepayLoan}
            />
          )}

          {activeTab === 'research' && (
            <ResearchPanel state={gameState} onBuyResearch={handleBuyResearch} />
          )}

          {activeTab === 'global' && (
            <GlobalPanel
              state={gameState}
              onExpandRegion={handleExpandRegion}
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

      <ToastBanner message={toastMsg} />
    </div>
  );
}
