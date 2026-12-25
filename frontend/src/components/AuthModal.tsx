import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { DotMatrixBackground } from '@/components/ui/modern-login-signup';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAvatar } from '@/context/AvatarContext';
import { getAvatarsByGender } from '@/data/avatars';
import { EVENT_INFO } from '../data/hackathonData';
import { isSupabaseConfigured } from '../lib/supabase';
import { participantAuthService } from '../services/participantAuthService';
import { authenticateWinnerTeamLogin } from '../services/winnersPortalService';
import { findMemberConflict } from '../utils/teamAccess';
import { useToast } from './ui/toast';
import type {
  AuthSession,
  RegistrationPayload,
  TeamDetails,
  UserGender,
  UserRole,
} from '../types/auth';

export type AuthModalMode = 'login' | 'register';

interface AuthModalProps {
  mode: AuthModalMode | null;
  teams: TeamDetails[];
  registrationClosed?: boolean;
  onChangeMode: (nextMode: AuthModalMode) => void;
  onClose: () => void;
  onLogin: (session: AuthSession, profile?: RegistrationPayload, winnerTeam?: TeamDetails) => void;
  onSubmitApplication: (data: RegistrationPayload) => void;
}

const ADMIN_EMAIL = 'admin@hacksphere.dev';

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

const flipVariants = {
  enter: (direction: number) => ({
    rotateY: direction === 0 ? 0 : direction > 0 ? -90 : 90,
    scale: direction === 0 ? 0.96 : 0.98,
    opacity: direction === 0 ? 0 : 0.7,
  }),
  center: {
    rotateY: 0,
    scale: 1,
    opacity: 1,
  },
  exit: (direction: number) => ({
    rotateY: direction >= 0 ? 90 : -90,
    scale: 0.98,
    opacity: 0.7,
  }),
};

