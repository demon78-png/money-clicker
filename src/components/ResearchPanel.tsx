import React, { useState } from 'react';
import { Check, CheckCircle2, FlaskConical, Globe, Lock } from 'lucide-react';
import {
  INTERNATIONAL_RESEARCH_NODES,
  INTL_RESEARCH_MAP,
  RESEARCH_MAP,
  RESEARCH_NODES,
} from '../game/data';
import {
  calcResearchMultiplier,
  calcResearchPerSecond,
  formatMoney,
  isIntlResearchUnlocked,
  isResearchUnlocked,
} from '../game/engine';
import type { GameState, IntlResearchId, ResearchId } from '../game/types';

interface ResearchPanelProps {
  state: GameState;
  onBuyResearch: (id: ResearchId) => void;
  onBuyIntlResearch?: (id: IntlResearchId) => void;
}

export function ResearchPanel({
  state,
  onBuyResearch,
  onBuyIntlResearch,
}: ResearchPanelProps) {
  const [selectedId, setSelectedId] = useState<ResearchId>('supply_chain');

  const selectedNode = RESEARCH_MAP[selectedId];
  const completedCount = RESEARCH_NODES.filter((n) => state.research[n.id]).length;
  const intlCompletedCount = INTERNATIONAL_RESEARCH_NODES.filter(
    (n) => state.globalExpansion?.research?.[n.id]
  ).length;
  const rpPerMin = calcResearchPerSecond(state) * 60;
  const researchMult = calcResearchMultiplier(state);

  const selectedOwned = state.research[selectedNode.id];
  const selectedUnlocked = isResearchUnlocked(state, selectedNode.id);
  const selectedAffordable = state.researchPoints >= selectedNode.costRP;

  return (
    <section data-testid="research-panel" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-50">
            Research & Development
          </h2>
          <p className="text-xs text-slate-400">
            Generate Research Points from active operations and R&D staff to unlock permanent technology multipliers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-slate-300">
          <span className="whitespace-nowrap">
            Reserve: <strong data-testid="research-points-balance" className="text-sky-400">{state.researchPoints.toFixed(1)} RP</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="whitespace-nowrap">
            Rate: <strong className="text-emerald-400">+{rpPerMin.toFixed(1)} RP/min</strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="whitespace-nowrap">
            Tech Bonus: <strong className="text-amber-400">{researchMult.toFixed(2)}x</strong>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Tech Tree Grid */}
        <div className="lg:col-span-2 rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <h3 className="font-display font-bold text-sm text-slate-100">Technology Tree</h3>
            <span className="font-mono tabular-nums text-slate-400">
              {completedCount}/{RESEARCH_NODES.length} completed
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {RESEARCH_NODES.map((node) => {
              const owned = state.research[node.id];
              const unlocked = isResearchUnlocked(state, node.id);
              const affordable = state.researchPoints >= node.costRP;
              const isSelected = selectedId === node.id;

              return (
                <button
                  key={node.id}
                  type="button"
                  data-testid={`research-node-${node.id}`}
                  onClick={() => setSelectedId(node.id)}
                  className={`text-left rounded-xl border p-4 space-y-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    isSelected
                      ? 'bg-[#172540] border-sky-400'
                      : owned
                      ? 'bg-emerald-950/25 border-emerald-500/45 hover:border-emerald-400'
                      : unlocked
                      ? 'bg-[#0B1324] border-slate-800 hover:border-slate-600'
                      : 'bg-[#090F1D] border-slate-800/60 opacity-70 hover:opacity-90'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="text-[11px] font-mono text-slate-400">Tier {node.tier}</div>
                      <div className="font-display font-bold text-sm text-slate-100">
                        {node.name}
                      </div>
                    </div>
                    {owned ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                    ) : !unlocked ? (
                      <Lock className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                    ) : (
                      <span
                        className={`font-mono tabular-nums text-xs font-bold shrink-0 ${
                          affordable ? 'text-sky-400' : 'text-slate-400'
                        }`}
                      >
                        {node.costRP} RP
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{node.desc}</p>

                  {node.requires.length > 0 && (
                    <div className="text-[11px] text-slate-400">
                      Requires:{' '}
                      {node.requires.map((req) => RESEARCH_MAP[req].name).join(' + ')}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Node Inspector */}
        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-500/35 flex items-center justify-center text-sky-400">
                <FlaskConical className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-[11px] font-mono text-slate-400">
                  Tier {selectedNode.tier} Technology
                </div>
                <h3 className="font-display font-bold text-base text-slate-100">
                  {selectedNode.name}
                </h3>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">{selectedNode.desc}</p>

            <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Research Cost</span>
                <span className="font-mono tabular-nums font-bold text-sky-400">
                  {selectedNode.costRP} RP
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Revenue Multiplier</span>
                <span className="font-mono tabular-nums font-semibold text-emerald-400">
                  {selectedNode.incomeMultiplier.toFixed(2)}x
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Prerequisites</span>
                <span className="text-slate-200 text-right">
                  {selectedNode.requires.length === 0
                    ? 'None'
                    : selectedNode.requires.map((r) => RESEARCH_MAP[r].name).join(', ')}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            data-testid="research-unlock-btn"
            onClick={() => onBuyResearch(selectedNode.id)}
            disabled={selectedOwned || !selectedUnlocked || !selectedAffordable}
            aria-label={`Research ${selectedNode.name} for ${selectedNode.costRP} RP`}
            className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
              selectedOwned
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                : selectedUnlocked && selectedAffordable
                ? 'bg-sky-500 text-slate-950 hover:bg-sky-400 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            {selectedOwned ? (
              <>
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Researched</span>
              </>
            ) : !selectedUnlocked ? (
              <>
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>Prerequisites Needed</span>
              </>
            ) : selectedAffordable ? (
              <>
                <FlaskConical className="w-4 h-4" aria-hidden="true" />
                <span>Research ({selectedNode.costRP} RP)</span>
              </>
            ) : (
              <span>Need {(selectedNode.costRP - state.researchPoints).toFixed(1)} More RP</span>
            )}
          </button>
        </div>
      </div>

      {/* Milestone 5: International Expansion Research */}
      <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-sky-400" aria-hidden="true" />
            <div>
              <h3 className="font-display font-bold text-sm text-slate-100">
                International Expansion Technologies
              </h3>
              <p className="text-xs text-slate-400">
                Specialized global operations technologies unlocked by entering foreign markets.
              </p>
            </div>
          </div>
          <span className="font-mono tabular-nums text-xs text-sky-300 font-semibold">
            {intlCompletedCount}/{INTERNATIONAL_RESEARCH_NODES.length} completed
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {INTERNATIONAL_RESEARCH_NODES.map((node) => {
            const owned = Boolean(state.globalExpansion?.research?.[node.id]);
            const unlocked = isIntlResearchUnlocked(state, node.id);
            const affordable =
              state.money >= node.costCash && state.researchPoints >= node.costRP;
            const canBuy = Boolean(onBuyIntlResearch) && !owned && unlocked && affordable;

            return (
              <div
                key={node.id}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                  owned
                    ? 'bg-emerald-950/20 border-emerald-500/40'
                    : 'bg-[#0B1324] border-slate-800'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-mono text-slate-400">
                        Tier {node.tier} · Min {node.minCountriesEntered}{' '}
                        {node.minCountriesEntered === 1 ? 'country' : 'countries'}
                      </div>
                      <div className="font-display font-bold text-sm text-slate-100">
                        {node.name}
                      </div>
                    </div>
                    {owned && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{node.desc}</p>
                  <ul className="space-y-0.5 text-[11px] text-emerald-300">
                    {node.effects.map((eff) => (
                      <li key={eff}>· {eff}</li>
                    ))}
                  </ul>
                  {node.requires.length > 0 && (
                    <div className="text-[11px] text-slate-400">
                      Requires:{' '}
                      {node.requires.map((req) => INTL_RESEARCH_MAP[req].name).join(' + ')}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onBuyIntlResearch?.(node.id)}
                  disabled={!canBuy}
                  className={`w-full px-3 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    owned
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 cursor-default'
                      : canBuy
                      ? 'bg-sky-500 text-slate-950 hover:bg-sky-400 cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {owned
                    ? 'Researched'
                    : !unlocked
                    ? `Need ${node.minCountriesEntered} Countries & Prereqs`
                    : `Research (${formatMoney(node.costCash)} · ${node.costRP} RP)`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

