import React from 'react';
import { Cloud, HardDrive, X } from 'lucide-react';
import { formatDuration, formatMoney } from '../game/engine';
import type { CloudEmpireSummary } from '../game/cloudSyncPayload';

interface CloudSyncModalProps {
  open: boolean;
  userEmail: string | null;
  localSummary: CloudEmpireSummary | null;
  cloudSummary: CloudEmpireSummary | null;
  busy: boolean;
  onChooseCloud: () => void;
  onChooseLocal: () => void;
  onCancel: () => void;
}

export function CloudSyncModal({
  open,
  userEmail,
  localSummary,
  cloudSummary,
  busy,
  onChooseCloud,
  onChooseLocal,
  onCancel,
}: CloudSyncModalProps) {
  if (!open || !localSummary || !cloudSummary) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloud-sync-modal-title"
      data-testid="cloud-sync-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
    >
      <div className="w-full max-w-xl rounded-2xl bg-[#111B2E] border border-slate-700 p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-sky-500/15 border border-sky-500/40 flex items-center justify-center text-sky-400">
              <Cloud className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="cloud-sync-modal-title" className="font-display font-bold text-lg text-white">
                Choose Which Empire Save to Keep
              </h2>
              <p className="text-xs text-slate-400">
                {userEmail ? `Signed in as ${userEmail} · ` : ''}
                Both a cloud save and local browser progress were found.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Cancel cloud sync choice"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Cloud Empire */}
          <div className="rounded-xl bg-[#0B1324] border border-sky-500/40 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-display font-bold text-sm text-sky-300">
                <Cloud className="w-4 h-4" aria-hidden="true" />
                Cloud Save
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                Lvl {cloudSummary.empireLevel}
              </span>
            </div>

            <dl className="space-y-1.5 text-xs font-mono tabular-nums">
              <div className="flex justify-between">
                <dt className="text-slate-400 font-sans">Net Worth</dt>
                <dd className="text-emerald-400 font-bold">{formatMoney(cloudSummary.netWorth)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400 font-sans">Liquid Cash</dt>
                <dd className="text-amber-300">{formatMoney(cloudSummary.money)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400 font-sans">Prestige</dt>
                <dd className="text-slate-200">{cloudSummary.prestigePoints} PP</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400 font-sans">Countries</dt>
                <dd className="text-slate-200">{cloudSummary.countriesEntered}/20</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400 font-sans">Play Time</dt>
                <dd className="text-slate-300">{formatDuration(cloudSummary.playTimeSeconds)}</dd>
              </div>
            </dl>

            <button
              type="button"
              data-testid="choose-cloud-save-btn"
              onClick={onChooseCloud}
              disabled={busy}
              className="w-full py-2.5 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
            >
              Load Cloud Save
            </button>
          </div>

          {/* Local Empire */}
          <div className="rounded-xl bg-[#0B1324] border border-slate-700 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-display font-bold text-sm text-amber-300">
                <HardDrive className="w-4 h-4" aria-hidden="true" />
                This Browser
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                Lvl {localSummary.empireLevel}
              </span>
            </div>

            <dl className="space-y-1.5 text-xs font-mono tabular-nums">
              <div className="flex justify-between">
                <dt className="text-slate-400 font-sans">Net Worth</dt>
                <dd className="text-emerald-400 font-bold">{formatMoney(localSummary.netWorth)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400 font-sans">Liquid Cash</dt>
                <dd className="text-amber-300">{formatMoney(localSummary.money)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400 font-sans">Prestige</dt>
                <dd className="text-slate-200">{localSummary.prestigePoints} PP</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400 font-sans">Countries</dt>
                <dd className="text-slate-200">{localSummary.countriesEntered}/20</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400 font-sans">Play Time</dt>
                <dd className="text-slate-300">{formatDuration(localSummary.playTimeSeconds)}</dd>
              </div>
            </dl>

            <button
              type="button"
              data-testid="choose-local-save-btn"
              onClick={onChooseLocal}
              disabled={busy}
              className="w-full py-2.5 px-3 rounded-lg bg-[#182640] hover:bg-slate-700 border border-slate-600 text-slate-100 font-bold text-xs transition-colors cursor-pointer"
            >
              Keep Local & Sync to Cloud
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
