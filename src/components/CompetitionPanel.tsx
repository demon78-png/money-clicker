import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRightLeft,
  Building2,
  Check,
  Crown,
  Minus,
  Plus,
  ShieldAlert,
  Sliders,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  AI_DIFFICULTIES,
  AI_DIFFICULTY_MAP,
  AI_PERSONALITY_MAP,
  COMPETITORS,
  COMPETITOR_MAP,
} from '../game/competitionData';
import {
  buildMarketRankings,
  calcCompetitionPressureModifier,
  calcCompetitorAssets,
  calcCompetitorBusinessPerSecond,
  calcCompetitorExpensesPerSecond,
  calcCompetitorNetWorth,
  calcCompetitorRevenuePerSecond,
  calcCompetitorTotalEmployees,
  calcCompetitorTotalUnits,
  calcMarketShares,
  canAdjustPriceSetting,
  getEligibleBusinessAcquisitions,
} from '../game/competitionEngine';
import { BUSINESSES, REGIONS, RESEARCH_NODES, RIVAL_MAP } from '../game/data';
import {
  calcNetWorth,
  formatDuration,
  formatMoney,
  formatRate,
  getRivalBuyoutCost,
} from '../game/engine';
import type {
  AIDifficulty,
  BusinessAcquisitionOffer,
  BusinessId,
  CompanyRankMetric,
  CompetitorEventType,
  CompetitorId,
  GameState,
  RegionId,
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

type ShareScope = 'overall' | 'sector' | 'region';
type AcquisitionPreviewTarget =
  | { kind: 'unit'; offer: BusinessAcquisitionOffer }
  | { kind: 'full'; rivalId: RivalId; cost: number; units: number };

const EVENT_FILTER_OPTIONS: Array<{ id: 'all' | CompetitorEventType; label: string }> = [
  { id: 'all', label: 'All Events' },
  { id: 'expansion', label: 'Expansion' },
  { id: 'region_entry', label: 'Regions' },
  { id: 'research', label: 'Research' },
  { id: 'pricing', label: 'Pricing' },
  { id: 'hiring', label: 'Hiring' },
  { id: 'acquisition', label: 'Acquisitions' },
  { id: 'financial_distress', label: 'Distress' },
  { id: 'leadership_change', label: 'Leadership' },
];

function AcquisitionPreviewModal({
  target,
  state,
  onClose,
  onConfirmUnit,
  onConfirmFull,
}: {
  target: AcquisitionPreviewTarget | null;
  state: GameState;
  onClose: () => void;
  onConfirmUnit: (sellerId: CompetitorId, businessId: BusinessId) => void;
  onConfirmFull: (rivalId: RivalId) => void;
}) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target]);

  if (!target) return null;

  const isUnit = target.kind === 'unit';
  const price = isUnit ? target.offer.price : target.cost;
  const canAfford = state.money >= price;
  const sellerName = isUnit ? target.offer.sellerName : RIVAL_MAP[target.rivalId].name;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="acq-preview-title"
      data-testid="acquisition-preview-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#111B2E] border border-slate-700 p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <ArrowRightLeft className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="acq-preview-title" className="font-display font-bold text-lg text-white">
                {isUnit ? 'Business Unit Acquisition' : 'Full Corporate Takeover'}
              </h2>
              <p className="text-xs text-slate-400">Seller: {sellerName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close acquisition preview"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="rounded-xl bg-[#0B1324] border border-slate-800 p-4 space-y-2.5 text-xs">
          {isUnit ? (
            <>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Target Venture</span>
                <span className="font-semibold text-white">
                  {target.offer.unitsOffered}x {target.offer.businessName}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Staff Transferred</span>
                <span className="font-mono tabular-nums text-sky-300 font-semibold">
                  +{target.offer.staffIncluded} Workers
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Est. Base Revenue Gain</span>
                <span className="font-mono tabular-nums text-emerald-400 font-semibold">
                  +{formatRate(target.offer.estimatedPlayerRevenueGainPerSec)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Seller Output Reduction</span>
                <span className="font-mono tabular-nums text-amber-300">
                  -{formatRate(target.offer.sellerRevenueDeltaPerSec)}
                </span>
              </div>
              {target.offer.isDistressedSale && (
                <div className="pt-1 text-[11px] font-semibold text-amber-300">
                  Distressed asset discount applied (28% below market build cost).
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Acquisition Scope</span>
                <span className="font-semibold text-white">100% Equity Buyout</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Active Operations Absorbed</span>
                <span className="font-mono tabular-nums text-sky-300 font-semibold">
                  {target.units} units
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Permanent Output Bonus</span>
                <span className="font-mono tabular-nums text-emerald-400 font-semibold">
                  +15% Global Multiplier
                </span>
              </div>
            </>
          )}

          <div className="border-t border-slate-800 pt-2.5 flex items-center justify-between">
            <span className="text-slate-300 font-semibold">Purchase Price</span>
            <span className="font-mono tabular-nums font-bold text-amber-400">
              {formatMoney(price)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Cash After Deal</span>
            <span
              className={`font-mono tabular-nums font-semibold ${
                canAfford ? 'text-slate-200' : 'text-rose-400'
              }`}
            >
              {canAfford ? formatMoney(state.money - price) : 'Insufficient funds'}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            data-testid="confirm-acquisition-btn"
            disabled={!canAfford}
            onClick={() => {
              if (isUnit) {
                onConfirmUnit(target.offer.sellerId, target.offer.businessId);
              } else {
                onConfirmFull(target.rivalId);
              }
              onClose();
            }}
            className="px-4 py-2 rounded-lg text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {canAfford ? 'Confirm Acquisition' : 'Insufficient Cash'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function CompetitionPanel({
  state,
  onSetDifficulty,
  onAdjustPrice,
  onAcquireCompetitorBusiness,
  onClaimRival,
  onAcquireRival,
}: CompetitionPanelProps) {
  const [rankMetric, setRankMetric] = useState<CompanyRankMetric>('netWorth');
  const [selectedCompId, setSelectedCompId] = useState<CompetitorId>('vertex');
  const [shareScope, setShareScope] = useState<ShareScope>('overall');
  const [selectedSector, setSelectedSector] = useState<string>('Retail');
  const [selectedRegion, setSelectedRegion] = useState<RegionId>('north_america');
  const [feedFilter, setFeedFilter] = useState<'all' | CompetitorEventType>('all');
  const [previewTarget, setPreviewTarget] = useState<AcquisitionPreviewTarget | null>(null);

  const ai = state.aiCompetition;
  const activeDifficultyCfg = AI_DIFFICULTY_MAP[ai.difficulty] ?? AI_DIFFICULTY_MAP.normal;

  const rankings = useMemo(() => buildMarketRankings(state, rankMetric), [state, rankMetric]);
  const marketShares = useMemo(() => calcMarketShares(state), [state]);
  const unitOffers = useMemo(() => getEligibleBusinessAcquisitions(state), [state]);

  const playerRankIndex = rankings.findIndex((r) => r.isPlayer);
  const playerRank = playerRankIndex >= 0 ? playerRankIndex + 1 : rankings.length;
  const playerOverallSharePct = (marketShares.overallShares.player ?? 0) * 100;
  const activeCompetitorsCount = COMPETITORS.filter(
    (c) => !ai.competitors[c.id]?.acquiredByPlayer
  ).length;

  const uniqueSectors = useMemo(
    () => Array.from(new Set(BUSINESSES.map((b) => b.sector))),
    []
  );

  const scopeShareMap = useMemo(() => {
    if (shareScope === 'sector') {
      return marketShares.sectorShares[selectedSector] ?? {};
    }
    if (shareScope === 'region') {
      return marketShares.regionShares[selectedRegion] ?? {};
    }
    return marketShares.overallShares;
  }, [marketShares, shareScope, selectedSector, selectedRegion]);

  const shareEntities = useMemo(() => {
    const rows: Array<{
      id: string;
      name: string;
      color: string;
      share: number;
    }> = [
      {
        id: 'player',
        name: 'Your Empire',
        color: '#38BDF8',
        share: scopeShareMap.player ?? 0,
      },
    ];
    for (const cfg of COMPETITORS) {
      rows.push({
        id: cfg.id,
        name: cfg.name,
        color: cfg.accentColor,
        share: scopeShareMap[cfg.id] ?? 0,
      });
    }
    return rows.sort((a, b) => b.share - a.share);
  }, [scopeShareMap]);

  const selectedComp = ai.competitors[selectedCompId];
  const selectedCompCfg = COMPETITOR_MAP[selectedCompId];
  const selectedPersCfg = AI_PERSONALITY_MAP[selectedComp.personality];
  const selectedRev = calcCompetitorRevenuePerSecond(selectedComp, state.activeEvent);
  const selectedExp = calcCompetitorExpensesPerSecond(selectedComp);
  const selectedProfit = selectedRev - selectedExp;
  const selectedAssets = calcCompetitorAssets(selectedComp);
  const selectedNetWorth = calcCompetitorNetWorth(selectedComp);
  const selectedUnits = calcCompetitorTotalUnits(selectedComp);
  const selectedEmployees = calcCompetitorTotalEmployees(selectedComp);
  const selectedResearchCount = RESEARCH_NODES.filter((n) => selectedComp.research[n.id]).length;

  const ownedPlayerBusinesses = BUSINESSES.filter((b) => state.businesses[b.id].owned > 0);
  const filteredFeed =
    feedFilter === 'all'
      ? ai.activityFeed
      : ai.activityFeed.filter((item) => item.eventType === feedFilter);

  return (
    <section data-testid="competition-panel" className="space-y-6">
      {/* Header & Difficulty Selector */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-50">
            AI Competition & Market Dynamics
          </h2>
          <p className="text-xs text-slate-400">
            Five autonomous corporate empires competing in real time under identical pricing, upkeep, and capital rules.
          </p>
        </div>

        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#0B1324] border border-slate-800 p-1"
          role="group"
          aria-label="AI Difficulty Selector"
        >
          {AI_DIFFICULTIES.map((diff) => {
            const active = ai.difficulty === diff.id;
            return (
              <button
                key={diff.id}
                type="button"
                data-testid={`difficulty-btn-${diff.id}`}
                onClick={() => onSetDifficulty(diff.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-[#131E33]'
                }`}
              >
                {diff.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Difficulty Transparency Strip */}
      <div className="rounded-xl bg-[#0F182B] border border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="text-slate-300 min-w-0">
          <strong className="text-sky-300">{activeDifficultyCfg.label} AI Rules:</strong>{' '}
          {activeDifficultyCfg.description}
        </div>
        <div className="font-mono tabular-nums text-[11px] text-slate-400">
          Cadence {activeDifficultyCfg.decisionIntervalSeconds}s · Horizon{' '}
          {Math.round(activeDifficultyCfg.planningHorizonFactor * 100)}% · Fair Economy (No AI Cheats)
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-4 space-y-1 min-w-0">
          <div className="text-[11px] text-slate-400">
            Market Rank (
            {rankMetric === 'netWorth'
              ? 'Net Worth'
              : rankMetric === 'revenue'
              ? 'Revenue'
              : rankMetric === 'profit'
              ? 'Profit'
              : 'Portfolio'}
            )
          </div>
          <div
            data-testid="competition-player-rank"
            className="font-display font-extrabold text-2xl text-amber-400 tabular-nums"
          >
            #{playerRank} <span className="text-xs font-normal text-slate-400">/ {rankings.length}</span>
          </div>
        </div>

        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-4 space-y-1">
          <div className="text-[11px] text-slate-400">Your Overall Market Share</div>
          <div
            data-testid="competition-player-share"
            className="font-display font-extrabold text-2xl text-sky-400 tabular-nums"
          >
            {playerOverallSharePct.toFixed(1)}%
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-400">
            Total demand: {formatRate(marketShares.totalMarketRevenuePerSec)}
          </div>
        </div>

        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-4 space-y-1">
          <div className="text-[11px] text-slate-400">Brand Reputation</div>
          <div className="font-display font-extrabold text-2xl text-emerald-400 tabular-nums">
            {ai.playerReputation.toFixed(0)} <span className="text-xs font-normal text-slate-400">/ 100</span>
          </div>
          <div className="text-[11px] text-slate-400">Shaped by fair vs premium pricing</div>
        </div>

        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-4 space-y-1">
          <div className="text-[11px] text-slate-400">Active AI Rivals</div>
          <div className="font-display font-extrabold text-2xl text-white tabular-nums">
            {activeCompetitorsCount} <span className="text-xs font-normal text-slate-400">/ {COMPETITORS.length}</span>
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-400">
            Sim clock: {formatDuration(ai.simClockSeconds)}
          </div>
        </div>
      </div>

      {/* Market Rankings Table + Market Share Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Rankings Table */}
        <div className="xl:col-span-2 min-w-0 rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-sm text-slate-100">
                Corporate Market Rankings
              </h3>
              <p className="text-[11px] text-slate-400">
                Live financial comparison. Select any competitor to inspect balance sheet & portfolio.
              </p>
            </div>
            <div className="inline-flex flex-wrap gap-1 bg-[#0B1324] border border-slate-800 rounded-lg p-1">
              {(
                [
                  { id: 'netWorth', label: 'Net Worth' },
                  { id: 'revenue', label: 'Revenue/s' },
                  { id: 'profit', label: 'Profit/s' },
                  { id: 'portfolio', label: 'Portfolio' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`sort-rank-${m.id}`}
                  onClick={() => setRankMetric(m.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    rankMetric === m.id
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                  <th className="py-2 pr-2 font-semibold">#</th>
                  <th className="py-2 pr-3 font-semibold">Company</th>
                  <th className="py-2 px-2 font-semibold text-right">Net Worth</th>
                  <th className="py-2 px-2 font-semibold text-right">Rev/s</th>
                  <th className="py-2 px-2 font-semibold text-right">Profit/s</th>
                  <th className="py-2 px-2 font-semibold text-right">Share</th>
                  <th className="py-2 pl-2 font-semibold text-right">Units</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {rankings.map((row, idx) => {
                  const selected = !row.isPlayer && row.id === selectedCompId;
                  const cfg = !row.isPlayer ? COMPETITOR_MAP[row.id as CompetitorId] : null;
                  const pers = row.personality ? AI_PERSONALITY_MAP[row.personality] : null;
                  return (
                    <tr
                      key={row.id}
                      data-testid={`ranking-row-${row.id}`}
                      onClick={() => {
                        if (!row.isPlayer) setSelectedCompId(row.id as CompetitorId);
                      }}
                      className={`transition-colors ${
                        row.isPlayer
                          ? 'bg-sky-500/10'
                          : selected
                          ? 'bg-[#172540] cursor-pointer'
                          : 'hover:bg-[#0D1628] cursor-pointer'
                      }`}
                    >
                      <td className="py-2.5 pr-2 font-mono tabular-nums font-bold text-slate-300">
                        {idx === 0 ? (
                          <span className="inline-flex items-center gap-1 text-amber-400">
                            <Crown className="w-3.5 h-3.5" aria-hidden="true" />1
                          </span>
                        ) : (
                          `#${idx + 1}`
                        )}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-display font-bold shrink-0 border"
                            style={{
                              backgroundColor: row.isPlayer ? '#0EA5E922' : `${cfg?.accentColor}22`,
                              borderColor: row.isPlayer ? '#38BDF855' : `${cfg?.accentColor}55`,
                              color: row.isPlayer ? '#38BDF8' : cfg?.accentColor,
                            }}
                          >
                            {row.isPlayer ? 'YE' : cfg?.monogram}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-slate-100 truncate">
                                {row.name}
                              </span>
                              {row.acquiredByPlayer && (
                                <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[10px] font-bold">
                                  Acquired
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              {row.isPlayer ? 'Player Controlled' : pers?.label}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-amber-300">
                        {formatMoney(row.netWorth)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-emerald-400">
                        {formatRate(row.revenuePerSec)}
                      </td>
                      <td
                        className={`py-2.5 px-2 text-right font-mono tabular-nums ${
                          row.profitPerSec >= 0 ? 'text-slate-200' : 'text-rose-400'
                        }`}
                      >
                        {row.profitPerSec >= 0 ? '+' : '-'}
                        {formatRate(Math.abs(row.profitPerSec))}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-sky-300 font-semibold">
                        {(row.overallMarketShare * 100).toFixed(1)}%
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono tabular-nums text-slate-300">
                        {row.totalUnits}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Market Share Breakdown */}
        <div className="min-w-0 rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
          <div className="space-y-2">
            <h3 className="font-display font-bold text-sm text-slate-100">
              Market Share Analytics
            </h3>
            <div className="flex flex-wrap gap-1 bg-[#0B1324] border border-slate-800 rounded-lg p-1">
              {(
                [
                  { id: 'overall', label: 'Overall' },
                  { id: 'sector', label: 'Sector' },
                  { id: 'region', label: 'Region' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  data-testid={`share-scope-${s.id}`}
                  onClick={() => setShareScope(s.id)}
                  className={`flex-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    shareScope === s.id
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {shareScope === 'sector' && (
              <select
                aria-label="Select sector for market share"
                value={selectedSector}
                onChange={(e) => setSelectedSector(e.target.value)}
                className="w-full rounded-lg bg-[#0B1324] border border-slate-700 px-3 py-1.5 text-xs text-slate-100"
              >
                {uniqueSectors.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec} Sector
                  </option>
                ))}
              </select>
            )}

            {shareScope === 'region' && (
              <select
                aria-label="Select region for market share"
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value as RegionId)}
                className="w-full rounded-lg bg-[#0B1324] border border-slate-700 px-3 py-1.5 text-xs text-slate-100"
              >
                {REGIONS.map((reg) => (
                  <option key={reg.id} value={reg.id}>
                    {reg.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Stacked Share Bar */}
          <div className="h-4 rounded-full bg-slate-800 overflow-hidden flex">
            {shareEntities.map((item) =>
              item.share > 0 ? (
                <div
                  key={item.id}
                  title={`${item.name}: ${(item.share * 100).toFixed(1)}%`}
                  style={{
                    width: `${Math.max(1.5, item.share * 100)}%`,
                    backgroundColor: item.color,
                  }}
                />
              ) : null
            )}
          </div>

          <div className="space-y-2">
            {shareEntities.map((item) => (
              <div key={item.id} className="space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-200 font-medium">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    {item.name}
                  </span>
                  <span className="font-mono tabular-nums font-bold text-slate-200">
                    {(item.share * 100).toFixed(1)}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-[width] duration-200"
                    style={{
                      width: `${Math.round(item.share * 100)}%`,
                      backgroundColor: item.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Competitor Company Detail Profile + Dynamic Pricing Desk */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Competitor Detail Profile */}
        <div className="lg:col-span-2 min-w-0 rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display font-bold text-sm text-slate-100">
              Competitor Intelligence Profile
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {COMPETITORS.map((c) => {
                const active = selectedCompId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    data-testid={`inspect-competitor-${c.id}`}
                    onClick={() => setSelectedCompId(c.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#172540] text-white border-sky-400'
                        : 'bg-[#0B1324] text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {c.monogram} · {c.name.split(' ')[0]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl bg-[#0B1324] border border-slate-800 p-4 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center font-display font-extrabold text-sm border"
                  style={{
                    backgroundColor: `${selectedCompCfg.accentColor}20`,
                    borderColor: `${selectedCompCfg.accentColor}55`,
                    color: selectedCompCfg.accentColor,
                  }}
                >
                  {selectedCompCfg.monogram}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-display font-bold text-base text-white">
                      {selectedComp.name}
                    </h4>
                    <span className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-[10px] font-semibold text-sky-300">
                      {selectedPersCfg.label}
                    </span>
                    {selectedComp.acquiredByPlayer && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-bold text-emerald-300">
                        Subsidiary of Your Empire
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Led by {selectedComp.ceoName} ({selectedComp.ceoTitle}) · Rep{' '}
                    {selectedComp.reputation.toFixed(0)}/100 · Age {formatDuration(selectedComp.ageSeconds)}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-slate-400">Last Strategic Move</div>
                <div className="text-xs font-semibold text-slate-200">
                  {selectedComp.lastActionSummary}
                </div>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">{selectedPersCfg.summary}</p>

            {/* Balance Sheet */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="rounded-lg bg-[#111B2E] border border-slate-800 p-2.5">
                <div className="text-[10px] text-slate-400">Liquid Cash</div>
                <div className="font-mono tabular-nums font-bold text-amber-300">
                  {formatMoney(selectedComp.cash)}
                </div>
              </div>
              <div className="rounded-lg bg-[#111B2E] border border-slate-800 p-2.5">
                <div className="text-[10px] text-slate-400">Assets / Debt</div>
                <div className="font-mono tabular-nums font-bold text-slate-100">
                  {formatMoney(selectedAssets)}{' '}
                  <span className="text-rose-400 font-normal">
                    / {formatMoney(selectedComp.liabilities)}
                  </span>
                </div>
              </div>
              <div className="rounded-lg bg-[#111B2E] border border-slate-800 p-2.5">
                <div className="text-[10px] text-slate-400">Net Worth</div>
                <div className="font-mono tabular-nums font-bold text-sky-300">
                  {formatMoney(selectedNetWorth)}
                </div>
              </div>
              <div className="rounded-lg bg-[#111B2E] border border-slate-800 p-2.5">
                <div className="text-[10px] text-slate-400">Net Profit / s</div>
                <div
                  className={`font-mono tabular-nums font-bold ${
                    selectedProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {selectedProfit >= 0 ? '+' : '-'}
                  {formatRate(Math.abs(selectedProfit))}
                </div>
              </div>
            </div>

            {/* Portfolio + Capabilities */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-2">
                <div className="font-semibold text-slate-200 flex items-center justify-between">
                  <span>Operating Portfolio ({selectedUnits} units)</span>
                  <span className="text-[11px] font-mono text-slate-400">
                    Rev {formatRate(selectedRev)} · Exp {formatRate(selectedExp)}
                  </span>
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {BUSINESSES.filter((b) => (selectedComp.businesses[b.id]?.owned ?? 0) > 0).map(
                    (b) => {
                      const st = selectedComp.businesses[b.id];
                      const modTier = selectedComp.modernization[b.id] ?? 0;
                      const price = selectedComp.prices[b.id]?.multiplier ?? 1;
                      const rate = calcCompetitorBusinessPerSecond(
                        selectedComp,
                        b.id,
                        state.activeEvent
                      );
                      return (
                        <div
                          key={b.id}
                          className="flex items-center justify-between rounded-lg bg-[#111B2E] border border-slate-800 px-3 py-1.5"
                        >
                          <div>
                            <div className="font-semibold text-slate-100">
                              {st.owned}x {b.name}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Mod Tier {modTier} · Price {price.toFixed(2)}x
                            </div>
                          </div>
                          <div className="font-mono tabular-nums font-bold text-emerald-400">
                            {formatRate(rate)}
                          </div>
                        </div>
                      );
                    }
                  )}
                  {selectedUnits === 0 && (
                    <div className="rounded-lg bg-[#111B2E] border border-slate-800 p-3 text-slate-400">
                      Surveying initial entry opportunities...
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-semibold text-slate-200">
                  Capabilities & Expansion Log
                </div>
                <div className="rounded-lg bg-[#111B2E] border border-slate-800 p-3 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Workforce</span>
                    <span className="font-mono tabular-nums text-slate-200">
                      {selectedEmployees} ({selectedComp.staff.workers}W / {selectedComp.staff.researchers}R / {selectedComp.staff.executives}E)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Research Techs</span>
                    <span className="font-mono tabular-nums text-sky-300">
                      {selectedResearchCount}/{RESEARCH_NODES.length} ({selectedComp.researchPoints.toFixed(1)} RP)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Regions Active</span>
                    <span className="font-mono tabular-nums text-emerald-400">
                      {REGIONS.filter((r) => (selectedComp.regions[r.id] ?? 0) > 0).length}/6
                    </span>
                  </div>
                </div>
                <div className="rounded-lg bg-[#111B2E] border border-slate-800 p-2.5 max-h-24 overflow-y-auto space-y-1 text-[11px] text-slate-400">
                  {selectedComp.expansionHistory.length > 0 ? (
                    selectedComp.expansionHistory
                      .slice(-5)
                      .reverse()
                      .map((entry, i) => <div key={i}>• {entry}</div>)
                  ) : (
                    <div>No expansion milestones recorded yet.</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Dynamic Player Pricing Desk */}
        <div className="min-w-0 rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-sky-400" aria-hidden="true" />
            <div>
              <h3 className="font-display font-bold text-sm text-slate-100">
                Dynamic Pricing Desk
              </h3>
              <p className="text-[11px] text-slate-400">
                Bounds: 0.65x–1.65x · ±10% max step · 30s cooldown
              </p>
            </div>
          </div>

          <p className="text-[11px] text-slate-300 leading-relaxed rounded-lg bg-[#0B1324] border border-slate-800 p-3">
            Undercutting rivals boosts demand capture and brand reputation; premium pricing lifts unit margin when your reputation exceeds sector competitors.
          </p>

          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {ownedPlayerBusinesses.length === 0 ? (
              <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-4 text-xs text-slate-400">
                Acquire at least one business venture to manage dynamic pricing multipliers.
              </div>
            ) : (
              ownedPlayerBusinesses.map((b) => {
                const setting = ai.playerPrices[b.id];
                const cur = setting.multiplier;
                const effMod = calcCompetitionPressureModifier(
                  ai,
                  b.id,
                  state.businesses[b.id].owned
                );
                const down5 = canAdjustPriceSetting(setting, ai.simClockSeconds, cur - 0.05);
                const up5 = canAdjustPriceSetting(setting, ai.simClockSeconds, cur + 0.05);
                const down10 = canAdjustPriceSetting(setting, ai.simClockSeconds, cur - 0.1);
                const up10 = canAdjustPriceSetting(setting, ai.simClockSeconds, cur + 0.1);
                const statusReason = down5.reason ?? up5.reason;

                return (
                  <div
                    key={b.id}
                    data-testid={`pricing-card-${b.id}`}
                    className="rounded-lg bg-[#0B1324] border border-slate-800 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-100">{b.name}</span>
                      <span className="font-mono tabular-nums font-bold text-amber-300">
                        {cur.toFixed(2)}x{' '}
                        <span className="text-[10px] font-normal text-sky-300">
                          (eff {effMod.toFixed(2)}x)
                        </span>
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5">
                      <button
                        type="button"
                        data-testid={`price-down10-${b.id}`}
                        disabled={!down10.ok}
                        onClick={() => onAdjustPrice(b.id, cur - 0.1)}
                        className="px-2 py-1 rounded-md text-[11px] font-mono font-bold bg-[#162238] text-slate-200 hover:bg-sky-500/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        -10%
                      </button>
                      <button
                        type="button"
                        data-testid={`price-down5-${b.id}`}
                        disabled={!down5.ok}
                        onClick={() => onAdjustPrice(b.id, cur - 0.05)}
                        className="inline-flex items-center justify-center gap-0.5 px-2 py-1 rounded-md text-[11px] font-mono font-bold bg-[#162238] text-slate-200 hover:bg-sky-500/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Minus className="w-3 h-3" aria-hidden="true" />
                        5%
                      </button>
                      <button
                        type="button"
                        data-testid={`price-up5-${b.id}`}
                        disabled={!up5.ok}
                        onClick={() => onAdjustPrice(b.id, cur + 0.05)}
                        className="inline-flex items-center justify-center gap-0.5 px-2 py-1 rounded-md text-[11px] font-mono font-bold bg-[#162238] text-slate-200 hover:bg-emerald-500/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Plus className="w-3 h-3" aria-hidden="true" />
                        5%
                      </button>
                      <button
                        type="button"
                        data-testid={`price-up10-${b.id}`}
                        disabled={!up10.ok}
                        onClick={() => onAdjustPrice(b.id, cur + 0.1)}
                        className="px-2 py-1 rounded-md text-[11px] font-mono font-bold bg-[#162238] text-slate-200 hover:bg-emerald-500/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        +10%
                      </button>
                    </div>

                    {statusReason && !down5.ok && !up5.ok && (
                      <div className="text-[10px] font-mono text-amber-300">{statusReason}</div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Acquisitions Desk + Live Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Acquisitions & Buyouts */}
        <div className="min-w-0 rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-sm text-slate-100 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                <span>Acquisitions & Corporate Buyouts</span>
              </h3>
              <p className="text-[11px] text-slate-400">
                Purchase rival business units (often discounted during distress) or execute full buyouts.
              </p>
            </div>
          </div>

          {/* Business-Unit Offers */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Available Business-Unit Divestitures ({unitOffers.length})
            </div>
            {unitOffers.length === 0 ? (
              <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-3 text-xs text-slate-400">
                Rival companies will list business units once they scale beyond 2 units in a sector.
              </div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {unitOffers.slice(0, 8).map((offer) => {
                  const canAfford = state.money >= offer.price;
                  return (
                    <div
                      key={offer.offerId}
                      data-testid={`unit-offer-${offer.sellerId}-${offer.businessId}`}
                      className="rounded-lg bg-[#0B1324] border border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-white">
                            {offer.unitsOffered}x {offer.businessName}
                          </span>
                          {offer.isDistressedSale && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[10px] font-bold text-amber-300">
                              Distressed -28%
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          From {offer.sellerName} · +{offer.staffIncluded} staff · +
                          {formatRate(offer.estimatedPlayerRevenueGainPerSec)}
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid={`preview-unit-offer-${offer.sellerId}-${offer.businessId}`}
                        onClick={() => setPreviewTarget({ kind: 'unit', offer })}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                          canAfford
                            ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                            : 'bg-slate-800 text-slate-300 border border-slate-700 hover:border-slate-500'
                        }`}
                      >
                        Preview ({formatMoney(offer.price)})
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Full Corporate Takeovers (synced with GlobalPanel & engine.acquireRival) */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Full Rival Buyouts (+15% Global Output Each)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(Object.keys(RIVAL_MAP) as RivalId[]).map((rId) => {
                const rv = RIVAL_MAP[rId];
                const comp = ai.competitors[rId];
                const claimed = state.rivalsDefeated[rId];
                const acquired = state.rivalsAcquired[rId];
                const cost = getRivalBuyoutCost(rId);
                const units = calcCompetitorTotalUnits(comp);
                const canClaim = !claimed && calcNetWorth(state) >= rv.targetNetWorth;
                return (
                  <div
                    key={rId}
                    className="rounded-lg bg-[#0B1324] border border-slate-800 p-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-100 truncate">{rv.name}</div>
                      <div className="text-[10px] font-mono text-slate-400">
                        Target {formatMoney(rv.targetNetWorth)} · Buyout {formatMoney(cost)}
                      </div>
                    </div>
                    {acquired ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-300 shrink-0">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        Owned
                      </span>
                    ) : claimed ? (
                      <button
                        type="button"
                        onClick={() => setPreviewTarget({ kind: 'full', rivalId: rId, cost, units })}
                        className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 shrink-0 cursor-pointer"
                      >
                        Buyout
                      </button>
                    ) : canClaim ? (
                      <button
                        type="button"
                        onClick={() => onClaimRival(rId)}
                        className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-amber-400 text-slate-950 hover:bg-amber-300 shrink-0 cursor-pointer"
                      >
                        Claim Target
                      </button>
                    ) : (
                      <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-800 text-slate-400 shrink-0">
                        Locked
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Live Competitor Activity Feed */}
        <div className="min-w-0 rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display font-bold text-sm text-slate-100 flex items-center gap-2">
              <Activity className="w-4 h-4 text-amber-400" aria-hidden="true" />
              <span>Market Activity Feed</span>
            </h3>
            <select
              aria-label="Filter market activity feed"
              data-testid="activity-feed-filter"
              value={feedFilter}
              onChange={(e) => setFeedFilter(e.target.value as 'all' | CompetitorEventType)}
              className="rounded-lg bg-[#0B1324] border border-slate-700 px-2.5 py-1 text-xs text-slate-200"
            >
              {EVENT_FILTER_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div
            data-testid="competitor-activity-feed"
            className="space-y-2 max-h-96 overflow-y-auto pr-1"
          >
            {filteredFeed.length === 0 ? (
              <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-4 text-xs text-slate-400">
                Competitors are finalizing opening capital allocations. Live corporate actions will appear here within seconds.
              </div>
            ) : (
              filteredFeed.map((entry) => {
                const isDistress = entry.eventType === 'financial_distress';
                const isLeader = entry.eventType === 'leadership_change';
                return (
                  <div
                    key={entry.id}
                    className="rounded-lg bg-[#0B1324] border border-slate-800 px-3 py-2.5 flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-1.5">
                        {isDistress ? (
                          <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />
                        ) : isLeader ? (
                          <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                        ) : (
                          <TrendingUp className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                        )}
                        <span className="font-semibold text-slate-100">{entry.companyName}</span>
                        <span className="text-[10px] font-mono text-slate-500">
                          T+{Math.floor(entry.simTimestamp)}s
                        </span>
                      </div>
                      <p className="text-slate-300 leading-snug">{entry.description}</p>
                    </div>
                    {entry.financialImpact !== undefined && (
                      <span
                        className={`font-mono tabular-nums text-[11px] font-bold shrink-0 ${
                          entry.financialImpact >= 0 ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {entry.financialImpact >= 0 ? '+' : '-'}
                        {formatMoney(Math.abs(entry.financialImpact))}
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {ai.acquisitionHistory.length > 0 && (
            <div className="pt-2 border-t border-slate-800 space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Recent M&A Ledger ({ai.acquisitionHistory.length})
              </div>
              <div className="space-y-1 max-h-24 overflow-y-auto text-[11px] text-slate-300">
                {ai.acquisitionHistory.slice(0, 5).map((deal) => (
                  <div key={deal.id} className="flex items-center justify-between">
                    <span>
                      {deal.buyerId === 'player' ? 'Your Empire' : COMPETITOR_MAP[deal.buyerId]?.name} ←{' '}
                      {deal.unitsTransferred}x {deal.businessId} ({COMPETITOR_MAP[deal.sellerId]?.name})
                    </span>
                    <span className="font-mono tabular-nums text-amber-300">
                      {formatMoney(deal.pricePaid)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <AcquisitionPreviewModal
        target={previewTarget}
        state={state}
        onClose={() => setPreviewTarget(null)}
        onConfirmUnit={onAcquireCompetitorBusiness}
        onConfirmFull={onAcquireRival}
      />
    </section>
  );
}
