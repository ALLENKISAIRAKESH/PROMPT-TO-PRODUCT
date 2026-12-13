import { Eye, Mail, Save, Send, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Textarea,
} from '../../components/ui/primitives';
import { useToast } from '../../components/ui/toast';
import { formatDateTime } from '../../lib/utils';
import { emailsService } from '../../services/emailsService';
import type { EmailTemplate } from '../../types/admin';

const SAMPLE_VARS: Record<string, string> = {
  name: 'Aarav Sharma',
  roll_no: '1RV23CS001',
  college: 'RV College of Engineering',
  venue: 'Main Innovation Auditorium, Block C',
  team_name: 'NeuralForge',
  team_code: 'PX-4091',
  leader_name: 'Aarav Sharma',
  member_count: '5',
  time_remaining: '01:30:00',
};

export function EmailsPage() {
  const { toast } = useToast();
  const [templates, setTemplates] = useState<EmailTemplate[]>(() => emailsService.listTemplates());
  const [selectedId, setSelectedId] = useState<string>(() => templates[0]?.id ?? '');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [testRecipient, setTestRecipient] = useState('admin@pixelhacks.dev');
  const [sendingTest, setSendingTest] = useState(false);

  useEffect(() => {
    return emailsService.subscribe(() => {
      setTemplates(emailsService.listTemplates());
    });
  }, []);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedId) ?? templates[0] ?? null,
    [templates, selectedId],
  );

  useEffect(() => {
    if (selectedTemplate) {
      setSubject(selectedTemplate.subject);
      setBody(selectedTemplate.body);
    }
  }, [selectedTemplate?.id]);

  const previewSubject = useMemo(
    () => emailsService.renderPreview(subject, SAMPLE_VARS),
    [subject],
  );
  const previewBody = useMemo(() => emailsService.renderPreview(body, SAMPLE_VARS), [body]);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedTemplate) return;
    emailsService.updateTemplate(selectedTemplate.id, { subject, body });
    toast({
      title: 'Email template saved',
      description: `Updated "${selectedTemplate.name}".`,
      type: 'success',
    });
  };

  const handleSendTest = async () => {
    if (!selectedTemplate) return;
    setSendingTest(true);
    try {
      const res = await emailsService.sendTestEmail({
        templateId: selectedTemplate.id,
        recipientEmail: testRecipient,
        subject: previewSubject,
        body: previewBody,
      });
      toast({
        title: 'Test email dispatched',
        description: `Sent to ${testRecipient} (Ref: ${res.messageId}).`,
        type: 'success',
      });
    } catch (err) {
      toast({
        title: 'Failed to send test email',
        description: err instanceof Error ? err.message : 'Check recipient email.',
        type: 'error',
      });
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Template List */}
      <div className="space-y-3 lg:col-span-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-indigo-500" />
              Email Templates
            </CardTitle>
            <CardDescription>Select an automated event email to customize</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {templates.map((tpl) => {
              const active = tpl.id === selectedTemplate?.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedId(tpl.id)}
                  className={`w-full rounded-xl border p-3 text-left transition cursor-pointer ${
                    active
                      ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{tpl.name}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                    {tpl.subject}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-400">
                    Updated {formatDateTime(tpl.updated_at)}
                  </p>
                </button>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Editor + Live Preview */}
      {selectedTemplate && (
        <div className="space-y-6 lg:col-span-8">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Editing: {selectedTemplate.name}</CardTitle>
                  <CardDescription>
                    Click any placeholder chip to insert it into the body
                  </CardDescription>
                </div>
                <Badge variant="indigo">{selectedTemplate.key}</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Subject Line
                  </label>
                  <Input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Message Body
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedTemplate.placeholders.map((ph) => (
                        <button
                          key={ph}
                          type="button"
                          onClick={() => setBody((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${ph}`)}
                          className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 cursor-pointer"
                        >
                          <Sparkles className="h-2.5 w-2.5" />
                          {ph}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Textarea
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    rows={8}
                    className="font-mono text-xs leading-relaxed"
                    required
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div className="flex flex-1 items-center gap-2 min-w-[240px]">
                    <Input
                      type="email"
                      value={testRecipient}
                      onChange={(e) => setTestRecipient(e.target.value)}
                      placeholder="test@example.com"
                      className="max-w-xs"
                    />
                    <Button
                      variant="outline"
                      onClick={() => void handleSendTest()}
                      disabled={sendingTest}
                    >
                      <Send className="h-3.5 w-3.5" />
                      {sendingTest ? 'Sending...' : 'Send Test Email'}
                    </Button>
                  </div>

                  <Button type="submit">
                    <Save className="h-4 w-4" />
                    Save Template
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Live Preview */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-cyan-500" />
                Live Rendered Preview
              </CardTitle>
              <CardDescription>
                Previewed with sample participant data ({SAMPLE_VARS.name}, {SAMPLE_VARS.team_name})
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950">
                <p className="text-xs text-slate-400">Subject</p>
                <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                  {previewSubject}
                </p>
                <hr className="my-3 border-slate-200 dark:border-slate-800" />
                <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {previewBody}
                </pre>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
