import { ShieldCheck, User, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { DotMatrixBackground } from '@/components/ui/modern-login-signup';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import type { AuthSession, UserRole } from '../types/auth';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLogin: (session: AuthSession) => void;
  onSwitchToRegister?: () => void;
}

const QUICK_USER_ACCOUNTS = [
  { label: 'Demo User', email: 'hacker@hacksphere.dev' },
  { label: 'Ananya (22CS201)', email: 'ananya@college.edu' },
  { label: 'Kiran (22CS202)', email: 'kiran@college.edu' },
  { label: 'Vikram (22EC203)', email: 'vikram@college.edu' },
  { label: 'Sneha (22IT204)', email: 'sneha@college.edu' },
  { label: 'Maya (Lead)', email: 'maya.lin@stanford.edu' },
];

const ROLE_OPTIONS: {
  role: UserRole;
  label: string;
  subtitle: string;
  demoEmail: string;
  demoName: string;
}[] = [
  {
    role: 'user',
    label: 'User',
    subtitle: 'Hacker portal',
    demoEmail: 'hacker@hacksphere.dev',
    demoName: 'Alex Rivera',
  },
  {
    role: 'admin',
    label: 'Admin',
    subtitle: 'Organizer panel',
    demoEmail: 'admin@hacksphere.dev',
    demoName: 'Event Organizer',
  },
];

function deriveNameFromEmail(email: string, role: UserRole): string {
  const localPart = email.split('@')[0]?.trim();
  if (!localPart) {
    return role === 'admin' ? 'Admin' : 'Hacker';
  }
  return localPart
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function LoginModal({
  isOpen,
  onClose,
  onLogin,
  onSwitchToRegister,
}: LoginModalProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('user');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSelectRole = (role: UserRole) => {
    setSelectedRole(role);
    setError('');
  };

  const handleUseDemo = () => {
    const preset = ROLE_OPTIONS.find((item) => item.role === selectedRole) ?? ROLE_OPTIONS[0];
    setEmail(preset.demoEmail);
    setPassword('demo1234');
    setError('');
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password.trim()) {
      setError('Please enter both an email and password.');
      return;
    }

    const preset = ROLE_OPTIONS.find((item) => item.role === selectedRole);
    const name =
      preset && trimmedEmail.toLowerCase() === preset.demoEmail
        ? preset.demoName
        : deriveNameFromEmail(trimmedEmail, selectedRole);

    onLogin({
      name,
      email: trimmedEmail,
      role: selectedRole,
    });
    setPassword('');
    setError('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black p-4 text-white"
    >
      <DotMatrixBackground />

      <div className="relative z-[2] flex w-full max-w-[400px] flex-col items-center rounded-xl border border-[#222] bg-[#121212] p-8 shadow-[0_10px_40px_rgba(0,0,0,0.8)]">
        <ThemeToggle compact className="absolute left-4 top-4" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close login modal"
          className="absolute right-4 top-4 rounded-md p-1.5 text-[#888] transition hover:bg-[#222] hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-[#333] bg-[#111] text-base font-bold text-white">
          HS
        </div>

        <h3 id="login-modal-title" className="text-[1.35rem] font-semibold tracking-tight text-white">
          Sign in to Account
        </h3>
        <p className="mt-1 text-center text-[0.85rem] text-[#888]">
          Select User or Admin role to continue.
        </p>

        <div className="mt-4 grid w-full grid-cols-2 gap-2.5" role="radiogroup" aria-label="Account role">
          {ROLE_OPTIONS.map((option) => {
            const active = selectedRole === option.role;
            const Icon = option.role === 'admin' ? ShieldCheck : User;
            return (
              <button
                key={option.role}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => handleSelectRole(option.role)}
                className={`flex flex-col items-start rounded-md border p-3 text-left transition cursor-pointer ${
                  active
                    ? 'border-[#ededed] bg-[#1a1a1a] text-white'
                    : 'border-[#333] bg-black text-[#888] hover:border-[#555] hover:text-white'
                }`}
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-md ${
                    active ? 'bg-[#ededed] text-black' : 'bg-[#1a1a1a] text-[#888]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="mt-2 text-xs font-semibold">{option.label}</span>
                <span className="mt-0.5 text-[11px] text-[#777]">{option.subtitle}</span>
              </button>
            );
          })}
        </div>

        <div className="my-3.5 h-px w-full bg-[#222]" />

        <form onSubmit={handleSubmit} className="flex w-full flex-col gap-3">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="login-email" className="text-xs font-medium text-[#aaa]">
                Email
              </label>
              <button
                type="button"
                onClick={handleUseDemo}
                className="text-xs font-medium text-white underline-offset-2 hover:underline cursor-pointer"
              >
                Use demo {selectedRole}
              </button>
            </div>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={selectedRole === 'admin' ? 'admin@hacksphere.dev' : 'hacker@hacksphere.dev'}
              className="w-full rounded-md border border-[#333] bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1 block text-xs font-medium text-[#aaa]">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password (demo1234)"
              className="w-full rounded-md border border-[#333] bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
            />
          </div>

          {selectedRole === 'user' && (
            <div>
              <p className="mb-1.5 text-[11px] font-medium text-[#777]">
                Quick sign-in as participant (to test invites/requests):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_USER_ACCOUNTS.map((acct) => (
                  <button
                    key={acct.email}
                    type="button"
                    onClick={() => {
                      setEmail(acct.email);
                      setPassword('demo1234');
                      setError('');
                    }}
                    className={`rounded border px-2 py-1 text-[11px] transition cursor-pointer ${
                      email === acct.email
                        ? 'border-[#ededed] bg-[#1a1a1a] text-white'
                        : 'border-[#333] bg-black text-[#aaa] hover:border-[#666] hover:text-white'
                    }`}
                  >
                    {acct.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && <p className="text-xs font-medium text-rose-400">{error}</p>}

          <button
            type="submit"
            className="mt-1 w-full rounded-md bg-[#ededed] py-2.5 text-sm font-medium text-black transition hover:bg-white cursor-pointer"
          >
            Continue as {selectedRole === 'admin' ? 'Admin' : 'User'}
          </button>
        </form>

        {onSwitchToRegister && (
          <div className="mt-5 text-sm text-[#888]">
            Don&apos;t have an account?{' '}
            <button
              type="button"
              onClick={onSwitchToRegister}
              className="font-medium text-white hover:underline cursor-pointer"
            >
              Sign Up
            </button>
          </div>
        )}

        <p className="mt-3 text-center text-xs leading-relaxed text-[#666]">
          By proceeding, you agree to HackSphere&apos;s{' '}
          <a href="#faq" onClick={onClose} className="text-[#888] hover:text-white">
            Event Rules
          </a>
          .
        </p>
      </div>
    </div>
  );
}
