import { Mail, MapPin, Phone } from 'lucide-react';

const GOOGLE_COLORS = ['#4285F4', '#EA4335', '#FBBC05', '#34A853'] as const;

export function Footer() {
  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <footer className="relative overflow-hidden border-t border-white/10 bg-[#000000] text-white">
      <div className="w-full px-6 py-2 sm:px-10">
        <div className="grid gap-3 md:grid-cols-3 md:items-center md:gap-4">
          {/* Column 1 — Event Information */}
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <img
                src="/ptp-logo.jpg"
                alt="Prompt to Product"
                className="h-7 w-7 shrink-0 rounded-full border border-white/15 bg-white p-0.5 object-contain"
              />
              <div className="flex items-center gap-2">
                <span className="font-display text-sm font-bold tracking-tight text-white">
                  Prompt to Product
                </span>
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
            </div>

            <p className="text-xs text-[#a1a1aa]">
              From ideas to real-world solutions ·{' '}
              <span className="inline-flex items-center gap-1 text-[#d4d4d8]">
                <MapPin className="h-3 w-3 shrink-0 text-[#888]" />
                MLRITM, Hyderabad
              </span>
            </p>
          </div>

          {/* Column 2 — Quick Links */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 md:justify-center">
            <span className="text-xs font-semibold tracking-tight text-white">
              Quick Links:
            </span>
            <a
              href="#timeline-flow"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('timeline-flow');
              }}
              className="text-xs text-[#a1a1aa] transition hover:text-white"
            >
              Timeline
            </a>
            <a
              href="#tracks"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('tracks');
              }}
              className="text-xs text-[#a1a1aa] transition hover:text-white"
            >
              Domains
            </a>
          </div>

          {/* Column 3 — Need Help? */}
          <div className="space-y-1 md:text-right">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 md:justify-end">
              <p className="text-xs font-semibold tracking-tight text-white">
                Need Help? <span className="font-normal text-[#888]">· Student Coordinators</span>
              </p>
              <a
                href="mailto:prompttoproduct.16@gmail.com"
                className="inline-flex items-center gap-1 text-[11px] text-[#a1a1aa] transition hover:text-white"
              >
                <Mail className="h-3 w-3 text-[#EA4335]" />
                prompttoproduct.16@gmail.com
              </a>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs md:inline-grid md:text-left">
              <a
                href="tel:+919032908217"
                className="group block whitespace-nowrap transition"
              >
                <span className="block font-medium text-white group-hover:text-[#4285F4]">
                  Allenki Sai Rakesh
                </span>
                <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#a1a1aa] group-hover:text-white">
                  <Phone className="h-3 w-3 text-[#4285F4]" />
                  +91 90329 08217
                </span>
              </a>
              <a
                href="tel:+917075853225"
                className="group block whitespace-nowrap transition"
              >
                <span className="block font-medium text-white group-hover:text-[#4285F4]">
                  Patta SVS Abhinav
                </span>
                <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#a1a1aa] group-hover:text-white">
                  <Phone className="h-3 w-3 text-[#4285F4]" />
                  +91 70758 53225
                </span>
              </a>
            </div>
          </div>
        </div>

        {/* Thin Google four-colour divider */}
        <div className="mt-2 grid h-[2px] w-full grid-cols-4 overflow-hidden rounded-full">
          {GOOGLE_COLORS.map((hex) => (
            <span key={hex} style={{ backgroundColor: hex }} />
          ))}
        </div>

        {/* Bottom Section */}
        <div className="mt-1.5 flex flex-col justify-between gap-1 text-[11px] text-[#888] sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <p>© 2026 Prompt to Product. All rights reserved.</p>
            <span className="hidden text-[#555] sm:inline">·</span>
            <p className="text-[#a1a1aa]">
              Marri Laxman Reddy Institute of Technology and Management
            </p>
          </div>
          <p className="font-mono text-[11px] tracking-[0.2em] text-[#a1a1aa] uppercase">
            PROMPT. BUILD. INNOVATE.
          </p>
        </div>
      </div>
    </footer>
  );
}
