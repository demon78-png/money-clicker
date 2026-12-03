import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Briefcase,
  Building2,
  Check,
  Crown,
  Flame,
  Lock,
  ShieldCheck,
  SlidersHorizontal,
  Swords,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  AI_DIFFICULTIES,
  AI_DIFFICULTY_MAP,
  AI_PERSONALITY_MAP,
  COMPETITORS,
  MAX_PRICE_MULTIPLIER,
  MAX_PRICE_STEP_DELTA,
  MIN_PRICE_MULTIPLIER,
} from '../game/competitionData';
import {
  buildMarketRankings,
  calcCompetitionPressureModifier,
  calcCompetitorExpensesPerSecond,
  calcCompetitorNetWorth,
  calcCompetitorRevenuePerSecond,
  calcCompetitorTotalEmployees,
  calcCompetitorTotalUnits,
  calcMarketShares,
  canAdjustPriceSetting,
  getEligibleBusinessAcquisitions,
} from '../game/competitionEngine';
import {
  BUSINESSES,
  BUSINESS_MAP,
  REGIONS,
  RESEARCH_NODES,
  RIVAL_ACQUISITION_BONUS,
  RIVAL_MAP,
} from '../game/data';
import { formatMoney, formatRate, getRivalBuyoutCost } from '../game/engine';
import type {
  AIDifficulty,
  BusinessId,
  CompanyRankMetric,
  CompetitorId,
  GameState,
  RivalId,
} from '../game/types';

interface CompetitionPanelProps {
  state: GameState;
  onSetDifficulty: (difficulty: AIDifficulty) => void;
  onAdjustPrice: (businessId: BusinessId, targetMultiplier: number) => void;
  onAcquireCompetitorBusiness: (sellerId: CompetitorId, businessId: BusinessId) => void;
  onClaimRival: (id: RivalId) => void;
  onAcquireRival: (id: RivalId) => void;
}

type CompetitionSubTab = 'rankings' | 'profiles' | 'pricing' | 'acquisitions';

