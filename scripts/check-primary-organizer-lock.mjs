import { execSync } from 'node:child_process';

const PROTECTED_PATHS = [
  'frontend/src/config/primaryOrganizer.ts',
  'backend/supabase/migrations/20261214215000_ptp_admin_submissions_lock.sql',
];

const REQUIRED_CODE = 'Primaryorganizer';

try {
  const staged = execSync('git diff --cached --name-only', { encoding: 'utf8' })
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const touched = staged.filter((file) => PROTECTED_PATHS.includes(file));
  if (touched.length > 0 && process.env.PRIMARY_ORGANIZER_CODE !== REQUIRED_CODE) {
    console.error(
      `[RESTRICTED] Editing Primary Organizer Submissions Lock (${touched.join(', ')}) requires authorization code.\n` +
        `Set PRIMARY_ORGANIZER_CODE=<code_here> to proceed.`,
    );
    process.exit(1);
  }
} catch {
  // Ignore if not inside a git worktree
}
