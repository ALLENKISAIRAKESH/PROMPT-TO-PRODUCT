import { DotMatrixBackground } from '@/components/ui/modern-login-signup';
import { Provably } from '@/components/ui/provably';
import { EVENT_INFO } from '../data/hackathonData';
import type { AuthSession } from '../types/auth';

interface HeroProps {
  session: AuthSession | null;
  onOpenLogin: () => void;
  onAdminLogin: () => void;
  onLogout: () => void;
  onOpenRegister: () => void;
  onOpenDashboard: () => void;
}

export function Hero({
  session: _session,
  onOpenLogin: _onOpenLogin,
  onAdminLogin: _onAdminLogin,
  onLogout: _onLogout,
  onOpenRegister,
  onOpenDashboard: _onOpenDashboard,
}: HeroProps) {
  return (
    <Provably
      brand={{ name: EVENT_INFO.name, href: '#top' }}
      navLinks={[]}
      copy={{
        eyebrow: `GDG · ${EVENT_INFO.dates} · ${EVENT_INFO.location}`,
        lines: ['PROMPT', 'TO'],
        lastWord: 'PRODUCT',
        subtext: `Join 600+ builders, designers, and student innovators at ${EVENT_INFO.name} to ship ambitious AI-powered prototypes in 48 hours alongside Google Developer Experts.`,
      }}
      links={{
        explore: { label: 'Register as Team Leader', href: '#register' },
        howItWorks: { label: 'Explore Tracks', href: '#tracks' },
      }}
      onExploreClick={onOpenRegister}
      toggle={{
        label: 'Ship to production',
        hint: { pointer: 'Click to launch', touch: 'Tap to launch' },
      }}
      stats={{
        value: 50,
        suffix: 'K',
        word: 'Prize Pool',
        states: { off: 'Locked', on: 'Live' },
        note: '48-hour build sprint · Teams of 4–5',
      }}
      certificate={{
        kicker: 'Track Pass',
        type: 'Hackathon Track',
        sampleLabel: 'sample track',
        demoNote: 'Verified Prompt to Product track pass',
        recipientLabel: 'Team Lead',
        recipientNote: 'Includes mentorship, API credits & demo stage access',
        status: { on: 'Verified', off: 'Draft' },
        statusDetail: {
          on: 'Confirmed for 48h build sprint & judging',
          off: 'Flip the switch to activate track perks',
        },
        hover: 'Inspect track details',
        share: { idle: 'Copy track link', done: 'Copied!', locked: 'Switch on to share' },
        tilt: { rest: 9, verified: 4, hover: 0 },
      }}
      credentials={[
        {
          title: 'AI & Gemini Agents',
          recipient: 'Team Alpha',
          accent: '#4285F4',
          icon: 'chart',
          skills: ['Gemini API', 'Agentic Workflows', 'RAG & Eval'],
        },
        {
          title: 'Product & UX Craft',
          recipient: 'Team Nova',
          accent: '#EA4335',
          icon: 'pen',
          skills: ['Design Systems', 'Rapid Prototyping', 'User Testing'],
        },
        {
          title: 'Open Innovation',
          recipient: 'Team Spark',
          accent: '#FBBC05',
          icon: 'chart',
          skills: ['Web & Mobile', 'Edge AI', 'Community Impact'],
        },
        {
          title: 'Cloud & Dev Tools',
          recipient: 'Team Pulse',
          accent: '#34A853',
          icon: 'type',
          skills: ['Cloud Run', 'Firebase', 'Realtime APIs'],
        },
      ]}
      statusBadge={{
        off: 'PROMPT TO PRODUCT',
        on: 'READY TO SHIP',
        tail: '48H BUILD SPRINT',
        stampTilt: -6,
        hint: 'Click to flip seal',
        back: {
          title: 'Prompt to Product 2026',
          text: '48 hours of building, mentoring, and shipping real products with Google technologies.',
          action: 'Flip back',
        },
      }}
      trust={{
        label: 'Built with Google technologies & community partners',
        logos: [],
      }}
      autoplay={{ verifyAfter: 0.6, cycleAfter: 2.5, cycleEvery: 2.6 }}
      backgroundSlot={
        <div className="pointer-events-none absolute inset-0 z-0 opacity-85">
          <DotMatrixBackground />
        </div>
      }
    />
  );
}
