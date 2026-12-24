export interface AdminRoutePermissionOption {
  path: string;
  label: string;
}

export const SUPER_ADMIN_EMAILS = [
  'allenkisairakesh@gmail.com',
  'satyanandthigulla@gmail.com',
  'rohith@gmail.com',
] as const;

export const DEFAULT_RESTRICTED_ADMIN_ROUTES: string[] = [
  '/admin/teams',
  '/admin/seating',
  '/admin/attendance',
];

export const ADMIN_PERMISSION_ROUTES: AdminRoutePermissionOption[] = [
  { path: '/admin/dashboard', label: 'Dashboard' },
  { path: '/admin/teams', label: 'Participants & Teams' },
  { path: '/admin/seating', label: 'Seating Arrangement' },
  { path: '/admin/attendance', label: 'Attendance Scan' },
  { path: '/admin/certificates', label: 'Certificates' },
  { path: '/admin/problems', label: 'Problem Statements' },
  { path: '/admin/timer', label: 'Hackathon Timer' },
  { path: '/admin/submissions', label: 'Submissions' },
  { path: '/admin/winners', label: 'Winners' },
  { path: '/admin/credentials', label: 'Credentials' },
];

export function isSuperAdminEmail(email?: string | null): boolean {
  const normalized = (email ?? '').trim().toLowerCase();
  return (SUPER_ADMIN_EMAILS as readonly string[]).includes(normalized);
}

export function resolveAllowedAdminRoutes(admin?: {
  email?: string | null;
  allowed_routes?: string[] | null;
} | null): string[] | 'all' {
  if (!admin?.email) return DEFAULT_RESTRICTED_ADMIN_ROUTES;
  if (isSuperAdminEmail(admin.email)) return 'all';

  if (Array.isArray(admin.allowed_routes) && admin.allowed_routes.length > 0) {
    return admin.allowed_routes;
  }

  try {
    const raw = window.localStorage.getItem('ptp_admin_credentials_v1');
    if (raw) {
      const slots = JSON.parse(raw) as { email?: string; allowedRoutes?: string[] }[];
      const match = slots.find(
        (s) => (s.email ?? '').trim().toLowerCase() === admin.email!.trim().toLowerCase(),
      );
      if (match && Array.isArray(match.allowedRoutes) && match.allowedRoutes.length > 0) {
        return match.allowedRoutes;
      }
    }
  } catch {
    // ignore storage errors
  }

  return DEFAULT_RESTRICTED_ADMIN_ROUTES;
}
