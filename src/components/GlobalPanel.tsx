import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Award,
  Building2,
  Check,
  Clock,
  FlaskConical,
  Globe,
  Lock,
  Pause,
  Play,
  Search,
  Swords,
  TrendingUp,
  Trophy,
  Users,
} from 'lucide-react';
import {
  BUSINESSES,
  BUSINESS_MAP,
  COUNTRY_EVENT_MAP,
  INTERNATIONAL_RESEARCH_NODES,
  INTL_RESEARCH_MAP,
  MAX_BRANCH_OPERATING_LEVEL,
  MAX_BRANCH_PRICE_MULTIPLIER,
  MAX_COUNTRY_BRANCH_LEVEL,
  MAX_LOCAL_MANAGERS_PER_COUNTRY,
  MAX_LOCAL_SALARY_MULTIPLIER,
  MAX_LOCAL_SPECIALISTS_PER_COUNTRY,
  MAX_LOCAL_TRAINING_LEVEL,
  MAX_LOCAL_WORKERS_PER_COUNTRY,
  MIN_BRANCH_PRICE_MULTIPLIER,
  MIN_LOCAL_SALARY_MULTIPLIER,
  REGIONS,
  REGION_MAP,
  RESEARCH_MAP,
  RIVALS,
  RIVAL_ACQUISITION_BONUS,
} from '../game/data';
import {
  calcCountryBranchBreakdown,
  calcCountryRankings,
  calcEmpireLevel,
  calcExpansionDiscount,
  calcGlobalBranchesSummary,
  calcInternationalBranchBreakdown,
  calcNetWorth,
  calcRegionMultiplier,
  calcRegionalPerformance,
  calcRivalAcquisitionMultiplier,
  calcWorkforceComparison,
  formatDuration,
  formatMoney,
  formatRate,
  getBranchOpenCost,
  getBranchOperatingLevelCost,
  getBranchUpgradeCost,
  getCountryExpansionPreview,
  getCountryUnassignedWorkers,
  getLocalStaffHireCost,
  getLocalTrainingCost,
  getRegionNextCost,
  getRivalBuyoutCost,
  isCountryMarketEligible,
  isIntlResearchUnlocked,
} from '../game/engine';
import { COUNTRY_MARKETS, COUNTRY_MARKET_MAP } from '../game/globalData';
import type {
  BusinessId,
  CountryId,
  GameState,
  GlobalRankingMetric,
  IntlResearchId,
  LocalStaffRole,
  RegionId,
  RivalId,
} from '../game/types';
import { CountryExpansionModal } from './CountryExpansionModal';
import { WorldMapSvg } from './WorldMapSvg';

interface GlobalPanelProps {
  state: GameState;
  onExpandRegion: (id: RegionId) => void;
  onEnterCountry: (countryId: CountryId, preferredBusinessId?: BusinessId | null) => void;
  onOpenInternationalBranch: (countryId: CountryId, businessId: BusinessId) => void;
  onUpgradeInternationalBranch: (branchId: string) => void;
  onUpgradeBranchOperatingLevel: (branchId: string) => void;
  onToggleBranchStatus: (branchId: string) => void;
  onAdjustBranchPrice: (branchId: string, targetMultiplier: number) => void;
  onAssignBranchWorkers: (branchId: string, workerCount: number) => void;
  onHireWorkerForBranch?: (branchId: string) => void;
  onRecruitLocalEmployee: (countryId: CountryId, role: LocalStaffRole) => void;
  onAdjustCountrySalary: (countryId: CountryId, salaryMultiplier: number) => void;
  onUpgradeLocalTraining: (countryId: CountryId) => void;
  onBuyIntlResearch: (id: IntlResearchId) => void;
  onClaimRival: (id: RivalId) => void;
  onAcquireRival: (id: RivalId) => void;
  onOpenCompetition?: () => void;
}

const RANKING_TABS: Array<{ id: GlobalRankingMetric; label: string }> = [
  { id: 'revenue', label: 'Revenue' },
  { id: 'profit', label: 'Profit' },
  { id: 'marketShare', label: 'Market Share' },
  { id: 'branches', label: 'Branches' },
  { id: 'growth', label: 'Growth' },
  { id: 'efficiency', label: 'Efficiency' },
];

const DONUT_COLORS = ['#38BDF8', '#10B981', '#F59E0B', '#A855F7', '#F43F5E', '#64748B'];

