import React, { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Briefcase, CreditCard, Landmark } from 'lucide-react';
import {
  ASSET_CLASSES,
  ASSET_LIQUIDATION_RATE,
  BUSINESSES,
  LOAN_INTEREST_RATE,
  TREASURY_YIELD_RATE,
} from '../game/data';
import {
  calcAssetValuation,
  calcBusinessPerSecond,
  calcCreditLimit,
  calcLoanInterestPerSecond,
  calcNetWorth,
  calcPortfolioAssetPerSecond,
  calcPortfolioAssetValue,
  calcPortfolioValuation,
  calcTotalExpensesPerSecond,
  calcTotalGlobalBranchesGrossPerSecond,
  calcTotalPerSecond,
  calcTotalPortfolioPerSecond,
  calcTreasuryPerSecond,
  formatMoney,
  formatRate,
} from '../game/engine';
import type { AssetClassId, FinancePoint, GameState } from '../game/types';

interface FinancePanelProps {
  state: GameState;
  history: FinancePoint[];
  onInvestTreasury: (amount: number) => void;
  onWithdrawTreasury: (amount: number) => void;
  onBuyAsset: (assetId: AssetClassId, quantity: number) => void;
  onSellAsset: (assetId: AssetClassId, quantity: number) => void;
  onBorrowLoan: (amount: number) => void;
  onRepayLoan: (amount: number) => void;
}

