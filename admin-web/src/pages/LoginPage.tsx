import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldAlert, Smartphone } from 'lucide-react';
import { apiFetch, setTokens } from '../services/api';

interface LoginPageProps {
  onLoginSuccess: () => void;
}

export function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const [passcode, setPasscode] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [needs2FA, setNeeds2FA] = useState(false);
  const [showPasscode, setShowPasscode] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{
        requires2FA?: boolean;
        token?: string;
        refreshToken?: string;
      }>('/api/auth/admin-login', {
        method: 'POST',
        body: JSON.stringify({
          passcode,
          ...(needs2FA ? { totpCode: totpCode.trim() } : {}),
        }),
      });

      if (res.requires2FA) {
        setNeeds2FA(true);
        return;
      }
      if (!res.token) {
        throw new Error('Authentication did not return a session token.');
      }
      setTokens(res.token, res.refreshToken);
      onLoginSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/95 p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 rounded-xl bg-red-500/15 text-red-400 border border-red-500/30">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">SafeGuard Command</h1>
            <p className="text-xs text-slate-400">Protected Safety Operations Console</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
              Command Passcode
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
              <input
                type={showPasscode ? 'text' : 'password'}
                required
                autoFocus
                placeholder="Enter single command passcode"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-10 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
              <button
                type="button"
                aria-label="Toggle passcode visibility"
                onClick={() => setShowPasscode((v) => !v)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
              >
                {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {needs2FA && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-amber-300 mb-1.5">
                Authenticator 2FA Code
              </label>
              <div className="relative">
                <Smartphone className="w-4 h-4 text-amber-400 absolute left-3 top-3" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  autoFocus
                  placeholder="6-digit code from Authenticator"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  className="w-full rounded-xl border border-amber-500/50 bg-slate-950 pl-9 pr-3 py-2.5 text-sm tracking-widest text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-red-500/15 border border-red-500/30 px-3 py-2.5 text-xs text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-3 text-sm transition disabled:opacity-50"
          >
            <Lock className="w-4 h-4" />
            {loading
              ? 'Verifying...'
              : needs2FA
              ? 'Verify 2FA & Enter Console'
              : 'Unlock Command Console'}
          </button>
        </form>

        <p className="mt-5 text-[11px] text-slate-500 text-center">
          Protected by bcrypt hashing, brute-force lockout, and optional TOTP 2FA.
        </p>
      </div>
    </div>
  );
}