export function GlobalPanel({
  state,
  onExpandRegion,
  onEnterCountry,
  onOpenInternationalBranch,
  onUpgradeInternationalBranch,
  onUpgradeBranchOperatingLevel,
  onToggleBranchStatus,
  onAdjustBranchPrice,
  onAssignBranchWorkers,
  onHireWorkerForBranch,
  onRecruitLocalEmployee,
  onAdjustCountrySalary,
  onUpgradeLocalTraining,
  onBuyIntlResearch,
  onClaimRival,
  onAcquireRival,
  onOpenCompetition,
}: GlobalPanelProps) {
  const [selectedCountryId, setSelectedCountryId] = useState<CountryId>('us');
  const [modalCountryId, setModalCountryId] = useState<CountryId | null>(null);
  const [selectedRegion, setSelectedRegion] = useState<RegionId>('north_america');
  const [marketRegionFilter, setMarketRegionFilter] = useState<'all' | RegionId>('all');
  const [marketStatusFilter, setMarketStatusFilter] = useState<
    'all' | 'opened' | 'eligible' | 'locked'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Branch & Workforce management filters
  const [branchCountryFilter, setBranchCountryFilter] = useState<'all' | CountryId>('all');
  const [branchBusinessFilter, setBranchBusinessFilter] = useState<'all' | BusinessId>('all');
  const [branchPerfFilter, setBranchPerfFilter] = useState<
    'all' | 'profitable' | 'attention' | 'paused'
  >('all');
  const [newBranchCountry, setNewBranchCountry] = useState<CountryId>('us');
  const [newBranchBiz, setNewBranchBiz] = useState<BusinessId>('lemonade');
  const [activeStaffCountry, setActiveStaffCountry] = useState<CountryId>('us');

  const [rankingMetric, setRankingMetric] = useState<GlobalRankingMetric>('revenue');
  const [showAllRankings, setShowAllRankings] = useState(false);

  const opsSectionRef = useRef<HTMLDivElement | null>(null);
  const countryDetailRef = useRef<HTMLDivElement | null>(null);

  const branchSummary = useMemo(() => calcGlobalBranchesSummary(state), [state]);
  const regionalPerformance = useMemo(() => calcRegionalPerformance(state), [state]);
  const workforceRows = useMemo(() => calcWorkforceComparison(state), [state]);
  const rankings = useMemo(() => calcCountryRankings(state, rankingMetric), [state, rankingMetric]);

  const regionMult = calcRegionMultiplier(state);
  const acquisitionMult = calcRivalAcquisitionMultiplier(state);
  const netWorth = calcNetWorth(state);
  const empireLevel = calcEmpireLevel(state);
  const discountPct = Math.round(calcExpansionDiscount(state) * 100);
  const unlockedRegionsCount = REGIONS.filter((r) => (state.regions[r.id] ?? 0) > 0).length;

  const ownedBusinesses = useMemo(
    () => BUSINESSES.filter((b) => (state.businesses[b.id]?.owned ?? 0) > 0),
    [state.businesses]
  );

  const enteredCountries = useMemo(
    () => COUNTRY_MARKETS.filter((m) => state.globalExpansion?.countries?.[m.id]?.entered),
    [state.globalExpansion?.countries]
  );

  // Keep selected staff / new-branch country synchronized when entered countries exist
  const effectiveStaffCountry: CountryId | null = useMemo(() => {
    if (enteredCountries.length === 0) return null;
    if (enteredCountries.some((c) => c.id === activeStaffCountry)) return activeStaffCountry;
    return enteredCountries[0].id;
  }, [activeStaffCountry, enteredCountries]);

  const effectiveNewBranchCountry: CountryId | null = useMemo(() => {
    if (enteredCountries.length === 0) return null;
    if (enteredCountries.some((c) => c.id === newBranchCountry)) return newBranchCountry;
    return enteredCountries[0].id;
  }, [enteredCountries, newBranchCountry]);

  const effectiveNewBranchBiz: BusinessId | null = useMemo(() => {
    if (ownedBusinesses.length === 0) return null;
    if (ownedBusinesses.some((b) => b.id === newBranchBiz)) return newBranchBiz;
    return ownedBusinesses[0].id;
  }, [newBranchBiz, ownedBusinesses]);

  // Filter searchable 20-country directory
  const filteredCountries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return COUNTRY_MARKETS.filter((market) => {
      if (marketRegionFilter !== 'all' && market.regionId !== marketRegionFilter) return false;
      const entered = Boolean(state.globalExpansion?.countries?.[market.id]?.entered);
      const elig = isCountryMarketEligible(state, market.id).eligible;
      if (marketStatusFilter === 'opened' && !entered) return false;
      if (marketStatusFilter === 'eligible' && (entered || !elig)) return false;
      if (marketStatusFilter === 'locked' && (entered || elig)) return false;
      if (q.length > 0) {
        const regName = REGION_MAP[market.regionId]?.name.toLowerCase() ?? '';
        const matches =
          market.name.toLowerCase().includes(q) ||
          market.code.toLowerCase().includes(q) ||
          regName.includes(q) ||
          market.specialtySectors.some((s) => s.toLowerCase().includes(q));
        if (!matches) return false;
      }
      return true;
    });
  }, [marketRegionFilter, marketStatusFilter, searchQuery, state]);

  // Selected Country Detail Inspection
  const selectedMarket = COUNTRY_MARKET_MAP[selectedCountryId];
  const selectedEntered = Boolean(state.globalExpansion?.countries?.[selectedCountryId]?.entered);
  const selectedPreview = useMemo(
    () => getCountryExpansionPreview(state, selectedCountryId),
    [selectedCountryId, state]
  );
  const selectedBreakdown = useMemo(
    () => calcCountryBranchBreakdown(state, selectedCountryId),
    [selectedCountryId, state]
  );
  const selectedEligibility = useMemo(
    () => isCountryMarketEligible(state, selectedCountryId),
    [selectedCountryId, state]
  );

  // Branches + Breakdowns with filters
  const branchBreakdowns = useMemo(() => {
    return (state.globalExpansion?.branches ?? []).map((branch) => ({
      branch,
      bd: calcInternationalBranchBreakdown(state, branch),
      market: COUNTRY_MARKET_MAP[branch.countryId],
      biz: BUSINESS_MAP[branch.businessId],
    }));
  }, [state]);

  const filteredBranches = useMemo(() => {
    return branchBreakdowns.filter(({ branch, bd }) => {
      if (branchCountryFilter !== 'all' && branch.countryId !== branchCountryFilter) return false;
      if (branchBusinessFilter !== 'all' && branch.businessId !== branchBusinessFilter) return false;
      if (branchPerfFilter === 'paused' && branch.status !== 'paused') return false;
      if (branchPerfFilter === 'profitable' && (branch.status !== 'active' || bd.netProfitPerSec <= 0))
        return false;
      if (
        branchPerfFilter === 'attention' &&
        !(branch.status === 'active' && bd.netProfitPerSec <= 0)
      )
        return false;
      return true;
    });
  }, [branchBreakdowns, branchBusinessFilter, branchCountryFilter, branchPerfFilter]);

  // Donut Chart Slices for Revenue by Country
  const donutSlices = useMemo(() => {
    const positive = enteredCountries
      .map((m) => {
        const bd = calcCountryBranchBreakdown(state, m.id);
        return { id: m.id, name: m.name, code: m.code, value: bd.grossPerSec };
      })
      .filter((x) => x.value > 0)
      .sort((a, b) => b.value - a.value);

    const total = positive.reduce((s, x) => s + x.value, 0);
    if (total <= 0) return { total: 0, slices: [] as Array<{ label: string; pct: number; value: number; color: string; offset: number; length: number }> };

    const top = positive.slice(0, 5);
    const othersVal = positive.slice(5).reduce((s, x) => s + x.value, 0);
    const items = othersVal > 0 ? [...top, { id: 'others', name: 'Others', code: 'OTH', value: othersVal }] : top;

    const circumference = 2 * Math.PI * 36;
    let accum = 0;
    const slices = items.map((item, idx) => {
      const pct = item.value / total;
      const length = pct * circumference;
      const offset = -accum;
      accum += length;
      return {
        label: item.name,
        pct: pct * 100,
        value: item.value,
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
        offset,
        length,
      };
    });
    return { total, slices };
  }, [enteredCountries, state]);

  // Global Growth SVG Line Chart points
  const growthChart = useMemo(() => {
    const history = state.globalExpansion?.intlHistory ?? [];
    const livePoint = {
      timestamp: Math.round(state.playTimeSeconds),
      grossRevenuePerSec: branchSummary.grossPerSec,
      expensesPerSec: branchSummary.totalExpensesPerSec,
      netProfitPerSec: branchSummary.netPerSec,
    };
    const series = history.length > 0 ? [...history, livePoint] : branchSummary.grossPerSec > 0 ? [{ ...livePoint, grossRevenuePerSec: 0, netProfitPerSec: 0 }, livePoint] : [];
    if (series.length < 2) return null;

    const maxVal = Math.max(
      1,
      ...series.map((p) => Math.max(p.grossRevenuePerSec, p.netProfitPerSec))
    );
    const grossPts = series.map((pt, i) => {
      const x = 16 + (i / (series.length - 1)) * 328;
      const y = 104 - (Math.max(0, pt.grossRevenuePerSec) / maxVal) * 86;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    const netPts = series.map((pt, i) => {
      const x = 16 + (i / (series.length - 1)) * 328;
      const y = 104 - (Math.max(0, pt.netProfitPerSec) / maxVal) * 86;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    const firstNet = series[0].netProfitPerSec;
    const lastNet = series[series.length - 1].netProfitPerSec;
    const growthPct =
      firstNet > 0 ? ((lastNet - firstNet) / firstNet) * 100 : lastNet > 0 ? 100 : 0;

    return {
      grossLine: grossPts.join(' '),
      netLine: netPts.join(' '),
      netArea: `16,108 ${netPts.join(' ')} 344,108`,
      growthPct,
      peak: maxVal,
    };
  }, [branchSummary, state.globalExpansion?.intlHistory, state.playTimeSeconds]);

  const activeCountryEvents = state.globalExpansion?.activeCountryEvents ?? [];
  const investmentHistory = state.globalExpansion?.investmentHistory ?? [];
  const topRankedCountry = rankings[0];

  const activeRegionCfg = REGION_MAP[selectedRegion];
  const activeRegionPct = state.regions[selectedRegion] ?? 0;
  const nextRegionStep = getRegionNextCost(state, selectedRegion);
  const canAffordRegionStep =
    nextRegionStep !== null &&
    state.money >= nextRegionStep.cash &&
    state.researchPoints >= nextRegionStep.rp;

  const newBranchCost =
    effectiveNewBranchCountry && effectiveNewBranchBiz
      ? getBranchOpenCost(state, effectiveNewBranchCountry, effectiveNewBranchBiz)
      : null;
  const canOpenNewBranch =
    newBranchCost !== null &&
    state.money >= newBranchCost.cash &&
    state.researchPoints >= newBranchCost.rp;

  const handleJumpToCountryOps = (countryId: CountryId) => {
    setBranchCountryFilter(countryId);
    setActiveStaffCountry(countryId);
    setNewBranchCountry(countryId);
    opsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section data-testid="global-panel" className="space-y-6">
      {/* Header & Top Metrics */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-50">
            International Expansion & Global Operations
          </h2>
          <p className="text-xs text-slate-400">
            Enter 20 global markets, launch multi-branch operations, manage local workforces, and compete worldwide.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-mono tabular-nums text-slate-300">
          <span className="whitespace-nowrap">
            Countries:{' '}
            <strong data-testid="global-countries-count" className="text-emerald-400">
              {branchSummary.countriesEntered}/{branchSummary.totalMarkets}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="whitespace-nowrap">
            Branches:{' '}
            <strong data-testid="global-branches-count" className="text-sky-300">
              {branchSummary.openedCount}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="whitespace-nowrap">
            Intl Net:{' '}
            <strong
              data-testid="global-branches-net"
              className={branchSummary.netPerSec >= 0 ? 'text-emerald-400' : 'text-rose-400'}
            >
              {branchSummary.netPerSec >= 0
                ? formatRate(branchSummary.netPerSec)
                : `-${formatRate(Math.abs(branchSummary.netPerSec))}`}
            </strong>
          </span>
          {onOpenCompetition && (
            <button
              type="button"
              onClick={onOpenCompetition}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-500/35 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20 font-sans text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              <Swords className="w-3.5 h-3.5" aria-hidden="true" />
              <span>AI Competition</span>
            </button>
          )}
        </div>
      </div>

      {/* HERO ROW: World Map + Selected Country Detail Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Interactive World Map + Searchable Country Directory */}
        <div className="lg:col-span-7 rounded-xl bg-[#111B2E] border border-slate-800 p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-sky-400" aria-hidden="true" />
              <h3 className="font-display font-bold text-sm text-slate-100">
                World Map — 20 Country Markets
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                Owned ({branchSummary.countriesEntered})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />
                Available
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-500 inline-block" />
                Locked
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                AI Present
              </span>
            </div>
          </div>

          <WorldMapSvg
            state={state}
            selectedCountryId={selectedCountryId}
            onSelectCountry={(id) => setSelectedCountryId(id)}
            onFocusDetails={(id) => {
              setSelectedCountryId(id);
              countryDetailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }}
          />

          {/* Search & Quick Country Selector List */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search
                  className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  data-testid="market-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search country or sector..."
                  aria-label="Search 20 countries"
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0B1324] border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>

              <select
                data-testid="market-region-filter"
                value={marketRegionFilter}
                onChange={(e) => setMarketRegionFilter(e.target.value as 'all' | RegionId)}
                aria-label="Filter countries by macro region"
                className="px-2.5 py-1.5 rounded-lg bg-[#0B1324] border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-sky-400 cursor-pointer"
              >
                <option value="all">All Regions (20)</option>
                {REGIONS.map((reg) => (
                  <option key={reg.id} value={reg.id}>
                    {reg.name}
                  </option>
                ))}
              </select>

              <div className="inline-flex items-center rounded-lg bg-[#0B1324] border border-slate-800 p-0.5 text-xs">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'opened', label: 'Owned' },
                    { id: 'eligible', label: 'Ready' },
                    { id: 'locked', label: 'Locked' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`market-status-${tab.id}`}
                    onClick={() => setMarketStatusFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-md font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      marketStatusFilter === tab.id
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredCountries.length === 0 ? (
              <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-4 text-center text-xs text-slate-400">
                No countries match your current search or filter.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto pr-1">
                {filteredCountries.map((market) => {
                  const entered = Boolean(state.globalExpansion?.countries?.[market.id]?.entered);
                  const elig = isCountryMarketEligible(state, market.id).eligible;
                  const active = selectedCountryId === market.id;
                  return (
                    <button
                      key={market.id}
                      type="button"
                      data-testid={`country-pill-${market.id}`}
                      onClick={() => setSelectedCountryId(market.id)}
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-left text-xs transition-colors cursor-pointer min-h-[40px] ${
                        active
                          ? 'bg-[#172848] border-amber-400 text-white'
                          : entered
                          ? 'bg-emerald-950/25 border-emerald-500/35 text-slate-100 hover:border-emerald-400'
                          : elig
                          ? 'bg-[#0B1324] border-slate-800 text-slate-200 hover:border-sky-400'
                          : 'bg-[#090F1D] border-slate-800/70 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span aria-hidden="true">{market.flag}</span>
                        <span className="truncate font-medium">{market.name}</span>
                      </span>
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          entered ? 'bg-emerald-400' : elig ? 'bg-sky-400' : 'bg-slate-600'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Selected Country Detail Card */}
        <div
          ref={countryDetailRef}
          data-testid={`country-detail-${selectedCountryId}`}
          className="lg:col-span-5 rounded-xl bg-[#111B2E] border border-slate-800 p-5 flex flex-col justify-between gap-4"
        >
          {selectedMarket && selectedPreview && (
            <>
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-[#0B1324] border border-slate-700 flex items-center justify-center text-2xl shrink-0">
                      {selectedMarket.flag}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono text-slate-400">
                        {REGION_MAP[selectedMarket.regionId]?.name} · {selectedMarket.economicDevelopment}
                      </div>
                      <h3 className="font-display font-bold text-base text-slate-50 truncate">
                        {selectedMarket.name}
                      </h3>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-[11px] font-bold px-2 py-1 rounded border shrink-0 ${
                      selectedEntered
                        ? 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10'
                        : selectedEligibility.eligible
                        ? 'text-sky-300 border-sky-500/40 bg-sky-500/10'
                        : 'text-slate-400 border-slate-700 bg-slate-800/50'
                    }`}
                  >
                    {selectedEntered
                      ? 'Entered'
                      : selectedEligibility.eligible
                      ? 'Available'
                      : 'Locked'}
                  </span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{selectedMarket.summary}</p>

                {/* Economy Overview Table */}
                <div className="rounded-xl bg-[#0B1324] border border-slate-800 p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Market Size</span>
                    <span className="font-mono tabular-nums font-bold text-slate-100">
                      {formatMoney(selectedMarket.marketSize)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Demand & Growth</span>
                    <span className="font-mono tabular-nums font-semibold text-emerald-400">
                      {selectedMarket.demandIndex.toFixed(2)}x · +{(selectedMarket.growthRate * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Corporate Tax / Opex Factor</span>
                    <span className="font-mono tabular-nums text-amber-300 font-semibold">
                      {Math.round(selectedMarket.taxRate * 100)}% tax · {selectedMarket.operatingCostFactor.toFixed(2)}x opex
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Competition / AI Rivals</span>
                    <span className="font-mono tabular-nums text-slate-200 font-semibold">
                      {Math.round(selectedMarket.competitionIntensity * 100)}% intensity ({selectedBreakdown.aiCompetitorCount} AI)
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Risk Level</span>
                    <span className="font-mono tabular-nums text-sky-300 font-semibold">
                      {selectedPreview.riskLevel} ({selectedPreview.riskScore}/100)
                    </span>
                  </div>

                  {!selectedEntered ? (
                    <>
                      <div className="border-t border-slate-800 pt-2 flex items-center justify-between">
                        <span className="text-slate-400">Expansion Cost</span>
                        <span className="font-mono tabular-nums font-bold text-amber-400">
                          {formatMoney(selectedPreview.costCash)}
                          {selectedPreview.costRP > 0 ? ` · ${selectedPreview.costRP} RP` : ''}
                          {discountPct > 0 ? ` (-${discountPct}%)` : ''}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Est. Payback</span>
                        <span className="font-mono tabular-nums text-emerald-400 font-semibold">
                          {selectedPreview.estimatedPaybackSeconds !== null
                            ? formatDuration(selectedPreview.estimatedPaybackSeconds)
                            : 'Own a venture first'}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="border-t border-slate-800 pt-2 flex items-center justify-between">
                      <span className="text-slate-400">Live Net Profit / Share</span>
                      <span className="font-mono tabular-nums font-bold text-emerald-400">
                        {formatRate(Math.max(0, selectedBreakdown.netPerSec))} ·{' '}
                        {(selectedBreakdown.marketShare * 100).toFixed(1)}%
                      </span>
                    </div>
                  )}
                </div>

                {/* Top Opportunities */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-200">Top Opportunities</div>
                  <div className="grid grid-cols-3 gap-2">
                    {selectedMarket.opportunities.map((opp) => (
                      <div
                        key={opp.sector}
                        className="rounded-lg bg-[#0B1324] border border-slate-800 p-2.5 text-[11px]"
                      >
                        <div className="font-semibold text-sky-300 truncate">{opp.sector}</div>
                        <div className="font-mono tabular-nums font-bold text-emerald-400">
                          +{opp.bonusPct}%
                        </div>
                        <div className="text-slate-400 truncate text-[10px]" title={opp.label}>
                          {opp.label}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Prerequisites Checklist when locked */}
                {!selectedEntered && !selectedEligibility.eligible && (
                  <div className="rounded-lg bg-rose-950/30 border border-rose-500/35 p-3 space-y-1 text-[11px] text-rose-200">
                    <div className="font-semibold text-rose-300">Entry Prerequisites Needed:</div>
                    {selectedEligibility.reasons.map((r) => (
                      <div key={r}>· {r}</div>
                    ))}
                  </div>
                )}
              </div>

              {!selectedEntered ? (
                <button
                  type="button"
                  data-testid={`open-expand-modal-${selectedMarket.id}`}
                  onClick={() => setModalCountryId(selectedMarket.id)}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    selectedEligibility.eligible
                      ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {selectedEligibility.eligible ? (
                    <>
                      <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      <span>Expand to {selectedMarket.name}</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" aria-hidden="true" />
                      <span>Inspect Entry Plan ({selectedMarket.name})</span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  data-testid={`jump-country-ops-${selectedMarket.id}`}
                  onClick={() => handleJumpToCountryOps(selectedMarket.id)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold bg-sky-500 text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Building2 className="w-4 h-4" aria-hidden="true" />
                  <span>
                    Manage {selectedMarket.name} ({selectedBreakdown.branchCount}{' '}
                    {selectedBreakdown.branchCount === 1 ? 'branch' : 'branches'})
                  </span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* GLOBAL FINANCIAL DASHBOARD */}
      <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-sm text-slate-100">
              Global Financial Dashboard
            </h3>
            <p className="text-xs text-slate-400">
              Consolidated international P&L across entered markets, local payroll, operating costs, maintenance, and taxes.
            </p>
          </div>
          {branchSummary.bestCountryId && (
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
              <span className="text-emerald-400">
                Best: {COUNTRY_MARKET_MAP[branchSummary.bestCountryId].flag}{' '}
                {COUNTRY_MARKET_MAP[branchSummary.bestCountryId].name}
              </span>
              {branchSummary.worstCountryId &&
                branchSummary.worstCountryId !== branchSummary.bestCountryId && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className="text-amber-300">
                      Lowest: {COUNTRY_MARKET_MAP[branchSummary.worstCountryId].flag}{' '}
                      {COUNTRY_MARKET_MAP[branchSummary.worstCountryId].name}
                    </span>
                  </>
                )}
            </div>
          )}
        </div>

        {/* 4 KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-3.5 space-y-1">
            <div className="text-[11px] text-slate-400">Total Intl Revenue</div>
            <div
              data-testid="global-kpi-revenue"
              className="font-mono tabular-nums text-base sm:text-lg font-bold text-sky-300"
            >
              {formatRate(branchSummary.grossPerSec)}
            </div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums">
              Intl Share: {(branchSummary.globalMarketShare * 100).toFixed(1)}% vs AI
            </div>
          </div>

          <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-3.5 space-y-1">
            <div className="text-[11px] text-slate-400">Total Intl Expenses</div>
            <div
              data-testid="global-kpi-expenses"
              className="font-mono tabular-nums text-base sm:text-lg font-bold text-rose-300"
            >
              {branchSummary.totalExpensesPerSec > 0
                ? `-${formatRate(branchSummary.totalExpensesPerSec)}`
                : '$0/s'}
            </div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
              Pay {formatRate(branchSummary.salariesPerSec)} · Tax {formatRate(branchSummary.taxPerSec)}
            </div>
          </div>

          <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-3.5 space-y-1">
            <div className="text-[11px] text-slate-400">Global Intl Profit</div>
            <div
              data-testid="global-kpi-profit"
              className={`font-mono tabular-nums text-base sm:text-lg font-bold ${
                branchSummary.netPerSec >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {branchSummary.netPerSec >= 0
                ? `+${formatRate(branchSummary.netPerSec)}`
                : `-${formatRate(Math.abs(branchSummary.netPerSec))}`}
            </div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums">
              {branchSummary.activeCount} active / {branchSummary.openedCount} branches
            </div>
          </div>

          <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-3.5 space-y-1">
            <div className="text-[11px] text-slate-400">Countries & Workforce</div>
            <div className="font-mono tabular-nums text-base sm:text-lg font-bold text-amber-400">
              {branchSummary.countriesEntered} / {branchSummary.totalMarkets}
            </div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums">
              {branchSummary.totalLocalWorkforce} local employees
            </div>
          </div>
        </div>

        {/* Charts Row: Revenue Donut + Global Growth Line */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl bg-[#0B1324] border border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-display font-bold text-slate-200">Revenue by Country</span>
              <span className="font-mono tabular-nums text-slate-400">
                {formatRate(donutSlices.total)} total
              </span>
            </div>

            {donutSlices.total <= 0 ? (
              <div className="h-32 flex items-center justify-center text-xs text-slate-500 text-center px-4">
                Enter a country and launch an active branch to visualize revenue mix by country.
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-center gap-5">
                <svg
                  viewBox="0 0 100 100"
                  className="w-28 h-28 shrink-0 -rotate-90"
                  role="img"
                  aria-label="Revenue by country donut chart"
                >
                  <circle
                    cx="50"
                    cy="50"
                    r="36"
                    fill="none"
                    stroke="#1E293B"
                    strokeWidth="12"
                  />
                  {donutSlices.slices.map((s) => (
                    <circle
                      key={s.label}
                      cx="50"
                      cy="50"
                      r="36"
                      fill="none"
                      stroke={s.color}
                      strokeWidth="12"
                      strokeDasharray={`${s.length} ${2 * Math.PI * 36}`}
                      strokeDashoffset={s.offset}
                    />
                  ))}
                </svg>

                <ul className="flex-1 w-full space-y-1.5 text-xs">
                  {donutSlices.slices.map((s) => (
                    <li
                      key={s.label}
                      className="flex items-center justify-between gap-2 font-mono tabular-nums"
                    >
                      <span className="flex items-center gap-2 font-sans text-slate-200 truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: s.color }}
                        />
                        <span className="truncate">{s.label}</span>
                      </span>
                      <span className="text-slate-300 shrink-0">
                        {s.pct.toFixed(1)}% · {formatRate(s.value)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-[#0B1324] border border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-display font-bold text-slate-200">
                Global Performance Trend
              </span>
              {growthChart && (
                <span
                  className={`font-mono tabular-nums font-bold ${
                    growthChart.growthPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {growthChart.growthPct >= 1000
                    ? '+999%+ net trend'
                    : growthChart.growthPct <= -1000
                    ? '-999%+ net trend'
                    : `${growthChart.growthPct >= 0 ? '+' : ''}${growthChart.growthPct.toFixed(1)}% net trend`}
                </span>
              )}
            </div>

            {!growthChart ? (
              <div className="h-32 flex items-center justify-center text-xs text-slate-500 text-center px-4">
                Collecting international revenue and profit telemetry snapshots...
              </div>
            ) : (
              <div className="space-y-1.5">
                <svg
                  viewBox="0 0 360 116"
                  className="w-full h-28 rounded-lg bg-[#071022] border border-slate-800/70"
                  role="img"
                  aria-label="Global international revenue and profit growth line chart"
                >
                  <defs>
                    <linearGradient id="intlNetGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10B981" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  <line x1="16" y1="30" x2="344" y2="30" stroke="#1E293B" strokeDasharray="3 3" />
                  <line x1="16" y1="68" x2="344" y2="68" stroke="#1E293B" strokeDasharray="3 3" />
                  <line x1="16" y1="108" x2="344" y2="108" stroke="#1E293B" />
                  <polygon points={growthChart.netArea} fill="url(#intlNetGrad)" />
                  <polyline
                    points={growthChart.grossLine}
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <polyline
                    points={growthChart.netLine}
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
                  <span className="flex items-center gap-3">
                    <span className="text-sky-300">━ Gross/s</span>
                    <span className="text-emerald-400">━ Net/s</span>
                  </span>
                  <span>Peak: {formatRate(growthChart.peak)}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Active Country Events + Expansion Investment History */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl bg-[#0B1324] border border-slate-800 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-display font-bold text-slate-200 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span>Active Country Events</span>
              </span>
              <span className="font-mono tabular-nums text-[11px] text-slate-400">
                Bounded & offline-safe
              </span>
            </div>
            {activeCountryEvents.length === 0 ? (
              <p className="text-xs text-slate-400">
                Local country economies are currently steady. Periodic regional booms, tax reforms, and cost shifts trigger automatically in entered countries.
              </p>
            ) : (
              <div className="space-y-2">
                {activeCountryEvents.map((ev) => {
                  const cfg = COUNTRY_EVENT_MAP[ev.id];
                  const mkt = COUNTRY_MARKET_MAP[ev.countryId];
                  if (!cfg || !mkt) return null;
                  return (
                    <div
                      key={`${ev.countryId}-${ev.id}`}
                      className={`rounded-lg border px-3 py-2 text-xs flex items-start justify-between gap-3 ${
                        cfg.isPositive
                          ? 'bg-emerald-950/30 border-emerald-500/35'
                          : 'bg-rose-950/30 border-rose-500/35'
                      }`}
                    >
                      <div>
                        <div className="font-semibold text-slate-100">
                          {mkt.flag} {mkt.name} · {cfg.name}
                        </div>
                        <div className="text-[11px] text-slate-300">{cfg.desc}</div>
                      </div>
                      <span className="font-mono tabular-nums text-[11px] font-bold text-amber-300 shrink-0 flex items-center gap-1">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        {Math.ceil(ev.remainingSeconds)}s
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-xl bg-[#0B1324] border border-slate-800 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-display font-bold text-slate-200">
                Expansion Investment History
              </span>
              <span className="font-mono tabular-nums text-[11px] text-slate-400">
                {investmentHistory.length} recorded
              </span>
            </div>
            {investmentHistory.length === 0 ? (
              <p className="text-xs text-slate-400">
                No international capital deployments yet. Country entries, branches, training, and research investments are logged here.
              </p>
            ) : (
              <ul className="space-y-1.5 max-h-36 overflow-y-auto pr-1 text-xs">
                {investmentHistory.slice(0, 8).map((rec) => {
                  const mkt = COUNTRY_MARKET_MAP[rec.countryId];
                  return (
                    <li
                      key={rec.id}
                      className="flex items-center justify-between gap-2 py-1 border-b border-slate-800/70 last:border-b-0"
                    >
                      <span className="text-slate-200 truncate">
                        {mkt?.flag} {rec.label}
                      </span>
                      <span className="font-mono tabular-nums text-amber-300 shrink-0 text-[11px]">
                        {rec.cashSpent > 0 ? formatMoney(rec.cashSpent) : ''}
                        {rec.cashSpent > 0 && rec.rpSpent > 0 ? ' · ' : ''}
                        {rec.rpSpent > 0 ? `${rec.rpSpent} RP` : ''}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* INTERNATIONAL BRANCHES & LOCAL EMPLOYEES WORKSPACE */}
      <div
        ref={opsSectionRef}
        className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-slate-100">
              International Branches & Local Operations
            </h3>
            <p className="text-xs text-slate-400">
              Open additional venture lines in entered countries, tune pricing, scale operating & upgrade tiers, and assign local staff.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              data-testid="branch-country-filter"
              value={branchCountryFilter}
              onChange={(e) => setBranchCountryFilter(e.target.value as 'all' | CountryId)}
              aria-label="Filter branches by country"
              className="px-2.5 py-1.5 rounded-lg bg-[#0B1324] border border-slate-800 text-slate-200 cursor-pointer"
            >
              <option value="all">All Countries ({enteredCountries.length})</option>
              {enteredCountries.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.flag} {c.name}
                </option>
              ))}
            </select>

            <select
              data-testid="branch-business-filter"
              value={branchBusinessFilter}
              onChange={(e) => setBranchBusinessFilter(e.target.value as 'all' | BusinessId)}
              aria-label="Filter branches by business type"
              className="px-2.5 py-1.5 rounded-lg bg-[#0B1324] border border-slate-800 text-slate-200 cursor-pointer"
            >
              <option value="all">All Business Types</option>
              {BUSINESSES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            <select
              data-testid="branch-performance-filter"
              value={branchPerfFilter}
              onChange={(e) =>
                setBranchPerfFilter(
                  e.target.value as 'all' | 'profitable' | 'attention' | 'paused'
                )
              }
              aria-label="Filter branches by performance"
              className="px-2.5 py-1.5 rounded-lg bg-[#0B1324] border border-slate-800 text-slate-200 cursor-pointer"
            >
              <option value="all">All Performance</option>
              <option value="profitable">Profitable</option>
              <option value="attention">Needs Attention</option>
              <option value="paused">Paused</option>
            </select>
          </div>
        </div>

        {/* Open Additional Branch Bar */}
        {effectiveNewBranchCountry && effectiveNewBranchBiz && (
          <div className="rounded-xl bg-[#0B1324] border border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-200">Open New Branch:</span>
              <select
                data-testid="new-branch-country-select"
                value={effectiveNewBranchCountry}
                onChange={(e) => setNewBranchCountry(e.target.value as CountryId)}
                aria-label="Select entered country for new branch"
                className="px-2.5 py-1.5 rounded-lg bg-[#111B2E] border border-slate-700 text-slate-100 cursor-pointer"
              >
                {enteredCountries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.flag} {c.name}
                  </option>
                ))}
              </select>

              <select
                data-testid="new-branch-biz-select"
                value={effectiveNewBranchBiz}
                onChange={(e) => setNewBranchBiz(e.target.value as BusinessId)}
                aria-label="Select venture type for new branch"
                className="px-2.5 py-1.5 rounded-lg bg-[#111B2E] border border-slate-700 text-slate-100 cursor-pointer"
              >
                {ownedBusinesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.sector})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              data-testid="open-new-branch-btn"
              onClick={() =>
                onOpenInternationalBranch(effectiveNewBranchCountry, effectiveNewBranchBiz)
              }
              disabled={!canOpenNewBranch}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {newBranchCost === null
                  ? 'Already Open in Country'
                  : `Launch Branch (${formatMoney(newBranchCost.cash)}${
                      newBranchCost.rp > 0 ? ` · ${newBranchCost.rp} RP` : ''
                    })`}
              </span>
            </button>
          </div>
        )}

        {/* Branch Cards */}
        {filteredBranches.length === 0 ? (
          <div className="rounded-xl bg-[#0B1324] border border-slate-800 p-8 text-center space-y-2">
            <div className="text-sm font-semibold text-slate-200">
              {branchBreakdowns.length === 0
                ? 'No International Branches Active Yet'
                : 'No Branches Match Active Filters'}
            </div>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Select an available country on the World Map above (such as United States) and click Expand to establish your first foreign branch.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredBranches.map(({ branch, bd, market, biz }) => {
              const upgradeCost = getBranchUpgradeCost(state, branch.id);
              const opCost = getBranchOperatingLevelCost(state, branch.id);
              const canUpgradeTier =
                upgradeCost !== null &&
                state.money >= upgradeCost.cash &&
                state.researchPoints >= upgradeCost.rp;
              const canUpgradeOp = opCost !== null && state.money >= opCost.cash;
              const unassigned = getCountryUnassignedWorkers(state, branch.countryId);
              const countryWorkers =
                state.globalExpansion?.countries?.[branch.countryId]?.localStaff?.workers ?? 0;
              const workerHireCost = getLocalStaffHireCost(
                branch.countryId,
                'workers',
                countryWorkers
              );
              const canHireDirect =
                countryWorkers < MAX_LOCAL_WORKERS_PER_COUNTRY &&
                workerHireCost > 0 &&
                state.money >= workerHireCost;
              const canIncrementWorkers = unassigned > 0 || canHireDirect;

              return (
                <article
                  key={branch.id}
                  data-testid={`branch-card-${branch.id}`}
                  className={`rounded-xl bg-[#0B1324] border p-4 space-y-3.5 ${
                    branch.status === 'paused' ? 'border-slate-800 opacity-75' : 'border-slate-700/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-base leading-none" aria-hidden="true">
                          {market?.flag}
                        </span>
                        <h4 className="font-display font-bold text-sm text-slate-100 truncate">
                          {branch.name}
                        </h4>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {biz?.sector} · Upgrade Lv {branch.upgradeLevel}/{MAX_COUNTRY_BRANCH_LEVEL} ·
                        Ops Lv {branch.operatingLevel}/{MAX_BRANCH_OPERATING_LEVEL}
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid={`toggle-branch-${branch.id}`}
                      onClick={() => onToggleBranchStatus(branch.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors shrink-0 ${
                        branch.status === 'active'
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/25'
                          : 'bg-amber-500/15 border-amber-500/35 text-amber-300 hover:bg-amber-500/25'
                      }`}
                    >
                      {branch.status === 'active' ? (
                        <>
                          <Pause className="w-3 h-3" aria-hidden="true" />
                          <span>Active</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3" aria-hidden="true" />
                          <span>Paused</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Financial P&L Breakdown */}
                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#111B2E] border border-slate-800 p-2.5 text-[11px] font-mono tabular-nums">
                    <div>
                      <div className="text-slate-400">Revenue/s</div>
                      <div className="text-sky-300 font-bold">
                        {formatRate(bd.grossRevenuePerSec)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Expenses/s</div>
                      <div className="text-rose-300 font-semibold">
                        -{formatRate(bd.totalExpensesPerSec)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Net Profit/s</div>
                      <div
                        className={`font-bold ${
                          bd.netProfitPerSec >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {formatRate(Math.max(0, bd.netProfitPerSec))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-400">
                    <span>
                      Share: <strong className="text-amber-300">{(bd.marketShare * 100).toFixed(1)}%</strong>
                    </span>
                    <span>
                      Pay {formatRate(bd.salariesPerSec)} · Opex {formatRate(bd.operatingCostPerSec)} · Tax {formatRate(bd.taxPerSec)}
                    </span>
                  </div>

                  {/* Controls: Pricing & Workers */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="flex items-center justify-between rounded-lg bg-[#111B2E] border border-slate-800 px-3 py-2">
                      <div>
                        <div className="text-slate-400">Price</div>
                        <div className="text-[10px] font-mono text-slate-500">
                          {Math.round(branch.priceMultiplier * 100)}% market rate
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 font-mono tabular-nums">
                        <button
                          type="button"
                          data-testid={`branch-price-down-${branch.id}`}
                          onClick={() =>
                            onAdjustBranchPrice(
                              branch.id,
                              Math.max(MIN_BRANCH_PRICE_MULTIPLIER, branch.priceMultiplier - 0.05)
                            )
                          }
                          disabled={branch.priceMultiplier <= MIN_BRANCH_PRICE_MULTIPLIER}
                          className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
                        >
                          -
                        </button>
                        <span className="font-bold text-slate-100 w-11 text-center">
                          {branch.priceMultiplier.toFixed(2)}x
                        </span>
                        <button
                          type="button"
                          data-testid={`branch-price-up-${branch.id}`}
                          onClick={() =>
                            onAdjustBranchPrice(
                              branch.id,
                              Math.min(MAX_BRANCH_PRICE_MULTIPLIER, branch.priceMultiplier + 0.05)
                            )
                          }
                          disabled={branch.priceMultiplier >= MAX_BRANCH_PRICE_MULTIPLIER}
                          className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-lg bg-[#111B2E] border border-slate-800 px-3 py-2">
                      <div className="min-w-0">
                        <div className="text-slate-400">Workers</div>
                        <div
                          className={`text-[10px] font-mono truncate ${
                            unassigned > 0
                              ? 'text-emerald-400'
                              : countryWorkers >= MAX_LOCAL_WORKERS_PER_COUNTRY
                              ? 'text-amber-300'
                              : canHireDirect
                              ? 'text-sky-300'
                              : 'text-slate-500'
                          }`}
                        >
                          {unassigned > 0
                            ? `${unassigned} idle · free`
                            : countryWorkers >= MAX_LOCAL_WORKERS_PER_COUNTRY
                            ? `Cap ${countryWorkers}/${MAX_LOCAL_WORKERS_PER_COUNTRY}`
                            : `Hire: ${formatMoney(workerHireCost)}`}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 font-mono tabular-nums shrink-0">
                        <button
                          type="button"
                          data-testid={`branch-workers-down-${branch.id}`}
                          title="Unassign 1 worker back to country pool"
                          onClick={() =>
                            onAssignBranchWorkers(branch.id, Math.max(0, branch.assignedWorkers - 1))
                          }
                          disabled={branch.assignedWorkers <= 0}
                          className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
                        >
                          -
                        </button>
                        <span className="font-bold text-sky-300 w-7 text-center">
                          {branch.assignedWorkers}
                        </span>
                        <button
                          type="button"
                          data-testid={`branch-workers-up-${branch.id}`}
                          title={
                            unassigned > 0
                              ? `Assign 1 idle worker (${unassigned} available in ${market?.name ?? branch.countryId})`
                              : countryWorkers >= MAX_LOCAL_WORKERS_PER_COUNTRY
                              ? `Country worker cap (${MAX_LOCAL_WORKERS_PER_COUNTRY}/${MAX_LOCAL_WORKERS_PER_COUNTRY}) reached`
                              : `Hire & assign 1 worker (${formatMoney(workerHireCost)})`
                          }
                          onClick={() => {
                            if (unassigned > 0) {
                              onAssignBranchWorkers(branch.id, branch.assignedWorkers + 1);
                            } else if (onHireWorkerForBranch) {
                              onHireWorkerForBranch(branch.id);
                            }
                          }}
                          disabled={!canIncrementWorkers}
                          className="w-6 h-6 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Tier & Operating Level Upgrades */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid={`upgrade-branch-${branch.id}`}
                      onClick={() => onUpgradeInternationalBranch(branch.id)}
                      disabled={!canUpgradeTier}
                      className="px-3 py-2 rounded-lg text-xs font-bold bg-sky-500 text-slate-950 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {upgradeCost
                        ? `Tier ${upgradeCost.nextLevel} (${formatMoney(upgradeCost.cash)}${
                            upgradeCost.rp > 0 ? ` · ${upgradeCost.rp} RP` : ''
                          })`
                        : `Max Tier (${MAX_COUNTRY_BRANCH_LEVEL})`}
                    </button>

                    <button
                      type="button"
                      data-testid={`upgrade-branch-op-${branch.id}`}
                      onClick={() => onUpgradeBranchOperatingLevel(branch.id)}
                      disabled={!canUpgradeOp}
                      className="px-3 py-2 rounded-lg text-xs font-bold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {opCost
                        ? `Scale Ops Lv ${opCost.nextOperatingLevel} (${formatMoney(opCost.cash)})`
                        : `Max Ops Lv (${MAX_BRANCH_OPERATING_LEVEL})`}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* LOCAL EMPLOYEES & WORKFORCE COMPARISON */}
        <div className="border-t border-slate-800 pt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <div>
                <h4 className="font-display font-bold text-sm text-slate-100">
                  Local Employees & Workforce Cost Comparison
                </h4>
                <p className="text-xs text-slate-400">
                  Recruit local branch staff, review salaries, and train international teams. Domestic Staff & Managers remain active in the Employees tab.
                </p>
              </div>
            </div>

            {effectiveStaffCountry && (
              <select
                data-testid="local-staff-country-select"
                value={effectiveStaffCountry}
                onChange={(e) => setActiveStaffCountry(e.target.value as CountryId)}
                aria-label="Select country for local staff management"
                className="px-2.5 py-1.5 rounded-lg bg-[#0B1324] border border-slate-800 text-xs text-slate-100 cursor-pointer"
              >
                {enteredCountries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.flag} {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {effectiveStaffCountry ? (
            (() => {
              const op = state.globalExpansion.countries[effectiveStaffCountry];
              const mkt = COUNTRY_MARKET_MAP[effectiveStaffCountry];
              const staff = op.localStaff;
              const unassigned = getCountryUnassignedWorkers(state, effectiveStaffCountry);
              const trainCost = getLocalTrainingCost(effectiveStaffCountry, staff.trainingLevel);
              const totalLocal = staff.workers + staff.specialists + staff.managers;
              const canTrain =
                totalLocal > 0 &&
                staff.trainingLevel < MAX_LOCAL_TRAINING_LEVEL &&
                state.money >= trainCost;

              const roles: Array<{
                role: LocalStaffRole;
                label: string;
                desc: string;
                count: number;
                cap: number;
              }> = [
                {
                  role: 'workers',
                  label: 'Local Worker',
                  desc: '+6% output per assigned branch worker',
                  count: staff.workers,
                  cap: MAX_LOCAL_WORKERS_PER_COUNTRY,
                },
                {
                  role: 'specialists',
                  label: 'Local Specialist',
                  desc: '+4% country branch revenue each',
                  count: staff.specialists,
                  cap: MAX_LOCAL_SPECIALISTS_PER_COUNTRY,
                },
                {
                  role: 'managers',
                  label: 'Branch Manager',
                  desc: '-2.5% operating overhead each',
                  count: staff.managers,
                  cap: MAX_LOCAL_MANAGERS_PER_COUNTRY,
                },
              ];

              return (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    {roles.map((r) => {
                      const hireCost = getLocalStaffHireCost(effectiveStaffCountry, r.role, r.count);
                      const canHire = r.count < r.cap && state.money >= hireCost;
                      return (
                        <div
                          key={r.role}
                          className="rounded-xl bg-[#0B1324] border border-slate-800 p-3.5 flex flex-col justify-between gap-2.5 text-xs"
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-slate-100">{r.label}</span>
                              <span className="font-mono tabular-nums font-bold text-sky-300">
                                {r.count}/{r.cap}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-1">{r.desc}</p>
                            {r.role === 'workers' && (
                              <div className="text-[11px] text-emerald-400 font-mono tabular-nums mt-1">
                                Unassigned: {unassigned}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            data-testid={`hire-local-${r.role}-${effectiveStaffCountry}`}
                            onClick={() => onRecruitLocalEmployee(effectiveStaffCountry, r.role)}
                            disabled={!canHire}
                            className="w-full px-2.5 py-2 rounded-lg font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer"
                          >
                            {r.count >= r.cap ? 'Max Cap' : `Recruit (${formatMoney(hireCost)})`}
                          </button>
                        </div>
                      );
                    })}

                    <div className="rounded-xl bg-[#0B1324] border border-slate-800 p-3.5 flex flex-col justify-between gap-2.5 text-xs">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-100">
                            {mkt.flag} Compensation & Training
                          </span>
                          <span className="font-mono tabular-nums text-amber-300 font-bold">
                            {staff.salaryMultiplier.toFixed(2)}x
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            data-testid={`salary-down-${effectiveStaffCountry}`}
                            onClick={() =>
                              onAdjustCountrySalary(
                                effectiveStaffCountry,
                                Math.max(MIN_LOCAL_SALARY_MULTIPLIER, staff.salaryMultiplier - 0.05)
                              )
                            }
                            disabled={staff.salaryMultiplier <= MIN_LOCAL_SALARY_MULTIPLIER}
                            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer font-mono"
                          >
                            -5% Pay
                          </button>
                          <button
                            type="button"
                            data-testid={`salary-up-${effectiveStaffCountry}`}
                            onClick={() =>
                              onAdjustCountrySalary(
                                effectiveStaffCountry,
                                Math.min(MAX_LOCAL_SALARY_MULTIPLIER, staff.salaryMultiplier + 0.05)
                              )
                            }
                            disabled={staff.salaryMultiplier >= MAX_LOCAL_SALARY_MULTIPLIER}
                            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer font-mono"
                          >
                            +5% Pay
                          </button>
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid={`train-local-${effectiveStaffCountry}`}
                        onClick={() => onUpgradeLocalTraining(effectiveStaffCountry)}
                        disabled={!canTrain}
                        className="w-full px-2.5 py-2 rounded-lg font-bold bg-sky-500 text-slate-950 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        {staff.trainingLevel >= MAX_LOCAL_TRAINING_LEVEL
                          ? `Training Max (Tier ${MAX_LOCAL_TRAINING_LEVEL})`
                          : `Train Tier ${staff.trainingLevel + 1} (${formatMoney(trainCost)})`}
                      </button>
                    </div>
                  </div>

                  {/* Workforce Cost Comparison Table */}
                  {workforceRows.length > 0 && (
                    <div className="overflow-x-auto rounded-xl bg-[#0B1324] border border-slate-800 p-3.5">
                      <table
                        data-testid="workforce-comparison-table"
                        className="w-full text-left border-collapse text-xs"
                      >
                        <thead>
                          <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                            <th className="py-2 pr-3 font-semibold">Country</th>
                            <th className="py-2 px-2 font-semibold text-right">W / S / M</th>
                            <th className="py-2 px-2 font-semibold text-right">Wage Index</th>
                            <th className="py-2 px-2 font-semibold text-right">Productivity</th>
                            <th className="py-2 px-2 font-semibold text-right">Payroll/s</th>
                            <th className="py-2 pl-2 font-semibold text-right">Profit/Staff</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                          {workforceRows.map((row) => (
                            <tr key={row.countryId} className="hover:bg-[#111B2E]/60">
                              <td className="py-2 pr-3 font-sans font-semibold text-slate-100 whitespace-nowrap">
                                {row.flag} {row.name}
                              </td>
                              <td className="py-2 px-2 text-right text-slate-200">
                                {row.workers}/{row.specialists}/{row.managers}
                              </td>
                              <td className="py-2 px-2 text-right text-amber-300">
                                {row.salaryIndex.toFixed(2)}x · {row.salaryMultiplier.toFixed(2)}x
                              </td>
                              <td className="py-2 px-2 text-right text-emerald-400 font-semibold">
                                {row.productivityScore}%
                              </td>
                              <td className="py-2 px-2 text-right text-rose-300">
                                {row.payrollPerSec > 0 ? `-${formatRate(row.payrollPerSec)}` : '$0/s'}
                              </td>
                              <td className="py-2 pl-2 text-right text-sky-300 font-semibold">
                                {row.totalHeadcount > 0
                                  ? formatRate(Math.max(0, row.profitPerEmployee))
                                  : '$0/s'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })()
          ) : (
            <div className="rounded-xl bg-[#0B1324] border border-slate-800 p-4 text-xs text-slate-400">
              Enter at least one country to recruit local Workers, Specialists, and Branch Managers.
            </div>
          )}
        </div>
      </div>

      {/* COUNTRY RANKINGS & GLOBAL LEADER */}
      <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-slate-100">
              Country Rankings & Competitive Standing
            </h3>
            <p className="text-xs text-slate-400">
              Compare all 20 markets across revenue, profit, share, branch count, growth, and capital efficiency.
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center rounded-lg bg-[#0B1324] border border-slate-800 p-0.5 text-xs">
            {RANKING_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                data-testid={`country-rank-tab-${tab.id}`}
                onClick={() => setRankingMetric(tab.id)}
                className={`px-2.5 py-1 rounded-md font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  rankingMetric === tab.id
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          <div className="lg:col-span-3 overflow-x-auto">
            <table
              data-testid="country-rankings-table"
              className="w-full text-left border-collapse text-xs"
            >
              <thead>
                <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                  <th className="py-2 pr-2 font-semibold">#</th>
                  <th className="py-2 pr-3 font-semibold">Country</th>
                  <th className="py-2 px-2 font-semibold text-right">Branches</th>
                  <th className="py-2 px-2 font-semibold text-right">Gross/s</th>
                  <th className="py-2 px-2 font-semibold text-right">Net/s</th>
                  <th className="py-2 px-2 font-semibold text-right">Share</th>
                  <th className="py-2 px-2 font-semibold text-right">Growth</th>
                  <th className="py-2 pl-2 font-semibold text-right">AI Branches</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                {(showAllRankings ? rankings : rankings.slice(0, 8)).map((row, idx) => (
                  <tr
                    key={row.countryId}
                    onClick={() => setSelectedCountryId(row.countryId)}
                    className={`cursor-pointer ${
                      row.entered ? 'bg-emerald-950/15 hover:bg-emerald-950/25' : 'hover:bg-[#0B1324]/60'
                    }`}
                  >
                    <td className="py-2 pr-2 text-slate-400 font-bold">{idx + 1}</td>
                    <td className="py-2 pr-3 font-sans font-semibold text-slate-100 whitespace-nowrap">
                      {row.flag} {row.name}
                    </td>
                    <td className="py-2 px-2 text-right text-sky-300">{row.branchCount}</td>
                    <td className="py-2 px-2 text-right text-slate-200">
                      {formatRate(row.grossRevenuePerSec)}
                    </td>
                    <td className="py-2 px-2 text-right text-emerald-400 font-bold">
                      {formatRate(Math.max(0, row.netProfitPerSec))}
                    </td>
                    <td className="py-2 px-2 text-right text-amber-300">
                      {(row.marketShare * 100).toFixed(1)}%
                    </td>
                    <td className="py-2 px-2 text-right text-slate-300">
                      +{(row.growthRate * 100).toFixed(1)}%
                    </td>
                    <td className="py-2 pl-2 text-right text-slate-400">{row.aiBranchCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {rankings.length > 8 && (
              <div className="pt-3">
                <button
                  type="button"
                  onClick={() => setShowAllRankings((prev) => !prev)}
                  className="text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
                >
                  {showAllRankings ? 'Show Top 8 Countries' : `Show All ${rankings.length} Countries`}
                </button>
              </div>
            )}
          </div>

          {/* Global Leader Card */}
          <div className="rounded-xl bg-[#0B1324] border border-amber-400/35 p-4 flex flex-col justify-between gap-3 text-center">
            <div className="space-y-2">
              <div className="w-12 h-12 mx-auto rounded-full bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-400">
                <Trophy className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="text-[11px] font-semibold text-amber-300">Top Country Leader</div>
              <div className="font-display font-bold text-base text-white">
                {topRankedCountry?.flag} {topRankedCountry?.name}
              </div>
              <div className="font-mono tabular-nums text-xs text-slate-300">
                {formatRate(topRankedCountry?.grossRevenuePerSec ?? 0)} gross ·{' '}
                {((topRankedCountry?.marketShare ?? 0) * 100).toFixed(1)}% share
              </div>
            </div>
            <div className="text-[11px] text-slate-400 border-t border-slate-800 pt-2">
              Click any country row to inspect details on the World Map.
            </div>
          </div>
        </div>
      </div>

      {/* INTERNATIONAL RESEARCH */}
      <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-sky-400" aria-hidden="true" />
            <div>
              <h3 className="font-display font-bold text-base text-slate-100">
                International Research & Global Capabilities
              </h3>
              <p className="text-xs text-slate-400">
                Unlock global supply-chain, brand, tax, and analytics technologies without duplicating domestic R&D.
              </p>
            </div>
          </div>
          <span className="font-mono tabular-nums text-xs text-sky-300 font-semibold">
            {INTERNATIONAL_RESEARCH_NODES.filter((n) => state.globalExpansion?.research?.[n.id]).length}/
            {INTERNATIONAL_RESEARCH_NODES.length} unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {INTERNATIONAL_RESEARCH_NODES.map((node) => {
            const owned = Boolean(state.globalExpansion?.research?.[node.id]);
            const unlocked = isIntlResearchUnlocked(state, node.id);
            const affordable =
              state.money >= node.costCash && state.researchPoints >= node.costRP;
            const canBuy = !owned && unlocked && affordable;

            return (
              <article
                key={node.id}
                data-testid={`intl-research-${node.id}`}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                  owned
                    ? 'bg-emerald-950/20 border-emerald-500/40'
                    : 'bg-[#0B1324] border-slate-800'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-mono text-slate-400">
                        Tier {node.tier} · Min {node.minCountriesEntered}{' '}
                        {node.minCountriesEntered === 1 ? 'country' : 'countries'}
                      </div>
                      <h4 className="font-display font-bold text-sm text-slate-100">
                        {node.name}
                      </h4>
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
                  data-testid={`buy-intl-research-${node.id}`}
                  onClick={() => onBuyIntlResearch(node.id)}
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
              </article>
            );
          })}
        </div>
      </div>

      {/* MACRO REGIONAL CORRIDORS & CORPORATE RIVALS (M2/M3 Preserved) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <div>
              <h3 className="font-display font-bold text-sm text-slate-100">
                Macro Regional Corridors ({unlockedRegionsCount}/6)
              </h3>
              <p className="text-slate-400">
                Regional presence unlocks new continents for country entry and grants {regionMult.toFixed(2)}x global output.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {REGIONS.map((reg) => {
              const pct = state.regions[reg.id] ?? 0;
              const active = selectedRegion === reg.id;
              return (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => setSelectedRegion(reg.id)}
                  className={`text-left rounded-lg border p-2.5 space-y-1 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#172540] border-sky-400'
                      : 'bg-[#0B1324] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-100 truncate">{reg.name}</span>
                    <span className="font-mono tabular-nums text-emerald-400 font-bold ml-1">
                      {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-lg bg-[#0B1324] border border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <div className="font-semibold text-slate-100">
                {activeRegionCfg.name} ({activeRegionPct}% Presence)
              </div>
              <div className="text-[11px] text-slate-400">{activeRegionCfg.desc}</div>
            </div>
            <button
              type="button"
              data-testid={`expand-region-${selectedRegion}`}
              onClick={() => onExpandRegion(selectedRegion)}
              disabled={!canAffordRegionStep}
              className="px-3.5 py-2 rounded-lg font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
            >
              {nextRegionStep === null
                ? '100% Dominated'
                : `${nextRegionStep.isUnlock ? 'Open 25%' : 'Expand +25%'} (${formatMoney(
                    nextRegionStep.cash
                  )} · ${nextRegionStep.rp} RP)`}
            </button>
          </div>
        </div>

        <div className="rounded-xl bg-[#111B2E] border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display font-bold text-sm text-slate-100">
                Empire Level & Strategic Buyouts
              </h3>
              <p className="text-xs text-slate-400">
                Level {empireLevel.level} ({empireLevel.title}) · Acquisition bonus: {acquisitionMult.toFixed(2)}x
              </p>
            </div>
            <span className="font-mono tabular-nums text-xs text-slate-400">
              NW: {formatMoney(netWorth)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {RIVALS.map((rival) => {
              const claimed = state.rivalsDefeated[rival.id];
              const acquired = state.rivalsAcquired[rival.id];
              const surpassed = netWorth >= rival.targetNetWorth;
              const buyoutCost = getRivalBuyoutCost(rival.id);
              return (
                <div
                  key={rival.id}
                  data-testid={`rival-card-${rival.id}`}
                  className="rounded-lg bg-[#0B1324] border border-slate-800 p-3 flex flex-col justify-between gap-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-100 truncate">{rival.name}</span>
                    <span className="font-mono tabular-nums text-[11px] text-amber-300">
                      {formatMoney(rival.targetNetWorth)}
                    </span>
                  </div>
                  {acquired ? (
                    <span className="text-[11px] font-semibold text-emerald-400">
                      Acquired (+{Math.round(RIVAL_ACQUISITION_BONUS * 100)}%)
                    </span>
                  ) : !claimed ? (
                    <button
                      type="button"
                      onClick={() => onClaimRival(rival.id)}
                      disabled={!surpassed}
                      className="px-2.5 py-1.5 rounded bg-amber-400 text-slate-950 font-bold disabled:bg-slate-800 disabled:text-slate-500 cursor-pointer"
                    >
                      {surpassed ? 'Claim Reward' : 'Not Surpassed'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onAcquireRival(rival.id)}
                      disabled={state.money < buyoutCost}
                      className="px-2.5 py-1.5 rounded bg-sky-500 text-slate-950 font-bold disabled:bg-slate-800 disabled:text-slate-500 cursor-pointer"
                    >
                      Buyout ({formatMoney(buyoutCost)})
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Country Expansion Confirmation Modal */}
      <CountryExpansionModal
        countryId={modalCountryId}
        state={state}
        onClose={() => setModalCountryId(null)}
        onConfirmExpand={(cId, bizId) => {
          onEnterCountry(cId, bizId);
          setModalCountryId(null);
          setSelectedCountryId(cId);
          setActiveStaffCountry(cId);
          setNewBranchCountry(cId);
        }}
      />
    </section>
  );
}
