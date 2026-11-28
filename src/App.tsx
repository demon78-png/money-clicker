import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BusinessGrid } from './components/BusinessGrid';
import { EmpireHero } from './components/EmpireHero';
import { PrestigeModal, ResetConfirmModal, ToastBanner } from './components/Modals';
import { ParticleCanvas, type ParticleCanvasHandle } from './components/ParticleCanvas';
import { SidebarNav } from './components/SidebarNav';
import { StatsPanel } from './components/StatsPanel';
import { TopHud } from './components/TopHud';
import { UpgradesPanel } from './components/UpgradesPanel';
import { BUSINESSES, BUSINESS_MAP, SAVE_STORAGE_KEY, UPGRADES, UPGRADE_MAP } from './game/data';
import {
  applyClick,
  buyBusiness,
  buyUpgrade,
  calcClickValue,
  calcTotalPerSecond,
  createInitialGameState,
  formatMoney,
  getGlobalMultiplier,
  isUpgradeUnlocked,
  performPrestige,
  previewPrestige,
  sanitizeLoadedState,
  tickGame,
  toggleManager,
} from './game/engine';
import { soundEngine } from './game/sound';
import type { BusinessId, GameState, NavTab, UpgradeId } from './game/types';

function loadInitialEmpire(): {
  state: GameState;
  offlineBanner: { earned: number; seconds: number } | null;
} {
  if (typeof window === 'undefined') {
    return { state: createInitialGameState(), offlineBanner: null };
  }
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) {
      return { state: createInitialGameState(), offlineBanner: null };
    }
    const parsed = JSON.parse(raw);
    const { state, offlineEarned, offlineSeconds } = sanitizeLoadedState(parsed, Date.now());
    return {
      state,
      offlineBanner:
        offlineEarned >= 0.01 ? { earned: offlineEarned, seconds: offlineSeconds } : null,
    };
  } catch {
    return { state: createInitialGameState(), offlineBanner: null };
  }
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
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [prestigeOpen, setPrestigeOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const particleRef = useRef<ParticleCanvasHandle | null>(null);
  const latestStateRef = useRef<GameState>(gameState);
  latestStateRef.current = gameState;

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
    (stateToSave: GameState, notify = false) => {
      try {
        const snapshot: GameState = { ...stateToSave, lastSave: Date.now() };
        window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(snapshot));
        if (notify) {
          setSavedNotice(true);
          if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = window.setTimeout(() => setSavedNotice(false), 1600);
          showToast('Empire progress saved');
        }
      } catch {
        if (notify) showToast('Unable to save to local storage');
      }
    },
    [showToast]
  );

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

    const autoSave = window.setInterval(() => {
      persistState(latestStateRef.current, false);
    }, 15000);

    const onBeforeUnload = () => {
      persistState(latestStateRef.current, false);
    };

    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.clearInterval(interval);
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

  const handleConfirmPrestige = useCallback(() => {
    const res = performPrestige(latestStateRef.current, Date.now());
    if (!res) return;
    setGameState(res.state);
    setPrestigeOpen(false);
    setOfflineBanner(null);
    persistState(res.state, false);
    soundEngine.playPrestige();
    particleRef.current?.spawnBurst(undefined, undefined, 26, '#FBBF24');
    showToast(`Prestiged! Gained +${res.gained} Prestige Points`);
  }, [persistState, showToast]);

  const handleConfirmReset = useCallback(() => {
    const fresh = createInitialGameState(Date.now());
    try {
      window.localStorage.removeItem(SAVE_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    setGameState(fresh);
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

  return (
    <div className="min-h-screen flex flex-col bg-[#070D19] text-slate-100">
      <ParticleCanvas ref={particleRef} />

      <TopHud
        money={gameState.money}
        perSecond={perSecond}
        offlineEarnings={gameState.offlineEarnings}
        prestigePoints={gameState.prestigePoints}
        globalMultiplier={globalMultiplier}
        canPrestige={prestigePreview.canPrestige}
        muted={muted}
        savedNotice={savedNotice}
        onToggleMute={handleToggleMute}
        onOpenPrestige={() => setPrestigeOpen(true)}
        onSave={() => persistState(gameState, true)}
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
        />

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-8">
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

          {activeTab === 'upgrades' && (
            <UpgradesPanel state={gameState} onBuyUpgrade={handleBuyUpgrade} />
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
