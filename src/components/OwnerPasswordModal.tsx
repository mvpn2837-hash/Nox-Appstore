import React, {useEffect, useRef, useState} from 'react';
import {Lock, X} from 'lucide-react';
import {OWNER_PASSWORD_SHA256} from '../types/app';
import {sha256Hex} from '../utils/storeUtils';

interface OwnerPasswordModalProps {
  open: boolean;
  onClose: () => void;
  onUnlock: () => void;
}

export const OwnerPasswordModal: React.FC<OwnerPasswordModalProps> = ({
  open,
  onClose,
  onUnlock,
}) => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setPassword('');
      setError('');
      const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setChecking(true);
    try {
      const hash = await sha256Hex(password);
      if (hash === OWNER_PASSWORD_SHA256) {
        setPassword('');
        onUnlock();
      } else {
        setError('Password မှားနေပါတယ်။ ပြန်စစ်ပြီး ထည့်ပါ။');
        inputRef.current?.select();
      }
    } catch {
      setError('Password စစ်ဆေးမရပါ။ HTTPS ဖြင့်ဖွင့်ကြည့်ပါ။');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#02060f]/82 p-5 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-access-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-[360px] rounded-2xl border border-[#3a3260] bg-[#111a2b] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#895cff]/15 text-[#b9a8ff]">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </div>
            <h2
              id="owner-access-title"
              className="font-display text-lg font-bold text-[#f5f6fb]"
            >
              Owner Access
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close password prompt"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8f9db5] transition-colors hover:bg-[#1a253b] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-[#9aa7bf]">
          Upload panel ကိုဖွင့်ရန် Password ထည့်ပါ။
        </p>

        <input
          ref={inputRef}
          type="password"
          inputMode="numeric"
          autoComplete="off"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter password"
          aria-label="Owner password"
          className="mt-4 w-full min-h-[46px] rounded-xl border border-[#35415d] bg-[#0c1424] px-4 text-center font-mono text-base tracking-[0.28em] text-white placeholder:tracking-normal placeholder:text-[#66748f] focus:border-[#895cff] focus:outline-none"
        />

        <div className="mt-4 flex gap-2.5">
          <button
            type="submit"
            disabled={checking}
            className="min-h-[44px] flex-1 rounded-xl bg-[#895cff] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#7748f5] disabled:opacity-60 cursor-pointer"
          >
            {checking ? 'Checking…' : 'Unlock'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-xl border border-[#35415d] bg-[#1c2740] px-4 text-sm font-medium text-[#dbe2f2] transition-colors hover:bg-[#253352] cursor-pointer"
          >
            Cancel
          </button>
        </div>

        <div
          aria-live="polite"
          className="mt-3 min-h-[18px] text-center text-xs text-[#ff9bad]"
        >
          {error}
        </div>
      </form>
    </div>
  );
};