export function AuthModal({
  mode,
  teams,
  registrationClosed = false,
  onChangeMode,
  onClose,
  onLogin,
  onSubmitApplication,
}: AuthModalProps) {
  const { setUserAvatar } = useAvatar();
  const { toast } = useToast();
  const prevModeRef = useRef<AuthModalMode | null>(null);
  const [flipDirection, setFlipDirection] = useState(0);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // Register state
  const [regName, setRegName] = useState('');
  const [gender, setGender] = useState<UserGender>('male');
  const [selectedAvatarId, setSelectedAvatarId] = useState<string>(
    () => getAvatarsByGender('male')[0].id,
  );
  const [rollNo, setRollNo] = useState('');
  const [branch, setBranch] = useState('');
  const [section, setSection] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regError, setRegError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!mode) {
      prevModeRef.current = null;
      setFlipDirection(0);
    } else if (prevModeRef.current && prevModeRef.current !== mode) {
      setFlipDirection(mode === 'register' ? 1 : -1);
      prevModeRef.current = mode;
    } else {
      prevModeRef.current = mode;
    }
  }, [mode]);

  if (!mode) return null;

  const handleCloseAll = () => {
    setLoginPassword('');
    setLoginError('');
    setRegName('');
    setGender('male');
    setSelectedAvatarId(getAvatarsByGender('male')[0].id);
    setRollNo('');
    setBranch('');
    setSection('');
    setMobileNumber('');
    setRegEmail('');
    setRegPassword('');
    setRegError('');
    onClose();
  };

  const handleFlipTo = (nextMode: AuthModalMode) => {
    if (nextMode === 'register' && registrationClosed) {
      toast({
        title: 'Registrations Closed',
        description: 'New registrations are closed. Existing Team Leaders can sign in.',
        type: 'warning',
      });
      return;
    }
    setFlipDirection(nextMode === 'register' ? 1 : -1);
    onChangeMode(nextMode);
  };

  const handleLoginSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;
    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail || !loginPassword.trim()) {
      setLoginError('Please enter both an email and password.');
      return;
    }

    setLoginError('');
    setIsSubmitting(true);
    try {
      const winnerMatch = await authenticateWinnerTeamLogin(trimmedEmail, loginPassword);
      if (winnerMatch) {
        const leadMember =
          winnerMatch.members.find((m) => m.role === 'Team Lead') ?? winnerMatch.members[0];
        const loginEmail =
          winnerMatch.loginCredentials?.loginId?.trim() ||
          leadMember?.email ||
          trimmedEmail;
        const winnerSession: AuthSession = {
          name: leadMember?.name || winnerMatch.teamName,
          email: loginEmail,
          role: 'user',
          isWinnerCloudSession: true,
        };
        const winnerProfile: RegistrationPayload = {
          name: leadMember?.name || winnerMatch.teamName,
          email: loginEmail,
          rollNo: leadMember?.rollNo || winnerMatch.teamCode,
          branch: leadMember?.branch || '',
          section: leadMember?.section || '',
          mobileNumber: leadMember?.phone || '',
          gender: 'male',
        };
        const winnerTeam: TeamDetails = {
          teamName: winnerMatch.teamName,
          teamCode: winnerMatch.teamCode,
          leadEmail: loginEmail,
          isFormed: true,
          members: winnerMatch.members.map((m, idx) => ({
            id: `win-mem-${winnerMatch.teamCode}-${idx}`,
            name: m.name,
            email: m.email,
            mobileNumber: m.phone,
            rollNo: m.rollNo,
            branchSection: [m.branch, m.section ? `Sec ${m.section}` : '']
              .filter(Boolean)
              .join(' - '),
            role: m.role,
          })),
        };
        onLogin(winnerSession, winnerProfile, winnerTeam);
        handleCloseAll();
        return;
      }

      if (!isSupabaseConfigured) {
        const role: UserRole = trimmedEmail.toLowerCase() === ADMIN_EMAIL ? 'admin' : 'user';
        if (role !== 'admin') {
          const conflict = findMemberConflict(teams, trimmedEmail);
          if (conflict) {
            setLoginError(
              `Access denied: Only Team Leaders can access the dashboard. ${conflict.memberName} is registered as a Team Member in ${conflict.team.teamName}.`,
            );
            return;
          }
        }

        const name =
          role === 'admin'
            ? 'Event Organizer'
            : deriveNameFromEmail(trimmedEmail, role);

        onLogin({
          name,
          email: trimmedEmail,
          role,
        });
        handleCloseAll();
        return;
      }

      const result = await participantAuthService.signInTeamLeader(trimmedEmail, loginPassword);
      onLogin(result.session, result.application);
      handleCloseAll();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGenderChange = (nextGender: UserGender) => {
    setGender(nextGender);
    const matchingPool = getAvatarsByGender(nextGender);
    if (!matchingPool.some((p) => p.id === selectedAvatarId)) {
      setSelectedAvatarId(matchingPool[0].id);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (registrationClosed) {
      setRegError('Registrations have been closed by the organizers.');
      return;
    }
    if (
      !regName.trim() ||
      !rollNo.trim() ||
      !branch.trim() ||
      !section.trim() ||
      !mobileNumber.trim() ||
      !regEmail.trim() ||
      !regPassword.trim()
    ) {
      return;
    }

    if (regPassword.length < 6) {
      setRegError('Password must be at least 6 characters.');
      return;
    }

    const trimmedEmail = regEmail.trim();
    if (!isSupabaseConfigured) {
      const conflict = findMemberConflict(teams, trimmedEmail, rollNo.trim());
      if (conflict) {
        setRegError(
          `Access denied: ${conflict.memberName} is already a Team Member in ${conflict.team.teamName}. Only Team Leaders can register and access the dashboard.`,
        );
        return;
      }
    }

    setRegError('');
    setIsSubmitting(true);
    try {
      const payload: RegistrationPayload = {
        name: regName.trim(),
        gender,
        avatarId: selectedAvatarId,
        rollNo: rollNo.trim(),
        branch: branch.trim(),
        section: section.trim(),
        mobileNumber: mobileNumber.trim(),
        email: trimmedEmail,
        password: regPassword,
      };
      const result = await participantAuthService.signUpTeamLeader(payload);
      setUserAvatar(result.application.email, result.application.avatarId ?? selectedAvatarId);
      onSubmitApplication(result.application);
      handleCloseAll();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to register right now.';
      setRegError(msg);
      if (/already in use|already registered/i.test(msg)) {
        toast({
          title: 'Already in Use',
          description: msg,
          type: 'error',
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={mode === 'login' ? 'login-modal-title' : 'register-modal-title'}
      className="fixed inset-0 z-50 overflow-hidden bg-black text-white"
    >
      <DotMatrixBackground />

      <div
        className="relative z-[2] flex h-full w-full items-center justify-center overflow-y-auto p-3 sm:p-4"
        style={{ perspective: '1200px' }}
      >
      <AnimatePresence mode="wait" custom={flipDirection}>
        {mode === 'login' ? (
          <motion.div
            key="login"
            custom={flipDirection}
            variants={flipVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex max-h-[calc(100vh-1.5rem)] w-full max-w-[400px] flex-col items-center overflow-y-auto rounded-xl border border-[#222] bg-[#121212] p-6 shadow-[0_10px_40px_rgba(0,0,0,0.8)] sm:p-7"
          >
            <ThemeToggle compact className="absolute left-3.5 top-3.5" />
            <button
              type="button"
              onClick={handleCloseAll}
              aria-label="Close login modal"
              className="absolute right-3.5 top-3.5 rounded-md p-1.5 text-[#888] transition hover:bg-[#222] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <img
              src="/ptp-logo.jpg"
              alt={EVENT_INFO.name}
              className="mb-2.5 h-10 w-10 rounded-full border border-[#333] object-cover"
            />

            <h3 id="login-modal-title" className="text-xl font-semibold tracking-tight text-white">
              Team Leader Sign In
            </h3>
            <p className="mt-0.5 text-center text-xs text-[#888]">
              Only Team Leaders can access the {EVENT_INFO.name} dashboard. Team members are managed by their leader.
            </p>

            <div className="my-3.5 h-px w-full bg-[#222]" />

            <form onSubmit={handleLoginSubmit} className="flex w-full flex-col gap-2.5">
              <div>
                <label htmlFor="login-email" className="mb-1 block text-xs font-medium text-[#aaa]">
                  Email / Winner Login ID
                </label>
                <input
                  id="login-email"
                  type="text"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="Enter email or Winner Login ID (e.g. HS-7811)"
                  className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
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
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
                />
              </div>

              {loginError && <p className="text-xs font-medium text-rose-400">{loginError}</p>}

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-1 w-full rounded-md bg-[#ededed] py-2 text-sm font-medium text-black transition hover:bg-white disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? 'Signing In...' : 'Sign In'}
              </button>
            </form>

            <div className="mt-3.5 text-xs text-[#888]">
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => handleFlipTo('register')}
                className="font-medium text-white hover:underline cursor-pointer"
              >
                Sign Up
              </button>
            </div>

            <p className="mt-2 text-center text-[11px] leading-relaxed text-[#666]">
              By proceeding, you agree to {EVENT_INFO.name}&apos;s Event Rules.
            </p>
          </motion.div>
        ) : (
          <motion.div
            key="register"
            custom={flipDirection}
            variants={flipVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex max-h-[calc(100vh-1.5rem)] w-full max-w-[460px] flex-col items-center overflow-y-auto rounded-xl border border-[#222] bg-[#121212] p-5 shadow-[0_10px_40px_rgba(0,0,0,0.8)] sm:p-6"
          >
            <ThemeToggle compact className="absolute left-3.5 top-3.5" />
            <button
              type="button"
              onClick={handleCloseAll}
              aria-label="Close registration modal"
              className="absolute right-3.5 top-3.5 rounded-md p-1.5 text-[#888] transition hover:bg-[#222] hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <img
              src="/ptp-logo.jpg"
              alt={EVENT_INFO.name}
              className="mb-2 h-10 w-10 rounded-full border border-[#333] object-cover"
            />

            <h3 id="register-modal-title" className="text-lg font-semibold tracking-tight text-white">
              Register as Team Leader
            </h3>
            <p className="mt-0.5 text-center text-xs text-[#888]">
              Only Team Leaders register to create a team and manage the dashboard.
            </p>

            <div className="my-3 h-px w-full bg-[#222]" />

            <form onSubmit={handleRegisterSubmit} className="flex w-full flex-col gap-2.5">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="modal-name" className="mb-1 block text-xs font-medium text-[#aaa]">
                    Name
                  </label>
                  <input
                    id="modal-name"
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Enter the name"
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
                    placeholder="Enter the roll no"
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
                    placeholder="Enter the branch"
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
                    placeholder="Enter the section"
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
                    placeholder="Enter the mobile number"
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
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="Enter the email"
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
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Create a password (min 6 chars)"
                  className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
                />
              </div>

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

              {regError && <p className="text-xs font-medium text-rose-400">{regError}</p>}

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-1 w-full rounded-md bg-[#ededed] py-2 text-sm font-medium text-black transition hover:bg-white disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? 'Creating Account...' : 'Submit & Go to Team Lead Dashboard'}
              </button>
            </form>

            <div className="mt-3 text-xs text-[#888]">
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => handleFlipTo('login')}
                className="font-medium text-white hover:underline cursor-pointer"
              >
                Sign In
              </button>
            </div>

            <p className="mt-2 text-center text-[11px] leading-relaxed text-[#666]">
              By proceeding, you agree to {EVENT_INFO.name}&apos;s Event Rules.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </div>
  );
}
