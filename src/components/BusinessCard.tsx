import React from 'react';
import { ArrowUpCircle, Check, Lock, UserCheck } from 'lucide-react';
import { MAX_BUSINESS_MODERNIZATION_TIER } from '../game/data';
import {
  calcBusinessCost,
  calcBusinessModernizationCost,
  calcBusinessModernizationMultiplier,
  calcBusinessPerSecond,
  calcMaxAffordableQuantity,
  formatMoney,
  formatRate,
  getEffectiveManagerMultiplier,
  isBusinessUnlocked,
} from '../game/engine';
import type { BusinessConfig, BusinessId, GameState } from '../game/types';
import { BusinessIcon } from './Icons';

interface BusinessCardProps {
  business: BusinessConfig;
  state: GameState;
  onBuy: (id: BusinessId, quantity: number) => void;
  onToggleManager: (id: BusinessId) => void;
  onInspectBusiness?: (id: BusinessId) => void;
}

export function BusinessCard({
  business,
  state,
  onBuy,
  onToggleManager,
  onInspectBusiness,
}: BusinessCardProps) {
  const bizState = state.businesses[business.id];
  const unlocked = isBusinessUnlocked(state, business.id);
  const managerActive = state.managers[business.id];
  const managerBonusPct = Math.round((getEffectiveManagerMultiplier(state) - 1) * 100);
  const modTier = state.businessModernization?.[business.id] ?? 0;
  const modMult = calcBusinessModernizationMultiplier(state, business.id);
  const modCost = calcBusinessModernizationCost(business.id, modTier);
  const canUpgradeMod =
    bizState.owned > 0 && modTier < MAX_BUSINESS_MODERNIZATION_TIER && state.money >= modCost;

  const cost1 = calcBusinessCost(business.id, bizState.owned, 1);
  const cost10 = calcBusinessCost(business.id, bizState.owned, 10);
  const maxBuy = calcMaxAffordableQuantity(business.id, bizState.owned, state.money);

  const canAfford1 = unlocked && state.money >= cost1;
  const canAfford10 = unlocked && state.money >= cost10;
  const canAffordMax = unlocked && maxBuy.quantity > 0;

  const perSec = calcBusinessPerSecond(state, business.id);
  const progressInTier = bizState.owned % 10;
  const nextMilestoneOwned = (Math.floor(bizState.owned / 10) + 1) * 10;

  return (
    <article
      data-testid={`biz-card-${business.id}`}
      className={`rounded-xl border p-4 flex flex-col justify-between gap-3.5 transition-colors ${
        unlocked
          ? 'bg-[#111B2E] border-slate-800 hover:border-slate-700'
          : 'bg-[#0B1221] border-slate-800/60 opacity-65'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border ${
              unlocked
                ? 'bg-[#172540] border-sky-500/25 text-sky-300'
                : 'bg-slate-900 border-slate-800 text-slate-500'
            }`}
          >
            {unlocked ? (
              <BusinessIcon id={business.id} className="w-5 h-5" />
            ) : (
              <Lock className="w-4 h-4" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="font-display font-bold text-sm text-slate-100 truncate">
              {business.name}
            </h3>
            <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span>{business.sector}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Lvl {bizState.level}</span>
              {modTier > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-sky-300 font-semibold">
                    Mod T{modTier} ({modMult.toFixed(1)}x)
                  </span>
                </>
              )}
              {managerActive && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-emerald-400 font-semibold">
                    Mgr +{managerBonusPct}%
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className="font-mono tabular-nums text-xs font-bold text-amber-400">
            {unlocked ? formatMoney(cost1) : formatMoney(business.baseCost)}
          </div>
          <div className="font-mono tabular-nums text-[11px] text-slate-400">
            {unlocked ? 'Next unit' : 'Unlock at'}
          </div>
        </div>
      </div>

      {/* Production & Tier Progress */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-300 font-mono tabular-nums">
            Owned: <strong className="text-white">{bizState.owned}</strong>
          </span>
          <span className="font-mono tabular-nums font-semibold text-emerald-400">
            +{formatRate(perSec)}
          </span>
        </div>

        <div className="space-y-1">
          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-sky-400 transition-[width] duration-200"
              style={{ width: `${(progressInTier / 10) * 100}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="truncate">{business.desc}</span>
            <span className="font-mono tabular-nums shrink-0 ml-2">
              {bizState.owned}/{nextMilestoneOwned}
            </span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="space-y-1.5 pt-1">
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => onBuy(business.id, 1)}
            disabled={!canAfford1}
            aria-label={`Buy 1 ${business.name} for ${formatMoney(cost1)}`}
            className="px-2 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap bg-sky-500 text-slate-950 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            Buy 1
          </button>

          <button
            type="button"
            onClick={() => onBuy(business.id, 10)}
            disabled={!canAfford10}
            aria-label={`Buy 10 ${business.name} for ${formatMoney(cost10)}`}
            title={`Cost for 10: ${formatMoney(cost10)}`}
            className="px-2 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap bg-indigo-500 text-white hover:bg-indigo-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            +10
          </button>

          <button
            type="button"
            onClick={() => canAffordMax && onBuy(business.id, maxBuy.quantity)}
            disabled={!canAffordMax}
            aria-label={`Buy max (${maxBuy.quantity}) ${business.name}`}
            title={
              canAffordMax
                ? `Buy ${maxBuy.quantity} for ${formatMoney(maxBuy.cost)}`
                : 'Insufficient funds'
            }
            className="px-2 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap bg-[#182640] text-slate-200 border border-slate-700 hover:border-sky-400 hover:text-white disabled:bg-slate-800 disabled:border-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            {canAffordMax ? `+${maxBuy.quantity}` : 'Max'}
          </button>

          <button
            type="button"
            onClick={() => onToggleManager(business.id)}
            disabled={bizState.owned <= 0}
            aria-label={
              managerActive
                ? `Disable auto manager (+${managerBonusPct}% income) for ${business.name}`
                : `Assign auto manager (+${managerBonusPct}% income) for ${business.name}`
            }
            title={
              bizState.owned <= 0
                ? `Own at least 1 unit to assign a manager (+${managerBonusPct}% income)`
                : managerActive
                ? `Manager active: +${managerBonusPct}% business income (click to pause)`
                : `Assign manager: +${managerBonusPct}% business income`
            }
            aria-pressed={managerActive}
            className={`inline-flex items-center justify-center gap-1 px-2 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              managerActive
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 hover:bg-emerald-500/30'
                : 'bg-amber-400/90 text-slate-950 hover:bg-amber-300'
            }`}
          >
            {managerActive ? (
              <>
                <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>+{managerBonusPct}%</span>
              </>
            ) : (
              <>
                <UserCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Mgr</span>
              </>
            )}
          </button>
        </div>

        {onInspectBusiness && (
          <button
            type="button"
            data-testid={`upgrade-biz-${business.id}`}
            onClick={() => onInspectBusiness(business.id)}
            disabled={bizState.owned <= 0}
            className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:bg-slate-900/60 disabled:border-slate-800/80 disabled:text-slate-500 disabled:cursor-not-allowed ${
              canUpgradeMod
                ? 'bg-sky-500/15 border-sky-400/50 text-sky-300 hover:bg-sky-500/25'
                : 'bg-[#0B1324] border-slate-800 text-slate-300 hover:border-slate-600'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <ArrowUpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {modTier >= MAX_BUSINESS_MODERNIZATION_TIER
                  ? `Modernized (Tier ${modTier}/${MAX_BUSINESS_MODERNIZATION_TIER})`
                  : `Modernize Tier ${modTier}/${MAX_BUSINESS_MODERNIZATION_TIER}`}
              </span>
            </span>
            <span className="font-mono tabular-nums">
              {bizState.owned <= 0
                ? 'Own 1 unit'
                : modTier >= MAX_BUSINESS_MODERNIZATION_TIER
                ? `${modMult.toFixed(1)}x Max`
                : formatMoney(modCost)}
            </span>
          </button>
        )}
      </div>
    </article>
  );
}
