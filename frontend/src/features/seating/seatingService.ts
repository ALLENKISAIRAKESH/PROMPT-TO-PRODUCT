import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { getMockDb } from '../../services/mockStore';

export const DEFAULT_EVENT_ID = 'PTP-2026';

export interface SeatingRoom {
  id: string;
  event_id: string;
  room_name: string;
  capacity: number;
  sort_order: number;
  created_at?: string;
}

export interface SeatingTeamSource {
  id: string;
  code: string;
  name: string;
  domain: string;
  member_count: number;
  is_formed: boolean;
}

export interface SeatingAllocation {
  id: string;
  event_id: string;
  team_id: string;
  room_id: string;
  slot_index: number;
  team_code: string;
  team_name: string;
  domain: string;
  member_count: number;
  is_published: boolean;
  allocated_at?: string;
}

const LOCAL_ROOMS_KEY = 'ptp_seating_rooms_fallback_v1';
const LOCAL_ALLOCS_KEY = 'ptp_seating_allocations_fallback_v1';

function readLocal<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function writeLocal<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

/** Fisher-Yates in-place shuffle */
function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Groups teams by domain, shuffles within each domain, then interleaves
 * across domains via round-robin so adjacent slots mix different domains.
 */
export function buildDomainRoundRobinOrder(teams: SeatingTeamSource[]): SeatingTeamSource[] {
  const byDomain = new Map<string, SeatingTeamSource[]>();
  const seenIds = new Set<string>();

  for (const team of teams) {
    if (seenIds.has(team.id)) continue;
    seenIds.add(team.id);
    const domainKey = (team.domain || 'Unassigned').trim() || 'Unassigned';
    const bucket = byDomain.get(domainKey) ?? [];
    bucket.push(team);
    byDomain.set(domainKey, bucket);
  }

  const domainQueues = shuffleArray(Array.from(byDomain.entries())).map(([, list]) =>
    shuffleArray(list),
  );

  const ordered: SeatingTeamSource[] = [];
  let remaining = true;
  while (remaining) {
    remaining = false;
    for (const q of domainQueues) {
      const next = q.shift();
      if (next) {
        ordered.push(next);
        remaining = true;
      }
    }
  }
  return ordered;
}

/**
 * Allocates teams into rooms ordered by `sort_order`, filling the top-listed
 * room completely before moving to the next room.
 * Prevents duplicate allocations, team splitting, and room overbooking.
 */
