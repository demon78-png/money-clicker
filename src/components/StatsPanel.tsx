import React from 'react';
import { BUSINESSES, MARKET_EVENT_MAP, UPGRADES } from '../game/data';
import {
  calcBusinessPerSecond,
  calcClickValue,
  calcPortfolioValuation,
  calcTotalPerSecond,
  calcTotalPortfolioPerSecond,
  formatDuration,
  formatMoney,
  formatRate,
  getEffectiveManagerMultiplier,
  getMultiplierBreakdown,
  previewPrestige,
} from '../game/engine';
import type { GameState } from '../game/types';

interface StatsPanelProps {
  state: GameState;
}

export function StatsPanel({ state }: StatsPanelProps) {
  const totalPerSec = calcTotalPerSecond(state);
  const portfolioRate = calcTotalPortfolioPerSecond(state);
  const portfolioValue = calcPortfolioValuation(state);
  const clickValue = calcClickValue(state);
  const multipliers = getMultiplierBreakdown(state);
  const prestige = previewPrestige(state);
  const managerBonusPct = Math.round((getEffectiveManagerMultiplier(state) - 1) * 100);

  const totalUnits = BUSINESSES.reduce((sum, b) => sum + state.businesses[b.id].owned, 0);
  const activeManagers = BUSINESSES.filter((b) => state.managers[b.id]).length;
  const boughtUpgrades = UPGRADES.filter((u) => state.upgrades[u.id]).length;
  const activeMarketEvent = state.activeEvent ? MARKET_EVENT_MAP[state.activeEvent.id] : null;

  const businessBreakdown = BUSINESSES.map((b) => {
    const rate = calcBusinessPerSecond(state, b.id);
    const share = totalPerSec > 0 ? (rate / totalPerSec) * 100 : 0;
    return {
      ...b,
      owned: state.businesses[b.id].owned,
      level: state.businesses[b.id].level,
      modTier: state.businessModernization?.[b.id] ?? 0,
      managerActive: state.managers[b.id],
      rate,
      share,
    };
  });

  const hasAnyBonus =
    multipliers.upgradeMultipliers.length > 0 ||
    state.prestigePoints > 0 ||
    multipliers.staffMultiplier > 1 ||
    multipliers.researchMultiplier > 1 ||
    multipliers.regionMultiplier > 1 ||
    multipliers.achievementMultiplier > 1 ||
    multipliers.acquisitionMultiplier > 1;

  return (
    <section data-testid="stats-panel" className="space-y-6">
      <div>
        <h2 className="font-display font-bold text-lg text-slate-50">Empire Ledger & Statistics</h2>
        <p className="text-xs text-slate-400">
          Live breakdown of cash flow, multipliers, and operational footprint.
        </p>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-4 space-y-1">
          <div className="text-xs text-slate-400">Run Lifetime Earned</div>
          <div className="font-mono tabular-nums font-bold text-xl text-amber-400">
            {formatMoney(state.lifetimeEarned)}
          </div>
          <div className="text-[11px] text-slate-400 font-mono tabular-nums">
            All-time: {formatMoney(state.lifetimeAllTimeEarned)}
          </div>
        </div>

        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-4 space-y-1">
          <div className="text-xs text-slate-400">Passive Income Rate</div>
          <div className="font-mono tabular-nums font-bold text-xl text-emerald-400">
            +{formatRate(totalPerSec)}
          </div>
          <div className="text-[11px] text-slate-400 font-mono tabular-nums">
            Click power: +{formatMoney(clickValue)}
          </div>
        </div>

        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-4 space-y-1">
          <div className="text-xs text-slate-400">Global Multiplier</div>
          <div className="font-mono tabular-nums font-bold text-xl text-sky-400">
            {multipliers.totalMultiplier.toFixed(2)}x
          </div>
          <div className="text-[11px] text-slate-400 font-mono tabular-nums">
            Prestige bonus: {multipliers.prestigeMultiplier.toFixed(2)}x
          </div>
        </div>

        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-4 space-y-1">
          <div className="text-xs text-slate-400">Empire Operations</div>
          <div className="font-mono tabular-nums font-bold text-xl text-slate-100">
            {totalUnits.toLocaleString()} {totalUnits === 1 ? 'Unit' : 'Units'}
          </div>
          <div className="text-[11px] text-slate-400 font-mono tabular-nums">
            {activeManagers} Auto {activeManagers === 1 ? 'Manager' : 'Managers'} · {boughtUpgrades}/{UPGRADES.length} Upgrades
          </div>
        </div>
      </div>

      {/* Two-Column Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Contribution by Venture */}
        <div className="lg:col-span-2 rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-slate-100">
              Revenue Share by Business
            </h3>
            <span className="font-mono tabular-nums text-xs text-slate-400">
              Total +{formatRate(totalPerSec)}
            </span>
          </div>

          <div className="space-y-3">
            {businessBreakdown.map((item) => (
              <div key={item.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-slate-200">
                    <span className="font-semibold">{item.name}</span>
                    <span className="text-slate-500 font-mono tabular-nums">
                      x{item.owned} (Lvl {item.level}
                      {item.modTier > 0 ? ` · T${item.modTier}` : ''})
                    </span>
                    {item.managerActive && (
                      <span className="text-emerald-400 font-mono tabular-nums font-semibold">
                        · Mgr +{managerBonusPct}%
                      </span>
                    )}
                  </div>
                  <div className="font-mono tabular-nums text-slate-300">
                    <span className="text-emerald-400">+{formatRate(item.rate)}</span>
                    <span className="text-slate-500 ml-2">({item.share.toFixed(1)}%)</span>
                  </div>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-[width] duration-200"
                    style={{ width: `${Math.min(100, item.share)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Multiplier & Activity Summary */}
        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
          <h3 className="font-display font-bold text-sm text-slate-100">
            Multiplier & Session Summary
          </h3>

          <dl className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-slate-800/80">
              <dt className="text-slate-400">Total Clicks</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-100">
                {state.totalClicks.toLocaleString()}
              </dd>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-800/80">
              <dt className="text-slate-400">Active Play Time</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-100">
                {formatDuration(state.playTimeSeconds)}
              </dd>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-800/80">
              <dt className="text-slate-400">Total Prestiges</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-100">
                {state.totalPrestiges}
              </dd>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-800/80">
              <dt className="text-slate-400">Prestige Points Held</dt>
              <dd className="font-mono tabular-nums font-semibold text-amber-400">
                {state.prestigePoints} PP ({prestige.currentMultiplier.toFixed(2)}x)
              </dd>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-800/80">
              <dt className="text-slate-400">Claimable Prestige</dt>
              <dd className="font-mono tabular-nums font-semibold text-sky-400">
                +{prestige.gainablePoints} PP
              </dd>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-800/80">
              <dt className="text-slate-400">Outstanding Loan Debt</dt>
              <dd className="font-mono tabular-nums font-semibold text-rose-400">
                {formatMoney(state.loanPrincipal)} ({state.totalLoansRepaid} repaid)
              </dd>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-800/80">
              <dt className="text-slate-400">Asset Portfolio Yield</dt>
              <dd className="font-mono tabular-nums font-semibold text-emerald-400">
                +{formatRate(portfolioRate)} ({formatMoney(portfolioValue)})
              </dd>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-800/80">
              <dt className="text-slate-400">Active Market Event</dt>
              <dd className="font-mono tabular-nums font-semibold text-amber-300">
                {activeMarketEvent
                  ? `${activeMarketEvent.name} (${Math.ceil(state.activeEvent!.remainingSeconds)}s)`
                  : 'None'}
              </dd>
            </div>
          </dl>

          <div className="pt-2 space-y-1.5">
            <div className="text-xs font-semibold text-slate-300">Active Multiplier Sources</div>
            {!hasAnyBonus ? (
              <p className="text-xs text-slate-400">
                Base 1.00x rate active. Recruit staff, research tech, claim achievements, expand globally, or prestige to compound growth.
              </p>
            ) : (
              <ul className="space-y-1 text-xs">
                {state.prestigePoints > 0 && (
                  <li className="flex items-center justify-between text-amber-300">
                    <span>Prestige Points ({state.prestigePoints})</span>
                    <span className="font-mono tabular-nums">{multipliers.prestigeMultiplier.toFixed(2)}x</span>
                  </li>
                )}
                {multipliers.staffMultiplier > 1 && (
                  <li className="flex items-center justify-between text-sky-300">
                    <span>Corporate Staff</span>
                    <span className="font-mono tabular-nums">{multipliers.staffMultiplier.toFixed(2)}x</span>
                  </li>
                )}
                {multipliers.researchMultiplier > 1 && (
                  <li className="flex items-center justify-between text-sky-300">
                    <span>Research & Tech</span>
                    <span className="font-mono tabular-nums">{multipliers.researchMultiplier.toFixed(2)}x</span>
                  </li>
                )}
                {multipliers.regionMultiplier > 1 && (
                  <li className="flex items-center justify-between text-emerald-300">
                    <span>Global Expansion</span>
                    <span className="font-mono tabular-nums">{multipliers.regionMultiplier.toFixed(2)}x</span>
                  </li>
                )}
                {multipliers.achievementMultiplier > 1 && (
                  <li className="flex items-center justify-between text-amber-300">
                    <span>Achievement Synergy</span>
                    <span className="font-mono tabular-nums">{multipliers.achievementMultiplier.toFixed(2)}x</span>
                  </li>
                )}
                {multipliers.acquisitionMultiplier > 1 && (
                  <li className="flex items-center justify-between text-sky-300">
                    <span>Competitor Acquisitions</span>
                    <span className="font-mono tabular-nums">{multipliers.acquisitionMultiplier.toFixed(2)}x</span>
                  </li>
                )}
                {multipliers.upgradeMultipliers.map((m) => (
                  <li key={m.id} className="flex items-center justify-between text-emerald-300">
                    <span>{m.name}</span>
                    <span className="font-mono tabular-nums">{m.factor}x</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
