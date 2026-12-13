import { LogIn, LogOut, Menu, ShieldCheck, User, X } from 'lucide-react';
import { useState } from 'react';
import { EVENT_INFO } from '../data/hackathonData';
import type { AuthSession } from '../types/auth';

interface NavbarProps {
  session: AuthSession | null;
  onOpenLogin: () => void;
  onLogout: () => void;
  onOpenRegister: () => void;
}

const NAV_LINKS = [
  { label: 'Tracks', href: '#tracks' },
  { label: 'Schedule', href: '#schedule' },
  { label: 'Prizes & FAQ', href: '#faq' },
];

export function Navbar({ session, onOpenLogin, onLogout, onOpenRegister }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAdmin = session?.role === 'admin';

  return (
    <header className="sticky top-0 z-40 border-b border-[#222] bg-black/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <a href="#" className="flex items-center gap-2.5 font-semibold tracking-tight text-white">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#333] bg-[#111] text-xs font-bold text-white">
            HS
          </span>
          <span className="text-lg">{EVENT_INFO.name}</span>
        </a>

        <nav className="hidden items-center gap-6 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-[#888] transition-colors hover:text-white"
            >
              {link.label}
            </a>
          ))}

          <div className="flex items-center gap-3 border-l border-[#222] pl-6">
            {session ? (
              <>
                <a
                  href="#portal"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#333] bg-[#121212] px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#555]"
                >
                  {isAdmin ? (
                    <ShieldCheck className="h-3.5 w-3.5 text-[#ededed]" />
                  ) : (
                    <User className="h-3.5 w-3.5 text-[#ededed]" />
                  )}
                  <span>
                    {isAdmin ? 'Admin' : 'User'}: {session.name}
                  </span>
                </a>
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Log out"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#333] px-3 py-2 text-xs font-medium text-[#aaa] transition hover:border-[#666] hover:text-white cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Log Out
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#333] bg-transparent px-4 py-2 text-sm font-medium text-white transition hover:border-[#666] hover:bg-[#121212] cursor-pointer"
              >
                <LogIn className="h-4 w-4 text-[#aaa]" />
                Log In
              </button>
            )}

            <button
              type="button"
              onClick={onOpenRegister}
              className="rounded-md bg-[#ededed] px-4 py-2 text-sm font-medium text-black transition hover:bg-white cursor-pointer"
            >
              Apply Now
            </button>
          </div>
        </nav>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className="rounded-md border border-[#333] p-2 text-[#aaa] hover:text-white md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#222] bg-black px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-2 py-1.5 text-sm font-medium text-[#aaa] hover:bg-[#121212] hover:text-white"
              >
                {link.label}
              </a>
            ))}

            {session ? (
              <>
                <a
                  href="#portal"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center gap-2 rounded-md border border-[#333] bg-[#121212] px-3 py-2 text-xs font-semibold text-white"
                >
                  {isAdmin ? (
                    <ShieldCheck className="h-4 w-4 text-[#ededed]" />
                  ) : (
                    <User className="h-4 w-4 text-[#ededed]" />
                  )}
                  <span>
                    Signed in as {isAdmin ? 'Admin' : 'User'} ({session.name})
                  </span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onLogout();
                  }}
                  className="rounded-md border border-[#333] px-4 py-2.5 text-sm font-medium text-[#ccc] hover:border-[#666] hover:text-white"
                >
                  Log Out
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenLogin();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-[#333] bg-[#121212] px-4 py-2.5 text-sm font-medium text-white hover:border-[#666]"
              >
                <LogIn className="h-4 w-4 text-[#aaa]" />
                Log In
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenRegister();
              }}
              className="mt-1 rounded-md bg-[#ededed] px-4 py-2.5 text-sm font-medium text-black hover:bg-white"
            >
              Apply Now
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
