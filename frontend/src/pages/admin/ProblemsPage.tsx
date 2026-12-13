import {
  BarChart3,
  Edit3,
  Eye,
  EyeOff,
  Lightbulb,
  Plus,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ConfirmDialog, Dialog } from '../../components/ui/dialog';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Progress,
  Switch,
  Textarea,
} from '../../components/ui/primitives';
import { useToast } from '../../components/ui/toast';
import { problemsService, type ProblemStatementWithTeams } from '../../services/problemsService';
import { supabaseSync } from '../../services/supabaseSync';
import { parseProblemBankFile } from '../../utils/parseProblemBankDocx';

interface ProblemFormState {
  code: string;
  title: string;
  description: string;
  domain: string;
  max_teams: number;
  is_published: boolean;
}

const EMPTY_FORM: ProblemFormState = {
  code: '',
  title: '',
  description: '',
  domain: 'AI & Automation',
  max_teams: 4,
  is_published: true,
};

export function ProblemsPage() {
  const { toast } = useToast();
  const [problems, setProblems] = useState<ProblemStatementWithTeams[]>([]);
  const [viewMode, setViewMode] = useState<'cards' | 'monitor'>('cards');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProblemFormState>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<ProblemStatementWithTeams | null>(null);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImporting(true);
    try {
      const parsed = await parseProblemBankFile(file);
      if (parsed.length === 0) {
        toast({
          title: 'No statements found',
          description: 'Could not detect PS-XXX headings in this file.',
          type: 'warning',
        });
        return;
      }
      const { created, updated } = await problemsService.importBatch(parsed);
      toast({
        title: `Imported ${parsed.length} problem statements`,
        description: `${created} created, ${updated} updated & published to participants.`,
        type: 'success',
      });
    } catch (err) {
      toast({
        title: 'Import failed',
        description: err instanceof Error ? err.message : 'Unable to parse file.',
        type: 'error',
      });
    } finally {
      setImporting(false);
    }
  };

  const refresh = () => setProblems(problemsService.list());

  useEffect(() => {
    refresh();
    return problemsService.subscribe(refresh);
  }, []);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      code: `PS-0${problems.length + 1}`,
    });
    setModalOpen(true);
  };

  const openEditModal = (ps: ProblemStatementWithTeams) => {
    setEditingId(ps.id);
    setForm({
      code: ps.code,
      title: ps.title,
      description: ps.description,
      domain: ps.domain,
      max_teams: ps.max_teams,
      is_published: ps.is_published,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.code.trim()) return;

    try {
      if (editingId) {
        await problemsService.update(editingId, {
          ...form,
          max_teams: Math.max(1, Number(form.max_teams) || 1),
        });
        toast({ title: 'Problem statement updated', description: form.title, type: 'success' });
      } else {
        await problemsService.create({
          ...form,
          max_teams: Math.max(1, Number(form.max_teams) || 1),
        });
        toast({ title: 'Problem statement added', description: form.title, type: 'success' });
      }
      setModalOpen(false);
    } catch (err) {
      toast({
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save problem statement.',
        type: 'error',
      });
      void supabaseSync.hydrateAdminStore(true);
    }
  };

  const publishedCount = problems.filter((p) => p.is_published).length;
  const allPublished = problems.length > 0 && publishedCount === problems.length;

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              Statements ({problems.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('monitor')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                viewMode === 'monitor'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Monitor View
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              try {
                await problemsService.toggleAllPublished(!allPublished);
                toast({
                  title: !allPublished
                    ? 'All problem statements published'
                    : 'All problem statements hidden',
                  description: !allPublished
                    ? 'Participants can now view and select all problems.'
                    : 'Problems are hidden from participant view.',
                  type: 'info',
                });
              } catch (err) {
                toast({
                  title: 'Update failed',
                  description: err instanceof Error ? err.message : 'Unable to update visibility.',
                  type: 'error',
                });
                void supabaseSync.hydrateAdminStore(true);
              }
            }}
          >
            {allPublished ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {allPublished ? 'Hide All from Participants' : 'Publish All to Participants'}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".docx,.txt,.md"
            className="hidden"
            onChange={(e) => void handleFileUpload(e)}
          />
          <Button
            variant="outline"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="h-4 w-4" />
            {importing ? 'Importing...' : 'Upload .docx Bank'}
          </Button>
          {problems.length > 0 && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => setConfirmDeleteAll(true)}
            >
              <Trash2 className="h-4 w-4" />
              Delete All PS
            </Button>
          )}
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Problem Statement
          </Button>
        </div>
      </div>

      {problems.length === 0 ? (
        <EmptyState
          icon={<Lightbulb className="h-6 w-6" />}
          title="No problem statements yet"
          description="Create problem statements for teams to choose from once the hackathon starts."
          action={<Button onClick={openCreateModal}>Add Problem Statement</Button>}
        />
      ) : viewMode === 'cards' ? (
        <div className="grid gap-4 md:grid-cols-2">
          {problems.map((ps) => {
            const atLimit = ps.selected_count >= ps.max_teams;
            return (
              <Card key={ps.id} className="flex flex-col justify-between">
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="indigo">{ps.code}</Badge>
                        <Badge variant="outline">{ps.domain}</Badge>
                        <Badge variant={ps.is_published ? 'success' : 'warning'}>
                          {ps.is_published ? 'Published' : 'Hidden'}
                        </Badge>
                      </div>
                      <CardTitle className="pt-1 text-base">{ps.title}</CardTitle>
                    </div>

                    <div className="flex items-center gap-2">
                      <Switch
                        checked={ps.is_published}
                        ariaLabel={`Toggle visibility for ${ps.title}`}
                        onCheckedChange={async (checked) => {
                          try {
                            await problemsService.togglePublish(ps.id, checked);
                            toast({
                              title: checked ? 'Published' : 'Hidden',
                              description: `${ps.code} is now ${checked ? 'visible to' : 'hidden from'} participants.`,
                              type: 'info',
                            });
                          } catch (err) {
                            toast({
                              title: 'Update failed',
                              description: err instanceof Error ? err.message : 'Unable to update visibility.',
                              type: 'error',
                            });
                            void supabaseSync.hydrateAdminStore(true);
                          }
                        }}
                      />
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5 text-xs leading-relaxed whitespace-pre-line text-slate-700 dark:border-[#222] dark:bg-[#0b0b0b] dark:text-[#ccc]">
                    {ps.description}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-600 dark:text-slate-400">
                        Team Capacity
                      </span>
                      <span
                        className={`font-semibold ${
                          atLimit ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {ps.selected_count} / {ps.max_teams} teams
                      </span>
                    </div>
                    <Progress
                      value={ps.selected_count}
                      max={ps.max_teams}
                      barClassName={atLimit ? 'bg-rose-500 dark:bg-rose-500' : undefined}
                    />
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                    <div className="flex flex-wrap gap-1">
                      {ps.selected_teams.length === 0 ? (
                        <span className="text-xs text-slate-400">No teams picked yet</span>
                      ) : (
                        ps.selected_teams.map((t) => (
                          <Badge key={t.id} variant="default">
                            {t.name}
                          </Badge>
                        ))
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button variant="ghost" size="sm" onClick={() => openEditModal(ps)}>
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleteTarget(ps)}
                        className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        /* Monitor View */
        <Card>
          <CardHeader>
            <CardTitle>Problem Selection Monitor</CardTitle>
            <CardDescription>
              Real-time slot utilization and participating teams per problem statement
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {problems.map((ps) => {
              const pct = ps.max_teams > 0 ? Math.round((ps.selected_count / ps.max_teams) * 100) : 0;
              return (
                <div
                  key={ps.id}
                  className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="indigo">{ps.code}</Badge>
                      <h4 className="font-semibold text-slate-900 dark:text-white">{ps.title}</h4>
                      <Badge variant="outline">{ps.domain}</Badge>
                    </div>
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {ps.selected_count} / {ps.max_teams} slots ({pct}%)
                    </span>
                  </div>
                  <Progress value={ps.selected_count} max={ps.max_teams} className="mt-3" />
                  <div className="mt-3 flex flex-wrap gap-2">
                    {ps.selected_teams.length === 0 ? (
                      <span className="text-xs text-slate-400">No teams assigned</span>
                    ) : (
                      ps.selected_teams.map((t) => (
                        <div
                          key={t.id}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
                        >
                          <Users className="h-3 w-3 text-indigo-500" />
                          <span className="font-medium">{t.name}</span>
                          <span className="text-slate-400">({t.member_count})</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Create / Edit Modal */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Problem Statement' : 'Add Problem Statement'}
        description="Configure track details and maximum allowed team slots."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Problem Code</label>
              <Input
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                placeholder="PS-01"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Domain / Track</label>
              <Input
                value={form.domain}
                onChange={(e) => setForm((f) => ({ ...f, domain: e.target.value }))}
                placeholder="FinTech & Security"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Title</label>
            <Input
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Autonomous Campus Energy Optimizer"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">Description</label>
            <Textarea
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Describe the problem, expected deliverables, and constraints..."
              required
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="w-36">
              <label className="mb-1 block text-xs font-medium">Max Teams Allowed</label>
              <Input
                type="number"
                min={1}
                max={50}
                value={form.max_teams}
                onChange={(e) => setForm((f) => ({ ...f, max_teams: Number(e.target.value) }))}
                required
              />
            </div>
            <label className="flex items-center gap-2.5 pt-4 text-xs font-medium">
              <Switch
                checked={form.is_published}
                onCheckedChange={(checked) => setForm((f) => ({ ...f, is_published: checked }))}
              />
              Publish to participants
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingId ? 'Save Changes' : 'Create Statement'}</Button>
          </div>
        </form>
      </Dialog>

      {/* Delete confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            const target = deleteTarget;
            setDeleteTarget(null);
            try {
              await problemsService.remove(target.id);
              toast({
                title: 'Problem statement deleted',
                description: `${target.code} was removed.`,
                type: 'info',
              });
            } catch (err) {
              toast({
                title: 'Delete failed',
                description: err instanceof Error ? err.message : 'Unable to delete problem statement.',
                type: 'error',
              });
              void supabaseSync.hydrateAdminStore(true);
            }
          }
        }}
        title="Delete Problem Statement"
        description={`Are you sure you want to delete "${deleteTarget?.title}"? Any teams assigned to it will have their selection cleared.`}
        confirmLabel="Delete"
      />

      <ConfirmDialog
        open={confirmDeleteAll}
        onClose={() => setConfirmDeleteAll(false)}
        onConfirm={async () => {
          setConfirmDeleteAll(false);
          try {
            await problemsService.removeAll();
            toast({
              title: 'All problem statements deleted',
              description: 'Problem bank cleared.',
              type: 'info',
            });
          } catch (err) {
            toast({
              title: 'Delete failed',
              description: err instanceof Error ? err.message : 'Unable to delete all problem statements.',
              type: 'error',
            });
            void supabaseSync.hydrateAdminStore(true);
          }
        }}
        title="Delete All Problem Statements"
        description={`Remove all ${problems.length} problem statements? Any team selections will be cleared.`}
        confirmLabel="Delete All"
      />
    </div>
  );
}
