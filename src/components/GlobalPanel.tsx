import React, { useState } from 'react';
import { Briefcase, Check, Globe, Lock, Swords, Trophy } from 'lucide-react';
import { calcCompetitorNetWorth, calcCompetitorRevenuePerSecond } from '../game/competitionEngine';
import { REGIONS, REGION_MAP, RIVALS, RIVAL_ACQUISITION_BONUS } from '../game/data';
import {
  calcEmpireLevel,
  calcExpansionDiscount,
  calcNetWorth,
  calcRegionMultiplier,
  calcRivalAcquisitionMultiplier,
  formatMoney,
  formatRate,
  getRegionNextCost,
  getRivalBuyoutCost,
} from '../game/engine';
import type { GameState, RegionId, RivalId } from '../game/types';

interface GlobalPanelProps {
  state: GameState;
  onExpandRegion: (id: RegionId) => void;
  onClaimRival: (id: RivalId) => void;
  onAcquireRival: (id: RivalId) => void;
  onOpenCompetition?: () => void;
}

const MAP_HUBS: Array<{ id: RegionId; x: number; y: number; short: string }> = [
  { id: 'north_america', x: 135, y: 95, short: 'NA' },
  { id: 'south_america', x: 185, y: 195, short: 'SA' },
  { id: 'europe', x: 300, y: 80, short: 'EU' },
  { id: 'middle_east_africa', x: 325, y: 155, short: 'MEA' },
  { id: 'asia_pacific', x: 435, y: 105, short: 'APAC' },
  { id: 'oceania', x: 485, y: 205, short: 'OCE' },
];

