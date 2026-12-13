import { Pencil } from 'lucide-react';
import { useAvatar } from '@/context/AvatarContext';
import { getAvatarPreset } from '@/data/avatars';
import type { UserGender } from '@/types/auth';

export type ProfileAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASS: Record<ProfileAvatarSize, string> = {
  xs: 'h-5 w-5',
  sm: 'h-9 w-9',
  md: 'h-11 w-11',
  lg: 'h-14 w-14',
  xl: 'h-20 w-20',
};

interface ProfileAvatarProps {
  email?: string;
  name?: string;
  avatarId?: string;
  gender?: UserGender;
  size?: ProfileAvatarSize;
  editable?: boolean;
  onClick?: () => void;
  className?: string;
}

export function ProfileAvatar({
  email,
  name,
  avatarId,
  gender,
  size = 'md',
  editable = false,
  onClick,
  className = '',
}: ProfileAvatarProps) {
  const { getUserAvatarId } = useAvatar();
  const resolvedId = avatarId ?? getUserAvatarId(email, name, gender);
  const preset = getAvatarPreset(resolvedId, email || name || '', gender);

  const avatarNode = (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#333] ${SIZE_CLASS[size]} ${className}`}
      style={{ backgroundColor: preset.bg }}
      aria-label={`${name || 'User'} profile avatar (${preset.label})`}
    >
      <svg
        viewBox="0 0 64 64"
        className="h-full w-full"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: preset.svgInner }}
      />
    </span>
  );

  if (!onClick && !editable) {
    return avatarNode;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      title="Change profile illustration"
      aria-label="Change profile illustration"
      className="group relative inline-flex shrink-0 cursor-pointer rounded-full transition-transform hover:scale-105 focus:outline-none"
    >
      {avatarNode}
      {editable && (
        <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-[#333] bg-[#121212] text-white shadow-sm transition group-hover:border-[#ededed]">
          <Pencil className="h-2.5 w-2.5" />
        </span>
      )}
    </button>
  );
}
