import type { EmailTemplate } from '../types/admin';
import { getMockDb, subscribeMockDb, updateMockDb } from './mockStore';

export const emailsService = {
  listTemplates(): EmailTemplate[] {
    return getMockDb().email_templates;
  },

  updateTemplate(id: string, patch: Pick<EmailTemplate, 'subject' | 'body'>): void {
    updateMockDb((draft) => {
      const idx = draft.email_templates.findIndex((t) => t.id === id);
      if (idx >= 0) {
        draft.email_templates[idx] = {
          ...draft.email_templates[idx],
          ...patch,
          updated_at: new Date().toISOString(),
        };
      }
    });
  },

  renderPreview(text: string, vars: Record<string, string>): string {
    return text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? `{{${key}}}`);
  },

  async sendTestEmail(payload: {
    templateId: string;
    recipientEmail: string;
    subject: string;
    body: string;
  }): Promise<{ messageId: string; sentAt: string }> {
    await new Promise((r) => setTimeout(r, 400));
    if (!payload.recipientEmail.includes('@')) {
      throw new Error('Please enter a valid recipient email address.');
    }
    return {
      messageId: `msg_${Date.now()}`,
      sentAt: new Date().toISOString(),
    };
  },

  subscribe(listener: () => void): () => void {
    return subscribeMockDb(listener);
  },
};
