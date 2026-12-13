import { Calendar, Clock, MapPin, Phone } from 'lucide-react';

const GOOGLE_COLORS = ['#4285F4', '#EA4335', '#FBBC05', '#34A853'] as const;

export function Footer() {
  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <footer className="relative overflow-hidden border-t border-white/10 bg-[#000000] text-white">
      <div className="mx-auto max-w-6xl px-4 py-3.5 sm:px-6 lg:py-4">
        <div className="grid gap-4 md:grid-cols-3 md:gap-5">
          {/* Column 1 — Event Information */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-3">
              <img
                src="/ptp-logo.jpg"
                alt="Prompt to Product"
                className="h-9 w-9 shrink-0 rounded-full border border-white/15 bg-white p-0.5 object-contain"
              />
              <div className="flex items-center gap-2">
                <span className="font-display text-base font-bold tracking-tight text-white">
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

            <p className="text-sm text-[#a1a1aa]">
              From ideas to real-world solutions.
            </p>

            <ul className="space-y-1 text-xs text-[#d4d4d8]">
              <li className="flex items-center gap-2.5">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-[#888]" />
                <span>16 December 2026</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#888]" />
                <span>10:00 AM – 04:00 PM</span>
              </li>
              <li className="flex items-center gap-2.5">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#888]" />
                <span>MLRITM, Hyderabad</span>
              </li>
            </ul>
          </div>

          {/* Column 2 — Quick Links */}
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold tracking-tight text-white">
              Quick Links
            </h3>
            <ul className="space-y-1 text-xs text-[#a1a1aa]">
              <li>
                <a
                  href="#timeline-flow"
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection('timeline-flow');
                  }}
                  className="transition hover:text-white"
                >
                  Timeline
                </a>
              </li>
              <li>
                <a
                  href="#tracks"
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection('tracks');
                  }}
                  className="transition hover:text-white"
                >
                  Domains
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3 — Need Help? */}
          <div className="space-y-1.5">
            <div>
              <h3 className="text-sm font-semibold tracking-tight text-white">
                Need Help?
              </h3>
              <p className="text-[11px] text-[#888]">Student Coordinators</p>
            </div>

            <div className="space-y-1 text-xs">
              <div>
                <p className="font-semibold text-white">Allenki Sai Rakesh</p>
                <a
                  href="tel:+919032908217"
                  className="mt-0.5 inline-flex items-center gap-2 text-xs text-[#a1a1aa] transition hover:text-white"
                >
                  <Phone className="h-3.5 w-3.5 text-[#4285F4]" />
                  <span>+91 90329 08217</span>
                </a>
              </div>

              <div>
                <p className="font-semibold text-white">Patta SVS Abhinav</p>
                <a
                  href="tel:+917075853225"
                  className="mt-0.5 inline-flex items-center gap-2 text-xs text-[#a1a1aa] transition hover:text-white"
                >
                  <Phone className="h-3.5 w-3.5 text-[#4285F4]" />
                  <span>+91 70758 53225</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Thin Google four-colour divider */}
        <div className="mt-3 grid h-[2px] w-full grid-cols-4 overflow-hidden rounded-full">
          {GOOGLE_COLORS.map((hex) => (
            <span key={hex} style={{ backgroundColor: hex }} />
          ))}
        </div>

        {/* Bottom Section */}
        <div className="mt-2.5 flex flex-col justify-between gap-1.5 text-[11px] text-[#888] sm:flex-row sm:items-center">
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
