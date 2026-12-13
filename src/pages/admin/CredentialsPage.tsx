import { Check, Copy, Eye, EyeOff, KeyRound, Save, ShieldCheck } from 'lucide-react';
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

export interface AdminCredentialSlot {
  slot: 1 | 2 | 3;
  label: string;
  email: string;
  password: string;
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
    if (!Array.isArray(parsed) || parsed.length !== 3) return DEFAULT_SLOTS;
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

  const updateSlot = (
    slotNum: 1 | 2 | 3,
    patch: Partial<Omit<AdminCredentialSlot, 'slot'>>,
  ) => {
    setSlots((prev) =>
      prev.map((item) => (item.slot === slotNum ? { ...item, ...patch } : item)),
    );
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

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(slots));
      toast({
        title: 'Admin credentials saved',
        description: 'All 3 organizer credential slots have been updated.',
        type: 'success',
      });
    } catch {
      toast({
        title: 'Save failed',
        description: 'Could not persist credential slots.',
        type: 'error',
      });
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
            Manage up to 3 organizer login credentials for the Prompt to Product Admin Console.
          </p>
        </div>
        <Badge variant="success">
          <ShieldCheck className="h-3.5 w-3.5" />
          3 Credential Options
        </Badge>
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
                    <Badge variant={isConfigured ? 'success' : 'default'}>
                      {isConfigured ? 'Active' : 'Empty'}
                    </Badge>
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
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="flex justify-end">
          <Button type="submit">
            <Save className="h-4 w-4" />
            Save Credentials
          </Button>
        </div>
      </form>
    </div>
  );
}
