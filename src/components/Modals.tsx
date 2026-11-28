import React, { useEffect } from 'react';
import { AlertTriangle, Crown, X } from 'lucide-react';
import { formatMoney } from '../game/engine';
import type { GameState, PrestigePreview } from '../game/types';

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
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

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
          Prestiging resets your current cash, businesses, managers, upgrades, corporate staff,
          research, global expansion, and treasury bonds in exchange for permanent{' '}
          <strong className="text-amber-300">Prestige Points</strong>. First point unlocks at{' '}
          <span className="font-mono tabular-nums text-white">$1.00T</span> run lifetime earnings.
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
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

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
