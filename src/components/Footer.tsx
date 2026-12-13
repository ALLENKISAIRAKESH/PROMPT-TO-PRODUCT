import { Mail, MapPin, Phone } from 'lucide-react';
import { DotMatrixBackground } from '@/components/ui/modern-login-signup';
import { useTheme } from '@/context/ThemeContext';
import { EVENT_INFO } from '../data/hackathonData';

const GOOGLE_COLORS = ['#4285F4', '#EA4335', '#FBBC05', '#34A853'] as const;

export function Footer() {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  return (
    <footer className="relative overflow-hidden border-t border-[#222] bg-black text-white">
      <DotMatrixBackground />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-[2] ${
          isLight ? 'bg-white/60' : 'bg-black/55'
        }`}
      />

      <div className="relative z-10 mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-7">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          {/* Brand & Event */}
          <div className="flex items-center gap-3">
            <img
              src="/ptp-logo.jpg"
              alt={EVENT_INFO.name}
              className="h-9 w-9 shrink-0 rounded-full border border-[#333] bg-white p-0.5 object-contain"
            />
            <div>
              <div className="flex items-center gap-2">
                <p className="font-display text-base font-bold tracking-tight text-white">
                  {EVENT_INFO.name}
                </p>
                <span className="flex items-center gap-1" aria-hidden="true">
                  {GOOGLE_COLORS.map((hex) => (
                    <span
                      key={hex}
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </span>
              </div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-[#aaa]">
                {EVENT_INFO.dates} · {EVENT_INFO.location}
              </p>
            </div>
          </div>

          {/* Quick Links */}
          <nav className="flex flex-wrap items-center gap-5 text-xs font-medium text-[#ccc]">
            <a href="#timeline-flow" className="transition hover:text-white">
              Timeline
            </a>
            <a href="#tracks" className="transition hover:text-white">
              Domains
            </a>
            <a href="#team" className="transition hover:text-white">
              Team &amp; Committee
            </a>
          </nav>

          {/* Compact Contact Details */}
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#ccc]">
            <a
              href="mailto:hacksphere@college.edu"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#222] bg-[#121212]/90 px-2.5 py-1.5 backdrop-blur-xs transition hover:border-[#444] hover:text-white"
            >
              <Mail className="h-3.5 w-3.5 text-[#888]" />
              <span>hacksphere@college.edu</span>
            </a>
            <a
              href="tel:+919876543210"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#222] bg-[#121212]/90 px-2.5 py-1.5 font-mono backdrop-blur-xs transition hover:border-[#444] hover:text-white"
            >
              <Phone className="h-3.5 w-3.5 text-[#888]" />
              <span>+91 98765 43210</span>
            </a>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#222] bg-[#121212]/90 px-2.5 py-1.5 text-[#ccc] backdrop-blur-xs">
              <MapPin className="h-3.5 w-3.5 text-[#888]" />
              <span>{EVENT_INFO.location}</span>
            </span>
          </div>
        </div>

        <div className="mt-5 flex flex-col items-center justify-between gap-2 border-t border-[#222] pt-4 text-[11px] text-[#aaa] sm:flex-row">
          <p>
            &copy; {new Date().getFullYear()} {EVENT_INFO.name}. All rights reserved.
          </p>
          <p className="font-mono uppercase tracking-wider">Built for Hackathon Builders</p>
        </div>
      </div>
    </footer>
  );
}
