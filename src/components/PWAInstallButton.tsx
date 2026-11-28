import React, {useState} from 'react';
import {Download, Share, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'section';
  onToast?: (message: string) => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
  onToast,
}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    if (variant === 'section') {
      return (
        <span className="inline-flex items-center gap-2 text-sm font-medium text-[#b9a8ff]">
          <Smartphone className="h-4 w-4" aria-hidden="true" />
          Installed on this device
        </span>
      );
    }
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted && onToast) {
        onToast('Nox Store installed as an app!');
      }
      return;
    }
    setShowGuideModal(true);
  };

  const buttonClass =
    variant === 'header'
      ? 'inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#895cff] px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#7748f5] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#895cff] px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#7748f5] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{isIOS ? 'Install on iOS' : 'Install App'}</span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuideModal(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-[#263149] bg-[#111a2b] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3
                  id="pwa-guide-title"
                  className="text-lg font-bold text-[#f5f6fb]"
                >
                  {isIOS ? 'Install on iPhone / iPad' : 'Install Nox Store App'}
                </h3>
                <p className="mt-1 text-xs text-[#9aa7bf]">
                  Website ကို ဖုန်း / ကွန်ပျူတာ App အဖြစ် တိုက်ရိုက် Install တင်နည်း
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Close install instructions"
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#263149] bg-[#172236] text-[#9aa7bf] transition-colors hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-5 space-y-3 text-sm text-[#dbe2f2]">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 font-mono text-xs font-semibold text-[#b9a8ff]">
                    01.
                  </span>
                  <span>
                    Open your live Netlify link in <strong>Safari</strong> and tap
                    the <Share className="mx-1 inline h-4 w-4 text-[#b9a8ff]" />{' '}
                    <strong>Share</strong> button.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 font-mono text-xs font-semibold text-[#b9a8ff]">
                    02.
                  </span>
                  <span>
                    Scroll down and choose <strong>Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 font-mono text-xs font-semibold text-[#b9a8ff]">
                    03.
                  </span>
                  <span>
                    Tap <strong>Add</strong> — Nox Store will launch full-screen
                    like a native app.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-5 space-y-3 text-sm text-[#dbe2f2]">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 font-mono text-xs font-semibold text-[#b9a8ff]">
                    01.
                  </span>
                  <span>
                    Open your deployed <strong>Netlify HTTPS link</strong> in
                    Chrome, Edge, or Brave.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 font-mono text-xs font-semibold text-[#b9a8ff]">
                    02.
                  </span>
                  <span>
                    Click this <strong>Install App</strong> button or open the
                    browser menu (<strong>⋮</strong>) and tap{' '}
                    <strong>Install app / Add to Home screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 font-mono text-xs font-semibold text-[#b9a8ff]">
                    03.
                  </span>
                  <span>
                    Nox Store installs with offline caching, home screen icon,
                    and standalone full-screen mode.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="mt-6 w-full min-h-[44px] rounded-xl border border-[#35415d] bg-[#1a253b] text-sm font-semibold text-[#f5f6fb] transition-colors hover:bg-[#23314d] cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
