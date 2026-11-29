import { useState } from 'react';
import { ArrowRight, EyeOff, Lock, UserCheck } from 'lucide-react';
import {
  APP_LOGO,
  FOUNDER_EMAIL,
  getAccounts,
  getBrandName,
  registerOrSignIn,
  setUserPasscode,
  switchActiveAccount,
  verifyUserPasscode,
  type AuthUser,
} from '@/store';
import { Avatar } from '@/components/Avatar';
import { VerifiedBadge } from '@/components/VerifiedBadge';
import { PWAInstallButton } from '@/components/PWAInstallButton';

interface LoginViewProps {
  onSuccess: (user: AuthUser) => void;
}

export function LoginView({ onSuccess }: LoginViewProps) {
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('');
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [promptAccount, setPromptAccount] = useState<AuthUser | null>(null);
  const [promptPasscode, setPromptPasscode] = useState('');
  const [promptError, setPromptError] = useState('');

  const brandName = getBrandName();

  // Never list @synq.official on the public login picker
  const existingAccounts = getAccounts().filter((a) => !a.isOfficial);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !handle.trim()) {
      setError('Enter a display name and @handle to continue.');
      return;
    }

    const normHandle = handle.trim().startsWith('@')
      ? handle.trim().toLowerCase()
      : `@${handle.trim().toLowerCase().replace(/[^a-z0-9._]/g, '') || 'user'}`;
    const cleanEmail = email.trim().toLowerCase();

    const matchedExisting = existingAccounts.find(
      (a) =>
        (cleanEmail === FOUNDER_EMAIL && a.email.toLowerCase() === FOUNDER_EMAIL) ||
        a.handle.toLowerCase() === normHandle ||
        (cleanEmail && a.email.toLowerCase() === cleanEmail)
    );

    if (matchedExisting?.security?.passcodeHash) {
      if (!passcode.trim()) {
        setError('Esta conta possui senha ativa. Informe o Passcode.');
        return;
      }
      const check = await verifyUserPasscode(matchedExisting.id, passcode);
      if (!check.ok) {
        setError(
          check.remainingSec
            ? `Conta bloqueada por ${check.remainingSec}s após várias tentativas.`
            : 'Passcode incorreto para esta conta.'
        );
        return;
      }
    }

    try {
      let user = registerOrSignIn({
        name: name.trim(),
        handle: handle.trim(),
        email: email.trim(),
        method: 'Account',
      });
      if (!matchedExisting && passcode.trim()) {
        user = (await setUserPasscode(user.id, passcode.trim())) ?? user;
      }
      onSuccess(user);
    } catch {
      setError('That handle is reserved.');
    }
  };

  const enterWithGhostId = () => {
    const code = Math.random().toString(36).slice(2, 6);
    const ghost = registerOrSignIn({
      name: `Ghost ${code.toUpperCase()}`,
      handle: `@ghost_${code}`,
      email: '',
      isGhost: true,
      method: 'Ghost ID',
    });
    onSuccess(ghost);
  };

  const handleDeviceAccountSelect = (acct: AuthUser) => {
    if (acct.security?.passcodeHash) {
      setPromptAccount(acct);
      setPromptPasscode('');
      setPromptError('');
      return;
    }
    const switched = switchActiveAccount(acct.id, 'Account');
    if (switched) onSuccess(switched);
  };

  const submitPromptPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptAccount) return;
    setPromptError('');
    const check = await verifyUserPasscode(promptAccount.id, promptPasscode);
    if (!check.ok) {
      setPromptError(
        check.remainingSec
          ? `Bloqueado por ${check.remainingSec}s.`
          : 'Passcode incorreto.'
      );
      return;
    }
    const switched = switchActiveAccount(promptAccount.id, 'Account');
    setPromptAccount(null);
    if (switched) onSuccess(switched);
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-between bg-[#0B0B0D] px-6 py-8 text-text">
      <div>
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 overflow-hidden rounded-2xl bg-black hairline shadow-lg">
              <img
                src={APP_LOGO}
                alt={`${brandName} logo`}
                className="h-full w-full object-cover"
              />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-white">{brandName}</span>
            </div>
          </div>
          <PWAInstallButton compact />
        </div>

        <h1 className="text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
          Sign in to {brandName}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-text-2">
          Create an account or sign in with your Ghost Anonymous ID.
        </p>

        {existingAccounts.length > 0 && (
          <div className="mt-5 space-y-2">
            <div className="text-xs font-medium text-text-2">Accounts on this device</div>
            <div className="space-y-2">
              {existingAccounts.map((acct) => (
                <div
                  key={acct.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleDeviceAccountSelect(acct)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleDeviceAccountSelect(acct);
                    }
                  }}
                  className="flex w-full cursor-pointer items-center justify-between rounded-2xl bg-surface-1 px-3.5 py-2.5 text-left hairline transition hover:bg-surface-2"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={acct.name} src={acct.avatar} size={36} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-white">
                          {acct.name}
                        </span>
                        <VerifiedBadge
                          tier={acct.badgeTier}
                          verified={acct.verified}
                          isOfficial={acct.isOfficial}
                          size={14}
                          holderHandle={acct.handle}
                        />
                        {acct.security?.passcodeHash && (
                          <Lock size={11} className="shrink-0 text-up" />
                        )}
                      </div>
                      <div className="truncate text-xs text-text-3">
                        {acct.handle} {acct.suspended ? '· Suspended' : ''}
                      </div>
                    </div>
                  </div>
                  <UserCheck size={16} className="shrink-0 text-text-2" />
                </div>
              ))}
            </div>

            {promptAccount && (
              <form
                onSubmit={submitPromptPasscode}
                className="space-y-2 rounded-2xl bg-surface-2 p-3.5 hairline"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">
                    Senha para {promptAccount.handle}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPromptAccount(null)}
                    className="text-text-3 hover:text-white"
                  >
                    Cancelar
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="password"
                    autoFocus
                    value={promptPasscode}
                    onChange={(e) => setPromptPasscode(e.target.value)}
                    placeholder="Digite o passcode…"
                    className="flex-1 rounded-xl bg-surface-3 px-3 py-2 text-xs text-white outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-black"
                  >
                    Entrar
                  </button>
                </div>
                {promptError && <p className="text-[11px] text-down">{promptError}</p>}
              </form>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-text-2">Display Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="w-full rounded-xl bg-surface-1 px-4 py-3 text-sm text-text hairline outline-none focus:border-white/25"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-text-2">Handle</label>
            <input
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="@handle"
              className="w-full rounded-xl bg-surface-1 px-4 py-3 text-sm text-text hairline outline-none focus:border-white/25"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-text-2">Email (optional)</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              className="w-full rounded-xl bg-surface-1 px-4 py-3 text-sm text-text hairline outline-none focus:border-white/25"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-text-2">Passcode</label>
            <div className="flex items-center gap-2 rounded-xl bg-surface-1 px-4 py-3 hairline focus-within:border-white/25">
              <Lock size={15} className="text-text-3" />
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-transparent text-sm text-text outline-none"
              />
            </div>
          </div>

          {error && <p className="text-xs text-down">{error}</p>}

          <button
            type="submit"
            className="mt-2 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-white py-3 text-sm font-semibold text-black transition active:scale-[0.99]"
          >
            Create / Sign In
            <ArrowRight size={16} />
          </button>
        </form>
      </div>

      <div className="space-y-2.5 pt-6">
        <button
          type="button"
          onClick={enterWithGhostId}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-surface-2 py-2.5 text-xs font-semibold text-white hairline transition hover:bg-surface-3"
        >
          <EyeOff size={14} className="text-up" />
          Ghost Anonymous ID Login
        </button>
      </div>
    </div>
  );
}
