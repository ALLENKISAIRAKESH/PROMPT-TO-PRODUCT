import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { DotMatrixBackground } from '@/components/ui/modern-login-signup';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAvatar } from '@/context/AvatarContext';
import { getAvatarsByGender } from '@/data/avatars';
import { EVENT_INFO } from '../data/hackathonData';
import type { RegistrationPayload, UserGender } from '../types/auth';

interface RegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitApplication: (data: RegistrationPayload) => void;
  onSwitchToLogin?: () => void;
}

export function RegisterModal({
  isOpen,
  onClose,
  onSubmitApplication,
  onSwitchToLogin,
}: RegisterModalProps) {
  const { setUserAvatar } = useAvatar();
  const [name, setName] = useState('');
  const [gender, setGender] = useState<UserGender>('male');
  const [selectedAvatarId, setSelectedAvatarId] = useState<string>(
    () => getAvatarsByGender('male')[0].id,
  );
  const [rollNo, setRollNo] = useState('');
  const [branch, setBranch] = useState('');
  const [section, setSection] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (!isOpen) return null;

  const handleGenderChange = (nextGender: UserGender) => {
    setGender(nextGender);
    const matchingPool = getAvatarsByGender(nextGender);
    if (!matchingPool.some((p) => p.id === selectedAvatarId)) {
      setSelectedAvatarId(matchingPool[0].id);
    }
  };

  const handleResetAndClose = () => {
    setName('');
    setGender('male');
    setSelectedAvatarId(getAvatarsByGender('male')[0].id);
    setRollNo('');
    setBranch('');
    setSection('');
    setMobileNumber('');
    setEmail('');
    setPassword('');
    onClose();
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (
      !name.trim() ||
      !rollNo.trim() ||
      !branch.trim() ||
      !section.trim() ||
      !mobileNumber.trim() ||
      !email.trim() ||
      password.length < 6
    ) {
      return;
    }

    const trimmedEmail = email.trim();
    setUserAvatar(trimmedEmail, selectedAvatarId);

    onSubmitApplication({
      name: name.trim(),
      gender,
      avatarId: selectedAvatarId,
      rollNo: rollNo.trim(),
      branch: branch.trim(),
      section: section.trim(),
      mobileNumber: mobileNumber.trim(),
      email: trimmedEmail,
      password,
    });
    handleResetAndClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black p-3 text-white sm:p-4"
    >
      <DotMatrixBackground />

      <div className="relative z-[2] flex max-h-[calc(100vh-1.5rem)] w-full max-w-[460px] flex-col items-center overflow-y-auto rounded-xl border border-[#222] bg-[#121212] p-5 shadow-[0_10px_40px_rgba(0,0,0,0.8)] sm:p-6">
        <ThemeToggle compact className="absolute left-3.5 top-3.5" />
        <button
          type="button"
          onClick={handleResetAndClose}
          aria-label="Close registration modal"
          className="absolute right-3.5 top-3.5 rounded-md p-1.5 text-[#888] transition hover:bg-[#222] hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-full border border-[#333] bg-[#111] text-xs font-bold text-white">
          HS
        </div>

        <h3 id="register-modal-title" className="text-lg font-semibold tracking-tight text-white">
          Sign up for {EVENT_INFO.name}
        </h3>
        <p className="mt-0.5 text-center text-xs text-[#888]">
          Register to continue to your User Dashboard.
        </p>

        <div className="my-3 h-px w-full bg-[#222]" />

        <form onSubmit={handleSubmit} className="flex w-full flex-col gap-2.5">
          <div>
            <span className="mb-1 block text-xs font-medium text-[#aaa]">Gender</span>
            <div className="grid grid-cols-2 gap-2">
              {(['male', 'female'] as const).map((g) => {
                const checked = gender === g;
                return (
                  <label
                    key={g}
                    className={`flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium capitalize transition cursor-pointer sm:text-sm ${
                      checked
                        ? 'border-emerald-400 bg-emerald-500/15 text-white'
                        : 'border-[#333] bg-black text-[#aaa] hover:border-[#666]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="modal-reg-gender"
                      value={g}
                      checked={checked}
                      onChange={() => handleGenderChange(g)}
                      className="accent-emerald-500"
                    />
                    <span>{g}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label htmlFor="modal-name" className="mb-1 block text-xs font-medium text-[#aaa]">
                Name
              </label>
              <input
                id="modal-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
                className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="modal-roll" className="mb-1 block text-xs font-medium text-[#aaa]">
                Roll No
              </label>
              <input
                id="modal-roll"
                type="text"
                required
                value={rollNo}
                onChange={(e) => setRollNo(e.target.value)}
                placeholder="e.g. 22CS101"
                className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label htmlFor="modal-branch" className="mb-1 block text-xs font-medium text-[#aaa]">
                Branch
              </label>
              <input
                id="modal-branch"
                type="text"
                required
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="e.g. CSE"
                className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="modal-sec" className="mb-1 block text-xs font-medium text-[#aaa]">
                Sec
              </label>
              <input
                id="modal-sec"
                type="text"
                required
                value={section}
                onChange={(e) => setSection(e.target.value)}
                placeholder="e.g. A"
                className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label htmlFor="modal-mobile" className="mb-1 block text-xs font-medium text-[#aaa]">
                Mobile Number
              </label>
              <input
                id="modal-mobile"
                type="tel"
                required
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="e.g. 9876543210"
                className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="modal-email" className="mb-1 block text-xs font-medium text-[#aaa]">
                Email
              </label>
              <input
                id="modal-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@work-email.com"
                className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="modal-reg-password" className="mb-1 block text-xs font-medium text-[#aaa]">
              Password
            </label>
            <input
              id="modal-reg-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a password (min 6 chars)"
              className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="mt-1 w-full rounded-md bg-[#ededed] py-2 text-sm font-medium text-black transition hover:bg-white cursor-pointer"
          >
            Submit &amp; Go to User Dashboard
          </button>
        </form>

        {onSwitchToLogin && (
          <div className="mt-3 text-xs text-[#888]">
            Already have an account?{' '}
            <button
              type="button"
              onClick={onSwitchToLogin}
              className="font-medium text-white hover:underline cursor-pointer"
            >
              Sign In
            </button>
          </div>
        )}

        <p className="mt-2 text-center text-[11px] leading-relaxed text-[#666]">
          By proceeding, you agree to HackSphere&apos;s{' '}
          <a href="#faq" onClick={handleResetAndClose} className="text-[#888] hover:text-white">
            Event Rules
          </a>
          .
        </p>
      </div>
    </div>
  );
}
