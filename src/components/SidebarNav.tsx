import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  Building2,
  FlaskConical,
  Globe,
  Landmark,
  LayoutDashboard,
  MoreHorizontal,
  Sparkles,
  Swords,
  Users,
  X,
} from 'lucide-react';
import type { NavTab } from '../game/types';

interface SidebarNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  totalBusinessesOwned: number;
  affordableUpgradesCount: number;
  boughtUpgradesCount: number;
  totalUpgradesCount: number;
  researchPoints: number;
  staffCount: number;
  unlockedRegionsCount: number;
  enteredCountriesCount?: number;
  readyAchievementsCount: number;
  achievementsClaimedCount: number;
  totalAchievementsCount: number;
  playerMarketRank?: number;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Empire', Icon: LayoutDashboard },
  { id: 'businesses', label: 'Businesses', Icon: Building2 },
  { id: 'employees', label: 'Employees', Icon: Users },
  { id: 'finance', label: 'Finance', Icon: Landmark },
  { id: 'research', label: 'Research', Icon: FlaskConical },
  { id: 'global', label: 'Global', Icon: Globe },
  { id: 'competition', label: 'Competition', Icon: Swords },
  { id: 'upgrades', label: 'Upgrades', Icon: Sparkles },
  { id: 'achievements', label: 'Achievements', Icon: Award },
  { id: 'stats', label: 'Stats', Icon: BarChart3 },
];

const MOBILE_PRIMARY_TABS: NavTab[] = ['dashboard', 'businesses', 'research'];

export function SidebarNav({
  activeTab,
  onSelectTab,
  totalBusinessesOwned,
  affordableUpgradesCount,
  boughtUpgradesCount,
  totalUpgradesCount,
  researchPoints,
  staffCount,
  unlockedRegionsCount,
  enteredCountriesCount,
  readyAchievementsCount,
  achievementsClaimedCount,
  totalAchievementsCount,
  playerMarketRank,
}: SidebarNavProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  const getMetaLabel = (id: NavTab): string | null => {
    if (id === 'businesses') return `${totalBusinessesOwned}`;
    if (id === 'employees') return `${staffCount}`;
    if (id === 'research') return `${Math.floor(researchPoints)} RP`;
    if (id === 'global') {
      return enteredCountriesCount !== undefined
        ? `${enteredCountriesCount}/20`
        : `${unlockedRegionsCount}/6`;
    }
    if (id === 'competition' && playerMarketRank !== undefined) return `#${playerMarketRank}`;
    if (id === 'upgrades') {
      return affordableUpgradesCount > 0
        ? `${affordableUpgradesCount} ready`
        : `${boughtUpgradesCount}/${totalUpgradesCount}`;
    }
    if (id === 'achievements') {
      return readyAchievementsCount > 0
        ? `${readyAchievementsCount} ready`
        : `${achievementsClaimedCount}/${totalAchievementsCount}`;
    }
    return null;
  };

  const handleMobileSelect = (tab: NavTab) => {
    onSelectTab(tab);
    setMoreOpen(false);
  };

  const secondaryTabs = NAV_ITEMS.filter((item) => !MOBILE_PRIMARY_TABS.includes(item.id));
  const isSecondaryActive = secondaryTabs.some((item) => item.id === activeTab);

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex flex-col w-60 shrink-0 bg-[#0B1324] border-r border-slate-800/90 p-3 gap-1">
        <div className="px-3 py-2 text-[11px] font-semibold text-slate-400 tracking-wide">
          Command Deck
        </div>
        <nav aria-label="Primary navigation" className="flex flex-col gap-1">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            const meta = getMetaLabel(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  active
                    ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                    : 'text-slate-300 border border-transparent hover:bg-[#131E33] hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </span>
                {meta !== null && (
                  <span
                    className={`font-mono tabular-nums text-xs shrink-0 ${
                      (id === 'upgrades' && affordableUpgradesCount > 0) ||
                      (id === 'achievements' && readyAchievementsCount > 0)
                        ? 'text-emerald-400 font-bold'
                        : id === 'research' && researchPoints >= 10
                        ? 'text-sky-400 font-semibold'
                        : 'text-slate-400'
                    }`}
                  >
                    {meta}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Mobile More Drawer */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-x-0 bottom-16 z-40 px-3 pb-2"
          role="dialog"
          aria-label="Additional navigation"
        >
          <div className="rounded-xl bg-[#0F182B] border border-slate-700 p-3 shadow-2xl space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-slate-300">More Sections</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close navigation menu"
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {secondaryTabs.map(({ id, label, Icon }) => {
                const active = activeTab === id;
                const meta = getMetaLabel(id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleMobileSelect(id)}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                      active
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                        : 'bg-[#0B1324] text-slate-200 border border-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{label}</span>
                    </span>
                    {meta !== null && (
                      <span className="font-mono tabular-nums text-[11px] text-slate-400">
                        {meta}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0B1324] border-t border-slate-800 grid grid-cols-4 px-2 py-1.5"
      >
        {NAV_ITEMS.filter((item) => MOBILE_PRIMARY_TABS.includes(item.id)).map(
          ({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleMobileSelect(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  active ? 'text-sky-300 bg-sky-500/15' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          }
        )}
        <button
          type="button"
          onClick={() => setMoreOpen((prev) => !prev)}
          aria-expanded={moreOpen}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            isSecondaryActive || moreOpen
              ? 'text-sky-300 bg-sky-500/15'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>
    </>
  );
}
