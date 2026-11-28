import React from 'react';
import { BarChart3, Building2, LayoutDashboard, Sparkles } from 'lucide-react';
import type { NavTab } from '../game/types';

interface SidebarNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  totalBusinessesOwned: number;
  affordableUpgradesCount: number;
  boughtUpgradesCount: number;
  totalUpgradesCount: number;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Empire', Icon: LayoutDashboard },
  { id: 'businesses', label: 'Businesses', Icon: Building2 },
  { id: 'upgrades', label: 'Upgrades', Icon: Sparkles },
  { id: 'stats', label: 'Stats', Icon: BarChart3 },
];

export function SidebarNav({
  activeTab,
  onSelectTab,
  totalBusinessesOwned,
  affordableUpgradesCount,
  boughtUpgradesCount,
  totalUpgradesCount,
}: SidebarNavProps) {
  const getMetaLabel = (id: NavTab): string | null => {
    if (id === 'businesses') return `${totalBusinessesOwned}`;
    if (id === 'upgrades') {
      return affordableUpgradesCount > 0
        ? `${affordableUpgradesCount} ready`
        : `${boughtUpgradesCount}/${totalUpgradesCount}`;
    }
    return null;
  };

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex flex-col w-56 shrink-0 bg-[#0B1324] border-r border-slate-800/90 p-3 gap-1">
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
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  active
                    ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                    : 'text-slate-300 border border-transparent hover:bg-[#131E33] hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </span>
                {meta !== null && (
                  <span
                    className={`font-mono tabular-nums text-xs ${
                      id === 'upgrades' && affordableUpgradesCount > 0
                        ? 'text-emerald-400 font-bold'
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

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0B1324] border-t border-slate-800 grid grid-cols-4 px-2 py-1.5"
      >
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                active ? 'text-sky-300 bg-sky-500/15' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
