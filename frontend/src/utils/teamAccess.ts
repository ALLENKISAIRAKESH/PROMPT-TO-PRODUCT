import type { TeamDetails } from '../types/auth';

export interface MemberConflict {
  team: TeamDetails;
  memberName: string;
}

/**
 * Returns the conflicting team if the given email or roll number belongs to a
 * non-lead Team Member on any existing team. Team Leads are never flagged.
 */
export function findMemberConflict(
  teams: TeamDetails[],
  email?: string,
  rollNo?: string,
): MemberConflict | null {
  const normalizedEmail = (email ?? '').trim().toLowerCase();
  const normalizedRoll = (rollNo ?? '').trim().toLowerCase();

  for (const team of teams) {
    if (!team) continue;
    const isLead =
      Boolean(normalizedEmail) && (team.leadEmail ?? '').trim().toLowerCase() === normalizedEmail;
    if (isLead) continue;

    const matchedMember = (team.members ?? []).find((member) => {
      const emailMatch =
        Boolean(normalizedEmail) &&
        Boolean(member?.email) &&
        (member.email ?? '').trim().toLowerCase() === normalizedEmail;
      const rollMatch =
        Boolean(normalizedRoll) &&
        Boolean(member?.rollNo) &&
        (member.rollNo ?? '').trim().toLowerCase() === normalizedRoll;
      return emailMatch || rollMatch;
    });

    if (matchedMember) {
      return { team, memberName: matchedMember.name };
    }
  }

  return null;
}

/**
 * Finds the team that already contains a participant (either as lead or member)
 * matching the given email or roll number.
 */
export function findTeamForParticipant(
  teams: TeamDetails[],
  email?: string,
  rollNo?: string,
): TeamDetails | null {
  const normalizedEmail = email?.trim().toLowerCase() ?? '';
  const normalizedRoll = rollNo?.trim().toLowerCase() ?? '';

  return (
    teams.find((team) => {
      if (!team) return false;
      if (normalizedEmail && (team.leadEmail ?? '').trim().toLowerCase() === normalizedEmail) {
        return true;
      }
      return (team.members ?? []).some((member) => {
        const emailMatch =
          Boolean(normalizedEmail) &&
          Boolean(member?.email) &&
          (member.email ?? '').trim().toLowerCase() === normalizedEmail;
        const rollMatch =
          Boolean(normalizedRoll) &&
          Boolean(member?.rollNo) &&
          (member.rollNo ?? '').trim().toLowerCase() === normalizedRoll;
        return emailMatch || rollMatch;
      });
    }) ?? null
  );
}