export function generateSeatingAllocations(params: {
  rooms: SeatingRoom[];
  teams: SeatingTeamSource[];
  existingAllocations?: SeatingAllocation[];
  preserveExisting?: boolean;
  isPublished?: boolean;
}): {
  allocations: SeatingAllocation[];
  unallocatedTeams: SeatingTeamSource[];
} {
  const sortedRooms = [...params.rooms].sort((a, b) => a.sort_order - b.sort_order);
  const preserve = Boolean(params.preserveExisting && params.existingAllocations?.length);

  const allocations: SeatingAllocation[] = [];
  const allocatedTeamIds = new Set<string>();
  const usedSlotsByRoom = new Map<string, Set<number>>();

  for (const r of sortedRooms) {
    usedSlotsByRoom.set(r.id, new Set<number>());
  }

  if (preserve && params.existingAllocations) {
    const roomById = new Map(sortedRooms.map((r) => [r.id, r]));
    const teamById = new Map(params.teams.map((t) => [t.id, t]));
    for (const existing of params.existingAllocations) {
      const room = roomById.get(existing.room_id);
      if (!room) continue;
      if (allocatedTeamIds.has(existing.team_id)) continue;
      const usedSet = usedSlotsByRoom.get(room.id)!;
      if (usedSet.size >= room.capacity) continue;

      let slot = existing.slot_index;
      if (slot < 1 || slot > room.capacity || usedSet.has(slot)) {
        slot = 1;
        while (usedSet.has(slot) && slot <= room.capacity) slot++;
      }
      if (slot > room.capacity) continue;

      const freshTeam = teamById.get(existing.team_id);
      usedSet.add(slot);
      allocatedTeamIds.add(existing.team_id);
      allocations.push({
        ...existing,
        slot_index: slot,
        team_code: freshTeam?.code ?? existing.team_code,
        team_name: freshTeam?.name ?? existing.team_name,
        domain: freshTeam?.domain ?? existing.domain,
        member_count: freshTeam?.member_count ?? existing.member_count,
      });
    }
  }

  const remainingTeams = params.teams.filter((t) => !allocatedTeamIds.has(t.id));
  const queue = buildDomainRoundRobinOrder(remainingTeams);

  let queueIdx = 0;
  for (const room of sortedRooms) {
    const usedSet = usedSlotsByRoom.get(room.id)!;
    for (let slot = 1; slot <= room.capacity && queueIdx < queue.length; slot++) {
      if (usedSet.has(slot)) continue;
      const team = queue[queueIdx++];
      if (allocatedTeamIds.has(team.id)) continue;
      usedSet.add(slot);
      allocatedTeamIds.add(team.id);
      allocations.push({
        id:
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `alloc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        event_id: DEFAULT_EVENT_ID,
        team_id: team.id,
        room_id: room.id,
        slot_index: slot,
        team_code: team.code,
        team_name: team.name,
        domain: team.domain || 'Unassigned',
        member_count: team.member_count,
        is_published: Boolean(params.isPublished),
      });
    }
  }

  const unallocatedTeams = queue.slice(queueIdx);
  return { allocations, unallocatedTeams };
}

export const seatingService = {
  async fetchTeamsWithDomains(): Promise<SeatingTeamSource[]> {
    if (isSupabaseConfigured && supabase) {
      const [teamsRes, psRes, tmRes] = await Promise.all([
        supabase
          .from('teams')
          .select('id, code, name, problem_statement_id, is_formed, created_at')
          .order('created_at', { ascending: true }),
        supabase.from('problem_statements').select('id, domain'),
        supabase.from('team_members').select('team_id'),
      ]);

      if (!teamsRes.error && teamsRes.data) {
        const domainByPsId = new Map<string, string>();
        for (const ps of (psRes.data ?? []) as { id: string; domain?: string }[]) {
          domainByPsId.set(ps.id, ps.domain?.trim() || 'Unassigned');
        }
        const memberCountByTeam = new Map<string, number>();
        for (const tm of (tmRes.data ?? []) as { team_id: string }[]) {
          memberCountByTeam.set(tm.team_id, (memberCountByTeam.get(tm.team_id) ?? 0) + 1);
        }

        return (
          teamsRes.data as {
            id: string;
            code: string;
            name: string;
            problem_statement_id: string | null;
            is_formed?: boolean;
          }[]
        ).map((t) => ({
          id: t.id,
          code: t.code,
          name: t.name,
          domain: t.problem_statement_id
            ? domainByPsId.get(t.problem_statement_id) ?? 'Unassigned'
            : 'Unassigned',
          member_count: memberCountByTeam.get(t.id) ?? 0,
          is_formed: Boolean(t.is_formed),
        }));
      }
    }

    const db = getMockDb();
    const psMap = new Map(db.problem_statements.map((p) => [p.id, p]));
    return db.teams.map((t) => {
      const ps = t.problem_statement_id ? psMap.get(t.problem_statement_id) : null;
      const memberCount = db.team_members.filter((tm) => tm.team_id === t.id).length;
      return {
        id: t.id,
        code: t.code,
        name: t.name,
        domain: ps?.domain || 'Unassigned',
        member_count: memberCount,
        is_formed: true,
      };
    });
  },

  async listRooms(eventId = DEFAULT_EVENT_ID): Promise<{
    rooms: SeatingRoom[];
    tableMissing: boolean;
  }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('ptp_seating_rooms')
        .select('*')
        .eq('event_id', eventId)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true });
      if (!error && data) {
        return { rooms: data as SeatingRoom[], tableMissing: false };
      }
      if (error && error.message.toLowerCase().includes('does not exist')) {
        return { rooms: readLocal<SeatingRoom>(LOCAL_ROOMS_KEY), tableMissing: true };
      }
    }
    return { rooms: readLocal<SeatingRoom>(LOCAL_ROOMS_KEY), tableMissing: false };
  },

  async saveRooms(rooms: SeatingRoom[], eventId = DEFAULT_EVENT_ID): Promise<SeatingRoom[]> {
    const normalized = rooms.map((r, idx) => ({
      id: r.id,
      event_id: eventId,
      room_name: r.room_name.trim(),
      capacity: Math.max(1, Math.floor(r.capacity)),
      sort_order: idx,
    }));

    writeLocal(LOCAL_ROOMS_KEY, normalized);

    if (isSupabaseConfigured && supabase) {
      const { data: existing } = await supabase
        .from('ptp_seating_rooms')
        .select('id')
        .eq('event_id', eventId);
      const keepIds = new Set(normalized.map((r) => r.id));
      const removedIds = ((existing ?? []) as { id: string }[])
        .map((r) => r.id)
        .filter((id) => !keepIds.has(id));
      if (removedIds.length > 0) {
        await supabase.from('ptp_seating_rooms').delete().in('id', removedIds);
      }
      if (normalized.length > 0) {
        const { error } = await supabase
          .from('ptp_seating_rooms')
          .upsert(normalized, { onConflict: 'id' });
        if (error && !error.message.toLowerCase().includes('does not exist')) {
          throw new Error(error.message);
        }
      }
    }

    return normalized;
  },

  async listAllocations(eventId = DEFAULT_EVENT_ID): Promise<SeatingAllocation[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('ptp_seating_allocations')
        .select('*')
        .eq('event_id', eventId)
        .order('slot_index', { ascending: true });
      if (!error && data) {
        return data as SeatingAllocation[];
      }
    }
    return readLocal<SeatingAllocation>(LOCAL_ALLOCS_KEY);
  },

  async saveAllocations(
    allocations: SeatingAllocation[],
    eventId = DEFAULT_EVENT_ID,
  ): Promise<void> {
    writeLocal(LOCAL_ALLOCS_KEY, allocations);
    if (isSupabaseConfigured && supabase) {
      const { error: delErr } = await supabase
        .from('ptp_seating_allocations')
        .delete()
        .eq('event_id', eventId);
      if (delErr && !delErr.message.toLowerCase().includes('does not exist')) {
        throw new Error(delErr.message);
      }
      if (allocations.length > 0) {
        const { error: insErr } = await supabase
          .from('ptp_seating_allocations')
          .insert(allocations);
        if (insErr && !insErr.message.toLowerCase().includes('does not exist')) {
          throw new Error(insErr.message);
        }
      }
    }
  },

  async setPublishedState(isPublished: boolean, eventId = DEFAULT_EVENT_ID): Promise<void> {
    const local = readLocal<SeatingAllocation>(LOCAL_ALLOCS_KEY).map((a) => ({
      ...a,
      is_published: isPublished,
    }));
    writeLocal(LOCAL_ALLOCS_KEY, local);

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('ptp_seating_allocations')
        .update({ is_published: isPublished })
        .eq('event_id', eventId);
      if (error && !error.message.toLowerCase().includes('does not exist')) {
        throw new Error(error.message);
      }
    }
  },

  async getMyPublishedAllocation(teamCode: string): Promise<{
    roomName: string;
    slotIndex: number;
    domain: string;
    teamCode: string;
    teamName: string;
  } | null> {
    if (!teamCode) return null;
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('ptp_seating_allocations')
        .select('room_id, slot_index, domain, team_code, team_name, is_published')
        .eq('team_code', teamCode)
        .eq('is_published', true)
        .maybeSingle();

      if (!error && data) {
        const row = data as {
          room_id: string;
          slot_index: number;
          domain: string;
          team_code: string;
          team_name: string;
        };
        const { data: roomData } = await supabase
          .from('ptp_seating_rooms')
          .select('room_name')
          .eq('id', row.room_id)
          .maybeSingle();
        return {
          roomName: (roomData as { room_name?: string } | null)?.room_name ?? 'Assigned Room',
          slotIndex: row.slot_index,
          domain: row.domain,
          teamCode: row.team_code,
          teamName: row.team_name,
        };
      }
    }

    const localAlloc = readLocal<SeatingAllocation>(LOCAL_ALLOCS_KEY).find(
      (a) => a.team_code === teamCode && a.is_published,
    );
    if (!localAlloc) return null;
    const localRoom = readLocal<SeatingRoom>(LOCAL_ROOMS_KEY).find(
      (r) => r.id === localAlloc.room_id,
    );
    return {
      roomName: localRoom?.room_name ?? 'Assigned Room',
      slotIndex: localAlloc.slot_index,
      domain: localAlloc.domain,
      teamCode: localAlloc.team_code,
      teamName: localAlloc.team_name,
    };
  },
};
