import React, {useState} from 'react';
import {Check, Copy, Download, Star} from 'lucide-react';
import type {StoreApp} from '../types/app';
import {getAppGradient} from '../utils/storeUtils';

interface AppCardProps {
  app: StoreApp;
  onRate: (appId: string, score: number) => void;
  onDownload: (appId: string) => void;
  onCopyLink: (app: StoreApp) => void;
  onSelect: (app: StoreApp) => void;
}

export const AppCard: React.FC<AppCardProps> = ({
  app,
  onRate,
  onDownload,
  onCopyLink,
  onSelect,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const gradient = getAppGradient(app.name);
  const initial = app.name.trim().charAt(0).toUpperCase() || 'N';
  const showImage = Boolean(app.logo) && !imgFailed;

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    onCopyLink(app);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-[#263149] bg-[#111a2b] p-5 transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#39486b]">
      <div>
        <div className="flex items-start gap-3.5">
          <button
            type="button"
            onClick={() => onSelect(app)}
            className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[14px] border border-white/10 bg-[#17233a] text-left cursor-pointer"
            aria-label={`View details for ${app.name}`}
          >
            {showImage ? (
              <img
                src={app.logo}
                alt={`${app.name} application icon`}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${gradient} font-display text-xl font-bold text-white`}
              >
                {initial}
              </div>
            )}
          </button>

          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onSelect(app)}
              className="block max-w-full truncate text-left font-display text-base font-bold text-[#f5f6fb] transition-colors hover:text-[#b9a8ff] cursor-pointer"
            >
              {app.name}
            </button>
            <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#8f9db5]">
              <span>{app.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">v{app.version}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{app.size}</span>
            </div>
          </div>
        </div>

        <p className="mt-3.5 line-clamp-2 min-h-[2.625rem] text-sm leading-relaxed text-[#a8b5cc]">
          {app.description || 'Android application available on Nox Store.'}
        </p>
      </div>

      <div className="mt-4 pt-3.5 border-t border-[#1e2a42]">
        <div className="flex items-center justify-between gap-2 text-xs text-[#9aa7bf]">
          <span className="font-mono tabular-nums">
            <strong className="font-semibold text-[#f5f6fb]">
              {Number(app.downloadCount || 0).toLocaleString()}
            </strong>{' '}
            downloads
          </span>
          <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums text-[#ffd269]">
            <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            {Number(app.ratingAvg || 0) > 0
              ? Number(app.ratingAvg).toFixed(1)
              : 'New'}
          </span>
        </div>

        <div className="mt-2.5 flex items-center gap-1" role="group" aria-label={`Rate ${app.name}`}>
          <span className="mr-1.5 text-xs text-[#8492ad]">Rate:</span>
          {[1, 2, 3, 4, 5].map((score) => {
            const active = Number(app.myRating || 0) >= score;
            return (
              <button
                key={score}
                type="button"
                onClick={() => onRate(app.id, score)}
                aria-label={`Rate ${app.name} ${score} stars`}
                className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors cursor-pointer ${
                  active
                    ? 'text-[#ffc94f]'
                    : 'text-[#4c5a75] hover:text-[#ffd269]/80'
                }`}
              >
                <Star
                  className={`h-4 w-4 ${active ? 'fill-current' : ''}`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex items-center gap-2">
          {app.url ? (
            <a
              href={app.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onDownload(app.id)}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#3a4766] bg-[#1c2740] px-4 py-2 text-sm font-semibold text-[#eef0ff] transition-colors duration-150 hover:border-[#895cff] hover:bg-[#895cff] hover:text-white whitespace-nowrap"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Download APK</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => onSelect(app)}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-xl border border-[#2c3852] bg-[#162035] px-4 py-2 text-sm font-medium text-[#95a3bb] transition-colors hover:border-[#3e4f73] hover:text-[#dbe2f2] whitespace-nowrap cursor-pointer"
            >
              Coming soon
            </button>
          )}

          <button
            type="button"
            onClick={handleCopy}
            aria-label={`Copy download link for ${app.name}`}
            title="Copy download link"
            className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-[#35415d] bg-[#1c2740] text-[#dbe2f2] transition-colors duration-150 hover:border-[#895cff] hover:bg-[#895cff] hover:text-white cursor-pointer"
          >
            {copied ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </article>
  );
};
