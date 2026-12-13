import type { UserGender } from '@/types/auth';

export interface AvatarPreset {
  id: string;
  label: string;
  gender: UserGender;
  bg: string;
  accent: string;
  svgInner: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  /* ── Male Illustrated Avatars ── */
  {
    id: 'male-hoodie',
    label: 'Code Bro',
    gender: 'male',
    bg: '#dcfce7',
    accent: '#16a34a',
    svgInner: `
      <rect width="64" height="64" fill="#dcfce7"/>
      <path d="M13 62c0-10 8.5-16 19-16s19 6 19 16" fill="#16a34a" stroke="#111827" stroke-width="2.4"/>
      <path d="M24 46l8 8 8-8" fill="#15803d" stroke="#111827" stroke-width="2" stroke-linejoin="round"/>
      <rect x="28" y="40" width="8" height="8" rx="3" fill="#f3c69f"/>
      <circle cx="32" cy="30" r="13" fill="#f5cba7" stroke="#111827" stroke-width="2.4"/>
      <path d="M19 28c0-9 5.5-15 13-15 7.5 0 13 5.5 13 14-3-4-7.5-5-13-5s-10 2-13 6z" fill="#1e293b" stroke="#111827" stroke-width="2.2"/>
      <circle cx="26.5" cy="30.5" r="3.6" fill="#ffffff" stroke="#111827" stroke-width="1.8"/>
      <circle cx="37.5" cy="30.5" r="3.6" fill="#ffffff" stroke="#111827" stroke-width="1.8"/>
      <line x1="30.1" y1="30.5" x2="33.9" y2="30.5" stroke="#111827" stroke-width="1.8"/>
      <circle cx="26.5" cy="30.5" r="1.3" fill="#111827"/>
      <circle cx="37.5" cy="30.5" r="1.3" fill="#111827"/>
      <path d="M28 37.5c2.2 1.8 5.8 1.8 8 0" fill="none" stroke="#111827" stroke-width="2" stroke-linecap="round"/>
    `,
  },
  {
    id: 'male-headphones',
    label: 'Beat Dev',
    gender: 'male',
    bg: '#e0f2fe',
    accent: '#0284c7',
    svgInner: `
      <rect width="64" height="64" fill="#e0f2fe"/>
      <path d="M14 62c0-9.5 8-15 18-15s18 5.5 18 15" fill="#0f172a" stroke="#111827" stroke-width="2.4"/>
      <rect x="28" y="40" width="8" height="8" rx="3" fill="#e5b887"/>
      <circle cx="32" cy="30" r="12.5" fill="#eab676" stroke="#111827" stroke-width="2.4"/>
      <path d="M20 26c1-8 6-12 12-12s11 4 12 12c-3-3-7-4-12-4s-9 1-12 4z" fill="#111827"/>
      <path d="M17 30v-3c0-8.5 6.7-15 15-15s15 6.5 15 15v3" fill="none" stroke="#0284c7" stroke-width="3.2" stroke-linecap="round"/>
      <rect x="13" y="25" width="6" height="11" rx="3" fill="#38bdf8" stroke="#111827" stroke-width="2"/>
      <rect x="45" y="25" width="6" height="11" rx="3" fill="#38bdf8" stroke="#111827" stroke-width="2"/>
      <circle cx="27" cy="30" r="1.8" fill="#111827"/>
      <circle cx="37" cy="30" r="1.8" fill="#111827"/>
      <path d="M27.5 36.5c2 2 7 2 9 0" fill="none" stroke="#111827" stroke-width="2" stroke-linecap="round"/>
    `,
  },
  {
    id: 'male-cap',
    label: 'Git Cap',
    gender: 'male',
    bg: '#fef3c7',
    accent: '#d97706',
    svgInner: `
      <rect width="64" height="64" fill="#fef3c7"/>
      <path d="M14 62c0-9.5 8-15 18-15s18 5.5 18 15" fill="#1d4ed8" stroke="#111827" stroke-width="2.4"/>
      <rect x="28" y="40" width="8" height="8" rx="3" fill="#f3c69f"/>
      <circle cx="32" cy="31" r="12.5" fill="#f5cba7" stroke="#111827" stroke-width="2.4"/>
      <path d="M19 25c0-7.5 5.8-13 13-13s13 5.5 13 13H19z" fill="#ef4444" stroke="#111827" stroke-width="2.3"/>
      <path d="M43 22h9c1.5 0 2.5 1 2.5 2.2s-1 2.2-2.5 2.2H42" fill="#dc2626" stroke="#111827" stroke-width="2"/>
      <circle cx="27" cy="31" r="1.8" fill="#111827"/>
      <circle cx="37" cy="31" r="1.8" fill="#111827"/>
      <path d="M27 37c2.5 2.2 7.5 2.2 10 0" fill="none" stroke="#111827" stroke-width="2" stroke-linecap="round"/>
    `,
  },
  {
    id: 'male-beard',
    label: 'Kernel Guy',
    gender: 'male',
    bg: '#ede9fe',
    accent: '#7c3aed',
    svgInner: `
      <rect width="64" height="64" fill="#ede9fe"/>
      <path d="M14 62c0-9.5 8-15 18-15s18 5.5 18 15" fill="#334155" stroke="#111827" stroke-width="2.4"/>
      <circle cx="32" cy="31" r="13" fill="#f3c69f" stroke="#111827" stroke-width="2.4"/>
      <path d="M20 33c0 7 5.2 12 12 12s12-5 12-12c-3 2-6 3-12 3s-9-1-12-3z" fill="#1e293b" stroke="#111827" stroke-width="2"/>
      <path d="M19 24c1.5-8 6.5-12 13-12s11.5 4 13 12H19z" fill="#7c3aed" stroke="#111827" stroke-width="2.3"/>
      <rect x="18" y="21" width="28" height="4.5" rx="2.2" fill="#6d28d9" stroke="#111827" stroke-width="1.8"/>
      <circle cx="27" cy="30" r="1.8" fill="#111827"/>
      <circle cx="37" cy="30" r="1.8" fill="#111827"/>
      <path d="M28.5 38h7" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/>
    `,
  },
  {
    id: 'male-specs',
    label: 'Stack Guy',
    gender: 'male',
    bg: '#ccfbf1',
    accent: '#0d9488',
    svgInner: `
      <rect width="64" height="64" fill="#ccfbf1"/>
      <path d="M14 62c0-9.5 8-15 18-15s18 5.5 18 15" fill="#0f766e" stroke="#111827" stroke-width="2.4"/>
      <polygon points="27,47 32,54 37,47" fill="#ffffff" stroke="#111827" stroke-width="1.8"/>
      <circle cx="32" cy="30" r="12.5" fill="#f5cba7" stroke="#111827" stroke-width="2.4"/>
      <path d="M19 26l4-10 5 4 5-6 5 5 5-4 2 11c-4-3-8-4-13-4s-9 1-13 4z" fill="#0f172a" stroke="#111827" stroke-width="2" stroke-linejoin="round"/>
      <rect x="21.5" y="27" width="8.5" height="6" rx="1.5" fill="#ffffff" stroke="#111827" stroke-width="1.8"/>
      <rect x="34" y="27" width="8.5" height="6" rx="1.5" fill="#ffffff" stroke="#111827" stroke-width="1.8"/>
      <line x1="30" y1="29.5" x2="34" y2="29.5" stroke="#111827" stroke-width="1.8"/>
      <circle cx="25.8" cy="30" r="1.2" fill="#111827"/>
      <circle cx="38.2" cy="30" r="1.2" fill="#111827"/>
      <path d="M28 37.5c2.2 1.6 5.8 1.6 8 0" fill="none" stroke="#111827" stroke-width="2" stroke-linecap="round"/>
    `,
  },
  {
    id: 'male-astro',
    label: 'Orbit Guy',
    gender: 'male',
    bg: '#dbeafe',
    accent: '#2563eb',
    svgInner: `
      <rect width="64" height="64" fill="#dbeafe"/>
      <path d="M14 62c0-9 8-14 18-14s18 5 18 14" fill="#ffffff" stroke="#111827" stroke-width="2.4"/>
      <circle cx="32" cy="30" r="16.5" fill="#ffffff" stroke="#111827" stroke-width="2.4"/>
      <circle cx="32" cy="30" r="12" fill="#f5cba7" stroke="#111827" stroke-width="2"/>
      <path d="M20 27c2-6 6.5-9 12-9s10 3 12 9c-3-2.5-7-3.5-12-3.5s-9 1-12 3.5z" fill="#1e293b"/>
      <circle cx="27.5" cy="30.5" r="1.8" fill="#111827"/>
      <circle cx="36.5" cy="30.5" r="1.8" fill="#111827"/>
      <path d="M28.5 36c2 1.5 5 1.5 7 0" fill="none" stroke="#111827" stroke-width="1.8" stroke-linecap="round"/>
      <rect x="27" y="52" width="10" height="5" rx="2" fill="#2563eb" stroke="#111827" stroke-width="1.6"/>
    `,
  },

