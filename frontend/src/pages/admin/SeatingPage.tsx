import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Eye,
  Plus,
  RefreshCw,
  Shuffle,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from '../../components/ui/primitives';
import { useToast } from '../../components/ui/toast';
import { downloadSeatingArrangementPdf } from '../../features/seating/seatingPdf';
import {
  DEFAULT_EVENT_ID,
  generateSeatingAllocations,
  seatingService,
  type SeatingAllocation,
  type SeatingRoom,
  type SeatingTeamSource,
} from '../../features/seating/seatingService';

export function SeatingPage() {
  const { toast } = useToast();
  const [rooms, setRooms] = useState<SeatingRoom[]>([]);
  const [teams, setTeams] = useState<SeatingTeamSource[]>([]);
  const [allocations, setAllocations] = useState<SeatingAllocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tableMissing, setTableMissing] = useState(false);
  const [onlyFormedTeams, setOnlyFormedTeams] = useState(true);
  const [previewMode, setPreviewMode] = useState(false);

  // Add room form
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomCapacity, setNewRoomCapacity] = useState(10);

  // Edit room inline
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [editRoomName, setEditRoomName] = useState('');
  const [editRoomCapacity, setEditRoomCapacity] = useState(10);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [roomRes, teamList, allocList] = await Promise.all([
        seatingService.listRooms(),
        seatingService.fetchTeamsWithDomains(),
        seatingService.listAllocations(),
      ]);
      setRooms(roomRes.rooms);
      setTableMissing(roomRes.tableMissing);
      setTeams(teamList);
      setAllocations(allocList);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const eligibleTeams = useMemo(
    () => (onlyFormedTeams ? teams.filter((t) => t.is_formed) : teams),
    [teams, onlyFormedTeams],
  );

  const totalCapacity = useMemo(
    () => rooms.reduce((sum, r) => sum + r.capacity, 0),
    [rooms],
  );

  const isPublished = useMemo(
    () => allocations.length > 0 && allocations.every((a) => a.is_published),
    [allocations],
  );

  const allocatedTeamIds = useMemo(
    () => new Set(allocations.map((a) => a.team_id)),
    [allocations],
  );

  const unallocatedTeams = useMemo(
    () => eligibleTeams.filter((t) => !allocatedTeamIds.has(t.id)),
    [eligibleTeams, allocatedTeamIds],
  );

  const handleAddRoom = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newRoomName.trim();
    if (!trimmed) return;
    const cap = Math.max(1, Math.floor(newRoomCapacity || 1));
    const nextRoom: SeatingRoom = {
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `room-${Date.now()}`,
      event_id: DEFAULT_EVENT_ID,
      room_name: trimmed,
      capacity: cap,
      sort_order: rooms.length,
    };
    const nextRooms = [...rooms, nextRoom];
    setSaving(true);
    try {
      const saved = await seatingService.saveRooms(nextRooms);
      setRooms(saved);
      setNewRoomName('');
      setNewRoomCapacity(10);
      toast({ title: 'Room added', description: `${trimmed} (${cap} teams)`, type: 'success' });
    } catch (err) {
      toast({
        title: 'Failed to add room',
        description: err instanceof Error ? err.message : 'Unable to save room.',
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRoomEdit = async (roomId: string) => {
    const trimmed = editRoomName.trim();
    if (!trimmed) return;
    const cap = Math.max(1, Math.floor(editRoomCapacity || 1));
    const currentUsed = allocations.filter((a) => a.room_id === roomId).length;
    if (cap < currentUsed) {
      toast({
        title: 'Capacity too small',
        description: `${currentUsed} teams are currently allocated to this room. Reassign or regenerate first.`,
        type: 'warning',
      });
      return;
    }
    const nextRooms = rooms.map((r) =>
      r.id === roomId ? { ...r, room_name: trimmed, capacity: cap } : r,
    );
    setSaving(true);
    try {
      const saved = await seatingService.saveRooms(nextRooms);
      setRooms(saved);
      setEditingRoomId(null);
      toast({ title: 'Room updated', type: 'success' });
    } catch (err) {
      toast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Unable to update room.',
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleMoveRoom = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= rooms.length) return;
    const copy = [...rooms];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setSaving(true);
    try {
      const saved = await seatingService.saveRooms(copy);
      setRooms(saved);
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveRoom = async (roomId: string) => {
    const remainingRooms = rooms.filter((r) => r.id !== roomId);
    const remainingAllocations = allocations.filter((a) => a.room_id !== roomId);
    setSaving(true);
    try {
      await seatingService.saveAllocations(remainingAllocations);
      const savedRooms = await seatingService.saveRooms(remainingRooms);
      setRooms(savedRooms);
      setAllocations(remainingAllocations);
      toast({ title: 'Room removed', type: 'info' });
    } finally {
      setSaving(false);
    }
  };

  const handleGenerate = async (mode: 'fresh' | 'late-only') => {
    if (rooms.length === 0) {
      toast({ title: 'Add at least one room first', type: 'warning' });
      return;
    }
    if (eligibleTeams.length === 0) {
      toast({ title: 'No eligible teams found', type: 'warning' });
      return;
    }
    if (mode === 'fresh' && isPublished) {
      const ok = window.confirm(
        'Seating is already published. Regenerating will reshuffle all teams and unpublish until you publish again. Continue?',
      );
      if (!ok) return;
    }

    setSaving(true);
    try {
      const { allocations: nextAllocs, unallocatedTeams: leftover } =
        generateSeatingAllocations({
          rooms,
          teams: eligibleTeams,
          existingAllocations: allocations,
          preserveExisting: mode === 'late-only',
          isPublished: mode === 'late-only' ? isPublished : false,
        });

      await seatingService.saveAllocations(nextAllocs);
      setAllocations(nextAllocs);
      toast({
        title:
          mode === 'late-only'
            ? 'Late Registrations Assigned'
            : 'Domain-Wise Seating Generated',
        description:
          leftover.length > 0
            ? `${nextAllocs.length} teams seated · ${leftover.length} teams unallocated (increase room capacity).`
            : `${nextAllocs.length} teams allocated across ${rooms.length} rooms.`,
        type: leftover.length > 0 ? 'warning' : 'success',
      });
    } catch (err) {
      toast({
        title: 'Allocation failed',
        description: err instanceof Error ? err.message : 'Unable to save allocations.',
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReassignTeamRoom = async (teamId: string, nextRoomId: string) => {
    const targetRoom = rooms.find((r) => r.id === nextRoomId);
    if (!targetRoom) return;
    const roomAllocs = allocations.filter((a) => a.room_id === nextRoomId && a.team_id !== teamId);
    if (roomAllocs.length >= targetRoom.capacity) {
      toast({
        title: 'Room is full',
        description: `${targetRoom.room_name} has reached its capacity (${targetRoom.capacity}).`,
        type: 'warning',
      });
      return;
    }
    const usedSlots = new Set(roomAllocs.map((a) => a.slot_index));
    let nextSlot = 1;
    while (usedSlots.has(nextSlot) && nextSlot <= targetRoom.capacity) nextSlot++;

    const nextAllocs = allocations.map((a) =>
      a.team_id === teamId ? { ...a, room_id: nextRoomId, slot_index: nextSlot } : a,
    );
    setSaving(true);
    try {
      await seatingService.saveAllocations(nextAllocs);
      setAllocations(nextAllocs);
      toast({
        title: 'Team reassigned',
        description: `Moved to ${targetRoom.room_name} (Slot #${nextSlot}).`,
        type: 'success',
      });
    } catch (err) {
      toast({
        title: 'Reassignment failed',
        description: err instanceof Error ? err.message : 'Unable to move team.',
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (publish: boolean) => {
    if (allocations.length === 0) {
      toast({ title: 'Generate seating allocations first', type: 'warning' });
      return;
    }
    setSaving(true);
    try {
      await seatingService.setPublishedState(publish);
      setAllocations((prev) => prev.map((a) => ({ ...a, is_published: publish })));
      toast({
        title: publish ? 'Seating Published' : 'Seating Unpublished',
        description: publish
          ? 'Participants can now view their allocated room on their dashboard.'
          : 'Room allocations are now hidden from participant dashboards.',
        type: 'success',
      });
    } catch (err) {
      toast({
        title: 'Publish update failed',
        description: err instanceof Error ? err.message : 'Unable to update publish state.',
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {tableMissing && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
          <strong>Database migration pending:</strong> Run{' '}
          <code>20261216010000_ptp_seating_arrangement.sql</code> in Supabase SQL Editor to persist
          rooms &amp; seating allocations in Supabase (using local browser fallback meanwhile).
        </div>
      )}

      {/* Top Controls & Summary */}
      <Card>
        <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              Automatic Seating Arrangement
              {isPublished ? (
                <Badge variant="success">
                  <CheckCircle2 className="h-3 w-3" /> Published
                </Badge>
              ) : (
                <Badge variant="default">Draft</Badge>
              )}
            </CardTitle>
            <CardDescription>
              Domain-wise shuffled allocation: groups teams by PS domain, shuffles within each
              domain, distributes via round-robin, and fills top-listed rooms first.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadAll()}
              disabled={loading || saving}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPreviewMode((v) => !v)}
              disabled={allocations.length === 0}
            >
              <Eye className="h-3.5 w-3.5" />
              {previewMode ? 'Edit View' : 'Preview'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={allocations.length === 0}
              onClick={() =>
                void downloadSeatingArrangementPdf({
                  rooms,
                  allocations,
                  mode: 'room-wise',
                })
              }
            >
              <Download className="h-3.5 w-3.5" />
              Room-wise PDF
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={allocations.length === 0}
              onClick={() =>
                void downloadSeatingArrangementPdf({
                  rooms,
                  allocations,
                  mode: 'consolidated',
                })
              }
            >
              <Download className="h-3.5 w-3.5" />
              Consolidated PDF
            </Button>
            {isPublished ? (
              <Button
                variant="outline"
                size="sm"
                disabled={saving}
                onClick={() => void handleTogglePublish(false)}
              >
                Unpublish
              </Button>
            ) : (
              <Button
                size="sm"
                disabled={saving || allocations.length === 0}
                onClick={() => void handleTogglePublish(true)}
              >
                <Upload className="h-3.5 w-3.5" />
                Publish Seating
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#222] bg-[#0b0b0b] p-3">
              <p className="text-xs text-[#888]">Eligible Teams</p>
              <p className="mt-1 text-xl font-bold text-white">{eligibleTeams.length}</p>
            </div>
            <div className="rounded-xl border border-[#222] bg-[#0b0b0b] p-3">
              <p className="text-xs text-[#888]">Total Room Capacity</p>
              <p className="mt-1 text-xl font-bold text-white">{totalCapacity} teams</p>
            </div>
            <div className="rounded-xl border border-[#222] bg-[#0b0b0b] p-3">
              <p className="text-xs text-[#888]">Allocated Teams</p>
              <p className="mt-1 text-xl font-bold text-emerald-400">{allocations.length}</p>
            </div>
            <div className="rounded-xl border border-[#222] bg-[#0b0b0b] p-3">
              <p className="text-xs text-[#888]">Unallocated / Late</p>
              <p
                className={`mt-1 text-xl font-bold ${
                  unallocatedTeams.length > 0 ? 'text-amber-400' : 'text-[#888]'
                }`}
              >
                {unallocatedTeams.length}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#222] pt-3">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyFormedTeams}
                onChange={(e) => setOnlyFormedTeams(e.target.checked)}
                className="h-4 w-4 accent-emerald-500"
              />
              <span>Only Complete / Submitted Teams (`is_formed = true`)</span>
            </label>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={saving || rooms.length === 0 || unallocatedTeams.length === 0}
                onClick={() => void handleGenerate('late-only')}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Assign Late Teams to Vacant Slots ({unallocatedTeams.length})
              </Button>
              <Button
                size="sm"
                disabled={saving || rooms.length === 0 || eligibleTeams.length === 0}
                onClick={() => void handleGenerate('fresh')}
              >
                <Shuffle className="h-3.5 w-3.5" />
                {allocations.length > 0 ? 'Shuffle & Regenerate' : 'Generate Allocation'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Rooms Configuration */}
      {!previewMode && (
        <Card>
          <CardHeader>
            <CardTitle>Rooms &amp; Team Capacities</CardTitle>
            <CardDescription>
              Top-listed rooms are filled completely first. Reorder rooms with the arrows.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={(e) => void handleAddRoom(e)} className="flex flex-wrap gap-2">
              <Input
                className="flex-1 min-w-[200px]"
                placeholder="Room Name / Number (e.g. Lab 301)"
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                required
              />
              <Input
                type="number"
                min={1}
                max={200}
                className="w-36"
                placeholder="Team capacity"
                value={newRoomCapacity}
                onChange={(e) => setNewRoomCapacity(Number(e.target.value))}
                required
              />
              <Button type="submit" disabled={saving}>
                <Plus className="h-4 w-4" /> Add Room
              </Button>
            </form>

            <div className="space-y-2">
              {rooms.map((room, idx) => {
                const usedCount = allocations.filter((a) => a.room_id === room.id).length;
                const isEditing = editingRoomId === room.id;
                return (
                  <div
                    key={room.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#222] bg-[#0b0b0b] px-4 py-2.5 text-xs"
                  >
                    {isEditing ? (
                      <div className="flex flex-1 flex-wrap items-center gap-2">
                        <Input
                          className="max-w-xs"
                          value={editRoomName}
                          onChange={(e) => setEditRoomName(e.target.value)}
                        />
                        <Input
                          type="number"
                          min={1}
                          max={200}
                          className="w-28"
                          value={editRoomCapacity}
                          onChange={(e) => setEditRoomCapacity(Number(e.target.value))}
                        />
                        <Button size="sm" onClick={() => void handleSaveRoomEdit(room.id)}>
                          Save
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingRoomId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[#666]">#{idx + 1}</span>
                        <span className="text-sm font-semibold text-white">{room.room_name}</span>
                        <Badge variant={usedCount >= room.capacity ? 'success' : 'default'}>
                          {usedCount} / {room.capacity} teams
                        </Badge>
                      </div>
                    )}

                    {!isEditing && (
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={idx === 0 || saving}
                          onClick={() => void handleMoveRoom(idx, -1)}
                          title="Move Up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={idx === rooms.length - 1 || saving}
                          onClick={() => void handleMoveRoom(idx, 1)}
                          title="Move Down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingRoomId(room.id);
                            setEditRoomName(room.room_name);
                            setEditRoomCapacity(room.capacity);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={saving}
                          onClick={() => void handleRemoveRoom(room.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
              {rooms.length === 0 && (
                <p className="py-4 text-center text-xs text-[#888]">
                  No rooms configured yet. Add rooms above to start seating allocation.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Unallocated Warning */}
      {unallocatedTeams.length > 0 && allocations.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <strong>{unallocatedTeams.length} team(s) not yet seated:</strong>{' '}
            {unallocatedTeams.map((t) => `${t.name} (${t.code})`).join(', ')}. Add more room
            capacity and click <strong>Assign Late Teams to Vacant Slots</strong>.
          </div>
        </div>
      )}

      {/* Room-by-Room Preview & Manual Reassignment */}
      <div className="grid gap-4">
        {rooms.map((room) => {
          const roomAllocs = allocations
            .filter((a) => a.room_id === room.id)
            .sort((a, b) => a.slot_index - b.slot_index);

          return (
            <Card key={room.id}>
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="text-base">{room.room_name}</CardTitle>
                  <CardDescription>
                    Allocated {roomAllocs.length} of {room.capacity} team slots
                  </CardDescription>
                </div>
                <Badge variant={roomAllocs.length === room.capacity ? 'success' : 'indigo'}>
                  {roomAllocs.length} / {room.capacity}
                </Badge>
              </CardHeader>
              <CardContent>
                {roomAllocs.length === 0 ? (
                  <p className="py-3 text-xs text-[#888]">No teams allocated to this room yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#222] text-[#888]">
                          <th className="py-2 pr-3">Slot</th>
                          <th className="py-2 pr-3">Team ID</th>
                          <th className="py-2 pr-3">Team Name</th>
                          <th className="py-2 pr-3">Domain</th>
                          <th className="py-2 pr-3">Members</th>
                          {!previewMode && <th className="py-2 text-right">Reassign Room</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1a1a1a]">
                        {roomAllocs.map((alloc) => (
                          <tr key={alloc.team_id}>
                            <td className="py-2 pr-3 font-mono text-[#888]">#{alloc.slot_index}</td>
                            <td className="py-2 pr-3 font-mono text-indigo-300">
                              {alloc.team_code}
                            </td>
                            <td className="py-2 pr-3 font-semibold text-white">
                              {alloc.team_name}
                            </td>
                            <td className="py-2 pr-3">
                              <Badge variant="default">{alloc.domain}</Badge>
                            </td>
                            <td className="py-2 pr-3">{alloc.member_count}</td>
                            {!previewMode && (
                              <td className="py-2 text-right">
                                <Select
                                  className="ml-auto h-7 w-44 text-xs"
                                  value={alloc.room_id}
                                  disabled={saving}
                                  onChange={(e) =>
                                    void handleReassignTeamRoom(alloc.team_id, e.target.value)
                                  }
                                >
                                  {rooms.map((r) => {
                                    const used = allocations.filter(
                                      (a) => a.room_id === r.id && a.team_id !== alloc.team_id,
                                    ).length;
                                    const full = used >= r.capacity;
                                    return (
                                      <option key={r.id} value={r.id} disabled={full}>
                                        {r.room_name} ({used}/{r.capacity})
                                      </option>
                                    );
                                  })}
                                </Select>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
