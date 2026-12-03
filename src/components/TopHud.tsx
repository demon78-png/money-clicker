import React from 'react';
import { Cloud, CloudOff, Crown, Loader2, RotateCcw, Save, Settings, Volume2, VolumeX } from 'lucide-react';
import { formatMoney, formatRate } from '../game/engine';
import { EmpireCrownEmblem } from './Icons';

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

interface TopHudProps {
  money: number;
  perSecond: number;
  offlineEarnings: number;
  prestigePoints: number;
  globalMultiplier: number;
  researchPoints: number;
  empireLevel: number;
  canPrestige: boolean;
  muted: boolean;
  savedNotice: boolean;
  cloudUserEmail: string | null;
  cloudSyncStatus: CloudSyncStatus;
  onToggleMute: () => void;
  onOpenPrestige: () => void;
  onSave: () => void;
  onCloudAction: () => void;
  onOpenSettings: () => void;
  onOpenReset: () => void;
}

export function TopHud({
  money,
  perSecond,
  offlineEarnings,
  prestigePoints,
  globalMultiplier,
  researchPoints,
  empireLevel,
  canPrestige,
  muted,
  savedNotice,
  cloudUserEmail,
  cloudSyncStatus,
  onToggleMute,
  onOpenPrestige,
  onSave,
  onCloudAction,
  onOpenSettings,
  onOpenReset,
}: TopHudProps) {
  return (
    <header className="lg:sticky lg:top-0 z-30 bg-[#0B1324] border-b border-slate-800/90 px-4 lg:px-6 py-3">
      <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-3 shrink-0">
          <EmpireCrownEmblem className="w-9 h-9" />
          <div className="font-display font-extrabold text-lg tracking-tight text-slate-50 whitespace-nowrap">
            Business Empire
          </div>
        </div>

        {/* Live Economic Telemetry */}
        <div className="flex items-center gap-5 lg:gap-7 overflow-x-auto py-0.5">
          <div className="flex flex-col">
            <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap">Cash Balance</span>
            <span
              data-testid="hud-money"
              className="font-mono tabular-nums font-bold text-base lg:text-lg text-amber-400 whitespace-nowrap"
            >
              {formatMoney(money)}
            </span>
          </div>

          <div className="h-7 w-px bg-slate-800 shrink-0" aria-hidden="true" />

          <div className="flex flex-col">
            <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap">Income Rate</span>
            <span
              data-testid="hud-rate"
              className="font-mono tabular-nums font-semibold text-base lg:text-lg text-emerald-400 whitespace-nowrap"
            >
              +{formatRate(perSecond)}
            </span>
          </div>

          <div className="hidden sm:block h-7 w-px bg-slate-800 shrink-0" aria-hidden="true" />

          <div className="hidden sm:flex flex-col">
            <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap">Research</span>
            <span
              data-testid="hud-rp"
              className="font-mono tabular-nums font-semibold text-sm lg:text-base text-sky-400 whitespace-nowrap"
            >
              {researchPoints.toFixed(1)} RP
            </span>
          </div>

          <div className="hidden xl:block h-7 w-px bg-slate-800 shrink-0" aria-hidden="true" />

          <div className="hidden xl:flex flex-col">
            <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap">Offline Earned</span>
            <span
              data-testid="hud-offline"
              className="font-mono tabular-nums font-semibold text-sm lg:text-base text-slate-200 whitespace-nowrap"
            >
              +{formatMoney(offlineEarnings)}
            </span>
          </div>

          <div className="hidden md:block h-7 w-px bg-slate-800 shrink-0" aria-hidden="true" />

          <div className="hidden md:flex flex-col">
            <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
              Lvl {empireLevel} · {globalMultiplier.toFixed(2)}x
            </span>
            <span
              data-testid="hud-prestige"
              className="font-mono tabular-nums font-semibold text-sm lg:text-base text-slate-100 whitespace-nowrap"
            >
              {prestigePoints} PP
            </span>
          </div>
        </div>

        {/* Primary Controls */}
        <div className="flex flex-wrap items-center gap-2 max-w-full">
          <button
            type="button"
            onClick={onOpenPrestige}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              canPrestige
                ? 'bg-amber-400 text-slate-950 border-amber-300 hover:bg-amber-300'
                : 'bg-[#131E33] text-slate-200 border-slate-700 hover:border-amber-400/60 hover:text-amber-300'
            }`}
          >
            <Crown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Prestige</span>
          </button>

          <button
            type="button"
            onClick={onSave}
            aria-label="Save progress"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#131E33] text-slate-200 border border-slate-700 hover:border-sky-400/60 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{savedNotice ? 'Saved' : 'Save'}</span>
          </button>

          <button
            type="button"
            data-testid={cloudUserEmail ? 'cloud-account-btn' : 'cloud-signin-btn'}
            onClick={onCloudAction}
            title={
              cloudUserEmail
                ? `Cloud synced (${cloudUserEmail}) — click to manage`
                : 'Sign in with Google for automatic Cloud Saves'
            }
            aria-label={
              cloudUserEmail
                ? `Cloud sync status for ${cloudUserEmail}`
                : 'Sign in with Google for Cloud Saves'
            }
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              cloudUserEmail
                ? cloudSyncStatus === 'error'
                  ? 'bg-rose-950/60 text-rose-200 border-rose-500/50 hover:border-rose-400'
                  : 'bg-emerald-950/50 text-emerald-300 border-emerald-500/45 hover:border-emerald-400'
                : 'bg-[#131E33] text-sky-300 border-sky-500/40 hover:bg-sky-500/15 hover:border-sky-400'
            }`}
          >
            {cloudSyncStatus === 'syncing' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : cloudUserEmail && cloudSyncStatus === 'error' ? (
              <CloudOff className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {!cloudUserEmail
                ? 'Sign In'
                : cloudSyncStatus === 'syncing'
                ? 'Syncing'
                : cloudSyncStatus === 'error'
                ? 'Sync Issue'
                : 'Cloud'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            title={muted ? 'Unmute audio' : 'Mute audio'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#131E33] text-slate-300 border border-slate-700 hover:border-slate-500 hover:text-white transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            {muted ? <VolumeX className="w-4 h-4" aria-hidden="true" /> : <Volume2 className="w-4 h-4" aria-hidden="true" />}
          </button>

          <button
            type="button"
            data-testid="open-settings-btn"
            onClick={onOpenSettings}
            aria-label="Open settings and save management"
            title="Settings & Export/Import"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#131E33] text-slate-300 border border-slate-700 hover:border-sky-400/60 hover:text-white transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <Settings className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onOpenReset}
            aria-label="Reset empire"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-rose-950/70 text-rose-200 border border-rose-800/70 hover:bg-rose-900/80 hover:border-rose-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </header>
  );
}
