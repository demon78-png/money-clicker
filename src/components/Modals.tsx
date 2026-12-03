import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  Check,
  Cloud,
  Copy,
  Crown,
  Download,
  LogIn,
  LogOut,
  RefreshCw,
  Settings,
  Upload,
  X,
} from 'lucide-react';
import type { CloudSyncStatus } from './TopHud';
import {
  BUSINESS_MAP,
  MAX_BUSINESS_MODERNIZATION_TIER,
  MODERNIZATION_BONUS_PER_TIER,
} from '../game/data';
import {
  calcBusinessCost,
  calcBusinessModernizationCost,
  calcBusinessModernizationMultiplier,
  calcBusinessPerSecond,
  formatMoney,
  formatRate,
} from '../game/engine';
import type { BusinessId, GameSettings, GameState, PrestigePreview } from '../game/types';
import { BusinessIcon } from './Icons';

interface PrestigeModalProps {
  open: boolean;
  state: GameState;
  preview: PrestigePreview;
  onClose: () => void;
  onConfirmPrestige: () => void;
}

export function PrestigeModal({
  open,
  state,
  preview,
  onClose,
  onConfirmPrestige,
}: PrestigeModalProps) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="prestige-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#111B2E] border border-slate-700 p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-400">
              <Crown className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="prestige-modal-title" className="font-display font-bold text-lg text-white">
                Prestige Empire
              </h2>
              <p className="text-xs text-slate-400">Permanent +25% global multiplier per point</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close prestige modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          Prestiging resets your current cash, businesses, modernizations, managers, upgrades,
          corporate staff, research, global expansion, treasury bonds, and asset portfolio in
          exchange for permanent <strong className="text-amber-300">Prestige Points</strong>. First
          point unlocks at <span className="font-mono tabular-nums text-white">$1.00T</span> run
          lifetime earnings.
        </p>

        <div className="rounded-xl bg-[#0B1324] border border-slate-800 p-4 space-y-2.5 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Run Lifetime Earned</span>
            <span className="font-mono tabular-nums font-bold text-slate-100">
              {formatMoney(state.lifetimeEarned)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Points to Gain</span>
            <span
              data-testid="prestige-gain-value"
              className={`font-mono tabular-nums font-bold ${
                preview.canPrestige ? 'text-amber-400' : 'text-slate-500'
              }`}
            >
              +{preview.gainablePoints} PP
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">New Total Multiplier</span>
            <span className="font-mono tabular-nums font-bold text-emerald-400">
              {preview.projectedMultiplier.toFixed(2)}x
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Next Point Progress</span>
            <span className="font-mono tabular-nums">
              {formatMoney(state.lifetimeEarned)} / {formatMoney(preview.nextPointLifetimeRequired)}
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-amber-400 transition-[width] duration-200"
              style={{ width: `${Math.round(preview.progressToNextPoint * 100)}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            data-testid="confirm-prestige-btn"
            onClick={onConfirmPrestige}
            disabled={!preview.canPrestige}
            className="px-4 py-2 rounded-lg text-xs font-bold bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {preview.canPrestige ? `Prestige (+${preview.gainablePoints} PP)` : 'Not Ready Yet'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ResetConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirmReset: () => void;
}

export function ResetConfirmModal({ open, onClose, onConfirmReset }: ResetConfirmModalProps) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
    >
      <div className="w-full max-w-sm rounded-2xl bg-[#111B2E] border border-rose-800/60 p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 id="reset-modal-title" className="font-display font-bold text-lg text-white">
              Reset Entire Empire?
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reset confirmation"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          This permanently erases your saved money, businesses, upgrades, managers, and prestige
          points. This action cannot be undone.
        </p>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Keep Empire
          </button>
          <button
            type="button"
            data-testid="confirm-reset-btn"
            onClick={onConfirmReset}
            className="px-4 py-2 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-500 transition-colors cursor-pointer"
          >
            Confirm Reset
          </button>
        </div>
      </div>
    </div>
  );
}

interface BusinessUpgradeModalProps {
  businessId: BusinessId | null;
  state: GameState;
  onClose: () => void;
  onModernize: (id: BusinessId) => void;
  onBuyUnit: (id: BusinessId, qty: number) => void;
}

export function BusinessUpgradeModal({
  businessId,
  state,
  onClose,
  onModernize,
  onBuyUnit,
}: BusinessUpgradeModalProps) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!businessId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [businessId]);

  if (!businessId) return null;
  const cfg = BUSINESS_MAP[businessId];
  const biz = state.businesses[businessId];
  if (!cfg || !biz) return null;

  const modTier = state.businessModernization?.[businessId] ?? 0;
  const currentMult = calcBusinessModernizationMultiplier(state, businessId);
  const isMaxed = modTier >= MAX_BUSINESS_MODERNIZATION_TIER;
  const nextMult = isMaxed ? currentMult : currentMult + MODERNIZATION_BONUS_PER_TIER;
  const modCost = calcBusinessModernizationCost(businessId, modTier);
  const currentRate = calcBusinessPerSecond(state, businessId);
  const projectedRate = isMaxed ? currentRate : currentRate * (nextMult / currentMult);
  const canModernize = biz.owned > 0 && !isMaxed && state.money >= modCost;
  const cost1 = calcBusinessCost(businessId, biz.owned, 1);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="biz-upgrade-modal-title"
      data-testid="business-upgrade-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#111B2E] border border-slate-700 p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#172540] border border-sky-500/30 flex items-center justify-center text-sky-300">
              <BusinessIcon id={businessId} className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="biz-upgrade-modal-title"
                className="font-display font-bold text-lg text-white"
              >
                {cfg.name} Modernization
              </h2>
              <p className="text-xs text-slate-400">
                {cfg.sector} · {biz.owned} units owned (Lvl {biz.level})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close venture upgrade modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Tier Segmented Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300 font-semibold">Modernization Tier</span>
            <span
              data-testid="biz-mod-tier-label"
              className="font-mono tabular-nums text-sky-300 font-bold"
            >
              Tier {modTier}/{MAX_BUSINESS_MODERNIZATION_TIER} ({currentMult.toFixed(1)}x)
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {Array.from({ length: MAX_BUSINESS_MODERNIZATION_TIER }, (_, i) => (
              <div
                key={i}
                className={`h-2 rounded-full ${
                  i < modTier ? 'bg-sky-400' : 'bg-slate-800'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-[#0B1324] border border-slate-800 p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Current Output</span>
            <span className="font-mono tabular-nums font-bold text-emerald-400">
              +{formatRate(currentRate)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">
              {isMaxed ? 'Maximum Efficiency Reached' : `Tier ${modTier + 1} Output (+30% base)`}
            </span>
            <span className="font-mono tabular-nums font-bold text-sky-300">
              +{formatRate(projectedRate)}
            </span>
          </div>
          {!isMaxed && (
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Modernization Cost</span>
              <span className="font-mono tabular-nums font-bold text-amber-400">
                {formatMoney(modCost)}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => onBuyUnit(businessId, 1)}
            disabled={state.money < cost1}
            className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#182640] text-slate-200 border border-slate-700 hover:border-sky-400 disabled:bg-slate-800 disabled:border-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            Buy +1 Unit ({formatMoney(cost1)})
          </button>

          <button
            type="button"
            data-testid="confirm-modernize-btn"
            onClick={() => onModernize(businessId)}
            disabled={!canModernize}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-sky-500 text-slate-950 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ArrowUpCircle className="w-4 h-4" aria-hidden="true" />
            <span>
              {isMaxed
                ? 'Fully Modernized'
                : `Upgrade Tier ${modTier + 1} (${formatMoney(modCost)})`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface SettingsModalProps {
  open: boolean;
  state: GameState;
  exportJson: string;
  cloudUser: { uid: string; email: string | null; displayName: string | null } | null;
  cloudSyncStatus: CloudSyncStatus;
  cloudSyncError: string | null;
  lastCloudSyncAt: number | null;
  onCloudSignIn: () => void;
  onCloudSignOut: () => void;
  onCloudSyncNow: () => void;
  onCloudPullNow: () => void;
  onClose: () => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onImportSave: (rawJson: string) => { ok: boolean; message: string };
}

export function SettingsModal({
  open,
  state,
  exportJson,
  cloudUser,
  cloudSyncStatus,
  cloudSyncError,
  lastCloudSyncAt,
  onCloudSignIn,
  onCloudSignOut,
  onCloudSyncNow,
  onCloudPullNow,
  onClose,
  onUpdateSettings,
  onImportSave,
}: SettingsModalProps) {
  const [importText, setImportText] = useState('');
  const [importFeedback, setImportFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (open) {
      setImportFeedback(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportJson);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setImportText(exportJson);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([exportJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `business-empire-v${state.saveVersion}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImportText(reader.result);
        setImportFeedback(null);
      }
    };
    reader.readAsText(file);
  };

  const handleApplyImport = () => {
    const result = onImportSave(importText);
    setImportFeedback(result);
    if (result.ok) {
      setImportText('');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      data-testid="settings-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-[#111B2E] border border-slate-700 p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-sky-500/15 border border-sky-500/40 flex items-center justify-center text-sky-400">
              <Settings className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="settings-modal-title" className="font-display font-bold text-lg text-white">
                Empire Settings & Save Data
              </h2>
              <p className="text-xs text-slate-400">
                Save Schema v{state.saveVersion} · Preferences & verified JSON backup
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Cloud Saves & Account Sync */}
        <div className="rounded-xl bg-[#0B1324] border border-sky-500/30 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display font-bold text-xs uppercase tracking-wide text-sky-300 flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cloud Saves & Sync</span>
            </h3>
            {cloudUser && (
              <span
                className={`text-[11px] font-mono px-2 py-0.5 rounded border ${
                  cloudSyncStatus === 'error'
                    ? 'bg-rose-950/60 border-rose-500/40 text-rose-200'
                    : cloudSyncStatus === 'syncing'
                    ? 'bg-sky-950/60 border-sky-500/40 text-sky-200'
                    : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                }`}
              >
                {cloudSyncStatus === 'syncing'
                  ? 'Syncing...'
                  : cloudSyncStatus === 'error'
                  ? 'Sync Issue'
                  : 'Synced'}
              </span>
            )}
          </div>

          {!cloudUser ? (
            <div className="space-y-2.5">
              <p className="text-xs text-slate-400">
                Sign in with Google to save your Business Empire permanently across URLs, browsers, and devices.
              </p>
              <button
                type="button"
                data-testid="settings-cloud-signin-btn"
                onClick={onCloudSignIn}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold bg-sky-500 text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign In with Google</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-semibold text-slate-100">
                    {cloudUser.displayName || 'Google Account'}
                  </div>
                  <div className="text-slate-400 font-mono text-[11px]">
                    {cloudUser.email || cloudUser.uid}
                  </div>
                </div>
                {lastCloudSyncAt && (
                  <div className="text-[11px] text-slate-400 font-mono">
                    Last synced: {new Date(lastCloudSyncAt).toLocaleTimeString()}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="settings-cloud-sync-btn"
                  onClick={onCloudSyncNow}
                  disabled={cloudSyncStatus === 'syncing'}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sync Now</span>
                </button>
                <button
                  type="button"
                  data-testid="settings-cloud-pull-btn"
                  onClick={onCloudPullNow}
                  disabled={cloudSyncStatus === 'syncing'}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#182640] text-slate-200 border border-slate-700 hover:border-sky-400 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Load From Cloud</span>
                </button>
                <button
                  type="button"
                  data-testid="settings-cloud-signout-btn"
                  onClick={onCloudSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-950/60 text-rose-200 border border-rose-800/60 hover:bg-rose-900/70 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}

          {cloudSyncError && (
            <div className="px-3 py-2 rounded-lg text-xs bg-rose-950/60 border border-rose-500/40 text-rose-200">
              {cloudSyncError}
            </div>
          )}
        </div>

        {/* Gameplay Preferences */}
        <div className="rounded-xl bg-[#0B1324] border border-slate-800 p-4 space-y-3">
          <h3 className="font-display font-bold text-xs uppercase tracking-wide text-slate-300">
            Audio & Interface
          </h3>

          <label className="flex items-center justify-between gap-3 text-xs cursor-pointer">
            <div>
              <div className="font-semibold text-slate-100">Sound Effects</div>
              <div className="text-slate-400">Play Web Audio feedback for clicks and purchases</div>
            </div>
            <input
              type="checkbox"
              data-testid="setting-sound-toggle"
              checked={!state.settings.soundMuted}
              onChange={(e) => onUpdateSettings({ soundMuted: !e.target.checked })}
              className="w-4 h-4 accent-sky-400 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-3 text-xs cursor-pointer">
            <div>
              <div className="font-semibold text-slate-100">Particle Bursts</div>
              <div className="text-slate-400">Show animated floating particles on milestones & clicks</div>
            </div>
            <input
              type="checkbox"
              data-testid="setting-particles-toggle"
              checked={state.settings.showParticles}
              onChange={(e) => onUpdateSettings({ showParticles: e.target.checked })}
              className="w-4 h-4 accent-sky-400 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-3 text-xs cursor-pointer">
            <div>
              <div className="font-semibold text-slate-100">Prestige Confirmation Prompt</div>
              <div className="text-slate-400">Require confirmation dialog before resetting for PP</div>
            </div>
            <input
              type="checkbox"
              data-testid="setting-prestige-confirm-toggle"
              checked={state.settings.confirmPrestige}
              onChange={(e) => onUpdateSettings({ confirmPrestige: e.target.checked })}
              className="w-4 h-4 accent-sky-400 cursor-pointer"
            />
          </label>
        </div>

        {/* Save Export */}
        <div className="rounded-xl bg-[#0B1324] border border-slate-800 p-4 space-y-3">
          <h3 className="font-display font-bold text-xs uppercase tracking-wide text-slate-300">
            Export Save Backup
          </h3>
          <p className="text-xs text-slate-400">
            Download or copy your verified JSON save string to move progress across browsers.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="export-download-btn"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-sky-500 text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download .json</span>
            </button>
            <button
              type="button"
              data-testid="export-copy-btn"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#182640] text-slate-200 border border-slate-700 hover:border-sky-400 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Copied JSON</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy JSON</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Save Import */}
        <div className="rounded-xl bg-[#0B1324] border border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display font-bold text-xs uppercase tracking-wide text-slate-300">
              Import Save Data
            </h3>
            <label className="text-[11px] font-semibold text-sky-400 hover:text-sky-300 cursor-pointer">
              <span>Load .json file</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>

          <textarea
            data-testid="import-save-textarea"
            value={importText}
            onChange={(e) => {
              setImportText(e.target.value);
              if (importFeedback) setImportFeedback(null);
            }}
            placeholder='Paste exported Business Empire save JSON here (e.g. {"saveVersion":5,...})'
            rows={4}
            className="w-full rounded-lg bg-[#070D19] border border-slate-700 px-3 py-2 font-mono text-[11px] text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
          />

          {importFeedback && (
            <div
              role="status"
              data-testid={importFeedback.ok ? 'import-save-success' : 'import-save-error'}
              className={`px-3 py-2 rounded-lg text-xs border ${
                importFeedback.ok
                  ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                  : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
              }`}
            >
              {importFeedback.message}
            </div>
          )}

          <div className="flex items-center justify-end">
            <button
              type="button"
              data-testid="import-save-btn"
              onClick={handleApplyImport}
              disabled={importText.trim().length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Validate & Import</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ToastBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#111B2E] border border-sky-500/40 text-xs font-semibold text-slate-100 shadow-xl whitespace-nowrap pointer-events-none"
    >
      {message}
    </div>
  );
}
