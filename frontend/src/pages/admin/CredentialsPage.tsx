import { Check, Copy, Eye, EyeOff, KeyRound, Plus, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from '../../components/ui/primitives';
import { useToast } from '../../components/ui/toast';
import {
  ADMIN_PERMISSION_ROUTES,
  DEFAULT_RESTRICTED_ADMIN_ROUTES,
  isSuperAdminEmail,
} from '../../config/adminAccess';
import { backupServerUrl } from '../../lib/supabase';

export interface AdminCredentialSlot {
  slot: number;
  label: string;
  email: string;
  password: string;
  allowedRoutes?: string[];
}

const STORAGE_KEY = 'ptp_admin_credentials_v1';

const DEFAULT_SLOTS: AdminCredentialSlot[] = [
  {
    slot: 1,
    label: 'Primary Organizer',
    email: 'allenkisairakesh@gmail.com',
    password: ['Asr', '$', '2115'].join(''),
  },
  {
    slot: 2,
    label: 'Co-Organizer 2',
    email: '',
    password: '',
  },
  {
    slot: 3,
    label: 'Co-Organizer 3',
    email: '',
    password: '',
  },
];

function loadCredentialSlots(): AdminCredentialSlot[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SLOTS;
    const parsed = JSON.parse(raw) as AdminCredentialSlot[];
    if (!Array.isArray(parsed) || parsed.length < 1) return DEFAULT_SLOTS;
    return parsed;
  } catch {
    return DEFAULT_SLOTS;
  }
}

