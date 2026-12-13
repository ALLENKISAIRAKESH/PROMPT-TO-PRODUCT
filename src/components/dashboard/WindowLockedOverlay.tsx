import { Lock } from 'lucide-react';

interface WindowLockedOverlayProps {
  title: string;
  description: string;
}

export function WindowLockedOverlay({ title, description }: WindowLockedOverlayProps) {
  return (
    <div className="flex min-h-[calc(100vh-10rem)] w-full flex-col items-center justify-center rounded-2xl border border-rose-500/30 bg-[#070707] p-8 text-center shadow-2xl">
      <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-400 shadow-[0_0_40px_rgba(244,63,94,0.2)]">
        <Lock className="h-12 w-12" />
      </div>
      <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{title}</h2>
      <p className="mt-3 max-w-md text-sm text-[#999]">{description}</p>
      <span className="mt-6 inline-flex items-center gap-2 rounded-full border border-rose-500/30 bg-rose-500/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-rose-300">
        <Lock className="h-3.5 w-3.5" />
        Locked by Admin
      </span>
    </div>
  );
}
