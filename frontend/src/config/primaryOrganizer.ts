/**
 * PROTECTED MODULE — PRIMARY ORGANIZER ACCESS CONTROL
 * Modifying this file in Antigravity or Git requires authorization code: "Primaryorganizer".
 */
export const PRIMARY_ORGANIZER_EMAIL = 'allenkisairakesh@gmail.com';

export function isPrimaryOrganizer(email?: string | null): boolean {
  return (email ?? '').trim().toLowerCase() === PRIMARY_ORGANIZER_EMAIL;
}
