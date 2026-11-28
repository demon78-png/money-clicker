import React from 'react';
import { Award, Check, Lock, UserCheck, Users } from 'lucide-react';
import {
  BUSINESSES,
  MAX_STAFF_TRAINING_LEVEL,
  STAFF_ROLES,
} from '../game/data';
import {
  calcBusinessPerSecond,
  calcExpansionDiscount,
  calcResearchPerSecond,
  calcStaffHireCost,
  calcStaffProductionMultiplier,
  calcStaffTrainingCost,
  formatMoney,
  formatRate,
  getEffectiveManagerMultiplier,
} from '../game/engine';
import type { BusinessId, GameState, StaffRole } from '../game/types';
import { BusinessIcon } from './Icons';

interface EmployeesPanelProps {
  state: GameState;
  onHireStaff: (role: StaffRole) => void;
  onTrainStaff: () => void;
  onToggleManager: (id: BusinessId) => void;
}

export function EmployeesPanel({
  state,
  onHireStaff,
  onTrainStaff,
  onToggleManager,
}: EmployeesPanelProps) {
  const totalHeadcount =
    state.staff.workers + state.staff.researchers + state.staff.executives;
  const activeManagers = BUSINESSES.filter((b) => state.managers[b.id]).length;
  const managerBonusPct = Math.round((getEffectiveManagerMultiplier(state) - 1) * 100);
  const staffProdMult = calcStaffProductionMultiplier(state);
  const rpPerMin = calcResearchPerSecond(state) * 60;
  const expansionDiscountPct = Math.round(calcExpansionDiscount(state) * 100);
  const trainingCost = calcStaffTrainingCost(state.staff.trainingLevel);
  const trainingMaxed = state.staff.trainingLevel >= MAX_STAFF_TRAINING_LEVEL;
  const canTrain = !trainingMaxed && totalHeadcount > 0 && state.money >= trainingCost;

  return (
    <section data-testid="employees-panel" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-50">
            Employees & Management
          </h2>
          <p className="text-xs text-slate-400">
            Hire corporate teams (upfront recruitment cost, no salary drain), fund executive training, and assign unit managers (+{managerBonusPct}% per business).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300 font-mono tabular-nums">
          <span className="whitespace-nowrap">Headcount: <strong className="text-white">{totalHeadcount}</strong></span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="whitespace-nowrap">Managers: <strong className="text-emerald-400">{activeManagers}/9</strong></span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="whitespace-nowrap">Output Bonus: <strong className="text-sky-400">{staffProdMult.toFixed(2)}x</strong></span>
        </div>
      </div>

      {/* Corporate Staff Departments + Training */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {STAFF_ROLES.map((role) => {
          const count = state.staff[role.id];
          const maxed = count >= role.maxCount;
          const cost = calcStaffHireCost(role.id, count);
          const affordable = !maxed && state.money >= cost;

          return (
            <article
              key={role.id}
              data-testid={`staff-card-${role.id}`}
              className="rounded-xl bg-[#111B2E] border border-slate-800 p-4 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-slate-400">{role.title}</div>
                    <h3 className="font-display font-bold text-sm text-slate-100">
                      {role.name}
                    </h3>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-bold text-slate-200">
                    {count}/{role.maxCount}
                  </span>
                </div>

                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-sky-400 transition-[width] duration-200"
                    style={{ width: `${Math.round((count / role.maxCount) * 100)}%` }}
                  />
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{role.effectDesc}</p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="text-slate-400">Next Hire</span>
                  <span className={maxed ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                    {maxed ? 'MAXED' : formatMoney(cost)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onHireStaff(role.id)}
                  disabled={!affordable}
                  aria-label={`Hire ${role.name} for ${formatMoney(cost)}`}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-sky-500 text-slate-950 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{maxed ? 'Max Capacity' : affordable ? 'Hire Staff' : 'Need More Cash'}</span>
                </button>
              </div>
            </article>
          );
        })}

        {/* Staff Training Program */}
        <article
          data-testid="staff-training-card"
          className="rounded-xl bg-[#111B2E] border border-slate-800 p-4 flex flex-col justify-between gap-4"
        >
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] text-slate-400">Corporate Academy</div>
                <h3 className="font-display font-bold text-sm text-slate-100">
                  Executive Training
                </h3>
              </div>
              <span className="font-mono tabular-nums text-xs font-bold text-amber-400">
                Tier {state.staff.trainingLevel}/{MAX_STAFF_TRAINING_LEVEL}
              </span>
            </div>

            <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-amber-400 transition-[width] duration-200"
                style={{
                  width: `${Math.round((state.staff.trainingLevel / MAX_STAFF_TRAINING_LEVEL) * 100)}%`,
                }}
              />
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Boosts Worker, Researcher, and Executive effectiveness by +15% per tier. Current RP rate:{' '}
              <span className="font-mono tabular-nums text-sky-400 font-semibold">
                +{rpPerMin.toFixed(1)} RP/min
              </span>
              {expansionDiscountPct > 0 && (
                <span className="block text-emerald-400 mt-1 font-mono tabular-nums">
                  Active expansion discount: -{expansionDiscountPct}%
                </span>
              )}
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono tabular-nums">
              <span className="text-slate-400">Next Tier</span>
              <span className={trainingMaxed ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                {trainingMaxed ? 'MAXED' : formatMoney(trainingCost)}
              </span>
            </div>
            <button
              type="button"
              onClick={onTrainStaff}
              disabled={!canTrain}
              aria-label={`Train corporate staff to tier ${state.staff.trainingLevel + 1} for ${formatMoney(trainingCost)}`}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Award className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {trainingMaxed
                  ? 'Training Maxed'
                  : totalHeadcount === 0
                  ? 'Hire Staff First'
                  : canTrain
                  ? 'Train Staff'
                  : 'Need More Cash'}
              </span>
            </button>
          </div>
        </article>
      </div>

      {/* Business Unit Managers Roster */}
      <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-bold text-sm text-slate-100">
              Venture Managers Roster
            </h3>
            <p className="text-xs text-slate-400">
              Each active manager adds +{managerBonusPct}% base income to its assigned business.
            </p>
          </div>
          <span className="font-mono tabular-nums text-xs text-slate-300">
            Active: {activeManagers}/9
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {BUSINESSES.map((b) => {
            const st = state.businesses[b.id];
            const owned = st.owned > 0;
            const active = state.managers[b.id];
            const rate = calcBusinessPerSecond(state, b.id);

            return (
              <div
                key={b.id}
                className="flex items-center justify-between gap-3 rounded-lg bg-[#0B1324] border border-slate-800/90 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#172540] border border-slate-700/80 flex items-center justify-center text-sky-300 shrink-0">
                    {owned ? (
                      <BusinessIcon id={b.id} className="w-4 h-4" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-100 truncate">{b.name}</div>
                    <div className="text-[11px] text-slate-400 font-mono tabular-nums truncate">
                      {st.owned} {st.owned === 1 ? 'unit' : 'units'} · +{formatRate(rate)}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleManager(b.id)}
                  disabled={!owned}
                  aria-pressed={active}
                  aria-label={
                    active
                      ? `Pause manager for ${b.name}`
                      : `Assign manager for ${b.name}`
                  }
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed ${
                    active
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/45 hover:bg-emerald-500/30'
                      : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  }`}
                >
                  {active ? (
                    <>
                      <Check className="w-3 h-3" aria-hidden="true" />
                      <span>+{managerBonusPct}%</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="w-3 h-3" aria-hidden="true" />
                      <span>Assign</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
