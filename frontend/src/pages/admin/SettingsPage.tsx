import {
  Plus,
  RotateCcw,
  Save,
  Shield,
  Sliders,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ConfirmDialog } from '../../components/ui/dialog';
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
  Switch,
} from '../../components/ui/primitives';
import { useToast } from '../../components/ui/toast';
import { formatDateTime } from '../../lib/utils';
import { settingsService } from '../../services/settingsService';
import type { AdminAccount, EvaluationCriterion, HackathonSettings } from '../../types/admin';

export function SettingsPage() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<HackathonSettings>(() => settingsService.getSettings());

  const [hackathonName, setHackathonName] = useState(settings.hackathon_name);
  const [eventDate, setEventDate] = useState(settings.event_date);
  const [venue, setVenue] = useState(settings.venue);
  const [minTeamSize, setMinTeamSize] = useState(settings.min_team_size);
  const [maxTeamSize, setMaxTeamSize] = useState(settings.max_team_size);

  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<AdminAccount['role']>('organizer');

  const [newCritName, setNewCritName] = useState('');
  const [newCritDesc, setNewCritDesc] = useState('');

  const [removeAdminTarget, setRemoveAdminTarget] = useState<AdminAccount | null>(null);
  const [confirmResetDemo, setConfirmResetDemo] = useState(false);

  useEffect(() => {
    return settingsService.subscribe(() => {
      const next = settingsService.getSettings();
      setSettings(next);
    });
  }, []);

  const handleSaveGeneral = (e: FormEvent) => {
    e.preventDefault();
    const minVal = Math.max(1, Number(minTeamSize) || 1);
    const maxVal = Math.max(minVal, Number(maxTeamSize) || minVal);
    settingsService.updateSettings({
      hackathon_name: hackathonName.trim(),
      event_date: eventDate,
      venue: venue.trim(),
      min_team_size: minVal,
      max_team_size: maxVal,
    });
    toast({
      title: 'Settings saved',
      description: 'Event configuration and team size limits updated.',
      type: 'success',
    });
  };

  const handleAddAdmin = (e: FormEvent) => {
    e.preventDefault();
    if (!newAdminName.trim() || !newAdminEmail.trim()) return;
    settingsService.addAdminAccount({
      name: newAdminName.trim(),
      email: newAdminEmail.trim().toLowerCase(),
      role: newAdminRole,
    });
    setNewAdminName('');
    setNewAdminEmail('');
    toast({
      title: 'Admin account added',
      description: `Granted ${newAdminRole.replace('_', ' ')} access to ${newAdminEmail}.`,
      type: 'success',
    });
  };

  const handleAddCriterion = (e: FormEvent) => {
    e.preventDefault();
    if (!newCritName.trim()) return;
    const next: EvaluationCriterion[] = [
      ...settings.evaluation_criteria,
      {
        id: `c-${Date.now()}`,
        name: newCritName.trim(),
        description: newCritDesc.trim() || 'Judge evaluation metric',
        max_score: 10,
        weight: 1,
      },
    ];
    settingsService.updateCriteria(next);
    setNewCritName('');
    setNewCritDesc('');
    toast({ title: 'Criterion added', type: 'success' });
  };

  const handleRemoveCriterion = (id: string) => {
    if (settings.evaluation_criteria.length <= 1) {
      toast({
        title: 'Cannot remove',
        description: 'At least one evaluation criterion is required.',
        type: 'warning',
      });
      return;
    }
    settingsService.updateCriteria(settings.evaluation_criteria.filter((c) => c.id !== id));
    toast({ title: 'Criterion removed', type: 'info' });
  };

  return (
    <div className="space-y-6">
      {/* General Event Config */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-indigo-500" />
            Hackathon Configuration
          </CardTitle>
          <CardDescription>
            Core event details, team size constraints, and live operational toggles
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveGeneral} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Hackathon Name
                </label>
                <Input
                  value={hackathonName}
                  onChange={(e) => setHackathonName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Event Date
                </label>
                <Input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Venue
                </label>
                <Input value={venue} onChange={(e) => setVenue(e.target.value)} required />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Minimum Team Size (default 4)
                </label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={minTeamSize}
                  onChange={(e) => setMinTeamSize(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Maximum Team Size (default 6)
                </label>
                <Input
                  type="number"
                  min={1}
                  max={12}
                  value={maxTeamSize}
                  onChange={(e) => setMaxTeamSize(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 dark:border-slate-800">
              <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    Registration Open
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Allow new participants to register on the user side
                  </p>
                </div>
                <Switch
                  checked={settings.registration_open}
                  onCheckedChange={(checked) => {
                    settingsService.updateSettings({ registration_open: checked });
                    toast({
                      title: checked ? 'Registrations opened' : 'Registrations closed',
                      type: 'info',
                    });
                  }}
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    Attendance Scanning Optional
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Allow teams to select problems without venue QR check-in
                  </p>
                </div>
                <Switch
                  checked={settings.attendance_optional}
                  onCheckedChange={(checked) => {
                    settingsService.updateSettings({ attendance_optional: checked });
                    toast({
                      title: checked
                        ? 'Attendance scanning set to optional'
                        : 'Attendance scanning required',
                      type: 'info',
                    });
                  }}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit">
                <Save className="h-4 w-4" />
                Save Event Settings
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Evaluation Criteria Management */}
        <Card>
          <CardHeader>
            <CardTitle>Evaluation Criteria (0–10 each)</CardTitle>
            <CardDescription>
              Customize rubric criteria used by judges in Project Evaluation
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              {settings.evaluation_criteria.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 dark:border-slate-800"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">{c.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{c.description}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemoveCriterion(c.id)}
                    className="text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddCriterion} className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Add New Criterion
              </p>
              <div className="flex gap-2">
                <Input
                  value={newCritName}
                  onChange={(e) => setNewCritName(e.target.value)}
                  placeholder="Criterion name (e.g. Scalability)"
                />
                <Button type="submit" variant="outline">
                  <Plus className="h-4 w-4" />
                  Add
                </Button>
              </div>
              <Input
                value={newCritDesc}
                onChange={(e) => setNewCritDesc(e.target.value)}
                placeholder="Short description (optional)"
              />
            </form>
          </CardContent>
        </Card>

        {/* Admin Account Management */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-indigo-500" />
              Admin Account Management
            </CardTitle>
            <CardDescription>Organizers and volunteers with console access</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              {settings.admin_accounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                        {acc.name}
                      </p>
                      <Badge variant={acc.role === 'super_admin' ? 'indigo' : 'outline'}>
                        {acc.role.replace('_', ' ')}
                      </Badge>
                    </div>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {acc.email} • Added {formatDateTime(acc.added_at)}
                    </p>
                  </div>
                  {acc.role !== 'super_admin' && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setRemoveAdminTarget(acc)}
                      className="text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleAddAdmin} className="space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Invite Organizer / Volunteer
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="Full name"
                  required
                />
                <Select
                  value={newAdminRole}
                  onChange={(e) => setNewAdminRole(e.target.value as AdminAccount['role'])}
                >
                  <option value="organizer">Organizer</option>
                  <option value="volunteer">Volunteer (Check-in)</option>
                </Select>
              </div>
              <div className="flex gap-2">
                <Input
                  type="email"
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="organizer@college.edu"
                  required
                />
                <Button type="submit" variant="outline">
                  <UserPlus className="h-4 w-4" />
                  Add
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Demo Data Reset */}
      <Card className="border-rose-200/80 dark:border-rose-500/20">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
              Reset Mock Demo Store
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Restore all participants, teams, check-ins, timer state, and evaluations to initial
              seed values.
            </p>
          </div>
          <Button variant="danger" size="sm" onClick={() => setConfirmResetDemo(true)}>
            <RotateCcw className="h-4 w-4" />
            Reset Demo Data
          </Button>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(removeAdminTarget)}
        onClose={() => setRemoveAdminTarget(null)}
        onConfirm={() => {
          if (removeAdminTarget) {
            settingsService.removeAdminAccount(removeAdminTarget.id);
            toast({
              title: 'Admin removed',
              description: `${removeAdminTarget.email} no longer has access.`,
              type: 'info',
            });
            setRemoveAdminTarget(null);
          }
        }}
        title="Remove Admin Account"
        description={`Revoke admin console access for ${removeAdminTarget?.name} (${removeAdminTarget?.email})?`}
        confirmLabel="Remove Account"
      />

      <ConfirmDialog
        open={confirmResetDemo}
        onClose={() => setConfirmResetDemo(false)}
        onConfirm={() => {
          settingsService.resetDemoData();
          setConfirmResetDemo(false);
          toast({
            title: 'Demo store reset',
            description: 'All PixelHacks mock tables restored to initial state.',
            type: 'info',
          });
        }}
        title="Reset All Mock Data?"
        description="Any local edits to teams, attendance check-ins, timer, scores, or templates will be restored to default seed data."
        confirmLabel="Reset Data"
      />
    </div>
  );
}
