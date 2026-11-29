import React, { useState } from 'react';
import { BUSINESSES } from '../game/data';
import { isBusinessUnlocked } from '../game/engine';
import type { BusinessId, GameState } from '../game/types';
import { BusinessCard } from './BusinessCard';

interface BusinessGridProps {
  state: GameState;
  onBuy: (id: BusinessId, quantity: number) => void;
  onToggleManager: (id: BusinessId) => void;
  onInspectBusiness?: (id: BusinessId) => void;
  compact?: boolean;
  onViewAll?: () => void;
}

type BizFilter = 'all' | 'unlocked' | 'owned';

export function BusinessGrid({
  state,
  onBuy,
  onToggleManager,
  onInspectBusiness,
  compact = false,
  onViewAll,
}: BusinessGridProps) {
  const [filter, setFilter] = useState<BizFilter>('all');

  const filtered = BUSINESSES.filter((b) => {
    if (filter === 'owned') return state.businesses[b.id].owned > 0;
    if (filter === 'unlocked') return isBusinessUnlocked(state, b.id);
    return true;
  });

  const unlockedCount = BUSINESSES.filter((b) => isBusinessUnlocked(state, b.id)).length;
  const ownedUnits = BUSINESSES.reduce((sum, b) => sum + state.businesses[b.id].owned, 0);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-50">
            Businesses
          </h2>
          <p className="text-xs text-slate-400">
            {unlockedCount}/{BUSINESSES.length} ventures unlocked{' '}
            <span className="mx-1" aria-hidden="true">·</span>{' '}
            <span className="font-mono tabular-nums">{ownedUnits}</span> total{' '}
            {ownedUnits === 1 ? 'unit' : 'units'} owned
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0F182B] border border-slate-800">
            {(['all', 'unlocked', 'owned'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize transition-colors whitespace-nowrap cursor-pointer ${
                  filter === f
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {compact && onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-sky-300 bg-[#0F182B] border border-slate-800 hover:border-sky-500/40 transition-colors whitespace-nowrap cursor-pointer"
            >
              Manage All
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl bg-[#0F182B] border border-slate-800 p-8 text-center">
          <p className="text-sm text-slate-300">No businesses match this filter yet.</p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="mt-3 px-4 py-2 rounded-lg text-xs font-semibold bg-sky-500 text-slate-950 hover:bg-sky-400 transition-colors"
          >
            Show All Businesses
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((biz) => (
            <BusinessCard
              key={biz.id}
              business={biz}
              state={state}
              onBuy={onBuy}
              onToggleManager={onToggleManager}
              onInspectBusiness={onInspectBusiness}
            />
          ))}
        </div>
      )}
    </section>
  );
}
