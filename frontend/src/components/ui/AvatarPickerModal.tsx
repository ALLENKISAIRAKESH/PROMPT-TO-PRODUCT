import { Check, Sparkles, X } from 'lucide-react';
import { getAvatarsByGender } from '@/data/avatars';
import type { UserGender } from '@/types/auth';
import { ProfileAvatar } from './ProfileAvatar';

interface AvatarPickerModalProps {
  isOpen: boolean;
  gender: UserGender;
  selectedAvatarId: string;
  onSelect: (avatarId: string) => void;
  onClose: () => void;
}

export function AvatarPickerModal({
  isOpen,
  gender,
  selectedAvatarId,
  onSelect,
  onClose,
}: AvatarPickerModalProps) {
  if (!isOpen) return null;

  const presets = getAvatarsByGender(gender);

  const handlePick = (avatarId: string) => {
    onSelect(avatarId);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Choose ${gender} profile picture`}
    >
      <div className="relative w-full max-w-md rounded-2xl border border-[#333] bg-[#121212] p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close profile picture popup"
          className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#333] bg-black text-[#aaa] transition hover:border-[#666] hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3 pr-8">
          <ProfileAvatar avatarId={selectedAvatarId} name="Selected avatar" size="lg" />
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              <Sparkles className="h-3.5 w-3.5" />
              {gender === 'female' ? 'Female' : 'Male'} Illustrations
            </p>
            <h3 className="text-lg font-bold text-white">Select Profile Pic</h3>
            <p className="text-xs text-[#888]">
              Choose once during registration. Cannot be changed later.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {presets.map((preset) => {
            const isSelected = selectedAvatarId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handlePick(preset.id)}
                className={`group relative flex flex-col items-center gap-2 rounded-xl border p-3 text-center transition cursor-pointer ${
                  isSelected
                    ? 'border-emerald-400 bg-emerald-500/15'
                    : 'border-[#222] bg-black hover:border-[#555] hover:bg-[#1a1a1a]'
                }`}
              >
                {isSelected && (
                  <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400 text-black">
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                )}
                <ProfileAvatar avatarId={preset.id} name={preset.label} size="lg" />
                <span className="text-xs font-semibold text-white">{preset.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
