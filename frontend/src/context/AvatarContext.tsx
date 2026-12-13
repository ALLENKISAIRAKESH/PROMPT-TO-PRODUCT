import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AVATAR_PRESETS, getDefaultAvatarId } from '@/data/avatars';
import type { UserGender } from '@/types/auth';

const AVATAR_STORAGE_KEY = 'hacksphere_user_avatars';

interface AvatarContextValue {
  avatarsByEmail: Record<string, string>;
  getUserAvatarId: (email?: string, seed?: string, gender?: UserGender) => string;
  setUserAvatar: (email: string, avatarId: string) => void;
}

const AvatarContext = createContext<AvatarContextValue>({
  avatarsByEmail: {},
  getUserAvatarId: (email, seed) => getDefaultAvatarId(email || seed || ''),
  setUserAvatar: () => {},
});

function loadAvatarsMap(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(AVATAR_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function AvatarProvider({ children }: { children: ReactNode }) {
  const [avatarsByEmail, setAvatarsByEmail] = useState<Record<string, string>>(() =>
    loadAvatarsMap(),
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(AVATAR_STORAGE_KEY, JSON.stringify(avatarsByEmail));
    } catch {
      // Ignore storage errors
    }
  }, [avatarsByEmail]);

  const getUserAvatarId = (email?: string, seed?: string, gender?: UserGender) => {
    const key = email?.trim().toLowerCase();
    const savedId = key ? avatarsByEmail[key] : undefined;
    if (savedId && AVATAR_PRESETS.some((p) => p.id === savedId && (!gender || p.gender === gender))) {
      return savedId;
    }
    return getDefaultAvatarId(key || seed || '', gender);
  };

  const setUserAvatar = (email: string, avatarId: string) => {
    const key = email.trim().toLowerCase();
    if (!key) return;
    setAvatarsByEmail((prev) => ({
      ...prev,
      [key]: avatarId,
    }));
  };

  return (
    <AvatarContext.Provider value={{ avatarsByEmail, getUserAvatarId, setUserAvatar }}>
      {children}
    </AvatarContext.Provider>
  );
}

export function useAvatar() {
  return useContext(AvatarContext);
}
