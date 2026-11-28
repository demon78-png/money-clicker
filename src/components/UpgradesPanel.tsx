import React, { useState } from 'react';
import { CheckCircle2, Lock, Sparkles } from 'lucide-react';
import { UPGRADES } from '../game/data';
import { formatMoney, isUpgradeUnlocked } from '../game/engine';
import type { GameState, UpgradeId } from '../game/types';

interface UpgradesPanelProps {
  state: GameState;
  onBuyUpgrade: (id: UpgradeId) => void;
  compact?: boolean;
  onViewAll?: () => void;
}

type UpgradeFilter = 'all' | 'available' | 'owned';

export function UpgradesPanel({
  state,
  onBuyUpgrade,
  compact = false,
  onViewAll,
}: UpgradesPanelProps) {
  const [filter, setFilter] = useState<UpgradeFilter>('all');

  const boughtCount = UPGRADES.filter((u) => state.upgrades[u.id]).length;
  const filtered = UPGRADES.filter((u) => {
    const bought = state.upgrades[u.id];
    const unlocked = isUpgradeUnlocked(state, u.id);
    if (filter === 'owned') return bought;
    if (filter === 'available') return !bought && unlocked;
    return true;
  });

  const listToRender = compact ? filtered.slice(0, 4) : filtered;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-50">
            Global Upgrades
          </h2>
          <p className="text-xs text-slate-400">
            <span className="font-mono tabular-nums">{boughtCount}/{UPGRADES.length}</span> upgrades researched
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!compact && (
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0F182B] border border-slate-800">
              {(['all', 'available', 'owned'] as const).map((f) => (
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
          )}

          {compact && onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-sky-300 bg-[#0F182B] border border-slate-800 hover:border-sky-500/40 transition-colors whitespace-nowrap cursor-pointer"
            >
              All Upgrades
            </button>
          )}
        </div>
      </div>

      {listToRender.length === 0 ? (
        <div className="rounded-xl bg-[#0F182B] border border-slate-800 p-6 text-center">
          <p className="text-sm text-slate-300">No upgrades match this filter right now.</p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="mt-3 px-4 py-2 rounded-lg text-xs font-semibold bg-sky-500 text-slate-950 hover:bg-sky-400 transition-colors"
          >
            View All Upgrades
          </button>
        </div>
      ) : (
        <div className={compact ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3' : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4'}>
          {listToRender.map((u) => {
            const bought = state.upgrades[u.id];
            const unlocked = isUpgradeUnlocked(state, u.id);
            const affordable = state.money >= u.cost;

            return (
              <article
                key={u.id}
                data-testid={`upgrade-card-${u.id}`}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                  bought
                    ? 'bg-emerald-950/25 border-emerald-500/45'
                    : unlocked
                    ? 'bg-[#111B2E] border-slate-800 hover:border-slate-700'
                    : 'bg-[#0B1221] border-slate-800/60 opacity-65'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display font-bold text-sm text-slate-100">{u.name}</h3>
                    <span
                      className={`font-mono tabular-nums text-xs font-bold shrink-0 ${
                        bought
                          ? 'text-emerald-400'
                          : affordable && unlocked
                          ? 'text-amber-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {bought ? 'OWNED' : formatMoney(u.cost)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{u.desc}</p>
                  {!bought && !unlocked && (
                    <p className="text-[11px] text-slate-400 flex items-center gap-1 pt-0.5">
                      <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{u.unlockHint}</span>
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onBuyUpgrade(u.id)}
                  disabled={bought || !unlocked || !affordable}
                  aria-label={
                    bought
                      ? `${u.name} already owned`
                      : unlocked
                      ? `Buy upgrade ${u.name} for ${formatMoney(u.cost)}`
                      : `${u.name} locked: ${u.unlockHint}`
                  }
                  className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    bought
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                      : unlocked && affordable
                      ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {bought ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Owned</span>
                    </>
                  ) : unlocked ? (
                    <>
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{affordable ? 'Purchase' : 'Need More Cash'}</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Locked</span>
                    </>
                  )}
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