export function CredentialsPage() {
  const { toast } = useToast();
  const [slots, setSlots] = useState<AdminCredentialSlot[]>(() => loadCredentialSlots());
  const [visiblePasswords, setVisiblePasswords] = useState<Record<number, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const updateSlot = (
    slotNum: number,
    patch: Partial<Omit<AdminCredentialSlot, 'slot'>>,
  ) => {
    setSlots((prev) =>
      prev.map((item) => (item.slot === slotNum ? { ...item, ...patch } : item)),
    );
  };

  const handleAddCredential = () => {
    setSlots((prev) => {
      const nextSlot = prev.reduce((max, item) => Math.max(max, item.slot), 0) + 1;
      return [
        ...prev,
        {
          slot: nextSlot,
          label: `Co-Organizer ${nextSlot}`,
          email: '',
          password: '',
          allowedRoutes: [...DEFAULT_RESTRICTED_ADMIN_ROUTES],
        },
      ];
    });
  };

  const handleRemoveCredential = (slotNum: number) => {
    setSlots((prev) => prev.filter((item) => item.slot !== slotNum));
  };

  const handleCopy = async (key: string, value: string, label: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast({ title: 'Copied', description: `${label} copied to clipboard.`, type: 'info' });
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      toast({ title: 'Copy failed', description: 'Unable to copy to clipboard.', type: 'error' });
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(slots));
      const configuredCount = slots.filter(
        (s) => s.email.trim() && s.password.trim().length >= 6,
      ).length;

      try {
        const res = await fetch(`${backupServerUrl}/api/admin/sync-credentials`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slots }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          provisioned?: string[];
          errors?: string[];
        };
        if (!res.ok || data.errors?.length) {
          toast({
            title: 'Saved locally with sync warning',
            description: data.errors?.join('; ') || 'Could not sync all accounts to Supabase Auth.',
            type: 'warning',
          });
          return;
        }
        toast({
          title: 'Admin credentials saved & synced',
          description: `Provisioned ${data.provisioned?.length ?? configuredCount} organizer login(s) in Supabase Auth.`,
          type: 'success',
        });
      } catch {
        toast({
          title: 'Saved locally only',
          description: 'Backend server unreachable — start/check Render backend to sync to Supabase Auth.',
          type: 'warning',
        });
      }
    } catch {
      toast({
        title: 'Save failed',
        description: 'Could not persist credential slots.',
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Admin Login Credentials
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage organizer login credentials for the Prompt to Product Admin Console. Add or remove slots anytime.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="success">
            <ShieldCheck className="h-3.5 w-3.5" />
            {slots.length} Credential {slots.length === 1 ? 'Option' : 'Options'}
          </Badge>
          <Button type="button" variant="outline" size="sm" onClick={handleAddCredential}>
            <Plus className="h-4 w-4" />
            Add Credential
          </Button>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-3">
          {slots.map((item) => {
            const isVisible = Boolean(visiblePasswords[item.slot]);
            const isConfigured = Boolean(item.email.trim() && item.password.trim());

            return (
              <Card key={item.slot}>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        <KeyRound className="h-4 w-4" />
                      </span>
                      <div>
                        <CardTitle className="text-sm">Credential {item.slot}</CardTitle>
                        <CardDescription className="text-xs">
                          {item.slot === 1 ? 'Default Admin' : `Optional Admin ${item.slot}`}
                        </CardDescription>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={isConfigured ? 'success' : 'default'}>
                        {isConfigured ? 'Active' : 'Empty'}
                      </Badge>
                      {slots.length > 1 && item.slot !== 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCredential(item.slot)}
                          title="Remove credential slot"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-rose-500/30 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Role / Label
                    </label>
                    <Input
                      value={item.label}
                      onChange={(e) => updateSlot(item.slot, { label: e.target.value })}
                      placeholder={`Organizer ${item.slot}`}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Admin Email
                    </label>
                    <div className="flex items-center gap-1.5">
                      <Input
                        type="email"
                        value={item.email}
                        onChange={(e) => updateSlot(item.slot, { email: e.target.value })}
                        placeholder="organizer@college.edu"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!item.email}
                        onClick={() =>
                          void handleCopy(`email-${item.slot}`, item.email, 'Admin email')
                        }
                        title="Copy email"
                      >
                        {copiedKey === `email-${item.slot}` ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Password
                    </label>
                    <div className="flex items-center gap-1.5">
                      <Input
                        type={isVisible ? 'text' : 'password'}
                        value={item.password}
                        onChange={(e) => updateSlot(item.slot, { password: e.target.value })}
                        placeholder="Enter password"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setVisiblePasswords((prev) => ({
                            ...prev,
                            [item.slot]: !prev[item.slot],
                          }))
                        }
                        title={isVisible ? 'Hide password' : 'Show password'}
                      >
                        {isVisible ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!item.password}
                        onClick={() =>
                          void handleCopy(`pass-${item.slot}`, item.password, 'Password')
                        }
                        title="Copy password"
                      >
                        {copiedKey === `pass-${item.slot}` ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>
                  </div>

                  {/* Per-credential Admin Panel Access Controls */}
                  <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
                    {item.slot <= 2 || isSuperAdminEmail(item.email) ? (
                      <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-400">
                        <span>Full Admin Access (All Pages)</span>
                        <ShieldCheck className="h-3.5 w-3.5" />
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          Allowed Admin Pages
                        </p>
                        <div className="grid grid-cols-2 gap-1.5">
                          {ADMIN_PERMISSION_ROUTES.map((route) => {
                            const currentAllowed =
                              Array.isArray(item.allowedRoutes) && item.allowedRoutes.length > 0
                                ? item.allowedRoutes
                                : DEFAULT_RESTRICTED_ADMIN_ROUTES;
                            const checked = currentAllowed.includes(route.path);
                            return (
                              <label
                                key={route.path}
                                className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => {
                                    const next = e.target.checked
                                      ? Array.from(new Set([...currentAllowed, route.path]))
                                      : currentAllowed.filter((p) => p !== route.path);
                                    updateSlot(item.slot, {
                                      allowedRoutes:
                                        next.length > 0 ? next : ['/admin/teams'],
                                    });
                                  }}
                                  className="h-3.5 w-3.5 accent-emerald-500"
                                />
                                <span className="truncate">{route.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? 'Saving & Syncing...' : 'Save Credentials'}
          </Button>
        </div>
      </form>
    </div>
  );
}
