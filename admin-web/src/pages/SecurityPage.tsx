import { useEffect, useState, type FormEvent } from 'react';
import { KeyRound, ShieldCheck, Smartphone } from 'lucide-react';
import { apiFetch } from '../services/api';

export function SecurityPage() {
  const [totpEnabled, setTotpEnabled] = useState(false);
  const [currentPasscode, setCurrentPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [passMsg, setPassMsg] = useState('');
  const [passErr, setPassErr] = useState('');

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [secret, setSecret] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [disablePasscode, setDisablePasscode] = useState('');
  const [twoFaMsg, setTwoFaMsg] = useState('');

  async function loadSecurity() {
    try {
      const res = await apiFetch<{ totpEnabled: boolean }>('/api/admin/security');
      setTotpEnabled(res.totpEnabled);
    } catch {
      // Ignore
    }
  }

  useEffect(() => {
    loadSecurity();
  }, []);

  async function handlePasscodeChange(e: FormEvent) {
    e.preventDefault();
    setPassMsg('');
    setPassErr('');
    try {
      const res = await apiFetch<{ message: string }>('/api/admin/security/passcode', {
        method: 'PUT',
        body: JSON.stringify({ currentPasscode, newPasscode }),
      });
      setCurrentPasscode('');
      setNewPasscode('');
      setPassMsg(res.message);
    } catch (err) {
      setPassErr(err instanceof Error ? err.message : 'Unable to update passcode');
    }
  }

  async function start2FASetup() {
    setTwoFaMsg('');
    const res = await apiFetch<{ secret: string; qrDataUrl: string }>(
      '/api/admin/security/2fa/setup',
      { method: 'POST' }
    );
    setSecret(res.secret);
    setQrDataUrl(res.qrDataUrl);
  }

  async function confirm2FA(e: FormEvent) {
    e.preventDefault();
    setTwoFaMsg('');
    try {
      await apiFetch('/api/admin/security/2fa/verify', {
        method: 'POST',
        body: JSON.stringify({ code: verifyCode }),
      });
      setQrDataUrl('');
      setSecret('');
      setVerifyCode('');
      setTotpEnabled(true);
      setTwoFaMsg('TOTP 2FA is now active for Command Console logins.');
    } catch (err) {
      setTwoFaMsg(err instanceof Error ? err.message : 'Invalid code');
    }
  }

  async function disable2FA(e: FormEvent) {
    e.preventDefault();
    setTwoFaMsg('');
    try {
      await apiFetch('/api/admin/security/2fa/disable', {
        method: 'POST',
        body: JSON.stringify({ passcode: disablePasscode }),
      });
      setDisablePasscode('');
      setTotpEnabled(false);
      setTwoFaMsg('TOTP 2FA disabled.');
    } catch (err) {
      setTwoFaMsg(err instanceof Error ? err.message : 'Failed to disable 2FA');
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-amber-400" />
          <h2 className="text-base font-bold text-white">Rotate Single Command Passcode</h2>
        </div>
        <p className="text-xs text-slate-400">
          Update the master passcode used to unlock the SafeGuard Web Admin Console.
        </p>

        <form onSubmit={handlePasscodeChange} className="space-y-3">
          <input
            type="password"
            required
            placeholder="Current Command Passcode"
            value={currentPasscode}
            onChange={(e) => setCurrentPasscode(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="New Passcode (min 8 characters)"
            value={newPasscode}
            onChange={(e) => setNewPasscode(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          />
          {passMsg && <p className="text-xs text-emerald-400">{passMsg}</p>}
          {passErr && <p className="text-xs text-red-400">{passErr}</p>}
          <button className="rounded-lg bg-amber-500 hover:bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950">
            Update Command Passcode
          </button>
        </form>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-emerald-400" />
            <h2 className="text-base font-bold text-white">Free TOTP 2FA (Authenticator App)</h2>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
              totpEnabled
                ? 'bg-emerald-500/20 text-emerald-400'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            {totpEnabled ? 'ENABLED' : 'OPTIONAL / OFF'}
          </span>
        </div>

        <p className="text-xs text-slate-400">
          Scan with Google Authenticator or Authy to require a 6-digit code in addition to your
          Command Passcode (zero SMS cost).
        </p>

        {!totpEnabled && !qrDataUrl && (
          <button
            onClick={start2FASetup}
            className="flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white"
          >
            <ShieldCheck className="w-4 h-4" />
            Generate Authenticator QR Code
          </button>
        )}

        {qrDataUrl && (
          <form onSubmit={confirm2FA} className="space-y-3 bg-slate-950 p-4 rounded-xl border border-slate-800">
            <img src={qrDataUrl} alt="2FA QR Code" className="w-40 h-40 rounded-lg bg-white p-1" />
            <p className="text-[11px] text-slate-400">
              Manual Key: <span className="text-amber-300 font-mono">{secret}</span>
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                required
                placeholder="Enter 6-digit code"
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value)}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white"
              />
              <button className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white">
                Activate 2FA
              </button>
            </div>
          </form>
        )}

        {totpEnabled && (
          <form onSubmit={disable2FA} className="space-y-2">
            <input
              type="password"
              required
              placeholder="Enter Command Passcode to disable 2FA"
              value={disablePasscode}
              onChange={(e) => setDisablePasscode(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            />
            <button className="rounded-lg bg-red-600/80 hover:bg-red-500 px-3 py-1.5 text-xs font-semibold text-white">
              Disable 2FA
            </button>
          </form>
        )}

        {twoFaMsg && <p className="text-xs text-amber-300">{twoFaMsg}</p>}
      </div>
    </div>
  );
}