export function GlobalPanel({
  state,
  onExpandRegion,
  onClaimRival,
  onAcquireRival,
  onOpenCompetition,
}: GlobalPanelProps) {
  const [selectedRegion, setSelectedRegion] = useState<RegionId>('europe');

  const regionMult = calcRegionMultiplier(state);
  const acquisitionMult = calcRivalAcquisitionMultiplier(state);
  const netWorth = calcNetWorth(state);
  const empireLevel = calcEmpireLevel(state);
  const discountPct = Math.round(calcExpansionDiscount(state) * 100);

  const unlockedCount = REGIONS.filter((r) => (state.regions[r.id] ?? 0) > 0).length;

  // Dynamic market rank computed against rivals + player net worth
  const leaderboard = [
    ...RIVALS.map((r) => ({
      id: r.id,
      name: r.name,
      netWorth: r.targetNetWorth,
      isPlayer: false,
    })),
    {
      id: 'player' as const,
      name: 'Your Empire',
      netWorth,
      isPlayer: true,
    },
  ].sort((a, b) => b.netWorth - a.netWorth);

  const playerRank = leaderboard.findIndex((item) => item.isPlayer) + 1;
  const activeCfg = REGION_MAP[selectedRegion];
  const activePct = state.regions[selectedRegion] ?? 0;
  const nextStep = getRegionNextCost(state, selectedRegion);
  const canAffordStep =
    nextStep !== null && state.money >= nextStep.cash && state.researchPoints >= nextStep.rp;

  return (
    <section data-testid="global-panel" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-50">
            Global Expansion & Market Rivals
          </h2>
          <p className="text-xs text-slate-400">
            Open international markets for permanent regional multipliers and climb the corporate rankings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-slate-300">
          <span className="whitespace-nowrap">Regions: <strong className="text-white">{unlockedCount}/6</strong></span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="whitespace-nowrap">Regional Bonus: <strong className="text-emerald-400">{regionMult.toFixed(2)}x</strong></span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="whitespace-nowrap">Global Rank: <strong data-testid="global-rank" className="text-amber-400">#{playerRank}</strong></span>
        </div>
      </div>

      {/* World Map + Regional Presence Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <h3 className="font-display font-bold text-sm text-slate-100">
              Global Presence Map
            </h3>
            {discountPct > 0 && (
              <span className="font-mono tabular-nums text-emerald-400">
                Expansion discount: -{discountPct}%
              </span>
            )}
          </div>

          <svg
            viewBox="0 0 580 260"
            className="w-full h-56 rounded-lg bg-[#081020] border border-slate-800/90"
            role="img"
            aria-label="Global expansion map showing regional hubs"
          >
            {/* Stylized continental landmasses */}
            <g fill="#16243D" stroke="#24385C" strokeWidth="1">
              <path d="M55,55 L175,45 L205,85 L165,125 L110,130 L75,105 Z" />
              <path d="M150,145 L210,150 L225,195 L190,235 L160,210 Z" />
              <path d="M265,55 L340,48 L350,95 L275,102 Z" />
              <path d="M275,115 L360,115 L370,185 L320,215 L285,170 Z" />
              <path d="M355,55 L495,55 L515,115 L435,145 L370,120 Z" />
              <path d="M445,180 L520,175 L535,220 L460,225 Z" />
            </g>

            {/* Trade routes from headquarters (North America) */}
            {MAP_HUBS.filter((h) => h.id !== 'north_america').map((hub) => {
              const unlocked = (state.regions[hub.id] ?? 0) > 0;
              return (
                <line
                  key={`route-${hub.id}`}
                  x1={135}
                  y1={95}
                  x2={hub.x}
                  y2={hub.y}
                  stroke={unlocked ? '#38BDF8' : '#1E293B'}
                  strokeWidth={unlocked ? 1.6 : 1}
                  strokeDasharray={unlocked ? undefined : '4 4'}
                />
              );
            })}

            {/* Clickable Regional Hub Nodes */}
            {MAP_HUBS.map((hub) => {
              const pct = state.regions[hub.id] ?? 0;
              const unlocked = pct > 0;
              const isSelected = selectedRegion === hub.id;
              return (
                <g
                  key={hub.id}
                  onClick={() => setSelectedRegion(hub.id)}
                  style={{ cursor: 'pointer' }}
                >
                  <circle
                    cx={hub.x}
                    cy={hub.y}
                    r={isSelected ? 17 : 14}
                    fill={pct >= 100 ? '#10B981' : unlocked ? '#38BDF8' : '#1E293B'}
                    stroke={isSelected ? '#FBBF24' : '#0F172A'}
                    strokeWidth={isSelected ? 2.5 : 1.5}
                  />
                  <text
                    x={hub.x}
                    y={hub.y + 4}
                    textAnchor="middle"
                    fill={unlocked ? '#090F1D' : '#94A3B8'}
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {hub.short}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Region Selector Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {REGIONS.map((reg) => {
              const pct = state.regions[reg.id] ?? 0;
              const active = selectedRegion === reg.id;
              return (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => setSelectedRegion(reg.id)}
                  className={`text-left rounded-lg border p-3 space-y-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#172540] border-sky-400'
                      : 'bg-[#0B1324] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-100 truncate">{reg.name}</span>
                    <span
                      className={`font-mono tabular-nums font-bold shrink-0 ml-1 ${
                        pct >= 100 ? 'text-emerald-400' : pct > 0 ? 'text-sky-400' : 'text-slate-500'
                      }`}
                    >
                      {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-[width] duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Region Action Card */}
        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-500/35 flex items-center justify-center text-sky-400">
                <Globe className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-[11px] font-mono text-slate-400">
                  Market Presence: {activePct}%
                </div>
                <h3 className="font-display font-bold text-base text-slate-100">
                  {activeCfg.name}
                </h3>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">{activeCfg.desc}</p>

            <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Unlock Bonus</span>
                <span className="font-mono tabular-nums text-emerald-400 font-semibold">
                  +{Math.round(activeCfg.bonusPerUnlock * 100)}% global
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Full Control (100%)</span>
                <span className="font-mono tabular-nums text-amber-400 font-semibold">
                  +{Math.round(activeCfg.bonusAtFull * 100)}% additional
                </span>
              </div>
              {nextStep && (
                <>
                  <div className="border-t border-slate-800 pt-2 flex items-center justify-between">
                    <span className="text-slate-400">Cash Required</span>
                    <span className="font-mono tabular-nums font-bold text-amber-400">
                      {formatMoney(nextStep.cash)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Research Required</span>
                    <span className="font-mono tabular-nums font-bold text-sky-400">
                      {nextStep.rp} RP
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            data-testid={`expand-region-${selectedRegion}`}
            onClick={() => onExpandRegion(selectedRegion)}
            disabled={!canAffordStep}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
          >
            {nextStep === null ? (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Market 100% Dominated</span>
              </>
            ) : !canAffordStep ? (
              <span>
                {state.money < nextStep.cash && state.researchPoints < nextStep.rp
                  ? 'Need Cash & RP'
                  : state.money < nextStep.cash
                  ? 'Need More Cash'
                  : 'Need More RP'}
              </span>
            ) : nextStep.isUnlock ? (
              <span>Open Market (25%)</span>
            ) : (
              <span>Expand Presence (+25%)</span>
            )}
          </button>
        </div>
      </div>

      {/* Empire Level & Corporate Rivals */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-400/15 border border-amber-400/35 flex items-center justify-center text-amber-400 font-display font-extrabold text-base">
              {empireLevel.level}
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Empire Progression</div>
              <h3 className="font-display font-bold text-sm text-slate-100">
                Level {empireLevel.level} · {empireLevel.title}
              </h3>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-400">
              <span>XP Progress</span>
              <span>{Math.round(empireLevel.progress * 100)}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-amber-400 transition-[width] duration-200"
                style={{ width: `${Math.round(empireLevel.progress * 100)}%` }}
              />
            </div>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            Empire Level advances automatically from all-time revenue, staff recruitment, technology breakthroughs, and global expansion.
          </p>
        </div>

        <div className="lg:col-span-2 rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-sm text-slate-100">
                Market Competitors & Strategic Buyouts
              </h3>
              <p className="text-[11px] text-slate-400">
                Surpass rival milestones, then acquire their operations for +{Math.round(RIVAL_ACQUISITION_BONUS * 100)}% permanent global output each (active: {acquisitionMult.toFixed(2)}x).
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono tabular-nums text-xs text-slate-400">
                Your Net Worth: {formatMoney(netWorth)}
              </span>
              {onOpenCompetition && (
                <button
                  type="button"
                  onClick={onOpenCompetition}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-500/15 border border-sky-500/35 text-sky-300 hover:bg-sky-500/25 transition-colors cursor-pointer"
                >
                  <Swords className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>AI Competition Hub</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {RIVALS.map((rival) => {
              const claimed = state.rivalsDefeated[rival.id];
              const acquired = state.rivalsAcquired[rival.id];
              const surpassed = netWorth >= rival.targetNetWorth;
              const pct = Math.min(100, (netWorth / rival.targetNetWorth) * 100);
              const buyoutCost = getRivalBuyoutCost(rival.id);
              const canAcquire = claimed && !acquired && state.money >= buyoutCost;

              const threat = acquired
                ? {
                    label: 'Acquired',
                    cls: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
                  }
                : claimed || surpassed
                ? {
                    label: 'Surpassed',
                    cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
                  }
                : pct < 25
                ? {
                    label: 'Threat: High',
                    cls: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
                  }
                : pct < 75
                ? {
                    label: 'Threat: Medium',
                    cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
                  }
                : {
                    label: 'Threat: Low',
                    cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
                  };

              return (
                <article
                  key={rival.id}
                  data-testid={`rival-card-${rival.id}`}
                  className="rounded-lg bg-[#0B1324] border border-slate-800 p-3.5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-display font-bold text-sm text-slate-100">
                            {rival.name}
                          </h4>
                          <span
                            data-testid={`rival-threat-${rival.id}`}
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold whitespace-nowrap ${threat.cls}`}
                          >
                            {threat.label}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400">{rival.sector}</div>
                      </div>
                      <span className="font-mono tabular-nums text-xs font-bold text-amber-400 shrink-0">
                        {formatMoney(rival.targetNetWorth)}
                      </span>
                    </div>

                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-[width] duration-200 ${
                          surpassed ? 'bg-emerald-400' : 'bg-sky-400'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="text-[11px] text-slate-300 font-mono tabular-nums">
                      Bonus: +{formatMoney(rival.rewardCash)} · +{rival.rewardRP} RP
                    </div>
                    {state.aiCompetition?.competitors[rival.id] && (
                      <div className="text-[10px] text-slate-400 font-mono tabular-nums">
                        Live AI: {formatMoney(calcCompetitorNetWorth(state.aiCompetition.competitors[rival.id]))} NW ·{' '}
                        {formatRate(
                          calcCompetitorRevenuePerSecond(
                            state.aiCompetition.competitors[rival.id],
                            state.activeEvent
                          )
                        )}
                      </div>
                    )}
                  </div>

                  {!claimed ? (
                    <button
                      type="button"
                      data-testid={`claim-rival-${rival.id}`}
                      onClick={() => onClaimRival(rival.id)}
                      disabled={!surpassed}
                      className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                        surpassed
                          ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {surpassed ? (
                        <>
                          <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Claim Takeover Bonus</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{pct.toFixed(0)}% of Target</span>
                        </>
                      )}
                    </button>
                  ) : acquired ? (
                    <div
                      data-testid={`rival-acquired-badge-${rival.id}`}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-500/15 text-sky-300 border border-sky-500/35"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Acquired (+15% Output)</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-testid={`acquire-rival-${rival.id}`}
                      onClick={() => onAcquireRival(rival.id)}
                      disabled={!canAcquire}
                      className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                        canAcquire
                          ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer'
                          : 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed'
                      }`}
                    >
                      <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        Acquire Competitor ({formatMoney(buyoutCost)} · +15%)
                      </span>
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
