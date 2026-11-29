import React from 'react';
import { ArrowUpRight, Building2, Coins, FlaskConical, Landmark, TrendingUp, Users, X, Zap } from 'lucide-react';
import { BUSINESSES, MARKET_EVENT_MAP, REGIONS, RESEARCH_NODES } from '../game/data';
import {
  calcPortfolioValuation,
  formatDuration,
  formatMoney,
  formatRate,
  previewPrestige,
} from '../game/engine';
import type { GameState, NavTab } from '../game/types';
import { SkylineBackdropSvg } from './Icons';

interface EmpireHeroProps {
  state: GameState;
  clickValue: number;
  perSecond: number;
  globalMultiplier: number;
  offlineBanner: { earned: number; seconds: number } | null;
  onDismissOfflineBanner: () => void;
  onClickEmpire: (clientX?: number, clientY?: number) => void;
  onOpenPrestige: () => void;
  onNavigate?: (tab: NavTab) => void;
}

export function EmpireHero({
  state,
  clickValue,
  perSecond,
  globalMultiplier,
  offlineBanner,
  onDismissOfflineBanner,
  onClickEmpire,
  onOpenPrestige,
  onNavigate,
}: EmpireHeroProps) {
  const prestige = previewPrestige(state);
  const nextLockedBiz = BUSINESSES.find(
    (b) => state.businesses[b.id].owned === 0 && state.money < b.baseCost && state.lifetimeEarned < b.baseCost
  );

  const nextTarget = nextLockedBiz
    ? {
        label: `Unlock ${nextLockedBiz.name}`,
        current: state.money,
        goal: nextLockedBiz.baseCost,
        progress: Math.min(1, state.money / nextLockedBiz.baseCost),
      }
    : state.businesses.lemonade.owned === 0
    ? {
        label: 'Purchase First Lemonade Stand',
        current: state.money,
        goal: BUSINESSES[0].baseCost,
        progress: Math.min(1, state.money / BUSINESSES[0].baseCost),
      }
    : {
        label: prestige.canPrestige
          ? `Prestige Ready (+${prestige.gainablePoints} PP)`
          : 'Next Prestige Point ($1.00T run earned)',
        current: state.lifetimeEarned,
        goal: prestige.nextPointLifetimeRequired,
        progress: prestige.progressToNextPoint,
      };

  const handleBtnClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX > 0 ? e.clientX : rect.left + rect.width / 2;
    const y = e.clientY > 0 ? e.clientY : rect.top + rect.height / 2;
    onClickEmpire(x, y);
  };

  const totalOwned = BUSINESSES.reduce((sum, b) => sum + state.businesses[b.id].owned, 0);
  const totalStaff = state.staff.workers + state.staff.researchers + state.staff.executives;
  const completedResearch = RESEARCH_NODES.filter((r) => state.research[r.id]).length;
  const unlockedRegions = REGIONS.filter((r) => (state.regions[r.id] ?? 0) > 0).length;
  const portfolioTotal = state.treasuryInvested + calcPortfolioValuation(state);

  return (
    <section className="space-y-4">
      {offlineBanner && offlineBanner.earned > 0 && (
        <div
          role="status"
          className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl bg-sky-950/60 border border-sky-500/35 text-sm"
        >
          <div className="flex items-center gap-3 min-w-0">
            <TrendingUp className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <p className="text-slate-200 truncate">
              Welcome back — your empire generated{' '}
              <span className="font-mono tabular-nums font-bold text-emerald-400">
                +{formatMoney(offlineBanner.earned)}
              </span>{' '}
              while offline ({formatDuration(offlineBanner.seconds)} at 50% rate).
            </p>
          </div>
          <button
            type="button"
            onClick={onDismissOfflineBanner}
            aria-label="Dismiss offline earnings notice"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {state.activeEvent && MARKET_EVENT_MAP[state.activeEvent.id] && (
        <div
          role="status"
          data-testid="market-event-banner"
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-amber-950/45 border border-amber-400/40 text-sm"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
              <Zap className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="font-display font-bold text-amber-300 text-xs sm:text-sm">
                Market Event: {MARKET_EVENT_MAP[state.activeEvent.id].name}
              </div>
              <p className="text-xs text-slate-200">
                {MARKET_EVENT_MAP[state.activeEvent.id].desc}
              </p>
            </div>
          </div>
          <div
            data-testid="market-event-timer"
            className="font-mono tabular-nums text-xs font-bold text-amber-300 bg-[#0B1324] border border-amber-400/35 px-2.5 py-1 rounded-lg shrink-0"
          >
            {Math.ceil(state.activeEvent.remainingSeconds)}s left
          </div>
        </div>
      )}

      <div className="relative overflow-hidden rounded-2xl bg-[#0F182B] border border-slate-800 p-6 lg:p-7">
        {/* Skyline visual positioned in open middle-right gap */}
        <div className="pointer-events-none hidden md:block absolute right-28 lg:right-44 bottom-0 w-[400px] opacity-65">
          <SkylineBackdropSvg className="w-full h-auto" />
        </div>

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-[1fr_auto] gap-6 items-center">
          <div className="space-y-4 max-w-xl">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-400">
              <span>Empire Treasury</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-300">
                {globalMultiplier.toFixed(2)}x Global Multiplier
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-300">
                {state.totalClicks.toLocaleString()} Clicks
              </span>
            </div>

            <div>
              <div
                data-testid="hero-money"
                className="font-display font-extrabold text-4xl sm:text-5xl text-amber-400 tabular-nums tracking-tight"
              >
                {formatMoney(state.money)}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-300 font-mono tabular-nums">
                <span>
                  <span className="text-sky-400 font-semibold">+{formatMoney(clickValue)}</span> / click
                </span>
                <span className="text-slate-600" aria-hidden="true">|</span>
                <span>
                  <span className="text-emerald-400 font-semibold">+{formatRate(perSecond)}</span> passive
                </span>
              </div>
            </div>

            {/* Next Milestone Progress */}
            <div className="pt-1 space-y-1.5 max-w-md">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">{nextTarget.label}</span>
                <span className="font-mono tabular-nums text-slate-400">
                  {formatMoney(nextTarget.current)} / {formatMoney(nextTarget.goal)}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-[width] duration-200"
                  style={{ width: `${Math.round(nextTarget.progress * 100)}%` }}
                />
              </div>
              {prestige.canPrestige && (
                <button
                  type="button"
                  onClick={onOpenPrestige}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 hover:text-amber-300 pt-1"
                >
                  <span>Claim +{prestige.gainablePoints} Prestige Points</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Primary Click Action */}
          <div className="flex flex-col items-start md:items-center gap-2.5">
            <button
              type="button"
              id="clickBtn"
              data-testid="build-empire-btn"
              onClick={handleBtnClick}
              className="group relative w-full md:w-44 h-28 md:h-44 rounded-2xl md:rounded-full bg-gradient-to-br from-sky-400 via-sky-500 to-blue-600 text-slate-950 font-display font-extrabold shadow-lg shadow-sky-500/20 border border-sky-300/60 hover:from-sky-300 hover:to-blue-500 active:scale-95 transition-transform duration-100 flex flex-col items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300/60"
            >
              <Coins className="w-7 h-7 text-slate-950/90 transition-transform duration-150 group-hover:scale-110" aria-hidden="true" />
              <span className="text-base tracking-tight">Build Empire</span>
              <span className="font-mono tabular-nums text-xs font-bold text-slate-950/80">
                +{formatMoney(clickValue)}
              </span>
            </button>
            <span className="text-xs text-slate-300">
              Click or press <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-[11px] text-slate-100">E</kbd>
            </span>
          </div>
        </div>
      </div>

      {/* Quick Actions Command Strip */}
      {onNavigate && (
        <div
          data-testid="quick-actions"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3"
        >
          <button
            type="button"
            data-testid="quick-action-businesses"
            onClick={() => onNavigate('businesses')}
            className="group text-left rounded-xl bg-[#0F182B] border border-slate-800 hover:border-sky-500/50 p-3.5 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
              <span className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-sky-400" aria-hidden="true" />
                <span>Manage Ventures</span>
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-sky-400" aria-hidden="true" />
            </div>
            <div className="mt-1 font-mono tabular-nums text-[11px] text-slate-400">
              {totalOwned} units · Modernize tiers
            </div>
          </button>

          <button
            type="button"
            data-testid="quick-action-employees"
            onClick={() => onNavigate('employees')}
            className="group text-left rounded-xl bg-[#0F182B] border border-slate-800 hover:border-emerald-500/50 p-3.5 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
              <span className="flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                <span>Hire & Train Staff</span>
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-400" aria-hidden="true" />
            </div>
            <div className="mt-1 font-mono tabular-nums text-[11px] text-slate-400">
              {totalStaff} staff · Lvl {state.staff.trainingLevel} training
            </div>
          </button>

          <button
            type="button"
            data-testid="quick-action-research"
            onClick={() => onNavigate('research')}
            className="group text-left rounded-xl bg-[#0F182B] border border-slate-800 hover:border-amber-400/50 p-3.5 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
              <span className="flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <span>Research & Tech</span>
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-amber-400" aria-hidden="true" />
            </div>
            <div className="mt-1 font-mono tabular-nums text-[11px] text-slate-400">
              {state.researchPoints.toFixed(1)} RP · {completedResearch}/{RESEARCH_NODES.length} nodes
            </div>
          </button>

          <button
            type="button"
            data-testid="quick-action-finance"
            onClick={() => onNavigate('finance')}
            className="group text-left rounded-xl bg-[#0F182B] border border-slate-800 hover:border-sky-400/50 p-3.5 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
              <span className="flex items-center gap-2">
                <Landmark className="w-4 h-4 text-sky-400" aria-hidden="true" />
                <span>Capital & Assets</span>
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-sky-400" aria-hidden="true" />
            </div>
            <div className="mt-1 font-mono tabular-nums text-[11px] text-slate-400">
              {formatMoney(portfolioTotal)} invested · {unlockedRegions}/6 regions
            </div>
          </button>
        </div>
      )}
    </section>
  );
}
