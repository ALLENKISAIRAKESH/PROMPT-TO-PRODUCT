import {
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Lock,
  Mail,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { DotMatrixBackground } from '@/components/ui/modern-login-signup';
import { ProfileAvatar } from '@/components/ui/ProfileAvatar';
import { useAvatar } from '@/context/AvatarContext';
import { useHackathonTimer } from '@/contexts/TimerContext';
import { getAvatarsByGender } from '@/data/avatars';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { useToast } from '../ui/toast';
import { launchConfetti } from '@/utils/confetti';
import { MAX_TEAM_SIZE, MIN_TEAM_SIZE } from '../../data/hackathonData';
import { settingsService } from '../../services/settingsService';
import type { HackerApplication, TeamDetails, TeamMember, UserGender } from '../../types/auth';

export interface ManualMemberPayload {
  name: string;
  rollNo: string;
  branch: string;
  section: string;
  email: string;
  mobileNumber: string;
  gender: UserGender;
}

interface UserTeamSectionProps {
  currentUser: HackerApplication;
  myTeam: TeamDetails | null;
  allApplications: HackerApplication[];
  availableTeams: TeamDetails[];
  onCreateTeam: (teamName: string) => void;
  onAddTeamMember: (teamCode: string, member: ManualMemberPayload) => string | null;
  onUpdateTeam: (nextTeam: TeamDetails) => void;
  onDisbandTeam: (teamCode: string) => void;
}

export function UserTeamSection({
  currentUser,
  myTeam,
  allApplications,
  availableTeams,
  onCreateTeam,
  onAddTeamMember,
  onUpdateTeam,
  onDisbandTeam,
}: UserTeamSectionProps) {
  const { setUserAvatar } = useAvatar();
  const { toast } = useToast();
  const { timerState } = useHackathonTimer();
  const [teamLimits, setTeamLimits] = useState(() => {
    const s = settingsService.getSettings();
    return {
      min: s.min_team_size || MIN_TEAM_SIZE,
      max: s.max_team_size || MAX_TEAM_SIZE,
    };
  });

  useEffect(() => {
    void settingsService.fetchRemoteSettings().then((s) => {
      setTeamLimits({
        min: s.min_team_size || MIN_TEAM_SIZE,
        max: s.max_team_size || MAX_TEAM_SIZE,
      });
    });
    return settingsService.subscribe(() => {
      const s = settingsService.getSettings();
      setTeamLimits({
        min: s.min_team_size || MIN_TEAM_SIZE,
        max: s.max_team_size || MAX_TEAM_SIZE,
      });
    });
  }, []);

  const minTeamSize = teamLimits.min;
  const maxTeamSize = teamLimits.max;
  const [isEditingLockedTeam, setIsEditingLockedTeam] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [createTeamError, setCreateTeamError] = useState('');
  const [editTeamName, setEditTeamName] = useState(myTeam?.teamName ?? '');

  const [memberName, setMemberName] = useState('');
  const [memberRollNo, setMemberRollNo] = useState('');
  const [memberBranch, setMemberBranch] = useState('');
  const [memberSection, setMemberSection] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberMobile, setMemberMobile] = useState('');
  const [memberGender, setMemberGender] = useState<UserGender>('male');
  const [addFeedback, setAddFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [selectedMember, setSelectedMember] = useState<TeamMember | null>(null);
  const [isReviewPopupOpen, setIsReviewPopupOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setEditTeamName(myTeam?.teamName ?? '');
    if (!myTeam) {
      setSelectedMember(null);
      setIsReviewPopupOpen(false);
    }
  }, [myTeam]);

  useEffect(() => {
    if (!selectedMember && !isReviewPopupOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedMember(null);
        setIsReviewPopupOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedMember, isReviewPopupOpen]);

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  /* ─────────────────────────────────────────────────────────────── */
  /* CASE 1: TEAM LEADER HAS NOT CREATED A TEAM YET                 */
  /* ─────────────────────────────────────────────────────────────── */
  if (!myTeam) {
    const handleCreateSubmit = async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const trimmedName = newTeamName.trim();
      if (!trimmedName) return;
      setCreateTeamError('');

      const localDup = availableTeams.some(
        (t) => t.teamName.trim().toLowerCase() === trimmedName.toLowerCase(),
      );
      if (localDup) {
        const msg = 'Team name is already in use.';
        setCreateTeamError(msg);
        toast({ title: 'Already in Use', description: msg, type: 'error' });
        return;
      }

      if (isSupabaseConfigured && supabase) {
        const { data: dupRes } = await supabase.rpc('ptp_check_duplicate_team_name', {
          p_team_name: trimmedName,
        });
        if (dupRes && dupRes.ok === false) {
          const msg = (dupRes.message as string) || 'Team name is already in use.';
          setCreateTeamError(msg);
          toast({ title: 'Already in Use', description: msg, type: 'error' });
          return;
        }
      }

      onCreateTeam(trimmedName);
      setNewTeamName('');
    };

    return (
      <section
        aria-label="Team details"
        className="space-y-4 rounded-xl border border-[#222] bg-black p-4 sm:p-5"
      >
        <div className="flex items-start gap-2.5 border-b border-[#222] pb-4">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#333] bg-[#121212]">
            <Users className="h-4 w-4 text-[#ededed]" />
          </span>
          <div>
            <h4 className="text-base font-bold text-white">Team Details</h4>
            <p className="mt-0.5 text-xs text-[#888]">
              Only Team Leaders manage this portal. Create your team manually and add all your
              team members directly here.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleCreateSubmit}
          className="space-y-4 rounded-lg border border-[#222] bg-[#121212] p-4 sm:p-5"
        >
          <div>
            <label htmlFor="create-team-name" className="block text-xs font-medium text-[#aaa]">
              Team Name
            </label>
            <input
              id="create-team-name"
              type="text"
              required
              value={newTeamName}
              onChange={(e) => setNewTeamName(e.target.value)}
              placeholder="Enter the team name"
              className="mt-1.5 w-full rounded-md border border-[#333] bg-black px-3.5 py-2.5 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
            />
          </div>

          <p className="text-xs text-[#888]">
            You will be set as the <strong className="text-white">Team Lead</strong>. Once
            created, add {Math.max(0, minTeamSize - 1)} to {Math.max(0, maxTeamSize - 1)} teammates directly—members do
            not need dashboard access.
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-md bg-[#ededed] px-5 py-2.5 text-sm font-medium text-black transition hover:bg-white cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Create Team &amp; Add Members
            </button>
          </div>
          {createTeamError && (
            <p className="text-xs font-medium text-rose-400">{createTeamError}</p>
          )}
        </form>
      </section>
    );
  }

  /* ─────────────────────────────────────────────────────────────── */
  /* CASE 2: TEAM EXISTS (LEAD MANAGES FORMATION & ROSTER)          */
  /* ─────────────────────────────────────────────────────────────── */
  const isTeamLead = myTeam.leadEmail.toLowerCase() === currentUser.email.toLowerCase();
  const teamEditLocked = Boolean(timerState.team_edit_locked);
  const showManagementView = isTeamLead && (!myTeam.isFormed || (isEditingLockedTeam && !teamEditLocked));
  const hasMinMembers = myTeam.members.length >= minTeamSize;

  const handleSaveTeamChanges = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editTeamName.trim()) return;
    onUpdateTeam({
      ...myTeam,
      teamName: editTeamName.trim(),
    });
    setAddFeedback({ type: 'ok', text: 'Team name updated.' });
  };

  const handleCompleteFormation = () => {
    const isInitialFormation = !myTeam.isFormed;
    onUpdateTeam({
      ...myTeam,
      teamName: editTeamName.trim() || myTeam.teamName,
      isFormed: true,
    });
    setIsEditingLockedTeam(false);
    setAddFeedback(null);
    if (isInitialFormation) {
      launchConfetti();
    }
  };

  const isMemberFormComplete = Boolean(
    memberName.trim() &&
      memberRollNo.trim() &&
      memberEmail.trim() &&
      memberMobile.trim() &&
      memberBranch.trim() &&
      memberSection.trim() &&
      memberGender,
  );

  const handleManualAddMember = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (
      !memberName.trim() ||
      !memberRollNo.trim() ||
      !memberBranch.trim() ||
      !memberSection.trim() ||
      !memberEmail.trim() ||
      !memberMobile.trim()
    ) {
      setAddFeedback({ type: 'err', text: 'Please fill in all member details.' });
      return;
    }

    if (isSupabaseConfigured && supabase) {
      const { data: dupRes } = await supabase.rpc('ptp_check_duplicate_participant', {
        p_email: memberEmail.trim(),
        p_phone: memberMobile.trim(),
        p_roll_no: memberRollNo.trim(),
      });
      if (dupRes && dupRes.ok === false) {
        const msg = (dupRes.message as string) || 'Email, Phone Number, or Roll Number is already in use.';
        setAddFeedback({ type: 'err', text: msg });
        toast({ title: 'Already in Use', description: msg, type: 'error' });
        return;
      }
    }

    const err = onAddTeamMember(myTeam.teamCode, {
      name: memberName.trim(),
      rollNo: memberRollNo.trim(),
      branch: memberBranch.trim(),
      section: memberSection.trim(),
      email: memberEmail.trim(),
      mobileNumber: memberMobile.trim(),
      gender: memberGender,
    });

    if (err) {
      setAddFeedback({ type: 'err', text: err });
      toast({ title: 'Already in Use', description: err, type: 'error' });
      return;
    }

    setUserAvatar(memberEmail.trim(), getAvatarsByGender(memberGender)[0].id);

    setAddFeedback({
      type: 'ok',
      text: `${memberName.trim()} added to ${myTeam.teamName}.`,
    });
    setMemberName('');
    setMemberRollNo('');
    setMemberBranch('');
    setMemberSection('');
    setMemberEmail('');
    setMemberMobile('');
    setMemberGender('male');
  };

  const handleRemoveMember = (member: TeamMember) => {
    const nextMembers = myTeam.members.filter((m) => m.id !== member.id);
    onUpdateTeam({
      ...myTeam,
      isFormed: myTeam.isFormed && nextMembers.length >= minTeamSize,
      members: nextMembers,
    });
  };

  const MAX_TEAM_PHOTO_BYTES = 10 * 1024;

  const handleSelectTeamPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      const msg = 'Please select a valid image file (PNG, JPG, or WebP).';
      setAddFeedback({ type: 'err', text: msg });
      toast({ title: 'Invalid File', description: msg, type: 'error' });
      return;
    }
    if (file.size > MAX_TEAM_PHOTO_BYTES) {
      const kb = (file.size / 1024).toFixed(1);
      const msg = `Team photo must be 10 KB or less (selected file is ${kb} KB).`;
      setAddFeedback({ type: 'err', text: msg });
      toast({ title: 'File Too Large (Max 10 KB)', description: msg, type: 'error' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      onUpdateTeam({
        ...myTeam,
        teamPhoto: reader.result,
      });
      setAddFeedback({
        type: 'ok',
        text: `Team photo selected (${(file.size / 1024).toFixed(1)} KB) for your Team ID Card.`,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleClearTeamPhoto = () => {
    onUpdateTeam({
      ...myTeam,
      teamPhoto: undefined,
    });
  };

  return (
    <section
      aria-label="Team details"
      className="rounded-xl border border-[#222] bg-black p-4 sm:p-5"
    >
      <AnimatePresence mode="wait" initial={false}>
        {!showManagementView ? (
          /* ── CLEAN DISPLAY VIEW (once team formation is done) ────────── */
          <motion.div
            key="team-formed-card"
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-4"
          >
            <div className="flex flex-col justify-between gap-4 border-b border-[#222] pb-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#333] bg-[#121212]">
                    <Users className="h-4 w-4 text-[#ededed]" />
                  </span>
                  <h4 className="text-lg font-bold text-white">{myTeam.teamName}</h4>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(myTeam.teamCode)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#333] bg-[#121212] px-2.5 py-1 font-mono text-xs text-[#ededed] transition hover:border-[#666] cursor-pointer"
                  >
                    <span>{myTeam.teamCode}</span>
                    {copied ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3 text-[#888]" />
                    )}
                  </button>
                </div>
                <p className="mt-1 text-xs text-[#888]">
                  {myTeam.members.length}/{maxTeamSize} members (Min {minTeamSize}, Max{' '}
                  {maxTeamSize}) · Managed by Team Lead
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isTeamLead && !teamEditLocked && (
                  <button
                    type="button"
                    onClick={() => setIsEditingLockedTeam(true)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#333] bg-[#141414] px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#555] hover:bg-[#1c1c1c] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit Team
                  </button>
                )}
                {teamEditLocked && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-300">
                    <Lock className="h-3.5 w-3.5" />
                    Edit Locked by Admin
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                  <Lock className="h-3.5 w-3.5" />
                  Team Locked
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs sm:text-sm text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                Team submitted and locked. Click any team member below to view their profile.
              </span>
            </div>

            <div className="overflow-hidden rounded-lg border border-[#222] bg-[#121212]">
              <div className="flex items-center justify-between border-b border-[#222] px-4 py-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#888]">
                  Team Roster ({myTeam.members.length}/{maxTeamSize})
                </span>
                <span className="text-[11px] text-[#777]">Click a member to view profile</span>
              </div>
              <div className="divide-y divide-[#222]">
                {myTeam.members.map((member, idx) => {
                  const isLeadRow =
                    member.email?.toLowerCase() === myTeam.leadEmail.toLowerCase();
                  return (
                    <motion.button
                      key={member.id}
                      type="button"
                      onClick={() => setSelectedMember(member)}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{
                        duration: 0.24,
                        delay: 0.05 + idx * 0.04,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-[#1a1a1a] cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ProfileAvatar email={member.email} name={member.name} gender={member.gender} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white">
                            {member.name}
                            <span className="ml-2 rounded border border-[#333] bg-black px-2 py-0.5 text-[11px] font-medium text-[#ccc]">
                              {member.role}
                            </span>
                          </p>
                          <p className="mt-0.5 text-xs text-[#888]">
                            Roll No: {member.rollNo} · {member.branchSection}
                            {member.email ? ` · ${member.email}` : ''}
                            {member.mobileNumber ? ` · ${member.mobileNumber}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                            isLeadRow
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                              : 'border-[#333] bg-black text-[#bbb]'
                          }`}
                        >
                          {isLeadRow ? 'Leader' : 'Member'}
                        </span>
                        <ChevronRight className="h-4 w-4 text-[#777]" />
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        ) : (
          /* ── FORMATION / EDIT VIEW ───────────────────────────────────── */
          <motion.div
            key="team-edit-card"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-5"
          >
            <div className="flex flex-col justify-between gap-3 border-b border-[#222] pb-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-base font-bold text-white">{myTeam.teamName}</h4>
                  <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                    Team Created · Unlocked
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#888]">
                  Add {minTeamSize} to {maxTeamSize} members ({myTeam.members.length}/
                  {maxTeamSize} added), then click <strong className="text-white">Submit</strong> to review and lock your team.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyCode(myTeam.teamCode)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#333] bg-[#121212] px-3 py-1.5 text-xs font-medium text-[#ededed] transition hover:border-[#666] cursor-pointer"
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>ID: {myTeam.teamCode}</span>
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3 text-[#888]" />
                  )}
                </button>
              </div>
            </div>

            {!hasMinMembers && (
              <div className="flex items-center gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                <Clock className="h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  Add at least {minTeamSize - myTeam.members.length} more member
                  {minTeamSize - myTeam.members.length === 1 ? '' : 's'} (minimum {minTeamSize}{' '}
                  members required) to complete team formation.
                </span>
              </div>
            )}

            {/* Team Name & Team Photo */}
            <div className="grid gap-4 lg:grid-cols-12">
              <form
                onSubmit={handleSaveTeamChanges}
                className="flex flex-col gap-3 rounded-lg border border-[#222] bg-[#121212] p-4 sm:flex-row sm:items-end lg:col-span-6"
              >
                <div className="flex-1">
                  <label htmlFor="edit-team-name" className="block text-xs font-medium text-[#aaa]">
                    Team Name
                  </label>
                  <input
                    id="edit-team-name"
                    type="text"
                    required
                    value={editTeamName}
                    onChange={(e) => setEditTeamName(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white focus:border-[#777] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-md border border-[#333] bg-black px-4 py-2 text-xs font-semibold text-white transition hover:border-[#666] cursor-pointer"
                >
                  Save Name
                </button>
              </form>

              <div className="flex flex-col justify-between gap-3 rounded-lg border border-[#222] bg-[#121212] p-4 sm:flex-row sm:items-center lg:col-span-6">
                <div className="flex items-center gap-3 min-w-0">
                  {myTeam.teamPhoto ? (
                    <img
                      src={myTeam.teamPhoto}
                      alt={`${myTeam.teamName} preview`}
                      className="h-12 w-16 shrink-0 rounded-md border border-[#333] object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-16 shrink-0 items-center justify-center rounded-md border border-[#333] bg-black">
                      <Camera className="h-4 w-4 text-[#888]" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white">Team Photo</p>
                    <p className="mt-0.5 truncate text-[11px] text-[#888]">
                      {myTeam.teamPhoto
                        ? 'Selected — shown on your Team ID Card (Max 10 KB)'
                        : 'Optional · Max 10 KB · defaults to squad avatars'}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#333] bg-black px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#666]">
                    <Camera className="h-3.5 w-3.5" />
                    <span>{myTeam.teamPhoto ? 'Change Photo' : 'Choose Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleSelectTeamPhoto}
                      className="sr-only"
                    />
                  </label>
                  {myTeam.teamPhoto && (
                    <button
                      type="button"
                      onClick={handleClearTeamPhoto}
                      aria-label="Remove team photo"
                      className="rounded-md border border-[#333] bg-black p-1.5 text-[#888] transition hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Add Team Member Panel */}
            {myTeam.members.length < maxTeamSize ? (
              <div className="space-y-4 rounded-lg border border-[#222] bg-[#121212] p-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#aaa]">
                    Add Team Member ({myTeam.members.length}/{maxTeamSize})
                  </p>
                  <p className="mt-0.5 text-xs text-[#777]">
                    Add teammates directly—team members do not access the dashboard.
                  </p>
                </div>

                <form onSubmit={handleManualAddMember} className="space-y-3">
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      <div>
                        <label
                          htmlFor="mem-name"
                          className="mb-1 block text-[11px] font-medium text-[#aaa]"
                        >
                          Full Name
                        </label>
                        <input
                          id="mem-name"
                          type="text"
                          required
                          value={memberName}
                          onChange={(e) => setMemberName(e.target.value)}
                          placeholder="Enter the member name"
                          className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="mem-roll"
                          className="mb-1 block text-[11px] font-medium text-[#aaa]"
                        >
                          Roll No
                        </label>
                        <input
                          id="mem-roll"
                          type="text"
                          required
                          value={memberRollNo}
                          onChange={(e) => setMemberRollNo(e.target.value)}
                          placeholder="Enter the roll no"
                          className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="mem-email"
                          className="mb-1 block text-[11px] font-medium text-[#aaa]"
                        >
                          Email
                        </label>
                        <input
                          id="mem-email"
                          type="email"
                          required
                          value={memberEmail}
                          onChange={(e) => setMemberEmail(e.target.value)}
                          placeholder="Enter the email"
                          className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="mem-mobile"
                          className="mb-1 block text-[11px] font-medium text-[#aaa]"
                        >
                          Mobile Number
                        </label>
                        <input
                          id="mem-mobile"
                          type="tel"
                          required
                          value={memberMobile}
                          onChange={(e) => setMemberMobile(e.target.value)}
                          placeholder="Enter the mobile number"
                          className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="mem-branch"
                          className="mb-1 block text-[11px] font-medium text-[#aaa]"
                        >
                          Branch
                        </label>
                        <input
                          id="mem-branch"
                          type="text"
                          required
                          value={memberBranch}
                          onChange={(e) => setMemberBranch(e.target.value)}
                          placeholder="Enter the branch"
                          className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="mem-sec"
                          className="mb-1 block text-[11px] font-medium text-[#aaa]"
                        >
                          Sec
                        </label>
                        <input
                          id="mem-sec"
                          type="text"
                          required
                          value={memberSection}
                          onChange={(e) => setMemberSection(e.target.value)}
                          placeholder="Enter the section"
                          className="w-full rounded-md border border-[#333] bg-black px-3 py-2 text-sm text-white placeholder:text-[#666] focus:border-[#777] focus:outline-none"
                        />
                      </div>

                      <div>
                        <span className="mb-1 block text-[11px] font-medium text-[#aaa]">
                          Gender
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          {(['male', 'female'] as const).map((g) => {
                            const checked = memberGender === g;
                            return (
                              <label
                                key={g}
                                className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium capitalize transition cursor-pointer sm:text-sm ${
                                  checked
                                    ? 'border-emerald-400 bg-emerald-500/15 text-white'
                                    : 'border-[#333] bg-black text-[#aaa] hover:border-[#666]'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name="mem-gender"
                                  value={g}
                                  checked={checked}
                                  onChange={() => setMemberGender(g)}
                                  className="accent-emerald-500"
                                />
                                <span>{g}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="submit"
                        disabled={!isMemberFormComplete}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#ededed] px-4 py-2 text-xs font-semibold text-black transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        Add Member to Team
                      </button>
                    </div>
                  </form>

                {addFeedback && (
                  <p
                    className={`text-xs font-medium ${
                      addFeedback.type === 'ok' ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {addFeedback.text}
                  </p>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>
                  Maximum team size reached ({maxTeamSize}/{maxTeamSize} members). Remove a
                  member below to swap someone else, or click{' '}
                  <strong className="text-white">Submit</strong> below.
                </span>
              </div>
            )}

            {/* Current Members */}
            <div className="overflow-hidden rounded-lg border border-[#222] bg-[#121212]">
              <div className="border-b border-[#222] px-4 py-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#888]">
                  Current Members ({myTeam.members.length}/{maxTeamSize})
                </span>
              </div>
              <div className="divide-y divide-[#222]">
                {myTeam.members.map((member) => {
                  const isLeadRow =
                    member.email?.toLowerCase() === myTeam.leadEmail.toLowerCase();
                  return (
                    <div
                      key={member.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ProfileAvatar email={member.email} name={member.name} gender={member.gender} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white">
                            {member.name}
                            <span className="ml-2 rounded border border-[#333] bg-black px-2 py-0.5 text-[11px] font-medium text-[#ccc]">
                              {member.role}
                            </span>
                          </p>
                          <p className="mt-0.5 text-xs text-[#888]">
                            Roll No: {member.rollNo} · {member.branchSection}
                            {member.email ? ` · ${member.email}` : ''}
                            {member.mobileNumber ? ` · ${member.mobileNumber}` : ''}
                          </p>
                        </div>
                      </div>
                      {!isLeadRow && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(member)}
                          aria-label={`Remove ${member.name}`}
                          className="rounded-md p-1.5 text-[#888] hover:bg-[#1a1a1a] hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col justify-between gap-3 border-t border-[#222] pt-4 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() => onDisbandTeam(myTeam.teamCode)}
                className="inline-flex items-center gap-1.5 self-start rounded-md border border-[#333] bg-[#121212] px-3.5 py-2 text-xs font-medium text-[#aaa] transition hover:border-rose-500/50 hover:text-rose-300 sm:self-auto cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Draft Team
              </button>

              <button
                type="button"
                disabled={!hasMinMembers}
                onClick={() => setIsReviewPopupOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-[#ededed] px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                Submit
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {createPortal(
        <AnimatePresence>
          {isReviewPopupOpen && (
            <motion.div
              key="team-review-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="team-review-title"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setIsReviewPopupOpen(false)}
              className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black/80 p-4 backdrop-blur-xs"
            >
              <DotMatrixBackground />

              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="relative z-[2] max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#333] bg-[#121212] p-5 text-white shadow-2xl sm:p-6"
              >
                <div className="flex items-start justify-between gap-3 border-b border-[#222] pb-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {myTeam.teamPhoto ? (
                      <img
                        src={myTeam.teamPhoto}
                        alt={`${myTeam.teamName} preview`}
                        className="h-11 w-14 shrink-0 rounded-md border border-[#333] object-cover"
                      />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#333] bg-black">
                        <Users className="h-5 w-5 text-[#ededed]" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <h4
                        id="team-review-title"
                        className="truncate text-lg font-bold text-white"
                      >
                        {editTeamName.trim() || myTeam.teamName}
                      </h4>
                      <p className="text-xs text-[#888]">
                        Team ID:{' '}
                        <span className="font-mono font-semibold text-[#ededed]">
                          {myTeam.teamCode}
                        </span>{' '}
                        · {myTeam.members.length}/{maxTeamSize} Members
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsReviewPopupOpen(false)}
                    aria-label="Close review modal"
                    className="rounded-md p-1.5 text-[#888] transition hover:bg-[#1a1a1a] hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <p className="mt-3 text-xs text-amber-300">
                  Please review all team details carefully. Once locked, your team roster cannot be
                  edited.
                </p>

                <div className="mt-4 divide-y divide-[#222] overflow-hidden rounded-lg border border-[#222] bg-black">
                  {myTeam.members.map((member) => {
                    const isLeadRow =
                      member.email?.toLowerCase() === myTeam.leadEmail.toLowerCase();
                    return (
                      <div
                        key={member.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ProfileAvatar email={member.email} name={member.name} gender={member.gender} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-white">
                              {member.name}
                              {member.gender && (
                                <span className="ml-2 text-[11px] font-normal capitalize text-[#888]">
                                  ({member.gender})
                                </span>
                              )}
                            </p>
                            <p className="truncate text-xs text-[#888]">
                              {member.rollNo} · {member.branchSection}
                              {member.email ? ` · ${member.email}` : ''}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                            isLeadRow
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                              : 'border-[#333] bg-[#121212] text-[#bbb]'
                          }`}
                        >
                          {isLeadRow ? 'Leader' : 'Member'}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-5 flex flex-col-reverse gap-2.5 border-t border-[#222] pt-4 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setIsReviewPopupOpen(false)}
                    className="inline-flex items-center justify-center rounded-md border border-[#333] bg-black px-4 py-2 text-xs font-semibold text-white transition hover:border-[#666] hover:bg-[#1a1a1a] cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsReviewPopupOpen(false);
                      handleCompleteFormation();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#ededed] px-5 py-2 text-xs font-semibold text-black transition hover:bg-white cursor-pointer"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Submit &amp; Lock
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}

      {createPortal(
        <AnimatePresence>
          {selectedMember && (() => {
            const matchedApp = allApplications.find(
              (app) =>
                (selectedMember.email &&
                  app.email.toLowerCase() === selectedMember.email.toLowerCase()) ||
                (selectedMember.rollNo &&
                  app.rollNo?.toLowerCase() === selectedMember.rollNo.toLowerCase()),
            );
            const isLeadProfile =
              selectedMember.email?.toLowerCase() === myTeam.leadEmail.toLowerCase();

            return (
              <motion.div
                key={selectedMember.id}
                role="dialog"
                aria-modal="true"
                aria-labelledby="member-profile-title"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => setSelectedMember(null)}
                className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
              >
                <DotMatrixBackground />

                <motion.div
                  initial={{ opacity: 0, scale: 0.94, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 8 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  className="relative z-[2] w-full max-w-md rounded-xl border border-[#333] bg-[#121212] p-5 text-white shadow-2xl sm:p-6"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedMember(null)}
                    aria-label="Close member profile"
                    className="absolute right-4 top-4 rounded-md border border-[#333] bg-black p-1.5 text-[#aaa] transition hover:border-[#666] hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>

                  <div className="flex items-center gap-3.5 pr-8">
                    <ProfileAvatar
                      email={selectedMember.email}
                      name={selectedMember.name}
                      avatarId={matchedApp?.avatarId}
                      gender={selectedMember.gender ?? matchedApp?.gender}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <h4
                        id="member-profile-title"
                        className="truncate text-lg font-bold text-white"
                      >
                        {selectedMember.name}
                      </h4>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded border border-[#333] bg-black px-2 py-0.5 text-[11px] font-semibold text-[#ededed]">
                          {selectedMember.role}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            isLeadProfile
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                              : 'border-[#333] bg-black text-[#aaa]'
                          }`}
                        >
                          <ShieldCheck className="h-3 w-3" />
                          {isLeadProfile ? 'Team Leader' : 'Team Member'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <dl className="mt-5 grid gap-2.5 sm:grid-cols-2">
                    <div className="rounded-lg border border-[#222] bg-black p-3">
                      <dt className="text-[10px] font-medium uppercase tracking-wider text-[#888]">
                        Roll No
                      </dt>
                      <dd className="mt-1 font-mono text-sm font-semibold text-white">
                        {selectedMember.rollNo || '—'}
                      </dd>
                    </div>

                    <div className="rounded-lg border border-[#222] bg-black p-3">
                      <dt className="text-[10px] font-medium uppercase tracking-wider text-[#888]">
                        Branch &amp; Sec
                      </dt>
                      <dd className="mt-1 text-sm font-semibold text-white">
                        {selectedMember.branchSection || '—'}
                      </dd>
                    </div>

                    <div className="rounded-lg border border-[#222] bg-black p-3">
                      <dt className="text-[10px] font-medium uppercase tracking-wider text-[#888]">
                        Team
                      </dt>
                      <dd className="mt-1 text-sm font-semibold text-white">
                        {myTeam.teamName}{' '}
                        <span className="font-mono text-xs text-[#888]">({myTeam.teamCode})</span>
                      </dd>
                    </div>

                    <div className="rounded-lg border border-[#222] bg-black p-3">
                      <dt className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-[#888]">
                        <Phone className="h-3 w-3 text-[#ededed]" />
                        Mobile Number
                      </dt>
                      <dd className="mt-1 font-mono text-sm font-semibold text-white">
                        {matchedApp?.mobileNumber || '—'}
                      </dd>
                    </div>

                    <div className="rounded-lg border border-[#222] bg-black p-3 sm:col-span-2">
                      <dt className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-[#888]">
                        <Mail className="h-3 w-3 text-[#ededed]" />
                        Email
                      </dt>
                      <dd className="mt-1 break-all text-sm font-semibold text-white">
                        {selectedMember.email || '—'}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#222] pt-4">
                    <span className="text-[11px] text-[#888]">
                      {isLeadProfile
                        ? 'Dashboard access enabled'
                        : 'Managed by Team Leader'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedMember(null)}
                      className="rounded-md bg-[#ededed] px-4 py-1.5 text-xs font-semibold text-black transition hover:bg-white cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            );
          })()}
        </AnimatePresence>,
        document.body,
      )}
    </section>
  );
}
