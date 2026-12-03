import React, { useState } from 'react';
import { COUNTRY_MARKETS, COUNTRY_MARKET_MAP } from '../game/globalData';
import { formatMoney, isCountryMarketEligible } from '../game/engine';
import type { CountryId, GameState } from '../game/types';

interface WorldMapSvgProps {
  state: GameState;
  selectedCountryId: CountryId;
  onSelectCountry: (id: CountryId) => void;
  onFocusDetails?: (id: CountryId) => void;
}

export function WorldMapSvg({
  state,
  selectedCountryId,
  onSelectCountry,
  onFocusDetails,
}: WorldMapSvgProps) {
  const [hoveredCountryId, setHoveredCountryId] = useState<CountryId | null>(null);

  const calloutId = hoveredCountryId ?? selectedCountryId;
  const calloutMarket = COUNTRY_MARKET_MAP[calloutId];
  const calloutEntered = Boolean(state.globalExpansion?.countries?.[calloutId]?.entered);
  const calloutEligible = isCountryMarketEligible(state, calloutId).eligible;
  const calloutBranches = (state.globalExpansion?.branches ?? []).filter(
    (b) => b.countryId === calloutId
  ).length;

  return (
    <div className="relative rounded-xl bg-[#071022] border border-slate-800/90 overflow-hidden">
      <svg
        viewBox="0 0 580 265"
        className="w-full h-64 sm:h-72 block select-none"
        role="img"
        aria-label="Interactive global expansion world map with 20 playable countries"
      >
        <defs>
          <radialGradient id="mapOceanGlow" cx="50%" cy="45%" r="65%">
            <stop offset="0%" stopColor="#0E203F" />
            <stop offset="100%" stopColor="#060E1E" />
          </radialGradient>
        </defs>

        <rect width="580" height="265" fill="url(#mapOceanGlow)" />

        {/* Subtle cartographic grid lines */}
        <g stroke="#172A4A" strokeWidth="0.6" strokeDasharray="3 4" opacity="0.55">
          <line x1="0" y1="66" x2="580" y2="66" />
          <line x1="0" y1="132" x2="580" y2="132" />
          <line x1="0" y1="198" x2="580" y2="198" />
          <line x1="145" y1="0" x2="145" y2="265" />
          <line x1="290" y1="0" x2="290" y2="265" />
          <line x1="435" y1="0" x2="435" y2="265" />
        </g>

        {/* Stylized world continental landmasses */}
        <g fill="#16294A" stroke="#284676" strokeWidth="1">
          {/* North America */}
          <path d="M48,46 L172,34 L208,68 L178,108 L142,118 L124,132 L106,118 L70,96 Z" />
          {/* Greenland */}
          <path d="M192,22 L232,20 L226,46 L198,44 Z" />
          {/* South America */}
          <path d="M148,142 L205,146 L222,188 L192,238 L168,236 L154,192 Z" />
          {/* Europe */}
          <path d="M254,48 L338,40 L348,88 L296,94 L258,92 Z" />
          {/* UK & Ireland */}
          <path d="M256,64 L268,62 L270,78 L258,80 Z" />
          {/* Africa */}
          <path d="M266,106 L340,104 L358,144 L334,212 L298,214 L276,162 L256,138 Z" />
          {/* Middle East */}
          <path d="M336,100 L380,102 L386,134 L348,142 Z" />
          {/* Asia */}
          <path d="M342,40 L514,44 L526,100 L474,126 L444,148 L398,136 L372,110 L342,92 Z" />
          {/* Japan & Korea */}
          <path d="M482,76 L496,74 L498,96 L484,96 Z" />
          <path d="M502,74 L516,78 L512,102 L500,98 Z" />
          {/* Maritime SE Asia */}
          <path d="M432,148 L466,148 L472,162 L436,162 Z" />
          {/* Oceania */}
          <path d="M460,180 L526,176 L538,220 L486,226 L464,210 Z" />
        </g>

        {/* Trade corridors from US headquarters to entered countries */}
        {COUNTRY_MARKETS.filter(
          (m) => m.id !== 'us' && state.globalExpansion?.countries?.[m.id]?.entered
        ).map((m) => (
          <line
            key={`corridor-${m.id}`}
            x1={118}
            y1={92}
            x2={m.mapCoords.x}
            y2={m.mapCoords.y}
            stroke="#38BDF8"
            strokeWidth="1.2"
            strokeOpacity="0.45"
            strokeDasharray="3 3"
          />
        ))}

        {/* Interactive 20 country markers */}
        {COUNTRY_MARKETS.map((market) => {
          const entered = Boolean(state.globalExpansion?.countries?.[market.id]?.entered);
          const eligible = isCountryMarketEligible(state, market.id).eligible;
          const isSelected = selectedCountryId === market.id;
          const isHovered = hoveredCountryId === market.id;

          let aiCount = 0;
          const comps = state.aiCompetition?.competitors;
          if (comps) {
            for (const comp of Object.values(comps)) {
              if (comp && !comp.acquiredByPlayer && comp.countriesEntered?.[market.id]?.entered) {
                aiCount++;
              }
            }
          }

          const fill = entered ? '#10B981' : eligible ? '#38BDF8' : '#64748B';
          const radius = isSelected ? 7.5 : isHovered ? 6.8 : 5.5;

          return (
            <g
              key={market.id}
              data-testid={`map-country-${market.id}`}
              role="button"
              tabIndex={0}
              aria-label={`${market.name} (${entered ? 'Owned' : eligible ? 'Available' : 'Locked'})`}
              onClick={() => onSelectCountry(market.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectCountry(market.id);
                }
              }}
              onMouseEnter={() => setHoveredCountryId(market.id)}
              onMouseLeave={() => setHoveredCountryId(null)}
              onTouchStart={() => onSelectCountry(market.id)}
              style={{ cursor: 'pointer' }}
            >
              {/* Invisible generous hit target for touch */}
              <circle cx={market.mapCoords.x} cy={market.mapCoords.y} r={13} fill="transparent" />

              {isSelected && (
                <circle
                  cx={market.mapCoords.x}
                  cy={market.mapCoords.y}
                  r={11}
                  fill="none"
                  stroke="#FBBF24"
                  strokeWidth="1.6"
                  opacity="0.9"
                />
              )}

              <circle
                cx={market.mapCoords.x}
                cy={market.mapCoords.y}
                r={radius}
                fill={fill}
                stroke={isSelected ? '#FEF08A' : '#060E1E'}
                strokeWidth={isSelected ? 1.8 : 1.3}
              />

              {aiCount > 0 && (
                <circle
                  cx={market.mapCoords.x + 5.5}
                  cy={market.mapCoords.y - 5.5}
                  r={2.7}
                  fill="#F59E0B"
                  stroke="#060E1E"
                  strokeWidth="0.9"
                />
              )}

              <text
                x={market.mapCoords.x}
                y={market.mapCoords.y + 13}
                textAnchor="middle"
                fill={isSelected ? '#FDE68A' : entered ? '#A7F3D0' : '#94A3B8'}
                fontSize="7"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
                pointerEvents="none"
              >
                {market.code}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Floating Map Callout Overlay on Desktop, Compact Footer Strip on Mobile */}
      {calloutMarket && (
        <div
          data-testid="map-callout-card"
          className="sm:absolute sm:bottom-3 sm:left-3 sm:w-64 rounded-lg bg-[#0B172C]/95 border border-slate-700/80 p-3 text-xs space-y-2 backdrop-blur-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-base leading-none" aria-hidden="true">
                {calloutMarket.flag}
              </span>
              <span className="font-display font-bold text-slate-100 truncate">
                {calloutMarket.name}
              </span>
            </div>
            <span
              className={`font-mono text-[11px] font-semibold ${
                calloutEntered
                  ? 'text-emerald-400'
                  : calloutEligible
                  ? 'text-sky-400'
                  : 'text-slate-400'
              }`}
            >
              {calloutEntered ? 'Owned' : calloutEligible ? 'Available' : 'Locked'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 font-mono tabular-nums text-[11px]">
            <div>
              <div className="text-slate-400">Market</div>
              <div className="text-slate-100 font-semibold">
                {formatMoney(calloutMarket.marketSize)}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Growth</div>
              <div className="text-emerald-400 font-semibold">
                +{(calloutMarket.growthRate * 100).toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-slate-400">Tax</div>
              <div className="text-amber-300 font-semibold">
                {Math.round(calloutMarket.taxRate * 100)}%
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
            <span className="text-[11px] text-slate-400 font-mono tabular-nums">
              {calloutEntered
                ? `${calloutBranches} ${calloutBranches === 1 ? 'branch' : 'branches'}`
                : `Difficulty: ${calloutMarket.expansionDifficulty}`}
            </span>
            {onFocusDetails && (
              <button
                type="button"
                onClick={() => onFocusDetails(calloutMarket.id)}
                className="px-2.5 py-1 rounded bg-sky-500 text-slate-950 font-semibold text-[11px] hover:bg-sky-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                View Details
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
