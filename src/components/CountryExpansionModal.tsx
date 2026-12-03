import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Building2, Globe, ShieldAlert, X } from 'lucide-react';
import { BUSINESSES, REGION_MAP } from '../game/data';
import {
  formatDuration,
  formatMoney,
  formatRate,
  getCountryExpansionPreview,
} from '../game/engine';
import { COUNTRY_MARKET_MAP } from '../game/globalData';
import type { BusinessId, CountryId, GameState } from '../game/types';

interface CountryExpansionModalProps {
  countryId: CountryId | null;
  state: GameState;
  onClose: () => void;
  onConfirmExpand: (countryId: CountryId, preferredBusinessId?: BusinessId | null) => void;
}

export function CountryExpansionModal({
  countryId,
  state,
  onClose,
  onConfirmExpand,
}: CountryExpansionModalProps) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const ownedBusinesses = useMemo(
    () => BUSINESSES.filter((b) => (state.businesses[b.id]?.owned ?? 0) > 0),
    [state.businesses]
  );

  const [selectedBizId, setSelectedBizId] = useState<BusinessId | null>(null);

  const basePreview = useMemo(() => {
    if (!countryId) return null;
    return getCountryExpansionPreview(state, countryId, selectedBizId);
  }, [countryId, selectedBizId, state]);

  useEffect(() => {
    if (countryId) {
      const initial = getCountryExpansionPreview(state, countryId);
      setSelectedBizId(initial?.bestBusinessId ?? null);
    }
  }, [countryId]);

  useEffect(() => {
    if (!countryId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [countryId]);

  if (!countryId || !basePreview) return null;
  const market = COUNTRY_MARKET_MAP[countryId];
  if (!market) return null;

  const regionName = REGION_MAP[market.regionId]?.name ?? market.regionId;
  const canAfford =
    !basePreview.entered &&
    basePreview.eligible &&
    state.money >= basePreview.costCash &&
    state.researchPoints >= basePreview.costRP;

  const riskBadgeCls =
    basePreview.riskLevel === 'High'
      ? 'text-rose-300 border-rose-500/40 bg-rose-500/10'
      : basePreview.riskLevel === 'Elevated'
      ? 'text-amber-300 border-amber-500/40 bg-amber-500/10'
      : basePreview.riskLevel === 'Moderate'
      ? 'text-sky-300 border-sky-500/40 bg-sky-500/10'
      : 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="country-expansion-modal-title"
      data-testid="country-expansion-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-[#111B2E] border border-slate-700 p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#0B1324] border border-slate-700 flex items-center justify-center text-2xl">
              {market.flag}
            </div>
            <div>
              <h2
                id="country-expansion-modal-title"
                className="font-display font-bold text-lg text-white"
              >
                Confirm Expansion: {market.name}
              </h2>
              <p className="text-xs text-slate-400">
                {regionName} · {market.economicDevelopment} · {market.expansionDifficulty} Entry
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close country expansion modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Investment Cost & Discount */}
        <div className="rounded-xl bg-[#0B1324] border border-slate-800 p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Initial Capital Investment</span>
            <span className="font-mono tabular-nums font-bold text-amber-400 text-sm">
              {formatMoney(basePreview.costCash)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Research Points Required</span>
            <span className="font-mono tabular-nums font-bold text-sky-400">
              {basePreview.costRP} RP
            </span>
          </div>
          {basePreview.discountPct > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Executive & Intel Discount</span>
              <span className="font-mono tabular-nums font-semibold text-emerald-400">
                -{basePreview.discountPct}% applied
              </span>
            </div>
          )}
        </div>

        {/* Initial HQ Business Choice */}
        <div className="space-y-1.5 text-xs">
          <label
            htmlFor="expansion-hq-business"
            className="block font-semibold text-slate-200"
          >
            Launch HQ Branch Venture
          </label>
          <select
            id="expansion-hq-business"
            data-testid="expansion-hq-select"
            value={selectedBizId ?? ''}
            onChange={(e) =>
              setSelectedBizId(e.target.value ? (e.target.value as BusinessId) : null)
            }
            className="w-full px-3 py-2 rounded-lg bg-[#0B1324] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-400 cursor-pointer"
          >
            <option value="">
              {ownedBusinesses.length === 0
                ? 'Country entry only (no owned ventures yet)'
                : 'Enter market without initial branch'}
            </option>
            {ownedBusinesses.map((b) => {
              const opp = market.opportunities.find((o) => o.sector === b.sector);
              const bonusLabel = opp
                ? ` · +${opp.bonusPct}% Opportunity`
                : market.specialtySectors.includes(b.sector)
                ? ' · +15% Synergy'
                : '';
              return (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.sector}
                  {bonusLabel})
                </option>
              );
            })}
          </select>
        </div>

        {/* Financial Projection & Risk */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl bg-[#0B1324] border border-slate-800 p-3.5 space-y-2">
            <div className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
              <span>Projected Launch P&L</span>
            </div>
            <div className="flex items-center justify-between font-mono tabular-nums">
              <span className="text-slate-400">Gross Revenue</span>
              <span className="text-sky-300 font-semibold">
                {formatRate(basePreview.projectedGrossPerSec)}
              </span>
            </div>
            <div className="flex items-center justify-between font-mono tabular-nums">
              <span className="text-slate-400">Opex & Tax</span>
              <span className="text-rose-300">
                -{formatRate(basePreview.projectedOpexPerSec)}
              </span>
            </div>
            <div className="flex items-center justify-between font-mono tabular-nums border-t border-slate-800 pt-1.5">
              <span className="text-slate-300 font-semibold">Est. Net Profit</span>
              <span className="text-emerald-400 font-bold">
                {formatRate(Math.max(0, basePreview.projectedNetPerSec))}
              </span>
            </div>
            <div className="flex items-center justify-between font-mono tabular-nums">
              <span className="text-slate-400">Est. Payback</span>
              <span className="text-amber-300 font-semibold">
                {basePreview.estimatedPaybackSeconds !== null
                  ? formatDuration(basePreview.estimatedPaybackSeconds)
                  : 'N/A'}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-[#0B1324] border border-slate-800 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span>Risk Assessment</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${riskBadgeCls}`}
              >
                {basePreview.riskLevel} ({basePreview.riskScore})
              </span>
            </div>
            <ul className="space-y-1 text-[11px] text-slate-300">
              {basePreview.riskFactors.map((rf) => (
                <li key={rf} className="leading-snug">
                  · {rf}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {!basePreview.eligible && (
          <div className="rounded-lg bg-rose-950/50 border border-rose-500/40 px-3.5 py-2.5 text-xs text-rose-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>{basePreview.reasons.join(' · ')}</div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            data-testid="cancel-country-expansion-btn"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            data-testid="confirm-country-expansion-btn"
            onClick={() => onConfirmExpand(countryId, selectedBizId)}
            disabled={!canAfford}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {basePreview.entered
                ? 'Already Entered'
                : !basePreview.eligible
                ? 'Requirements Not Met'
                : canAfford
                ? `Confirm Expansion (${formatMoney(basePreview.costCash)})`
                : state.money < basePreview.costCash
                ? 'Insufficient Cash'
                : 'Insufficient RP'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