function formatSimClock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export function CompetitionPanel({
  state,
  onSetDifficulty,
  onAdjustPrice,
  onAcquireCompetitorBusiness,
  onClaimRival,
  onAcquireRival,
}: CompetitionPanelProps) {
  const [subTab, setSubTab] = useState<CompetitionSubTab>('rankings');
  const [rankMetric, setRankMetric] = useState<CompanyRankMetric>('netWorth');
  const [confirmOfferId, setConfirmOfferId] = useState<string | null>(null);

  const ai = state.aiCompetition;
  const activeDifficulty = AI_DIFFICULTY_MAP[ai.difficulty] ?? AI_DIFFICULTY_MAP.normal;

  const rankings = useMemo(
    () => buildMarketRankings(state, rankMetric),
    [state, rankMetric]
  );
  const shares = useMemo(() => calcMarketShares(state), [state]);
  const acquisitionOffers = useMemo(
    () => getEligibleBusinessAcquisitions(state),
    [state]
  );

  const playerRankIdx = rankings.findIndex((r) => r.isPlayer);
  const playerRank = playerRankIdx >= 0 ? playerRankIdx + 1 : rankings.length;
  const playerRow = rankings[playerRankIdx];
  const playerSharePct = ((shares.overallShares.player ?? 0) * 100).toFixed(1);

  const ownedBusinesses = useMemo(
    () => BUSINESSES.filter((b) => (state.businesses[b.id]?.owned ?? 0) > 0),
    [state.businesses]
  );

  const sectors = useMemo(
    () => Array.from(new Set(BUSINESSES.map((b) => b.sector))),
    []
  );

  return (
    <section data-testid="competition-panel" className="space-y-6">
      {/* Header & Top Metrics */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-50">
            AI Competition & Market Intelligence
          </h2>
          <p className="text-xs text-slate-400">
            Live competitive economy with 5 persistent AI corporations, dynamic pricing, market share, and acquisitions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-mono tabular-nums text-slate-300">
          <span className="whitespace-nowrap">
            Rank:{' '}
            <strong data-testid="competition-player-rank" className="text-amber-400">
              #{playerRank}/{rankings.length}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="whitespace-nowrap">
            Share:{' '}
            <strong data-testid="competition-player-share" className="text-sky-300">
              {playerSharePct}%
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="whitespace-nowrap">
            Reputation:{' '}
            <strong className="text-emerald-400">
              {ai.playerReputation.toFixed(0)}/100
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="whitespace-nowrap text-slate-400">
            Sim Clock: <strong className="text-slate-200">{formatSimClock(ai.simClockSeconds)}</strong>
          </span>
        </div>
      </div>

      {/* AI Difficulty Bar & Sub-Navigation */}
      <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Swords className="w-4 h-4 text-sky-400" aria-hidden="true" />
              <span>AI Difficulty Setting</span>
            </div>
            <p className="text-[11px] text-slate-400">{activeDifficulty.description}</p>
          </div>

          <div
            role="group"
            aria-label="AI competition difficulty"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#0B1324] border border-slate-800"
          >
            {AI_DIFFICULTIES.map((diff) => {
              const active = ai.difficulty === diff.id;
              return (
                <button
                  key={diff.id}
                  type="button"
                  data-testid={`ai-difficulty-${diff.id}`}
                  onClick={() => onSetDifficulty(diff.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {diff.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/80">
          {(
            [
              { id: 'rankings', label: 'Rankings & Market Share', Icon: Trophy },
              { id: 'profiles', label: 'Rival Profiles (5)', Icon: Building2 },
              { id: 'pricing', label: 'Dynamic Pricing', Icon: SlidersHorizontal },
              {
                id: 'acquisitions',
                label: `Acquisitions & Feed (${acquisitionOffers.length})`,
                Icon: Activity,
              },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = subTab === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`competition-tab-${id}`}
                onClick={() => setSubTab(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                    : 'bg-[#0B1324] text-slate-300 border border-slate-800 hover:border-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sub-Tab 1: Rankings & Market Share */}
      {subTab === 'rankings' && (
        <div className="space-y-6">
          <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-sm text-slate-100">
                  Corporate Leaderboard
                </h3>
                <p className="text-xs text-slate-400">
                  Ranked across real-time balances, assets, revenue, expenses, and market share.
                </p>
              </div>

              <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0B1324] border border-slate-800">
                {(
                  [
                    { id: 'netWorth', label: 'Net Worth' },
                    { id: 'revenue', label: 'Revenue' },
                    { id: 'profit', label: 'Profit' },
                    { id: 'portfolio', label: 'Portfolio' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`rank-metric-${m.id}`}
                    onClick={() => setRankMetric(m.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      rankMetric === m.id
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table
                data-testid="competition-rankings-table"
                className="w-full text-left border-collapse text-xs"
              >
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                    <th className="py-2 pr-3 font-semibold">#</th>
                    <th className="py-2 px-3 font-semibold">Corporation</th>
                    <th className="py-2 px-3 font-semibold text-right">Net Worth</th>
                    <th className="py-2 px-3 font-semibold text-right">Revenue/s</th>
                    <th className="py-2 px-3 font-semibold text-right">Profit/s</th>
                    <th className="py-2 px-3 font-semibold text-right">Share</th>
                    <th className="py-2 px-3 font-semibold text-right">Units</th>
                    <th className="py-2 pl-3 font-semibold text-right">Staff</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                  {rankings.map((row, index) => {
                    const personalityLabel = row.personality
                      ? AI_PERSONALITY_MAP[row.personality]?.label
                      : 'Player Controlled';
                    return (
                      <tr
                        key={row.id}
                        data-testid={`ranking-row-${row.id}`}
                        className={row.isPlayer ? 'bg-sky-500/10' : 'hover:bg-[#0B1324]/60'}
                      >
                        <td className="py-2.5 pr-3 font-bold text-amber-400">#{index + 1}</td>
                        <td className="py-2.5 px-3 font-sans">
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-semibold ${
                                row.isPlayer ? 'text-sky-300' : 'text-slate-100'
                              }`}
                            >
                              {row.name}
                            </span>
                            {row.acquiredByPlayer && (
                              <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-[10px] font-semibold text-sky-300">
                                Acquired
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400">{personalityLabel}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-slate-100">
                          {formatMoney(row.netWorth)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-emerald-400">
                          {formatRate(row.revenuePerSec)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right ${
                            row.profitPerSec >= 0 ? 'text-sky-300' : 'text-rose-400'
                          }`}
                        >
                          {row.profitPerSec >= 0
                            ? formatRate(row.profitPerSec)
                            : `-${formatRate(Math.abs(row.profitPerSec))}`}
                        </td>
                        <td className="py-2.5 px-3 text-right text-amber-300">
                          {(row.overallMarketShare * 100).toFixed(1)}%
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-300">
                          {row.totalUnits}
                        </td>
                        <td className="py-2.5 pl-3 text-right text-slate-300">
                          {row.totalEmployees}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Sector & Regional Market Share Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
              <div>
                <h3 className="font-display font-bold text-sm text-slate-100">
                  Industry Sector Shares
                </h3>
                <p className="text-xs text-slate-400">
                  Your Empire share vs active rivals based on live revenue per second.
                </p>
              </div>
              <div className="space-y-3">
                {sectors.map((sector) => {
                  const playerPct = Math.round((shares.sectorShares[sector]?.player ?? 0) * 1000) / 10;
                  let topRivalName = 'None';
                  let topRivalPct = 0;
                  for (const cfg of COMPETITORS) {
                    const p = (shares.sectorShares[sector]?.[cfg.id] ?? 0) * 100;
                    if (p > topRivalPct) {
                      topRivalPct = p;
                      topRivalName = cfg.name;
                    }
                  }
                  return (
                    <div key={sector} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-200">{sector}</span>
                        <span className="font-mono tabular-nums text-[11px] text-slate-400">
                          You <strong className="text-sky-300">{playerPct.toFixed(1)}%</strong> · Top
                          Rival {topRivalName} ({topRivalPct.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-800 overflow-hidden flex">
                        <div
                          className="h-full bg-sky-400 transition-[width] duration-200"
                          style={{ width: `${Math.min(100, playerPct)}%` }}
                        />
                        <div
                          className="h-full bg-amber-400/70 transition-[width] duration-200"
                          style={{
                            width: `${Math.max(0, Math.min(100 - playerPct, topRivalPct))}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
              <div>
                <h3 className="font-display font-bold text-sm text-slate-100">
                  Regional Competitive Presence
                </h3>
                <p className="text-xs text-slate-400">
                  Weighted regional revenue share across all 6 global corridors.
                </p>
              </div>
              <div className="space-y-3">
                {REGIONS.map((reg) => {
                  const playerPct = (shares.regionShares[reg.id]?.player ?? 0) * 100;
                  return (
                    <div key={reg.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-200">{reg.name}</span>
                        <span className="font-mono tabular-nums text-sky-300 font-semibold">
                          {playerPct.toFixed(1)}% share
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-400 transition-[width] duration-200"
                          style={{ width: `${Math.min(100, playerPct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              {playerRow && (
                <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-3 flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="text-slate-400 font-sans">Combined Market Volume</span>
                  <span className="text-emerald-400 font-bold">
                    {formatRate(shares.totalMarketRevenuePerSec)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tab 2: Rival Profiles */}
      {subTab === 'profiles' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {COMPETITORS.map((cfg) => {
              const comp = ai.competitors[cfg.id];
              const personality = AI_PERSONALITY_MAP[comp.personality];
              const rev = calcCompetitorRevenuePerSecond(comp, state.activeEvent);
              const exp = calcCompetitorExpensesPerSecond(comp);
              const nw = calcCompetitorNetWorth(comp);
              const units = calcCompetitorTotalUnits(comp);
              const staffCount = calcCompetitorTotalEmployees(comp);
              const researchCount = RESEARCH_NODES.filter((n) => comp.research[n.id]).length;
              const regionsCount = REGIONS.filter((r) => (comp.regions[r.id] ?? 0) > 0).length;
              const sharePct = (shares.overallShares[cfg.id] ?? 0) * 100;

              const rivalMeta = cfg.id !== 'meridian' ? RIVAL_MAP[cfg.id as RivalId] : null;
              const milestoneClaimed = rivalMeta ? state.rivalsDefeated[rivalMeta.id] : false;
              const fullyAcquired = rivalMeta ? state.rivalsAcquired[rivalMeta.id] : false;
              const surpassedMilestone = rivalMeta
                ? (playerRow?.netWorth ?? 0) >= rivalMeta.targetNetWorth
                : false;
              const buyoutCost = rivalMeta ? getRivalBuyoutCost(rivalMeta.id) : 0;

              return (
                <article
                  key={cfg.id}
                  data-testid={`competitor-profile-${cfg.id}`}
                  className={`rounded-xl bg-[#111B2E] border p-5 flex flex-col justify-between gap-4 ${
                    comp.acquiredByPlayer ? 'border-sky-500/40' : 'border-slate-800'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-lg border border-slate-700 flex items-center justify-center font-display font-extrabold text-sm text-slate-950 shrink-0"
                          style={{ backgroundColor: cfg.accentColor }}
                        >
                          {cfg.monogram}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-display font-bold text-base text-slate-100 truncate">
                            {cfg.name}
                          </h3>
                          <div className="text-[11px] text-slate-400 truncate">
                            {cfg.ceoName} · {cfg.ceoTitle}
                          </div>
                        </div>
                      </div>

                      <span className="px-2 py-0.5 rounded-md border border-slate-700 bg-[#0B1324] text-[10px] font-semibold text-sky-300 whitespace-nowrap">
                        {personality.label}
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">{cfg.description}</p>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      <strong className="text-slate-300">Strategy:</strong> {personality.summary}
                    </p>

                    <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#0B1324] border border-slate-800 p-3 text-xs font-mono tabular-nums">
                      <div>
                        <div className="text-[10px] text-slate-400 font-sans">Net Worth</div>
                        <div className="font-bold text-slate-100">{formatMoney(nw)}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400 font-sans">Rev / Exp</div>
                        <div className="font-semibold text-emerald-400">
                          {formatRate(rev)}
                          <span className="text-slate-500"> / </span>
                          <span className="text-rose-300">{formatRate(exp)}</span>
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400 font-sans">Share / Rep</div>
                        <div className="font-semibold text-amber-300">
                          {sharePct.toFixed(1)}% · {comp.reputation.toFixed(0)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono tabular-nums text-slate-400">
                      <span>Cash: {formatMoney(comp.cash)}</span>
                      <span>Units: {units}</span>
                      <span>Staff: {staffCount}</span>
                      <span>R&D: {researchCount}/6</span>
                      <span>Regions: {regionsCount}/6</span>
                    </div>

                    <div className="text-[11px] rounded-lg bg-[#0B1324] border border-slate-800/80 px-3 py-2 text-slate-300">
                      <span className="text-slate-500">Latest Action: </span>
                      {comp.lastActionSummary}
                    </div>
                  </div>

                  {rivalMeta && (
                    <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                      {!milestoneClaimed ? (
                        <button
                          type="button"
                          onClick={() => onClaimRival(rivalMeta.id)}
                          disabled={!surpassedMilestone}
                          className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                            surpassedMilestone
                              ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {surpassedMilestone ? (
                            <>
                              <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                Claim Takeover Milestone (+{formatMoney(rivalMeta.rewardCash)})
                              </span>
                            </>
                          ) : (
                            <>
                              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Target Net Worth: {formatMoney(rivalMeta.targetNetWorth)}</span>
                            </>
                          )}
                        </button>
                      ) : fullyAcquired ? (
                        <div className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-sky-500/15 text-sky-300 border border-sky-500/35">
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            Acquired (+{Math.round(RIVAL_ACQUISITION_BONUS * 100)}% Global Output)
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAcquireRival(rivalMeta.id)}
                          disabled={state.money < buyoutCost}
                          className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                            state.money >= buyoutCost
                              ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer'
                              : 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed'
                          }`}
                        >
                          <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Corporate Buyout ({formatMoney(buyoutCost)} · +15%)</span>
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Sub-Tab 3: Dynamic Pricing */}
      {subTab === 'pricing' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-2">
            <h3 className="font-display font-bold text-sm text-slate-100">
              Dynamic Sector Pricing & Elasticity
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Adjust prices between{' '}
              <span className="font-mono text-slate-200">{MIN_PRICE_MULTIPLIER.toFixed(2)}x</span>{' '}
              and{' '}
              <span className="font-mono text-slate-200">{MAX_PRICE_MULTIPLIER.toFixed(2)}x</span>{' '}
              in ±{Math.round(MAX_PRICE_STEP_DELTA * 100)}% steps. Lowering prices captures demand and
              lifts reputation when rivals overcharge; raising prices boosts margin up to elasticity
              limits. Guardrails enforce cooldowns to prevent oscillation.
            </p>
          </div>

          {ownedBusinesses.length === 0 ? (
            <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-8 text-center text-xs text-slate-400">
              Own at least 1 business unit to manage dynamic pricing controls.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {ownedBusinesses.map((biz) => {
                const setting = ai.playerPrices[biz.id];
                const mult = setting?.multiplier ?? 1;
                const lowerTarget = Math.max(MIN_PRICE_MULTIPLIER, Math.round((mult - 0.1) * 100) / 100);
                const raiseTarget = Math.min(MAX_PRICE_MULTIPLIER, Math.round((mult + 0.1) * 100) / 100);
                const lowerCheck = setting
                  ? canAdjustPriceSetting(setting, ai.simClockSeconds, lowerTarget)
                  : { ok: false, reason: 'Unavailable' };
                const raiseCheck = setting
                  ? canAdjustPriceSetting(setting, ai.simClockSeconds, raiseTarget)
                  : { ok: false, reason: 'Unavailable' };
                const compModifier = calcCompetitionPressureModifier(
                  ai,
                  biz.id,
                  state.businesses[biz.id]?.owned ?? 0
                );

                return (
                  <article
                    key={biz.id}
                    data-testid={`pricing-card-${biz.id}`}
                    className="rounded-xl bg-[#111B2E] border border-slate-800 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-display font-bold text-sm text-slate-100">{biz.name}</h4>
                        <div className="text-[11px] text-slate-400">{biz.sector}</div>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div className="text-sm font-bold text-sky-300">{mult.toFixed(2)}x</div>
                        <div className="text-[10px] text-slate-400">
                          Net Effect: {compModifier.toFixed(2)}x
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        data-testid={`price-down-${biz.id}`}
                        onClick={() => onAdjustPrice(biz.id, lowerTarget)}
                        disabled={!lowerCheck.ok}
                        title={lowerCheck.reason}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-xs font-semibold bg-[#182640] text-slate-200 border border-slate-700 hover:border-sky-400 disabled:bg-slate-800 disabled:border-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>-10% ({lowerTarget.toFixed(2)}x)</span>
                      </button>

                      <button
                        type="button"
                        data-testid={`price-up-${biz.id}`}
                        onClick={() => onAdjustPrice(biz.id, raiseTarget)}
                        disabled={!raiseCheck.ok}
                        title={raiseCheck.reason}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-xs font-semibold bg-[#182640] text-slate-200 border border-slate-700 hover:border-amber-400 disabled:bg-slate-800 disabled:border-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>+10% ({raiseTarget.toFixed(2)}x)</span>
                      </button>
                    </div>

                    {(!lowerCheck.ok || !raiseCheck.ok) && (
                      <div className="text-[11px] text-slate-400">
                        {lowerCheck.reason ?? raiseCheck.reason}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Sub-Tab 4: Acquisitions & Activity Feed */}
      {subTab === 'acquisitions' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Eligible Divestiture / Acquisition Deals */}
          <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-bold text-sm text-slate-100">
                  Competitor Business Acquisitions
                </h3>
                <p className="text-xs text-slate-400">
                  Acquire unit blocks & assignable workers directly from active rivals. Distressed firms offer 28% discounts.
                </p>
              </div>
              <Briefcase className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            </div>

            {acquisitionOffers.length === 0 ? (
              <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-6 text-center text-xs text-slate-400">
                Rivals have no eligible surplus business blocks available yet. Deals appear once competitors scale above 2 units per venture.
              </div>
            ) : (
              <div className="space-y-3">
                {acquisitionOffers.map((offer) => {
                  const canAfford = state.money >= offer.price;
                  const isConfirming = confirmOfferId === offer.offerId;
                  return (
                    <article
                      key={offer.offerId}
                      data-testid={`acq-offer-${offer.sellerId}-${offer.businessId}`}
                      className="rounded-lg bg-[#0B1324] border border-slate-800 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-display font-bold text-xs text-slate-100">
                              {offer.unitsOffered}x {offer.businessName}
                            </h4>
                            {offer.isDistressedSale && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-[10px] font-semibold text-rose-300">
                                Distressed Sale
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Seller: {offer.sellerName} · {offer.sector}
                          </div>
                        </div>
                        <span className="font-mono tabular-nums text-xs font-bold text-amber-400">
                          {formatMoney(offer.price)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-300">
                        <span className="text-emerald-400">
                          Est. Gain: +{formatRate(offer.estimatedPlayerRevenueGainPerSec)}
                        </span>
                        <span>Staff Included: +{offer.staffIncluded} workers</span>
                      </div>

                      {isConfirming ? (
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setConfirmOfferId(null)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            data-testid={`confirm-acq-${offer.sellerId}-${offer.businessId}`}
                            disabled={!canAfford}
                            onClick={() => {
                              onAcquireCompetitorBusiness(offer.sellerId, offer.businessId);
                              setConfirmOfferId(null);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Confirm Purchase ({formatMoney(offer.price)})</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-testid={`preview-acq-${offer.sellerId}-${offer.businessId}`}
                          disabled={!canAfford}
                          onClick={() => setConfirmOfferId(offer.offerId)}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-500 text-slate-950 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        >
                          <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {canAfford
                              ? `Review Acquisition (${formatMoney(offer.price)})`
                              : `Need ${formatMoney(offer.price)}`}
                          </span>
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Live Activity Feed & Acquisition Ledger */}
          <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display font-bold text-sm text-slate-100">
                  Live Competitor Activity Feed
                </h3>
                <p className="text-xs text-slate-400">
                  Genuine expansions, research breakthroughs, pricing moves, and buyout events.
                </p>
              </div>
              <Flame className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            </div>

            {ai.activityFeed.length === 0 ? (
              <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-6 text-center text-xs text-slate-400">
                AI corporations are evaluating initial market opportunities...
              </div>
            ) : (
              <ul data-testid="competition-activity-feed" className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {ai.activityFeed.map((entry) => (
                  <li
                    key={entry.id}
                    className="rounded-lg bg-[#0B1324] border border-slate-800/90 px-3 py-2 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sky-300">{entry.companyName}</span>
                      <span className="font-mono tabular-nums text-[10px] text-slate-500">
                        T+{formatSimClock(entry.simTimestamp)}
                      </span>
                    </div>
                    <p className="text-slate-300 leading-snug">{entry.description}</p>
                    {entry.financialImpact !== undefined && (
                      <div
                        className={`font-mono tabular-nums text-[10px] ${
                          entry.financialImpact >= 0 ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        Impact: {entry.financialImpact >= 0 ? '+' : '-'}
                        {formatMoney(Math.abs(entry.financialImpact))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {ai.acquisitionHistory.length > 0 && (
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <h4 className="font-display font-bold text-xs text-slate-200">
                  Recent Acquisition Ledger
                </h4>
                <ul className="space-y-1.5 text-[11px] text-slate-300 font-mono tabular-nums">
                  {ai.acquisitionHistory.slice(0, 6).map((acq) => (
                    <li
                      key={acq.id}
                      className="flex items-center justify-between gap-2 rounded bg-[#0B1324] px-2.5 py-1.5 border border-slate-800/70"
                    >
                      <span className="truncate font-sans">
                        {acq.buyerId === 'player' ? 'Your Empire' : acq.buyerId} acquired{' '}
                        {acq.businessId === 'full_company'
                          ? acq.sellerId
                          : `${acq.unitsTransferred}x ${BUSINESS_MAP[acq.businessId]?.name ?? acq.businessId}`}
                      </span>
                      <span className="text-amber-300 shrink-0">{formatMoney(acq.pricePaid)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
