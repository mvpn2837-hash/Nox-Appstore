import React, {useState} from 'react';
import {Check, Copy, Download, ExternalLink, Star, X} from 'lucide-react';
import type {StoreApp} from '../types/app';
import {getAppGradient} from '../utils/storeUtils';

interface AppDetailModalProps {
  app: StoreApp | null;
  onClose: () => void;
  onRate: (appId: string, score: number) => void;
  onDownload: (appId: string) => void;
  onCopyLink: (app: StoreApp) => void;
}

export const AppDetailModal: React.FC<AppDetailModalProps> = ({
  app,
  onClose,
  onRate,
  onDownload,
  onCopyLink,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!app) return null;

  const gradient = getAppGradient(app.name);
  const initial = app.name.trim().charAt(0).toUpperCase() || 'N';
  const showImage = Boolean(app.logo) && !imgFailed;

  const handleCopy = () => {
    onCopyLink(app);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#2c3852] bg-[#111a2b] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-[#17233a]">
              {showImage ? (
                <img
                  src={app.logo}
                  alt={`${app.name} icon`}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div
                  className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${gradient} font-display text-2xl font-bold text-white`}
                >
                  {initial}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="app-detail-title"
                className="truncate font-display text-xl font-bold text-[#f5f6fb]"
              >
                {app.name}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[#9aa7bf]">
                <span>{app.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">v{app.version}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{app.size}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close app details"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#263149] bg-[#182338] text-[#9aa7bf] transition-colors hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-[#cfd7e6]">
          {app.description || 'Android application curated on Nox Store.'}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-3 border-y border-[#1e2a42] py-4 text-center">
          <div>
            <div className="font-mono text-base font-semibold tabular-nums text-[#f5f6fb]">
              {Number(app.downloadCount || 0).toLocaleString()}
            </div>
            <div className="mt-0.5 text-xs text-[#8f9db5]">Downloads</div>
          </div>
          <div>
            <div className="inline-flex items-center justify-center gap-1 font-mono text-base font-semibold tabular-nums text-[#ffd269]">
              <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              {Number(app.ratingAvg || 0) > 0
                ? Number(app.ratingAvg).toFixed(1)
                : 'New'}
            </div>
            <div className="mt-0.5 text-xs text-[#8f9db5]">
              {app.ratingVotes || 0} ratings
            </div>
          </div>
          <div>
            <div className="font-mono text-base font-semibold tabular-nums text-[#f5f6fb]">
              {app.updatedAt || '2026'}
            </div>
            <div className="mt-0.5 text-xs text-[#8f9db5]">Updated</div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-xs font-medium text-[#9aa7bf]">
            Rate this application
          </span>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((score) => {
              const active = Number(app.myRating || 0) >= score;
              return (
                <button
                  key={score}
                  type="button"
                  onClick={() => onRate(app.id, score)}
                  aria-label={`Rate ${score} stars`}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                    active
                      ? 'text-[#ffc94f]'
                      : 'text-[#4c5a75] hover:text-[#ffd269]/80'
                  }`}
                >
                  <Star
                    className={`h-5 w-5 ${active ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          {app.url ? (
            <a
              href={app.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onDownload(app.id)}
              className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#895cff] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#7748f5]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download APK</span>
              <ExternalLink className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
            </a>
          ) : (
            <div className="inline-flex min-h-[46px] flex-1 items-center justify-center rounded-xl border border-[#2c3852] bg-[#162035] px-5 text-sm font-medium text-[#8f9db5]">
              APK link coming soon
            </div>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#35415d] bg-[#1a253b] px-4 text-sm font-semibold text-[#eef0ff] transition-colors hover:bg-[#23314d] cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Copy Link</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
