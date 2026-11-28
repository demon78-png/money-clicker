import React, { useState } from 'react';
import { Award, Check, Lock, Sparkles } from 'lucide-react';
import { ACHIEVEMENTS, ACHIEVEMENT_BONUS_PER_UNLOCK } from '../game/data';
import {
  calcAchievementMultiplier,
  formatMoney,
  isAchievementEligible,
} from '../game/engine';
import type { AchievementConfig, AchievementId, GameState } from '../game/types';

interface AchievementsPanelProps {
  state: GameState;
  onClaimAchievement: (id: AchievementId) => void;
  onClaimAllAchievements: () => void;
}

type CategoryFilter = 'All' | AchievementConfig['category'];

const CATEGORIES: CategoryFilter[] = ['All', 'Operations', 'Finance', 'Expansion', 'Empire'];

export function AchievementsPanel({
  state,
  onClaimAchievement,
  onClaimAllAchievements,
}: AchievementsPanelProps) {
  const [filter, setFilter] = useState<CategoryFilter>('All');

  const claimedCount = ACHIEVEMENTS.filter((a) => state.achievements[a.id]).length;
  const readyAchievements = ACHIEVEMENTS.filter(
    (a) => !state.achievements[a.id] && isAchievementEligible(state, a.id)
  );
  const readyCount = readyAchievements.length;
  const achievementMult = calcAchievementMultiplier(state);
  const bonusPct = Math.round((achievementMult - 1) * 100);

  const visibleAchievements =
    filter === 'All' ? ACHIEVEMENTS : ACHIEVEMENTS.filter((a) => a.category === filter);

  return (
    <section data-testid="achievements-panel" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-50">
            Career Achievements & Milestones
          </h2>
          <p className="text-xs text-slate-400">
            Claim executive milestones for cash, Research Points, and a permanent +
            {Math.round(ACHIEVEMENT_BONUS_PER_UNLOCK * 100)}% global output bonus each (persists across Prestige).
          </p>
        </div>

        <button
          type="button"
          data-testid="claim-all-achievements-btn"
          onClick={onClaimAllAchievements}
          disabled={readyCount === 0}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {readyCount > 0 ? `Claim All Ready (${readyCount})` : 'No Ready Rewards'}
          </span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-4 space-y-1">
          <div className="text-xs text-slate-400">Achievements Claimed</div>
          <div
            data-testid="achievements-claimed-count"
            className="font-mono tabular-nums font-bold text-xl text-slate-50"
          >
            {claimedCount} / {ACHIEVEMENTS.length}
          </div>
          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden pt-0">
            <div
              className="h-full rounded-full bg-emerald-400 transition-[width] duration-200"
              style={{ width: `${Math.round((claimedCount / ACHIEVEMENTS.length) * 100)}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-4 space-y-1">
          <div className="text-xs text-slate-400">Permanent Synergy Bonus</div>
          <div
            data-testid="achievements-bonus-pct"
            className="font-mono tabular-nums font-bold text-xl text-emerald-400"
          >
            +{bonusPct}% ({achievementMult.toFixed(2)}x)
          </div>
          <div className="text-[11px] text-slate-400">
            Carries over through every Prestige cycle
          </div>
        </div>

        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-4 space-y-1">
          <div className="text-xs text-slate-400">Ready to Claim</div>
          <div className="font-mono tabular-nums font-bold text-xl text-amber-400">
            {readyCount}
          </div>
          <div className="text-[11px] text-slate-400">
            {readyCount > 0 ? 'Rewards awaiting signature' : 'Complete milestones to unlock'}
          </div>
        </div>
      </div>

      {/* Category Filter */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#0B1324] border border-slate-800">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              filter === cat
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Achievement Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {visibleAchievements.map((ach) => {
          const claimed = state.achievements[ach.id];
          const eligible = !claimed && isAchievementEligible(state, ach.id);

          return (
            <article
              key={ach.id}
              data-testid={`achievement-card-${ach.id}`}
              className={`rounded-xl border p-4 flex flex-col justify-between gap-4 transition-colors ${
                claimed
                  ? 'bg-[#111B2E] border-emerald-500/35'
                  : eligible
                  ? 'bg-[#132038] border-amber-400/50'
                  : 'bg-[#0F182B] border-slate-800'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                        claimed
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400'
                          : eligible
                          ? 'bg-amber-400/15 border-amber-400/40 text-amber-400'
                          : 'bg-slate-800/80 border-slate-700 text-slate-400'
                      }`}
                    >
                      <Award className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono text-slate-400">{ach.category}</div>
                      <h3 className="font-display font-bold text-sm text-slate-100 truncate">
                        {ach.name}
                      </h3>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{ach.desc}</p>

                <div className="rounded-lg bg-[#0B1324] border border-slate-800/90 px-3 py-2 flex items-center justify-between text-[11px] font-mono tabular-nums">
                  <span className="text-amber-400">+{formatMoney(ach.rewardCash)}</span>
                  <span className="text-sky-400">+{ach.rewardRP} RP</span>
                  <span className="text-emerald-400">+3% Output</span>
                </div>
              </div>

              <button
                type="button"
                data-testid={`claim-achievement-${ach.id}`}
                onClick={() => onClaimAchievement(ach.id)}
                disabled={!eligible}
                className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  claimed
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 cursor-default'
                    : eligible
                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                {claimed ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Claimed</span>
                  </>
                ) : eligible ? (
                  <>
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Claim Reward</span>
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
    </section>
  );
}