  /* ── Female Illustrated Avatars ── */
  {
    id: 'female-bob',
    label: 'Byte Girl',
    gender: 'female',
    bg: '#dcfce7',
    accent: '#16a34a',
    svgInner: `
      <rect width="64" height="64" fill="#dcfce7"/>
      <path d="M15 34c0-12 7-21 17-21s17 9 17 21v8H15v-8z" fill="#1e293b" stroke="#111827" stroke-width="2.4"/>
      <path d="M14 62c0-9.5 8-15 18-15s18 5.5 18 15" fill="#16a34a" stroke="#111827" stroke-width="2.4"/>
      <circle cx="32" cy="31" r="12" fill="#f8d4b4" stroke="#111827" stroke-width="2.2"/>
      <path d="M20 29c2-7 6.5-11 12-11s10 4 12 11c-3-3-7-4.5-12-4.5S23 26 20 29z" fill="#1e293b"/>
      <circle cx="27" cy="31" r="3.4" fill="#ffffff" stroke="#111827" stroke-width="1.7"/>
      <circle cx="37" cy="31" r="3.4" fill="#ffffff" stroke="#111827" stroke-width="1.7"/>
      <line x1="30.4" y1="31" x2="33.6" y2="31" stroke="#111827" stroke-width="1.7"/>
      <circle cx="27" cy="31" r="1.2" fill="#111827"/>
      <circle cx="37" cy="31" r="1.2" fill="#111827"/>
      <path d="M28.5 37.5c2 1.8 5 1.8 7 0" fill="none" stroke="#111827" stroke-width="1.9" stroke-linecap="round"/>
    `,
  },
  {
    id: 'female-bun',
    label: 'Pixel Girl',
    gender: 'female',
    bg: '#fce7f3',
    accent: '#db2777',
    svgInner: `
      <rect width="64" height="64" fill="#fce7f3"/>
      <circle cx="32" cy="11" r="6.5" fill="#3b2314" stroke="#111827" stroke-width="2.2"/>
      <path d="M14 62c0-9.5 8-15 18-15s18 5.5 18 15" fill="#db2777" stroke="#111827" stroke-width="2.4"/>
      <circle cx="32" cy="31" r="12.5" fill="#f5cba7" stroke="#111827" stroke-width="2.3"/>
      <path d="M19.5 29c1-8.5 6-13.5 12.5-13.5s11.5 5 12.5 13.5c-3.5-3.5-7.5-5-12.5-5s-9 1.5-12.5 5z" fill="#3b2314" stroke="#111827" stroke-width="2"/>
      <rect x="14" y="26" width="5" height="10" rx="2.5" fill="#ec4899" stroke="#111827" stroke-width="1.8"/>
      <rect x="45" y="26" width="5" height="10" rx="2.5" fill="#ec4899" stroke="#111827" stroke-width="1.8"/>
      <circle cx="27" cy="31.5" r="1.8" fill="#111827"/>
      <circle cx="37" cy="31.5" r="1.8" fill="#111827"/>
      <path d="M28 37.5c2 1.8 6 1.8 8 0" fill="none" stroke="#111827" stroke-width="1.9" stroke-linecap="round"/>
    `,
  },
  {
    id: 'female-waves',
    label: 'Code Diva',
    gender: 'female',
    bg: '#ede9fe',
    accent: '#7c3aed',
    svgInner: `
      <rect width="64" height="64" fill="#ede9fe"/>
      <path d="M14 35c0-13 7.5-22 18-22s18 9 18 22v15H14V35z" fill="#0f172a" stroke="#111827" stroke-width="2.4"/>
      <path d="M14 62c0-9.5 8-15 18-15s18 5.5 18 15" fill="#7c3aed" stroke="#111827" stroke-width="2.4"/>
      <circle cx="32" cy="31" r="12" fill="#f3c69f" stroke="#111827" stroke-width="2.2"/>
      <path d="M20 28c3-7 7.5-10 12-10s9 3 12 10c-4-2.5-8-3.5-12-3.5S24 25.5 20 28z" fill="#0f172a"/>
      <circle cx="27.2" cy="31" r="1.8" fill="#111827"/>
      <circle cx="36.8" cy="31" r="1.8" fill="#111827"/>
      <circle cx="24" cy="34.5" r="2" fill="#fb7185" opacity="0.45"/>
      <circle cx="40" cy="34.5" r="2" fill="#fb7185" opacity="0.45"/>
      <path d="M28.5 37.5c2 1.8 5 1.8 7 0" fill="none" stroke="#111827" stroke-width="1.9" stroke-linecap="round"/>
    `,
  },
  {
    id: 'female-cap',
    label: 'Git Girl',
    gender: 'female',
    bg: '#fef3c7',
    accent: '#d97706',
    svgInner: `
      <rect width="64" height="64" fill="#fef3c7"/>
      <path d="M43 26c6 2 8 9 5 15" fill="none" stroke="#3b2314" stroke-width="6" stroke-linecap="round"/>
      <path d="M14 62c0-9.5 8-15 18-15s18 5.5 18 15" fill="#0d9488" stroke="#111827" stroke-width="2.4"/>
      <circle cx="32" cy="31" r="12.5" fill="#f8d4b4" stroke="#111827" stroke-width="2.3"/>
      <path d="M19.5 25c0-7.5 5.5-13 12.5-13s12.5 5.5 12.5 13H19.5z" fill="#f59e0b" stroke="#111827" stroke-width="2.2"/>
      <path d="M12 24h10v4H12c-1.5 0-2.5-.9-2.5-2s1-2 2.5-2z" fill="#d97706" stroke="#111827" stroke-width="1.8"/>
      <circle cx="27" cy="31.5" r="1.8" fill="#111827"/>
      <circle cx="37" cy="31.5" r="1.8" fill="#111827"/>
      <path d="M28 37.5c2 1.8 6 1.8 8 0" fill="none" stroke="#111827" stroke-width="1.9" stroke-linecap="round"/>
    `,
  },
  {
    id: 'female-astro',
    label: 'Orbit Girl',
    gender: 'female',
    bg: '#e0f2fe',
    accent: '#0284c7',
    svgInner: `
      <rect width="64" height="64" fill="#e0f2fe"/>
      <path d="M14 62c0-9 8-14 18-14s18 5 18 14" fill="#ffffff" stroke="#111827" stroke-width="2.4"/>
      <circle cx="32" cy="30" r="16.5" fill="#ffffff" stroke="#111827" stroke-width="2.4"/>
      <circle cx="32" cy="30" r="12" fill="#f8d4b4" stroke="#111827" stroke-width="2"/>
      <path d="M20 31c0-8 5-13 12-13s12 5 12 13c-3-4-7-6-12-6s-9 2-12 6z" fill="#7c3aed"/>
      <circle cx="27.5" cy="31" r="1.8" fill="#111827"/>
      <circle cx="36.5" cy="31" r="1.8" fill="#111827"/>
      <path d="M28.5 36.5c2 1.5 5 1.5 7 0" fill="none" stroke="#111827" stroke-width="1.8" stroke-linecap="round"/>
      <rect x="27" y="52" width="10" height="5" rx="2" fill="#0284c7" stroke="#111827" stroke-width="1.6"/>
    `,
  },
  {
    id: 'female-bangs',
    label: 'Synth Girl',
    gender: 'female',
    bg: '#ccfbf1',
    accent: '#0d9488',
    svgInner: `
      <rect width="64" height="64" fill="#ccfbf1"/>
      <path d="M15 33c0-11 7-20 17-20s17 9 17 20v13H15V33z" fill="#9a3412" stroke="#111827" stroke-width="2.4"/>
      <path d="M14 62c0-9.5 8-15 18-15s18 5.5 18 15" fill="#ec4899" stroke="#111827" stroke-width="2.4"/>
      <circle cx="32" cy="31" r="12" fill="#f5cba7" stroke="#111827" stroke-width="2.2"/>
      <path d="M20 27c1-7 6-11 12-11s11 4 12 11H20z" fill="#9a3412" stroke="#111827" stroke-width="1.8"/>
      <circle cx="27" cy="31.5" r="3.4" fill="#ffffff" stroke="#111827" stroke-width="1.7"/>
      <circle cx="37" cy="31.5" r="3.4" fill="#ffffff" stroke="#111827" stroke-width="1.7"/>
      <line x1="30.4" y1="31.5" x2="33.6" y2="31.5" stroke="#111827" stroke-width="1.7"/>
      <circle cx="27" cy="31.5" r="1.2" fill="#111827"/>
      <circle cx="37" cy="31.5" r="1.2" fill="#111827"/>
      <path d="M28.5 38c2 1.6 5 1.6 7 0" fill="none" stroke="#111827" stroke-width="1.9" stroke-linecap="round"/>
    `,
  },
];

export function getAvatarsByGender(gender: UserGender): AvatarPreset[] {
  return AVATAR_PRESETS.filter((preset) => preset.gender === gender);
}

export function getDefaultAvatarId(seed = '', gender?: UserGender): string {
  const pool = gender ? getAvatarsByGender(gender) : AVATAR_PRESETS;
  if (!seed) return pool[0].id;
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return pool[hash % pool.length].id;
}

export function getAvatarPreset(avatarId?: string, seed = '', gender?: UserGender): AvatarPreset {
  const found = avatarId ? AVATAR_PRESETS.find((item) => item.id === avatarId) : undefined;
  if (found && (!gender || found.gender === gender)) return found;
  const fallbackId = getDefaultAvatarId(seed, gender);
  return AVATAR_PRESETS.find((item) => item.id === fallbackId) ?? AVATAR_PRESETS[0];
}