export function FinancePanel({
  state,
  history,
  onInvestTreasury,
  onWithdrawTreasury,
  onBuyAsset,
  onSellAsset,
  onBorrowLoan,
  onRepayLoan,
}: FinancePanelProps) {
  const [subTab, setSubTab] = useState<'overview' | 'assets' | 'loans'>('overview');
  const [range, setRange] = useState<'recent' | 'all'>('recent');

  const assetValue = calcAssetValuation(state);
  const portfolioValuation = calcPortfolioValuation(state);
  const netWorth = calcNetWorth(state);
  const totalRate = calcTotalPerSecond(state);
  const treasuryRate = calcTreasuryPerSecond(state);
  const portfolioRate = calcTotalPortfolioPerSecond(state);
  const globalRate = calcTotalGlobalBranchesGrossPerSecond(state);
  const businessRate = Math.max(0, totalRate - treasuryRate - portfolioRate - globalRate);
  const creditLimit = calcCreditLimit(state);
  const availableCredit = Math.max(0, creditLimit - state.loanPrincipal);
  const loanInterestPerSec = calcLoanInterestPerSecond(state);
  const totalExpensesPerSec = calcTotalExpensesPerSecond(state);
  const netCashFlow = totalRate - totalExpensesPerSec;

  const visibleHistory = range === 'recent' ? history.slice(-24) : history;

  // Compute SVG polyline points from real session history
  const chartPoints = (() => {
    if (visibleHistory.length < 2) return null;
    const values = visibleHistory.map((p) => p.netWorth);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = Math.max(1, max - min);

    const coords = visibleHistory.map((pt, idx) => {
      const x = (idx / (visibleHistory.length - 1)) * 560 + 20;
      const y = 150 - ((pt.netWorth - min) / span) * 115;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    const firstX = '20';
    const lastX = '580';
    return {
      line: coords.join(' '),
      area: `${firstX},165 ${coords.join(' ')} ${lastX},165`,
      min,
      max,
    };
  })();

  const topBusinesses = BUSINESSES.map((b) => ({
    id: b.id,
    name: b.name,
    rate: calcBusinessPerSecond(state, b.id),
  }))
    .filter((b) => b.rate > 0)
    .sort((a, b) => b.rate - a.rate)
    .slice(0, 5);

  return (
    <section data-testid="finance-panel" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-50">
            Finance & Capital Treasury
          </h2>
          <p className="text-xs text-slate-400">
            Live net worth telemetry, diversified investment assets, Treasury bonds, and credit lines.
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#0B1324] border border-slate-800">
          <button
            type="button"
            data-testid="finance-tab-overview"
            onClick={() => setSubTab('overview')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'overview'
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            Overview & Treasury
          </button>
          <button
            type="button"
            data-testid="finance-tab-assets"
            onClick={() => setSubTab('assets')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'assets'
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            Asset Portfolio
          </button>
          <button
            type="button"
            data-testid="finance-tab-loans"
            onClick={() => setSubTab('loans')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'loans'
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            Corporate Credit & Loans
          </button>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-4 space-y-1">
          <div className="text-xs text-slate-400">Liquid Cash</div>
          <div
            data-testid="finance-cash"
            className="font-mono tabular-nums font-bold text-xl text-amber-400"
          >
            {formatMoney(state.money)}
          </div>
          <div className="text-[11px] text-slate-400 font-mono tabular-nums">
            Debt: {formatMoney(state.loanPrincipal)}
          </div>
        </div>

        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-4 space-y-1">
          <div className="text-xs text-slate-400">Total Assets</div>
          <div className="font-mono tabular-nums font-bold text-xl text-sky-400">
            {formatMoney(assetValue)}
          </div>
          <div className="text-[11px] text-slate-400 font-mono tabular-nums">
            Ventures + Bonds + {formatMoney(portfolioValuation)} Portfolio
          </div>
        </div>

        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-4 space-y-1">
          <div className="text-xs text-slate-400">Net Worth</div>
          <div
            data-testid="finance-net-worth"
            className="font-mono tabular-nums font-bold text-xl text-slate-50"
          >
            {formatMoney(netWorth)}
          </div>
          <div className="text-[11px] text-slate-400 font-mono tabular-nums">
            Assets + Cash - Debt
          </div>
        </div>

        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-4 space-y-1">
          <div className="text-xs text-slate-400">Net Cash Flow</div>
          <div
            className={`font-mono tabular-nums font-bold text-xl ${
              netCashFlow >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {netCashFlow >= 0 ? `+${formatRate(netCashFlow)}` : `-${formatRate(Math.abs(netCashFlow))}`}
          </div>
          <div className="text-[11px] text-slate-400 font-mono tabular-nums">
            {totalExpensesPerSec > 0
              ? `Expenses: -${formatRate(totalExpensesPerSec)}`
              : `${formatMoney(totalRate * 60)}/min projected`}
          </div>
        </div>
      </div>

      {subTab === 'assets' ? (
        <div data-testid="assets-panel" className="space-y-4">
          <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-sky-500/15 border border-sky-500/35 flex items-center justify-center text-sky-400">
                <Briefcase className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-slate-100">
                  Diversified Asset Portfolio
                </h3>
                <p className="text-xs text-slate-400">
                  Acquire institutional holdings for steady passive yield. Liquidating positions returns{' '}
                  {Math.round(ASSET_LIQUIDATION_RATE * 100)}% of face value.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-6 text-right">
              <div>
                <div className="text-[11px] text-slate-400">Portfolio Value</div>
                <div
                  data-testid="portfolio-valuation"
                  className="font-mono tabular-nums font-bold text-base text-sky-400"
                >
                  {formatMoney(portfolioValuation)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Portfolio Yield</div>
                <div
                  data-testid="portfolio-yield-rate"
                  className="font-mono tabular-nums font-bold text-base text-emerald-400"
                >
                  +{formatRate(portfolioRate)}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ASSET_CLASSES.map((asset) => {
              const shares = state.assetPortfolio?.[asset.id] ?? 0;
              const holdingValue = calcPortfolioAssetValue(state, asset.id);
              const holdingRate = calcPortfolioAssetPerSecond(state, asset.id);
              const canBuy1 = state.money >= asset.unitPrice;
              const canBuy5 = state.money >= asset.unitPrice * 5;
              const canSell1 = shares >= 1;
              const canSellAll = shares >= 1;

              return (
                <article
                  key={asset.id}
                  data-testid={`asset-card-${asset.id}`}
                  className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-sky-400">
                        {asset.category}
                      </div>
                      <h4 className="font-display font-bold text-base text-slate-100">
                        {asset.name}
                      </h4>
                      <p className="mt-1 text-xs text-slate-400">{asset.desc}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono tabular-nums text-xs font-bold text-amber-400">
                        {formatMoney(asset.unitPrice)}
                      </div>
                      <div className="font-mono tabular-nums text-[11px] text-slate-400">
                        {(asset.yieldRatePerSec * 100).toFixed(4)}%/sec
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-3 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-slate-400">Shares: </span>
                      <strong
                        data-testid={`asset-shares-${asset.id}`}
                        className="font-mono tabular-nums text-white"
                      >
                        {shares}
                      </strong>
                      <span className="text-slate-500 ml-2 font-mono tabular-nums">
                        ({formatMoney(holdingValue)})
                      </span>
                    </div>
                    <div className="font-mono tabular-nums font-semibold text-emerald-400">
                      +{formatRate(holdingRate)}
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    <button
                      type="button"
                      data-testid={`buy-asset-1-${asset.id}`}
                      onClick={() => onBuyAsset(asset.id, 1)}
                      disabled={!canBuy1}
                      className="px-2.5 py-2 rounded-lg text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      Buy 1
                    </button>
                    <button
                      type="button"
                      data-testid={`buy-asset-5-${asset.id}`}
                      onClick={() => onBuyAsset(asset.id, 5)}
                      disabled={!canBuy5}
                      className="px-2.5 py-2 rounded-lg text-xs font-bold bg-sky-500 text-slate-950 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      Buy 5
                    </button>
                    <button
                      type="button"
                      data-testid={`sell-asset-1-${asset.id}`}
                      onClick={() => onSellAsset(asset.id, 1)}
                      disabled={!canSell1}
                      className="px-2.5 py-2 rounded-lg text-xs font-semibold bg-[#182640] text-slate-200 border border-slate-700 hover:border-amber-400 disabled:bg-slate-800 disabled:border-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      Sell 1
                    </button>
                    <button
                      type="button"
                      data-testid={`sell-asset-all-${asset.id}`}
                      onClick={() => onSellAsset(asset.id, shares)}
                      disabled={!canSellAll}
                      className="px-2.5 py-2 rounded-lg text-xs font-semibold bg-[#182640] text-slate-200 border border-slate-700 hover:border-rose-400 disabled:bg-slate-800 disabled:border-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      Sell All
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : subTab === 'loans' ? (
        <div data-testid="loans-panel" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-400/15 border border-amber-400/35 flex items-center justify-center text-amber-400">
                <CreditCard className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-slate-100">
                  Corporate Credit Facility
                </h3>
                <p className="text-xs text-slate-400">
                  Access working capital up to 50% of gross worth (min $1,000) to accelerate high-ROI ventures.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-3.5 space-y-1">
                <div className="text-[11px] text-slate-400">Credit Limit</div>
                <div
                  data-testid="loan-credit-limit"
                  className="font-mono tabular-nums font-bold text-base text-sky-400"
                >
                  {formatMoney(creditLimit)}
                </div>
              </div>
              <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-3.5 space-y-1">
                <div className="text-[11px] text-slate-400">Outstanding Debt</div>
                <div
                  data-testid="loan-principal"
                  className="font-mono tabular-nums font-bold text-base text-rose-400"
                >
                  {formatMoney(state.loanPrincipal)}
                </div>
              </div>
              <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-3.5 space-y-1">
                <div className="text-[11px] text-slate-400">Available Credit</div>
                <div
                  data-testid="loan-available-credit"
                  className="font-mono tabular-nums font-bold text-base text-emerald-400"
                >
                  {formatMoney(availableCredit)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-4 space-y-3">
                <div className="text-xs font-semibold text-slate-200">Draw Capital</div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    data-testid="borrow-500-btn"
                    onClick={() => onBorrowLoan(500)}
                    disabled={availableCredit < 500}
                    className="px-2.5 py-2 rounded-lg text-xs font-bold bg-sky-500 text-slate-950 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                  >
                    +$500
                  </button>
                  <button
                    type="button"
                    data-testid="borrow-25-btn"
                    onClick={() => onBorrowLoan(Math.floor(availableCredit * 0.25))}
                    disabled={availableCredit < 4}
                    className="px-2.5 py-2 rounded-lg text-xs font-bold bg-sky-500 text-slate-950 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                  >
                    25% Limit
                  </button>
                  <button
                    type="button"
                    data-testid="borrow-max-btn"
                    onClick={() => onBorrowLoan(Math.floor(availableCredit))}
                    disabled={availableCredit < 1}
                    className="px-2.5 py-2 rounded-lg text-xs font-bold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Max Credit
                  </button>
                </div>
              </div>

              <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-4 space-y-3">
                <div className="text-xs font-semibold text-slate-200">Repay Principal</div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    data-testid="repay-500-btn"
                    onClick={() => onRepayLoan(Math.min(500, state.loanPrincipal))}
                    disabled={state.loanPrincipal <= 0 || state.money < Math.min(500, state.loanPrincipal)}
                    className="px-2.5 py-2 rounded-lg text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Repay $500
                  </button>
                  <button
                    type="button"
                    data-testid="repay-50-btn"
                    onClick={() => onRepayLoan(state.loanPrincipal * 0.5)}
                    disabled={state.loanPrincipal <= 0 || state.money < state.loanPrincipal * 0.5}
                    className="px-2.5 py-2 rounded-lg text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Repay 50%
                  </button>
                  <button
                    type="button"
                    data-testid="repay-all-btn"
                    onClick={() => onRepayLoan(state.loanPrincipal)}
                    disabled={state.loanPrincipal <= 0 || state.money + 1e-6 < state.loanPrincipal}
                    className="px-2.5 py-2 rounded-lg text-xs font-bold bg-emerald-400 text-slate-950 hover:bg-emerald-300 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Repay All
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <h3 className="font-display font-bold text-sm text-slate-100">
                Credit Terms & Standing
              </h3>
              <dl className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between py-1.5 border-b border-slate-800/80">
                  <dt className="text-slate-400">Interest Rate</dt>
                  <dd className="font-mono tabular-nums font-semibold text-amber-400">
                    {(LOAN_INTEREST_RATE * 100).toFixed(3)}%/sec ({(LOAN_INTEREST_RATE * 100 * 60).toFixed(2)}%/min)
                  </dd>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-slate-800/80">
                  <dt className="text-slate-400">Current Interest Cost</dt>
                  <dd className="font-mono tabular-nums font-semibold text-rose-400">
                    -{formatRate(loanInterestPerSec)}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-slate-800/80">
                  <dt className="text-slate-400">Facilities Repaid</dt>
                  <dd
                    data-testid="loans-repaid-count"
                    className="font-mono tabular-nums font-semibold text-emerald-400"
                  >
                    {state.totalLoansRepaid}
                  </dd>
                </div>
              </dl>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Interest is deducted automatically from passive income (and exceeds Treasury Bond yield to prevent risk-free arbitrage). Repaying a loan in full unlocks the Creditworthy Capitalist achievement.
            </p>
          </div>
        </div>
      ) : (
        /* Main Split: Net Worth Curve + Treasury Bonds */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-sm text-slate-100">
                Net Worth Trajectory
              </h3>
              <p className="text-xs text-slate-400">
                Live session snapshots recorded from active operations
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0B1324] border border-slate-800">
              {(['recent', 'all'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    range === r
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {r === 'recent' ? 'Recent' : 'Session'}
                </button>
              ))}
            </div>
          </div>

          {chartPoints ? (
            <div className="space-y-2">
              <svg
                viewBox="0 0 600 180"
                className="w-full h-44 rounded-lg bg-[#0B1324] border border-slate-800/80"
                role="img"
                aria-label="Net worth chart over session"
              >
                <defs>
                  <linearGradient id="netWorthGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <line x1="20" y1="40" x2="580" y2="40" stroke="#1E293B" strokeDasharray="4 4" />
                <line x1="20" y1="95" x2="580" y2="95" stroke="#1E293B" strokeDasharray="4 4" />
                <line x1="20" y1="150" x2="580" y2="150" stroke="#1E293B" />
                <polygon points={chartPoints.area} fill="url(#netWorthGrad)" />
                <polyline
                  points={chartPoints.line}
                  fill="none"
                  stroke="#34D399"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </svg>
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
                <span>Window Low: {formatMoney(chartPoints.min)}</span>
                <span>Window Peak: {formatMoney(chartPoints.max)}</span>
              </div>
            </div>
          ) : (
            <div className="h-44 rounded-lg bg-[#0B1324] border border-slate-800/80 flex items-center justify-center text-xs text-slate-400">
              Recording live telemetry snapshots...
            </div>
          )}

          {/* Top Cash Flow Sources */}
          <div className="pt-2 border-t border-slate-800/80 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-200">Income Mix</span>
              <span className="font-mono tabular-nums text-slate-400">
                Ops +{formatRate(businessRate)}
                {globalRate > 0 ? ` · Global +${formatRate(globalRate)}` : ''} · Treasury +
                {formatRate(treasuryRate)} · Portfolio +{formatRate(portfolioRate)}
              </span>
            </div>
            {topBusinesses.length === 0 && treasuryRate <= 0 && portfolioRate <= 0 && globalRate <= 0 ? (
              <p className="text-xs text-slate-400">
                Acquire ventures, deposit into Treasury Bonds, or build your Asset Portfolio to diversify cash flow.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {topBusinesses.map((b) => {
                  const pct = totalRate > 0 ? (b.rate / totalRate) * 100 : 0;
                  return (
                    <div
                      key={b.id}
                      className="flex items-center justify-between text-xs rounded-lg bg-[#0B1324] px-3 py-2 border border-slate-800/80"
                    >
                      <span className="text-slate-200 truncate">{b.name}</span>
                      <span className="font-mono tabular-nums text-emerald-400 shrink-0 ml-2">
                        +{formatRate(b.rate)} ({pct.toFixed(0)}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Corporate Treasury Bonds */}
        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-400">
                <Landmark className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display font-bold text-sm text-slate-100">
                  Treasury Bonds
                </h3>
                <p data-testid="treasury-yield-rate-label" className="text-xs text-slate-400">
                  {state.research.quant_finance
                    ? `${(TREASURY_YIELD_RATE * 125).toFixed(5)}%/sec (${(TREASURY_YIELD_RATE * 125 * 60).toFixed(3)}%/min)`
                    : `${(TREASURY_YIELD_RATE * 100).toFixed(3)}%/sec (${(TREASURY_YIELD_RATE * 100 * 60).toFixed(2)}%/min)`}{' '}
                  compoundable reserve yield
                </p>
              </div>
            </div>

            <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Invested Principal</span>
                <span
                  data-testid="treasury-invested"
                  className="font-mono tabular-nums font-bold text-slate-100"
                >
                  {formatMoney(state.treasuryInvested)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Active Bond Yield</span>
                <span className="font-mono tabular-nums font-semibold text-emerald-400">
                  +{formatRate(treasuryRate)}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300">Deposit Cash into Bonds</div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onInvestTreasury(100)}
                  disabled={state.money < 100}
                  className="px-2.5 py-2 rounded-lg text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                >
                  +$100
                </button>
                <button
                  type="button"
                  onClick={() => onInvestTreasury(Math.floor(state.money * 0.25))}
                  disabled={state.money < 4}
                  className="px-2.5 py-2 rounded-lg text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                >
                  25% Cash
                </button>
                <button
                  type="button"
                  onClick={() => onInvestTreasury(Math.floor(state.money))}
                  disabled={state.money < 1}
                  aria-label="Invest all cash into Treasury Bonds"
                  className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-xs font-bold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Max</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300">Redeem Principal</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onWithdrawTreasury(state.treasuryInvested * 0.5)}
                  disabled={state.treasuryInvested <= 0}
                  className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#182640] text-slate-200 border border-slate-700 hover:border-sky-400 disabled:bg-slate-800 disabled:border-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                >
                  Withdraw 50%
                </button>
                <button
                  type="button"
                  onClick={() => onWithdrawTreasury(state.treasuryInvested)}
                  disabled={state.treasuryInvested <= 0}
                  aria-label="Withdraw all Treasury Bonds"
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold bg-[#182640] text-slate-200 border border-slate-700 hover:border-sky-400 disabled:bg-slate-800 disabled:border-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Withdraw All</span>
                </button>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            Bond principal earns passive interest every second and can be withdrawn penalty-free whenever you need liquidity.
          </p>
        </div>
      </div>
      )}
    </section>
  );
}
